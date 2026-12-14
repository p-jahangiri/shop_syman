using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Shop.SharedKernel;

namespace Shop.Modules.Sales;

public interface ICouponUserPhoneReader
{
    Task<string?> ReadCanonicalPhoneAsync(string userId, CancellationToken ct);
}

public sealed class CouponService(
    SalesDbContext db,
    CartService carts,
    ICheckoutCatalogReader catalog,
    TimeProvider clock,
    ICouponUserPhoneReader? phoneReader = null)
{
    private static readonly string[] ValidDiscountTypes = ["percentage", "fixed_cart", "fixed_item", "free_shipping"];
    private static readonly string[] ValidProductScopes = ["all", "products", "categories", "brands", "variants"];
    private static readonly string[] ValidUserScopes = ["all", "specific_users", "new_customers", "returning_customers"];

    public async Task<CouponAdminListResponse> ListAdminAsync(string? q, string? status, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var rows = await db.Coupons.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .ToArrayAsync(ct);

        var discountsByCoupon = await db.CouponRedemptions.AsNoTracking()
            .Where(r => r.Status != "Released")
            .GroupBy(r => r.CouponId)
            .Select(g => new { CouponId = g.Key, TotalDiscount = g.Sum(x => x.DiscountRial), Count = g.Count() })
            .ToDictionaryAsync(x => x.CouponId, ct);

        var allItems = rows.Select(c =>
        {
            var stats = discountsByCoupon.GetValueOrDefault(c.Id);
            return ToAdminDto(c, now, stats?.TotalDiscount ?? 0L);
        }).ToArray();

        var activeCount = allItems.Count(x => x.Status == "active");
        var totalRedemptions = discountsByCoupon.Values.Sum(x => x.Count);
        var totalDiscountGiven = discountsByCoupon.Values.Sum(x => x.TotalDiscount);

        IEnumerable<CouponAdminItem> filtered = allItems;
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            filtered = filtered.Where(x =>
                x.Code.Contains(term, StringComparison.OrdinalIgnoreCase)
                || x.Title.Contains(term, StringComparison.OrdinalIgnoreCase)
                || (x.Description?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false));
        }
        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
        {
            filtered = filtered.Where(x => string.Equals(x.Status, status, StringComparison.OrdinalIgnoreCase));
        }

        return new(
            filtered.ToArray(),
            allItems.Length,
            activeCount,
            totalRedemptions,
            Money(totalDiscountGiven));
    }

    public async Task<CouponAdminItem> GetAdminAsync(string id, CancellationToken ct)
    {
        var row = await db.Coupons.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new BusinessException("not_found", "Coupon not found.");
        var totalDiscount = await db.CouponRedemptions.AsNoTracking()
            .Where(r => r.CouponId == id && r.Status != "Released")
            .SumAsync(r => (long?)r.DiscountRial, ct) ?? 0L;
        return ToAdminDto(row, clock.GetUtcNow(), totalDiscount);
    }

    public async Task<CouponAdminItem> CreateAdminAsync(CouponUpsertInput input, string actorId, CancellationToken ct)
    {
        var entity = new Coupon
        {
            Id = Guid.NewGuid().ToString("N"),
            CreatedAt = clock.GetUtcNow(),
            CreatedBy = actorId,
        };
        ApplyInput(entity, input, actorId, clock.GetUtcNow());

        if (await db.Coupons.AsNoTracking().AnyAsync(x => x.Code == entity.Code, ct))
            throw new BusinessException("coupon_code_duplicate", "این کد تخفیف قبلاً ثبت شده است.");

        db.Coupons.Add(entity);
        await db.SaveChangesAsync(ct);
        return ToAdminDto(entity, clock.GetUtcNow(), 0L);
    }

    public async Task<CouponAdminItem> UpdateAdminAsync(string id, CouponUpsertInput input, string actorId, CancellationToken ct)
    {
        var entity = await db.Coupons.SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new BusinessException("not_found", "Coupon not found.");
        var normalized = CouponEvaluator.NormalizeCode(input.Code);
        if (await db.Coupons.AsNoTracking().AnyAsync(x => x.Code == normalized && x.Id != id, ct))
            throw new BusinessException("coupon_code_duplicate", "این کد تخفیف قبلاً برای رکورد دیگری ثبت شده است.");

        ApplyInput(entity, input, actorId, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);

        var totalDiscount = await db.CouponRedemptions.AsNoTracking()
            .Where(r => r.CouponId == id && r.Status != "Released")
            .SumAsync(r => (long?)r.DiscountRial, ct) ?? 0L;
        return ToAdminDto(entity, clock.GetUtcNow(), totalDiscount);
    }

    public async Task<CouponAdminItem> ToggleAdminAsync(string id, bool isActive, string actorId, CancellationToken ct)
    {
        var entity = await db.Coupons.SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new BusinessException("not_found", "Coupon not found.");
        entity.IsActive = isActive;
        entity.UpdatedAt = clock.GetUtcNow();
        entity.UpdatedBy = actorId;
        await db.SaveChangesAsync(ct);

        var totalDiscount = await db.CouponRedemptions.AsNoTracking()
            .Where(r => r.CouponId == id && r.Status != "Released")
            .SumAsync(r => (long?)r.DiscountRial, ct) ?? 0L;
        return ToAdminDto(entity, clock.GetUtcNow(), totalDiscount);
    }

    public async Task<bool> DeleteAdminAsync(string id, string actorId, CancellationToken ct)
    {
        var entity = await db.Coupons.SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new BusinessException("not_found", "Coupon not found.");
        var hasRedemptions = await db.CouponRedemptions.AsNoTracking().AnyAsync(r => r.CouponId == id, ct);
        if (hasRedemptions)
        {
            entity.IsActive = false;
            entity.UpdatedAt = clock.GetUtcNow();
            entity.UpdatedBy = actorId;
            await db.SaveChangesAsync(ct);
            return false; // soft-disabled to preserve order financial history
        }
        db.Coupons.Remove(entity);
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<CouponRedemptionItem[]> ListRedemptionsAsync(string couponId, CancellationToken ct)
    {
        if (!await db.Coupons.AsNoTracking().AnyAsync(x => x.Id == couponId, ct))
            throw new BusinessException("not_found", "Coupon not found.");

        var rows = await (
            from r in db.CouponRedemptions.AsNoTracking()
            join o in db.Orders.AsNoTracking() on r.OrderId equals o.Id into og
            from order in og.DefaultIfEmpty()
            where r.CouponId == couponId
            orderby r.CreatedAt descending
            select new
            {
                r.Id,
                r.CouponId,
                r.CouponCode,
                r.OrderId,
                OrderNumber = order != null ? "SM-" + order.Number : null,
                r.UserId,
                r.DiscountRial,
                r.ShippingDiscountRial,
                r.OrderSubtotalRial,
                r.Status,
                r.CreatedAt,
                r.ReleasedAt,
            }).Take(200).ToArrayAsync(ct);

        return rows.Select(x => new CouponRedemptionItem(
            x.Id, x.CouponId, x.CouponCode, x.OrderId, x.OrderNumber, x.UserId,
            Money(x.DiscountRial), Money(x.ShippingDiscountRial), Money(x.OrderSubtotalRial),
            x.Status, x.CreatedAt, x.ReleasedAt)).ToArray();
    }

    public async Task<CouponValidateResponse> ValidateForCustomerAsync(
        CartIdentity identity, CouponValidateInput input, CancellationToken ct)
    {
        var locale = input.Locale is "en" ? "en" : "fa";
        var code = CouponEvaluator.NormalizeCode(input.Code);
        if (string.IsNullOrEmpty(code))
            return new(false, "coupon_empty", "لطفاً کد تخفیف را وارد کنید.", "Please enter a discount code.", null, null, null);

        var coupon = await db.Coupons.AsNoTracking().SingleOrDefaultAsync(x => x.Code == code, ct);
        if (coupon is null)
            return new(false, "coupon_not_found", "کد تخفیف واردشده معتبر نیست.", "The discount code is not valid.", null, null, null);

        // Build cart lines from either explicit lines or server cart
        CartLineInput[] rawLines;
        if (input.Lines is { Length: > 0 })
        {
            rawLines = input.Lines
                .Where(l => !string.IsNullOrWhiteSpace(l.VariantId) && l.Quantity > 0)
                .Select(l => new CartLineInput(l.VariantId.Trim(), l.Quantity))
                .ToArray();
        }
        else if (identity.OwnerId is not null || identity.GuestToken is not null)
        {
            var cart = await carts.ReadContentsAsync(identity, ct);
            rawLines = cart.Lines;
        }
        else
        {
            rawLines = [];
        }

        if (rawLines.Length == 0)
            return new(false, "coupon_no_eligible_items", "سبد خرید شما خالی است.", "Your cart is empty.", null, "0", "0");

        var variants = await catalog.ReadCheckoutVariantsAsync(locale, rawLines.Select(l => l.VariantId).Distinct(StringComparer.OrdinalIgnoreCase).ToArray(), ct);
        var lines = rawLines
            .Where(l => variants.ContainsKey(l.VariantId))
            .Select(l =>
            {
                var v = variants[l.VariantId].Variant;
                return new CouponLineContext(
                    v.Id, v.ProductId, v.CategoryId, v.BrandId, v.BrandName,
                    l.Quantity, v.PriceRial, checked(v.PriceRial * l.Quantity),
                    v.CompareAtPriceRial is { } cap && cap > v.PriceRial);
            }).ToArray();

        var shippingRial = ParseOptionalRial(input.ShippingRial) ?? 0L;
        var subtotal = lines.Aggregate(0L, (sum, l) => checked(sum + l.LineTotalRial));
        var eval = await EvaluateAgainstDbAsync(coupon, identity.OwnerId, input.PurchaseMethodKind, shippingRial, lines, ct);

        if (!eval.Valid)
            return new(false, eval.ReasonCode, eval.MessageFa, eval.MessageEn, null, Money(subtotal), Money(subtotal));

        var applied = new CouponAppliedSummary(
            coupon.Id,
            coupon.Code,
            coupon.Title,
            coupon.DiscountType,
            coupon.DiscountPercent,
            Money(eval.DiscountRial),
            Money(eval.ShippingDiscountRial),
            Money(eval.EligibleSubtotalRial),
            eval.EligibleQuantity,
            coupon.DiscountType == "free_shipping");

        var estimated = Math.Max(0L, subtotal + shippingRial - eval.DiscountRial);
        return new(true, null, eval.MessageFa, eval.MessageEn, applied, Money(subtotal), Money(estimated));
    }

    internal async Task<(Coupon Coupon, CouponEvaluationResult Result)> EvaluateForQuoteAsync(
        string? rawCode, string? ownerId, string? purchaseMethodKind, long shippingRial,
        CouponLineContext[] lines, CancellationToken ct)
    {
        var code = CouponEvaluator.NormalizeCode(rawCode);
        if (string.IsNullOrEmpty(code))
            throw new BusinessException("coupon_empty", "کد تخفیف وارد نشده است.");

        var coupon = await db.Coupons.AsNoTracking().SingleOrDefaultAsync(x => x.Code == code, ct)
            ?? throw new BusinessException("coupon_not_found", "کد تخفیف واردشده معتبر نیست.");

        var result = await EvaluateAgainstDbAsync(coupon, ownerId, purchaseMethodKind, shippingRial, lines, ct);
        if (!result.Valid)
            throw new BusinessException(result.ReasonCode ?? "coupon_invalid", result.MessageFa);

        return (coupon, result);
    }

    internal async Task ReserveForOrderAsync(
        string couponId, string couponCode, string orderId, string ownerId,
        long discountRial, long shippingDiscountRial, long orderSubtotalRial, CancellationToken ct)
    {
        var coupon = await db.Coupons.SingleOrDefaultAsync(x => x.Id == couponId, ct)
            ?? throw new BusinessException("coupon_not_found", "کد تخفیف دیگر موجود نیست.");

        var activeUses = await db.CouponRedemptions.CountAsync(r => r.CouponId == coupon.Id && r.Status != "Released", ct);
        if (coupon.MaxTotalUses is { } maxTotal && activeUses >= maxTotal)
            throw new BusinessException("coupon_usage_limit_reached", "ظرفیت استفاده از این کد تخفیف تکمیل شده است.");

        if (coupon.MaxUsesPerUser is { } maxPerUser)
        {
            var userUses = await db.CouponRedemptions.CountAsync(r => r.CouponId == coupon.Id && r.UserId == ownerId && r.Status != "Released", ct);
            if (userUses >= maxPerUser)
                throw new BusinessException("coupon_user_limit_reached", "سقف مجاز استفاده از این کد تخفیف برای حساب شما تکمیل شده است.");
        }

        db.CouponRedemptions.Add(new CouponRedemption
        {
            Id = Guid.NewGuid().ToString("N"),
            CouponId = coupon.Id,
            CouponCode = couponCode,
            OrderId = orderId,
            UserId = ownerId,
            DiscountRial = discountRial,
            ShippingDiscountRial = shippingDiscountRial,
            OrderSubtotalRial = orderSubtotalRial,
            Status = "Reserved",
            CreatedAt = clock.GetUtcNow(),
        });
        coupon.CurrentUses = activeUses + 1;
    }

    internal async Task ReleaseForOrderAsync(string orderId, CancellationToken ct)
    {
        var redemption = await db.CouponRedemptions.SingleOrDefaultAsync(r => r.OrderId == orderId && r.Status != "Released", ct);
        if (redemption is null) return;
        redemption.Status = "Released";
        redemption.ReleasedAt = clock.GetUtcNow();
        var coupon = await db.Coupons.SingleOrDefaultAsync(c => c.Id == redemption.CouponId, ct);
        if (coupon is not null && coupon.CurrentUses > 0)
            coupon.CurrentUses -= 1;
    }

    private async Task<CouponEvaluationResult> EvaluateAgainstDbAsync(
        Coupon coupon, string? userId, string? purchaseMethodKind, long shippingRial,
        CouponLineContext[] lines, CancellationToken ct)
    {
        var activeUses = await db.CouponRedemptions.AsNoTracking()
            .CountAsync(r => r.CouponId == coupon.Id && r.Status != "Released", ct);

        var userUses = 0;
        var priorOrders = 0;
        string? canonicalPhone = null;

        if (!string.IsNullOrWhiteSpace(userId))
        {
            userUses = await db.CouponRedemptions.AsNoTracking()
                .CountAsync(r => r.CouponId == coupon.Id && r.UserId == userId && r.Status != "Released", ct);

            priorOrders = await db.Orders.AsNoTracking()
                .CountAsync(o => o.OwnerId == userId && o.State != OrderState.Cancelled && o.State != OrderState.Expired, ct);

            if (coupon.UserScope == "specific_users" && phoneReader is not null)
                canonicalPhone = await phoneReader.ReadCanonicalPhoneAsync(userId, ct);
        }

        var ctx = new CouponEvaluationContext(
            userId,
            canonicalPhone,
            priorOrders,
            userUses,
            activeUses,
            purchaseMethodKind,
            shippingRial,
            lines,
            clock.GetUtcNow());

        return CouponEvaluator.Evaluate(coupon, ctx);
    }

    private static void ApplyInput(Coupon entity, CouponUpsertInput input, string actorId, DateTimeOffset now)
    {
        var code = CouponEvaluator.NormalizeCode(input.Code);
        if (code.Length is < 2 or > 64)
            throw new BusinessException("invalid_coupon", "کد تخفیف باید بین ۲ تا ۶۴ کاراکتر باشد.");
        var title = (input.Title ?? "").Trim();
        if (title.Length is < 2 or > 200)
            throw new BusinessException("invalid_coupon", "عنوان کد تخفیف باید بین ۲ تا ۲۰۰ کاراکتر باشد.");
        if (!ValidDiscountTypes.Contains(input.DiscountType, StringComparer.Ordinal))
            throw new BusinessException("invalid_coupon", "نوع تخفیف نامعتبر است.");
        if (!ValidProductScopes.Contains(input.ProductScope, StringComparer.Ordinal))
            throw new BusinessException("invalid_coupon", "محدودهٔ کالا نامعتبر است.");
        if (!ValidUserScopes.Contains(input.UserScope, StringComparer.Ordinal))
            throw new BusinessException("invalid_coupon", "محدودهٔ کاربران نامعتبر است.");

        long? discountAmount = ParseOptionalRial(input.DiscountAmountRial);
        long? maxDiscount = ParseOptionalRial(input.MaxDiscountRial);
        long? minOrder = ParseOptionalRial(input.MinOrderRial);
        long? maxOrder = ParseOptionalRial(input.MaxOrderRial);

        if (input.DiscountType == "percentage")
        {
            if (input.DiscountPercent is null or < 1 or > 100)
                throw new BusinessException("invalid_coupon", "درصد تخفیف باید بین ۱ تا ۱۰۰ باشد.");
            discountAmount = null;
        }
        else if (input.DiscountType is "fixed_cart" or "fixed_item")
        {
            if (discountAmount is null or <= 0)
                throw new BusinessException("invalid_coupon", "مبلغ تخفیف باید بزرگ‌تر از صفر باشد.");
        }
        else if (input.DiscountType == "free_shipping")
        {
            discountAmount = null;
        }

        if (minOrder is not null && maxOrder is not null && maxOrder < minOrder)
            throw new BusinessException("invalid_coupon", "حداکثر مبلغ سبد نمی‌تواند کمتر از حداقل مبلغ باشد.");
        if (input.StartsAt is not null && input.EndsAt is not null && input.EndsAt <= input.StartsAt)
            throw new BusinessException("invalid_coupon", "تاریخ پایان باید بعد از تاریخ شروع باشد.");
        if ((input.DailyStartMinute is null) != (input.DailyEndMinute is null))
            throw new BusinessException("invalid_coupon", "برای محدودیت ساعتی، هر دو ساعت شروع و پایان را مشخص کنید.");
        if (input.DailyStartMinute is < 0 or > 1439 || input.DailyEndMinute is < 0 or > 1439)
            throw new BusinessException("invalid_coupon", "ساعت مجاز روزانه باید بین 00:00 تا 23:59 باشد.");
        if (input.MaxTotalUses is <= 0 || input.MaxUsesPerUser is <= 0 || input.MinQuantity is <= 0)
            throw new BusinessException("invalid_coupon", "مقادیر سقف مصرف و حداقل تعداد باید بزرگ‌تر از صفر باشند.");

        entity.Code = code;
        entity.Title = title;
        entity.Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        entity.IsActive = input.IsActive;
        entity.DiscountType = input.DiscountType;
        entity.DiscountPercent = input.DiscountType == "percentage" ? input.DiscountPercent : null;
        entity.DiscountAmountRial = discountAmount;
        entity.MaxDiscountRial = maxDiscount is > 0 ? maxDiscount : null;
        entity.MinOrderRial = minOrder is > 0 ? minOrder : null;
        entity.MaxOrderRial = maxOrder is > 0 ? maxOrder : null;
        entity.MinQuantity = input.MinQuantity;
        entity.FirstOrderOnly = input.FirstOrderOnly;
        entity.ExcludeDiscountedItems = input.ExcludeDiscountedItems;
        entity.AllowedPurchaseKindsJson = SerializeCleanArray(input.AllowedPurchaseKinds);
        entity.ProductScope = input.ProductScope;
        entity.IncludedProductIdsJson = SerializeCleanArray(input.IncludedProductIds);
        entity.ExcludedProductIdsJson = SerializeCleanArray(input.ExcludedProductIds);
        entity.IncludedCategoryIdsJson = SerializeCleanArray(input.IncludedCategoryIds);
        entity.ExcludedCategoryIdsJson = SerializeCleanArray(input.ExcludedCategoryIds);
        entity.IncludedBrandsJson = SerializeCleanArray(input.IncludedBrands);
        entity.IncludedVariantIdsJson = SerializeCleanArray(input.IncludedVariantIds);
        entity.UserScope = input.UserScope;
        entity.AllowedUserIdsJson = SerializeCleanArray(input.AllowedUserIds);
        entity.AllowedPhonesJson = SerializeCleanArray(input.AllowedPhones?.Select(NormalizeIranPhone));
        entity.StartsAt = input.StartsAt;
        entity.EndsAt = input.EndsAt;
        entity.AllowedDaysOfWeekJson = SerializeCleanIntArray(input.AllowedDaysOfWeek);
        entity.DailyStartMinute = input.DailyStartMinute;
        entity.DailyEndMinute = input.DailyEndMinute;
        entity.MaxTotalUses = input.MaxTotalUses;
        entity.MaxUsesPerUser = input.MaxUsesPerUser;
        entity.UpdatedAt = now;
        entity.UpdatedBy = actorId;
    }

    private static string NormalizeIranPhone(string raw)
    {
        var digits = new string(raw.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("09", StringComparison.Ordinal) && digits.Length == 11)
            return "+98" + digits[1..];
        if (digits.StartsWith("989", StringComparison.Ordinal) && digits.Length == 12)
            return "+" + digits;
        if (digits.StartsWith("9", StringComparison.Ordinal) && digits.Length == 10)
            return "+98" + digits;
        return raw.Trim();
    }

    private static string? SerializeCleanArray(IEnumerable<string>? values)
    {
        var clean = (values ?? [])
            .Select(x => (x ?? "").Trim())
            .Where(x => x.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        return clean.Length == 0 ? null : JsonSerializer.Serialize(clean);
    }

    private static string? SerializeCleanIntArray(int[]? values)
    {
        var clean = (values ?? [])
            .Where(d => d is >= 0 and <= 6)
            .Distinct()
            .Order()
            .ToArray();
        return clean.Length == 0 ? null : JsonSerializer.Serialize(clean);
    }

    private static long? ParseOptionalRial(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        if (!long.TryParse(raw.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out var parsed) || parsed < 0)
            throw new BusinessException("invalid_coupon", "مبلغ ریالی نامعتبر است.");
        return parsed;
    }

    private static string Money(long value) => value.ToString(CultureInfo.InvariantCulture);

    private static CouponAdminItem ToAdminDto(Coupon c, DateTimeOffset now, long totalDiscountGivenRial) =>
        new(
            c.Id,
            c.Code,
            c.Title,
            c.Description,
            c.IsActive,
            CouponEvaluator.ComputeStatus(c, now),
            c.DiscountType,
            c.DiscountPercent,
            c.DiscountAmountRial is { } da ? Money(da) : null,
            c.MaxDiscountRial is { } md ? Money(md) : null,
            c.MinOrderRial is { } min ? Money(min) : null,
            c.MaxOrderRial is { } max ? Money(max) : null,
            c.MinQuantity,
            c.FirstOrderOnly,
            c.ExcludeDiscountedItems,
            CouponEvaluator.ParseStringArray(c.AllowedPurchaseKindsJson),
            c.ProductScope,
            CouponEvaluator.ParseStringArray(c.IncludedProductIdsJson),
            CouponEvaluator.ParseStringArray(c.ExcludedProductIdsJson),
            CouponEvaluator.ParseStringArray(c.IncludedCategoryIdsJson),
            CouponEvaluator.ParseStringArray(c.ExcludedCategoryIdsJson),
            CouponEvaluator.ParseStringArray(c.IncludedBrandsJson),
            CouponEvaluator.ParseStringArray(c.IncludedVariantIdsJson),
            c.UserScope,
            CouponEvaluator.ParseStringArray(c.AllowedUserIdsJson),
            CouponEvaluator.ParseStringArray(c.AllowedPhonesJson),
            c.StartsAt,
            c.EndsAt,
            CouponEvaluator.ParseIntArray(c.AllowedDaysOfWeekJson),
            c.DailyStartMinute,
            c.DailyEndMinute,
            c.MaxTotalUses,
            c.MaxUsesPerUser,
            c.CurrentUses,
            Money(totalDiscountGivenRial),
            c.CreatedAt,
            c.UpdatedAt,
            Convert.ToBase64String(c.Version));
}
