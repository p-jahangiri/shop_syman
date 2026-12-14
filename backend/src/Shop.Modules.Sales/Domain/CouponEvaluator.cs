using System.Globalization;
using System.Text.Json;

namespace Shop.Modules.Sales;

public sealed record CouponLineContext(
    string VariantId,
    string ProductId,
    string CategoryId,
    string? BrandId,
    string? BrandName,
    int Quantity,
    long UnitPriceRial,
    long LineTotalRial,
    bool HasCompareAtDiscount);

public sealed record CouponEvaluationContext(
    string? UserId,
    string? CanonicalPhone,
    int UserPriorOrdersCount,
    int UserCouponUsesCount,
    int ActiveCouponUsesCount,
    string? PurchaseMethodKind,
    long ShippingRial,
    CouponLineContext[] Lines,
    DateTimeOffset NowUtc);

public sealed record CouponEvaluationResult(
    bool Valid,
    string? ReasonCode,
    string MessageFa,
    string MessageEn,
    long DiscountRial,
    long ShippingDiscountRial,
    long EligibleSubtotalRial,
    int EligibleQuantity,
    string[] EligibleVariantIds);

public static class CouponEvaluator
{
    private static readonly TimeSpan TehranOffset = new(3, 30, 0);

    public static string NormalizeCode(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        return raw.Trim().Replace("\u200c", "").Replace(" ", "").ToUpperInvariant();
    }

