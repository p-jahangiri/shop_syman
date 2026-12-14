using Microsoft.EntityFrameworkCore;

namespace Shop.Modules.Sales;

public sealed class Coupon
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Code { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public string DiscountType { get; set; } = "percentage"; // percentage | fixed_cart | fixed_item | free_shipping
    public int? DiscountPercent { get; set; }
    public long? DiscountAmountRial { get; set; }
    public long? MaxDiscountRial { get; set; }
    public long? MinOrderRial { get; set; }
    public long? MaxOrderRial { get; set; }
    public int? MinQuantity { get; set; }
    public bool FirstOrderOnly { get; set; }
    public bool ExcludeDiscountedItems { get; set; }
    public string? AllowedPurchaseKindsJson { get; set; }
    public string ProductScope { get; set; } = "all"; // all | products | categories | brands | variants
    public string? IncludedProductIdsJson { get; set; }
    public string? ExcludedProductIdsJson { get; set; }
    public string? IncludedCategoryIdsJson { get; set; }
    public string? ExcludedCategoryIdsJson { get; set; }
    public string? IncludedBrandsJson { get; set; }
    public string? IncludedVariantIdsJson { get; set; }
    public string UserScope { get; set; } = "all"; // all | specific_users | new_customers | returning_customers
    public string? AllowedUserIdsJson { get; set; }
    public string? AllowedPhonesJson { get; set; }
    public DateTimeOffset? StartsAt { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public string? AllowedDaysOfWeekJson { get; set; }
    public int? DailyStartMinute { get; set; }
    public int? DailyEndMinute { get; set; }
    public int? MaxTotalUses { get; set; }
    public int? MaxUsesPerUser { get; set; }
    public int CurrentUses { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
    public byte[] Version { get; set; } = [];
    public List<CouponRedemption> Redemptions { get; set; } = [];
}

public sealed class CouponRedemption
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string CouponId { get; set; } = "";
    public string CouponCode { get; set; } = "";
    public string OrderId { get; set; } = "";
    public string UserId { get; set; } = "";
    public long DiscountRial { get; set; }
    public long ShippingDiscountRial { get; set; }
    public long OrderSubtotalRial { get; set; }
    public string Status { get; set; } = "Reserved"; // Reserved | Redeemed | Released
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ReleasedAt { get; set; }
}

public sealed partial class SalesDbContext
{
    public DbSet<Coupon> Coupons => Set<Coupon>();
    public DbSet<CouponRedemption> CouponRedemptions => Set<CouponRedemption>();
}

internal static class CouponModel
{
    public static void Configure(ModelBuilder b)
    {
        b.Entity<Coupon>(e =>
        {
            e.ToTable("Coupons", t =>
            {
                t.HasCheckConstraint("CK_Coupon_DiscountType", "[DiscountType] IN ('percentage','fixed_cart','fixed_item','free_shipping')");
                t.HasCheckConstraint("CK_Coupon_ProductScope", "[ProductScope] IN ('all','products','categories','brands','variants')");
                t.HasCheckConstraint("CK_Coupon_UserScope", "[UserScope] IN ('all','specific_users','new_customers','returning_customers')");
                t.HasCheckConstraint("CK_Coupon_Percent", "[DiscountPercent] IS NULL OR [DiscountPercent] BETWEEN 1 AND 100");
                t.HasCheckConstraint("CK_Coupon_Amounts", "([DiscountAmountRial] IS NULL OR [DiscountAmountRial] >= 0) AND ([MaxDiscountRial] IS NULL OR [MaxDiscountRial] >= 0) AND ([MinOrderRial] IS NULL OR [MinOrderRial] >= 0) AND ([MaxOrderRial] IS NULL OR [MaxOrderRial] >= 0)");
                t.HasCheckConstraint("CK_Coupon_DailyMinutes", "([DailyStartMinute] IS NULL OR [DailyStartMinute] BETWEEN 0 AND 1439) AND ([DailyEndMinute] IS NULL OR [DailyEndMinute] BETWEEN 0 AND 1439)");
                t.HasCheckConstraint("CK_Coupon_Uses", "[CurrentUses] >= 0 AND ([MaxTotalUses] IS NULL OR [MaxTotalUses] >= 1) AND ([MaxUsesPerUser] IS NULL OR [MaxUsesPerUser] >= 1)");
            });
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32).IsUnicode(false);
            e.Property(x => x.Code).HasMaxLength(64);
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.DiscountType).HasMaxLength(24).IsUnicode(false);
            e.Property(x => x.ProductScope).HasMaxLength(24).IsUnicode(false);
            e.Property(x => x.UserScope).HasMaxLength(24).IsUnicode(false);
            e.Property(x => x.AllowedPurchaseKindsJson).HasMaxLength(200);
            e.Property(x => x.AllowedDaysOfWeekJson).HasMaxLength(64);
            e.Property(x => x.CreatedBy).HasMaxLength(64);
            e.Property(x => x.UpdatedBy).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => new { x.IsActive, x.StartsAt, x.EndsAt });
            e.HasMany(x => x.Redemptions).WithOne().HasForeignKey(x => x.CouponId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<CouponRedemption>(e =>
        {
            e.ToTable("CouponRedemptions", t =>
            {
                t.HasCheckConstraint("CK_CouponRedemption_Status", "[Status] IN ('Reserved','Redeemed','Released')");
                t.HasCheckConstraint("CK_CouponRedemption_Amounts", "[DiscountRial] >= 0 AND [ShippingDiscountRial] >= 0 AND [OrderSubtotalRial] >= 0");
            });
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32).IsUnicode(false);
            e.Property(x => x.CouponId).HasMaxLength(32).IsUnicode(false);
            e.Property(x => x.CouponCode).HasMaxLength(64);
            e.Property(x => x.OrderId).HasMaxLength(32);
            e.Property(x => x.UserId).HasMaxLength(64);
            e.Property(x => x.Status).HasMaxLength(24).IsUnicode(false);
            e.HasIndex(x => x.OrderId).IsUnique();
            e.HasIndex(x => new { x.CouponId, x.UserId, x.Status });
            e.HasIndex(x => x.CreatedAt);
            e.HasOne<SalesOrder>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
