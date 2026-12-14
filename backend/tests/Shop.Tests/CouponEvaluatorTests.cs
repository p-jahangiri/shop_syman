using System.Text.Json;
using Shop.Modules.Sales;
using Xunit;

namespace Shop.Tests;

public sealed class CouponEvaluatorTests
{
    private static readonly DateTimeOffset TehranNoonSunday = new(2026, 12, 13, 8, 30, 0, TimeSpan.Zero); // 12:00 Tehran, Sunday

    private static CouponLineContext Line(
        string variantId = "v1",
        string productId = "p1",
        string categoryId = "cat-phone",
        string brandId = "b-apple",
        string brandName = "Apple",
        int qty = 1,
        long unitRial = 10_000_000L,
        bool discounted = false) =>
        new(variantId, productId, categoryId, brandId, brandName, qty, unitRial, unitRial * qty, discounted);

    private static CouponEvaluationContext Ctx(
        CouponLineContext[]? lines = null,
        string? userId = "u1",
        string? phone = "+989120000001",
        int priorOrders = 0,
        int userUses = 0,
        int activeUses = 0,
        string? methodKind = "cash",
        long shippingRial = 500_000L,
        DateTimeOffset? now = null) =>
        new(userId, phone, priorOrders, userUses, activeUses, methodKind, shippingRial, lines ?? [Line()], now ?? TehranNoonSunday);

    [Fact]
    public void Percentage_coupon_respects_max_discount_cap()
    {
        var coupon = new Coupon
        {
            Code = "OFF20",
            Title = "20% capped",
            DiscountType = "percentage",
            DiscountPercent = 20,
            MaxDiscountRial = 1_500_000L,
        };
        var res = CouponEvaluator.Evaluate(coupon, Ctx([Line(unitRial: 10_000_000L)]));
        Assert.True(res.Valid);
        Assert.Equal(1_500_000L, res.DiscountRial);
    }

    [Fact]
    public void Fixed_item_coupon_applies_per_unit_only_on_targeted_products_and_respects_exclusions()
    {
        var coupon = new Coupon
        {
            Code = "CAT500",
            Title = "Phones except excluded",
            DiscountType = "fixed_item",
            DiscountAmountRial = 500_000L,
            ProductScope = "categories",
            IncludedCategoryIdsJson = JsonSerializer.Serialize(new[] { "cat-phone" }),
            ExcludedProductIdsJson = JsonSerializer.Serialize(new[] { "p-excluded" }),
        };
        var lines = new[]
        {
            Line(variantId: "v1", productId: "p-ok", categoryId: "cat-phone", qty: 2, unitRial: 10_000_000L),
            Line(variantId: "v2", productId: "p-excluded", categoryId: "cat-phone", qty: 1, unitRial: 10_000_000L),
            Line(variantId: "v3", productId: "p-laptop", categoryId: "cat-laptop", qty: 1, unitRial: 20_000_000L),
        };
        var res = CouponEvaluator.Evaluate(coupon, Ctx(lines));
        Assert.True(res.Valid);
        Assert.Equal(1_000_000L, res.DiscountRial); // 2 * 500,000 only on p-ok
        Assert.Equal(2, res.EligibleQuantity);
        Assert.Single(res.EligibleVariantIds, "v1");
    }

    [Fact]
    public void Free_shipping_zeros_shipping_fee()
    {
        var coupon = new Coupon
        {
            Code = "FREESHIP",
            Title = "Free Shipping",
            DiscountType = "free_shipping",
        };
        var res = CouponEvaluator.Evaluate(coupon, Ctx(shippingRial: 650_000L));
        Assert.True(res.Valid);
        Assert.Equal(650_000L, res.ShippingDiscountRial);
        Assert.Equal(650_000L, res.DiscountRial);
    }

