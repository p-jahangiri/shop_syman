namespace Shop.Modules.Sales;

public sealed record CouponAppliedSummary(
    string Id,
    string Code,
    string Title,
    string DiscountType,
    int? DiscountPercent,
    string DiscountRial,
    string ShippingDiscountRial,
    string EligibleSubtotalRial,
    int EligibleQuantity,
    bool FreeShipping);

public sealed record CouponAdminItem(
    string Id,
    string Code,
    string Title,
    string? Description,
    bool IsActive,
    string Status,
    string DiscountType,
    int? DiscountPercent,
    string? DiscountAmountRial,
    string? MaxDiscountRial,
    string? MinOrderRial,
    string? MaxOrderRial,
    int? MinQuantity,
    bool FirstOrderOnly,
    bool ExcludeDiscountedItems,
    string[] AllowedPurchaseKinds,
    string ProductScope,
    string[] IncludedProductIds,
    string[] ExcludedProductIds,
    string[] IncludedCategoryIds,
    string[] ExcludedCategoryIds,
    string[] IncludedBrands,
    string[] IncludedVariantIds,
    string UserScope,
    string[] AllowedUserIds,
    string[] AllowedPhones,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt,
    int[] AllowedDaysOfWeek,
    int? DailyStartMinute,
    int? DailyEndMinute,
    int? MaxTotalUses,
    int? MaxUsesPerUser,
    int CurrentUses,
    string TotalDiscountGivenRial,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string Version);

public sealed record CouponAdminListResponse(
    CouponAdminItem[] Items,
    int TotalCount,
    int ActiveCount,
    int TotalRedemptions,
    string TotalDiscountGivenRial);

public sealed record CouponUpsertInput(
    string Code,
    string Title,
    string? Description,
    bool IsActive,
    string DiscountType,
    int? DiscountPercent,
    string? DiscountAmountRial,
    string? MaxDiscountRial,
    string? MinOrderRial,
    string? MaxOrderRial,
    int? MinQuantity,
    bool FirstOrderOnly,
    bool ExcludeDiscountedItems,
    string[]? AllowedPurchaseKinds,
    string ProductScope,
    string[]? IncludedProductIds,
    string[]? ExcludedProductIds,
    string[]? IncludedCategoryIds,
    string[]? ExcludedCategoryIds,
    string[]? IncludedBrands,
    string[]? IncludedVariantIds,
    string UserScope,
    string[]? AllowedUserIds,
    string[]? AllowedPhones,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt,
    int[]? AllowedDaysOfWeek,
    int? DailyStartMinute,
    int? DailyEndMinute,
    int? MaxTotalUses,
    int? MaxUsesPerUser);

public sealed record CouponRedemptionItem(
    string Id,
    string CouponId,
    string CouponCode,
    string OrderId,
    string? OrderNumber,
    string UserId,
    string DiscountRial,
    string ShippingDiscountRial,
    string OrderSubtotalRial,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ReleasedAt);

public sealed record CouponValidateInput(
    string Code,
    string? Locale = "fa",
    string? PurchaseMethodKind = null,
    string? ShippingRial = null,
    CouponValidateCartLine[]? Lines = null);

public sealed record CouponValidateCartLine(
    string VariantId,
    int Quantity);

public sealed record CouponValidateResponse(
    bool Valid,
    string? ReasonCode,
    string MessageFa,
    string MessageEn,
    CouponAppliedSummary? Applied,
    string? SubtotalRial,
    string? EstimatedTotalRial);