    public static string[] ParseStringArray(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<string[]>(json) ?? []; }
        catch { return []; }
    }

    public static int[] ParseIntArray(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<int[]>(json) ?? []; }
        catch { return []; }
    }

    public static string ComputeStatus(Coupon coupon, DateTimeOffset nowUtc)
    {
        if (!coupon.IsActive) return "disabled";
        if (coupon.MaxTotalUses is { } max && coupon.CurrentUses >= max) return "exhausted";
        if (coupon.StartsAt is { } start && nowUtc < start) return "scheduled";
        if (coupon.EndsAt is { } end && nowUtc > end) return "expired";
        return "active";
    }

    public static CouponEvaluationResult Evaluate(Coupon coupon, CouponEvaluationContext ctx)
    {
        if (!coupon.IsActive)
            return Fail("coupon_inactive", "این کد تخفیف در حال حاضر غیرفعال است.", "This discount code is currently inactive.");

        if (coupon.StartsAt is { } startsAt && ctx.NowUtc < startsAt)
            return Fail("coupon_not_started", "زمان استفاده از این کد تخفیف هنوز شروع نشده است.", "This discount code is not active yet.");

        if (coupon.EndsAt is { } endsAt && ctx.NowUtc > endsAt)
            return Fail("coupon_expired", "مهلت استفاده از این کد تخفیف به پایان رسیده است.", "This discount code has expired.");

        // Tehran local time (UTC+3:30) for day-of-week and daily happy-hour windows
        var tehranNow = ctx.NowUtc.ToOffset(TehranOffset);
        var allowedDays = ParseIntArray(coupon.AllowedDaysOfWeekJson);
        if (allowedDays.Length > 0 && !allowedDays.Contains((int)tehranNow.DayOfWeek))
            return Fail("coupon_outside_schedule_day", "این کد تخفیف در روز جاری هفته قابل استفاده نیست.", "This discount code is not valid on this day of the week.");

        if (coupon.DailyStartMinute is { } startMin && coupon.DailyEndMinute is { } endMin)
        {
            var currentMin = tehranNow.Hour * 60 + tehranNow.Minute;
            var inside = startMin <= endMin
                ? currentMin >= startMin && currentMin <= endMin
                : currentMin >= startMin || currentMin <= endMin; // supports overnight windows like 22:00-02:00
            if (!inside)
            {
                var windowText = $"{FormatMinute(startMin)} تا {FormatMinute(endMin)}";
                var windowEn = $"{FormatMinute(startMin)}–{FormatMinute(endMin)} (Tehran)";
                return Fail(
                    "coupon_outside_schedule_hours",
                    $"این کد تخفیف فقط در بازهٔ ساعتی {windowText} (به وقت تهران) قابل استفاده است.",
                    $"This discount code is only valid between {windowEn}.");
            }
        }

        if (coupon.MaxTotalUses is { } maxTotal && ctx.ActiveCouponUsesCount >= maxTotal)
            return Fail("coupon_usage_limit_reached", "ظرفیت استفاده از این کد تخفیف تکمیل شده است.", "This discount code has reached its maximum usage limit.");

        // Audience / User eligibility
        var needsAuth = coupon.UserScope != "all" || coupon.FirstOrderOnly || coupon.MaxUsesPerUser is not null;
        if (needsAuth && string.IsNullOrWhiteSpace(ctx.UserId))
            return Fail("coupon_login_required", "برای استفاده از این کد تخفیف ابتدا وارد حساب کاربری خود شوید.", "Please sign in to use this discount code.");

        if (coupon.MaxUsesPerUser is { } maxPerUser && ctx.UserCouponUsesCount >= maxPerUser)
            return Fail("coupon_user_limit_reached", "شما قبلاً به سقف مجاز از این کد تخفیف استفاده کرده‌اید.", "You have already reached the usage limit for this code.");

        if (coupon.UserScope == "specific_users")
        {
            var allowedUsers = ParseStringArray(coupon.AllowedUserIdsJson);
            var allowedPhones = ParseStringArray(coupon.AllowedPhonesJson);
            var userMatch = !string.IsNullOrWhiteSpace(ctx.UserId) && allowedUsers.Contains(ctx.UserId, StringComparer.OrdinalIgnoreCase);
            var phoneMatch = !string.IsNullOrWhiteSpace(ctx.CanonicalPhone) && allowedPhones.Contains(ctx.CanonicalPhone, StringComparer.OrdinalIgnoreCase);
            if (!userMatch && !phoneMatch)
                return Fail("coupon_user_not_eligible", "این کد تخفیف برای حساب کاربری شما تعریف نشده است.", "This discount code is not eligible for your account.");
        }
        else if (coupon.UserScope == "new_customers" && ctx.UserPriorOrdersCount > 0)
        {
            return Fail("coupon_first_order_only", "این کد تخفیف مخصوص مشتریان جدید (خرید اول) است.", "This discount code is only for new customers (first order).");
        }
        else if (coupon.UserScope == "returning_customers" && ctx.UserPriorOrdersCount == 0)
        {
            return Fail("coupon_returning_only", "این کد تخفیف مخصوص مشتریان دارای سابقهٔ خرید قبلی است.", "This discount code is only for returning customers.");
        }

        if (coupon.FirstOrderOnly && ctx.UserPriorOrdersCount > 0)
            return Fail("coupon_first_order_only", "این کد تخفیف فقط برای اولین سفارش شما قابل استفاده است.", "This discount code is valid for your first order only.");

        // Purchase method filter
        var allowedKinds = ParseStringArray(coupon.AllowedPurchaseKindsJson);
        if (allowedKinds.Length > 0 && !string.IsNullOrWhiteSpace(ctx.PurchaseMethodKind)
            && !allowedKinds.Contains(ctx.PurchaseMethodKind, StringComparer.OrdinalIgnoreCase))
        {
            return Fail("coupon_purchase_method_not_allowed", "این کد تخفیف برای روش خرید انتخاب‌شده قابل اعمال نیست.", "This discount code cannot be used with the selected purchase method.");
        }

        if (ctx.Lines.Length == 0)
            return Fail("coupon_no_eligible_items", "سبد خرید شما خالی است.", "Your cart is empty.");

        // Product / Category / Brand / Variant targeting + Exclusions
        var includedProducts = ParseStringArray(coupon.IncludedProductIdsJson);
        var excludedProducts = ParseStringArray(coupon.ExcludedProductIdsJson);
        var includedCategories = ParseStringArray(coupon.IncludedCategoryIdsJson);
        var excludedCategories = ParseStringArray(coupon.ExcludedCategoryIdsJson);
        var includedBrands = ParseStringArray(coupon.IncludedBrandsJson);
        var includedVariants = ParseStringArray(coupon.IncludedVariantIdsJson);

        var eligibleLines = ctx.Lines.Where(line =>
        {
            if (coupon.ExcludeDiscountedItems && line.HasCompareAtDiscount) return false;
            if (excludedProducts.Length > 0 && excludedProducts.Contains(line.ProductId, StringComparer.OrdinalIgnoreCase)) return false;
            if (excludedCategories.Length > 0 && excludedCategories.Contains(line.CategoryId, StringComparer.OrdinalIgnoreCase)) return false;

            return coupon.ProductScope switch
            {
                "products" => includedProducts.Contains(line.ProductId, StringComparer.OrdinalIgnoreCase),
                "categories" => includedCategories.Contains(line.CategoryId, StringComparer.OrdinalIgnoreCase),
                "brands" => (!string.IsNullOrWhiteSpace(line.BrandId) && includedBrands.Contains(line.BrandId, StringComparer.OrdinalIgnoreCase))
                            || (!string.IsNullOrWhiteSpace(line.BrandName) && includedBrands.Contains(line.BrandName, StringComparer.OrdinalIgnoreCase)),
                "variants" => includedVariants.Contains(line.VariantId, StringComparer.OrdinalIgnoreCase),
                _ => true
            };
        }).ToArray();

        if (eligibleLines.Length == 0)
            return Fail("coupon_no_eligible_items", "هیچ‌یک از کالاهای سبد خرید مشمول این کد تخفیف نیستند.", "None of the items in your cart are eligible for this discount code.");

        var eligibleSubtotal = eligibleLines.Aggregate(0L, (sum, l) => checked(sum + l.LineTotalRial));
        var eligibleQty = eligibleLines.Sum(l => l.Quantity);

        if (coupon.MinQuantity is { } minQty && eligibleQty < minQty)
            return Fail("coupon_min_quantity_not_met", $"حداقل تعداد کالای مشمول برای این کد {minQty} عدد است.", $"Minimum eligible quantity for this code is {minQty}.");

        if (coupon.MinOrderRial is { } minOrder && eligibleSubtotal < minOrder)
        {
            var minToman = (minOrder / 10).ToString("N0", CultureInfo.InvariantCulture);
            return Fail("coupon_min_order_not_met", $"حداقل مبلغ سفارش مشمول برای این کد {minToman} تومان است.", $"Minimum eligible order amount is {minToman} Toman.");
        }

        if (coupon.MaxOrderRial is { } maxOrder && eligibleSubtotal > maxOrder)
        {
            var maxToman = (maxOrder / 10).ToString("N0", CultureInfo.InvariantCulture);
            return Fail("coupon_max_order_exceeded", $"حداکثر مبلغ سفارش مجاز برای این کد {maxToman} تومان است.", $"Maximum eligible order amount is {maxToman} Toman.");
        }

        long discountRial = 0;
        long shippingDiscountRial = 0;

        switch (coupon.DiscountType)
        {
            case "percentage":
                var pct = Math.Clamp(coupon.DiscountPercent ?? 0, 0, 100);
                discountRial = (long)((decimal)eligibleSubtotal * pct / 100m);
                if (coupon.MaxDiscountRial is { } cap && cap > 0 && discountRial > cap)
                    discountRial = cap;
                if (discountRial > eligibleSubtotal) discountRial = eligibleSubtotal;
                break;

            case "fixed_cart":
                discountRial = Math.Min(coupon.DiscountAmountRial ?? 0, eligibleSubtotal);
                if (coupon.MaxDiscountRial is { } cartCap && cartCap > 0 && discountRial > cartCap)
                    discountRial = cartCap;
                break;

            case "fixed_item":
                var perItem = coupon.DiscountAmountRial ?? 0;
                discountRial = eligibleLines.Aggregate(0L, (sum, l) => checked(sum + Math.Min(checked(perItem * l.Quantity), l.LineTotalRial)));
                if (coupon.MaxDiscountRial is { } itemCap && itemCap > 0 && discountRial > itemCap)
                    discountRial = itemCap;
                if (discountRial > eligibleSubtotal) discountRial = eligibleSubtotal;
                break;

            case "free_shipping":
                shippingDiscountRial = Math.Max(0, ctx.ShippingRial);
                discountRial = shippingDiscountRial;
                break;
        }

        if (discountRial < 0) discountRial = 0;

        var successFa = coupon.DiscountType == "free_shipping"
            ? $"کد «{coupon.Code}» اعمال شد — ارسال رایگان!"
            : $"کد «{coupon.Code}» با موفقیت اعمال شد ({(discountRial / 10).ToString("N0", CultureInfo.InvariantCulture)} تومان تخفیف).";
        var successEn = coupon.DiscountType == "free_shipping"
            ? $"Code \"{coupon.Code}\" applied — Free shipping!"
            : $"Code \"{coupon.Code}\" applied ({(discountRial / 10).ToString("N0", CultureInfo.InvariantCulture)} Toman off).";

        return new(
            true,
            null,
            successFa,
            successEn,
            discountRial,
            shippingDiscountRial,
            eligibleSubtotal,
            eligibleQty,
            eligibleLines.Select(l => l.VariantId).ToArray());
    }

    private static string FormatMinute(int minute) => $"{minute / 60:00}:{minute % 60:00}";

    private static CouponEvaluationResult Fail(string code, string fa, string en) =>
        new(false, code, fa, en, 0, 0, 0, 0, []);
}