    [Fact]
    public void Happy_hour_and_day_of_week_rules_use_tehran_time_and_support_overnight_windows()
    {
        var coupon = new Coupon
        {
            Code = "NIGHT10",
            Title = "Overnight Happy Hour",
            DiscountType = "percentage",
            DiscountPercent = 10,
            AllowedDaysOfWeekJson = JsonSerializer.Serialize(new[] { (int)DayOfWeek.Sunday }),
            DailyStartMinute = 22 * 60, // 22:00 Tehran
            DailyEndMinute = 2 * 60,    // 02:00 Tehran
        };

        // 12:00 Tehran Sunday -> outside window
        var noonRes = CouponEvaluator.Evaluate(coupon, Ctx(now: TehranNoonSunday));
        Assert.False(noonRes.Valid);
        Assert.Equal("coupon_outside_schedule_hours", noonRes.ReasonCode);

        // 23:00 Tehran Sunday (19:30 UTC) -> inside overnight window
        var nightUtc = new DateTimeOffset(2026, 12, 13, 19, 30, 0, TimeSpan.Zero);
        var nightRes = CouponEvaluator.Evaluate(coupon, Ctx(now: nightUtc));
        Assert.True(nightRes.Valid);
        Assert.Equal(1_000_000L, nightRes.DiscountRial);

        // Monday 23:00 Tehran -> wrong day of week
        var mondayNightUtc = new DateTimeOffset(2026, 12, 14, 19, 30, 0, TimeSpan.Zero);
        var dayRes = CouponEvaluator.Evaluate(coupon, Ctx(now: mondayNightUtc));
        Assert.False(dayRes.Valid);
        Assert.Equal("coupon_outside_schedule_day", dayRes.ReasonCode);
    }

    [Fact]
    public void Specific_users_and_first_order_and_usage_limits_are_enforced()
    {
        var vip = new Coupon
        {
            Code = "VIPONLY",
            Title = "VIP Phone Match",
            DiscountType = "fixed_cart",
            DiscountAmountRial = 2_000_000L,
            UserScope = "specific_users",
            AllowedPhonesJson = JsonSerializer.Serialize(new[] { "+989120000099" }),
            FirstOrderOnly = true,
            MaxUsesPerUser = 1,
        };

        // Guest blocked
        var guest = CouponEvaluator.Evaluate(vip, Ctx(userId: null, phone: null));
        Assert.False(guest.Valid);
        Assert.Equal("coupon_login_required", guest.ReasonCode);

        // Wrong phone blocked
        var other = CouponEvaluator.Evaluate(vip, Ctx(userId: "u2", phone: "+989120000001"));
        Assert.False(other.Valid);
        Assert.Equal("coupon_user_not_eligible", other.ReasonCode);

        // Matching phone with prior order blocked by FirstOrderOnly
        var returningVip = CouponEvaluator.Evaluate(vip, Ctx(userId: "u2", phone: "+989120000099", priorOrders: 1));
        Assert.False(returningVip.Valid);
        Assert.Equal("coupon_first_order_only", returningVip.ReasonCode);

        // Matching phone, first order -> valid
        var ok = CouponEvaluator.Evaluate(vip, Ctx(userId: "u2", phone: "+989120000099", priorOrders: 0));
        Assert.True(ok.Valid);
        Assert.Equal(2_000_000L, ok.DiscountRial);
    }

    [Fact]
    public void Exclude_discounted_items_and_purchase_method_filter_work()
    {
        var coupon = new Coupon
        {
            Code = "CASHONLY",
            Title = "Cash non-discounted",
            DiscountType = "percentage",
            DiscountPercent = 15,
            ExcludeDiscountedItems = true,
            AllowedPurchaseKindsJson = JsonSerializer.Serialize(new[] { "cash" }),
        };

        var wrongMethod = CouponEvaluator.Evaluate(coupon, Ctx(methodKind: "cheque"));
        Assert.False(wrongMethod.Valid);
        Assert.Equal("coupon_purchase_method_not_allowed", wrongMethod.ReasonCode);

        var onlyDiscounted = CouponEvaluator.Evaluate(coupon, Ctx([Line(discounted: true)], methodKind: "cash"));
        Assert.False(onlyDiscounted.Valid);
        Assert.Equal("coupon_no_eligible_items", onlyDiscounted.ReasonCode);
    }
}
