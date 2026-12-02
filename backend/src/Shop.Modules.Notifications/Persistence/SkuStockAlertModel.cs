using Microsoft.EntityFrameworkCore;

namespace Shop.Modules.Notifications;

public sealed class SkuStockAlertSubscription
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string OwnerId { get; set; } = "";
    public string VariantId { get; set; } = "";
    public string State { get; set; } = "active";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? NotifiedAt { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
    public long? NotifiedStockMovementId { get; set; }
    public byte[] Version { get; set; } = [];
}

public sealed class SkuStockNotification
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public long Sequence { get; set; }
    public string OwnerId { get; set; } = "";
    public string VariantId { get; set; } = "";
    public string SubscriptionId { get; set; } = "";
    public string Sku { get; set; } = "";
    public string ProductNameFa { get; set; } = "";
    public string ProductNameEn { get; set; } = "";
    public int AvailableQuantity { get; set; }
    public DateTimeOffset At { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ReadAt { get; set; }
}

internal static class SkuStockAlertModel
{
    public static void Configure(ModelBuilder builder)
    {
        builder.Entity<SkuStockAlertSubscription>(entity =>
        {
            entity.ToTable("SkuStockAlerts", table =>
            {
                table.HasCheckConstraint(
                    "CK_SkuStockAlerts_State",
                    "[State] IN ('active','notified','cancelled')");
                table.HasCheckConstraint(
                    "CK_SkuStockAlerts_Time",
                    "DATEPART(TZOFFSET,[CreatedAt])=0 AND DATEPART(TZOFFSET,[UpdatedAt])=0 AND ([NotifiedAt] IS NULL OR DATEPART(TZOFFSET,[NotifiedAt])=0) AND ([CancelledAt] IS NULL OR DATEPART(TZOFFSET,[CancelledAt])=0)");
            });
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasMaxLength(32).IsUnicode(false);
            entity.Property(row => row.OwnerId).HasMaxLength(64);
            entity.Property(row => row.VariantId).HasMaxLength(64).IsUnicode(false);
            entity.Property(row => row.State).HasMaxLength(16).IsUnicode(false);
            entity.Property(row => row.Version).IsRowVersion();

            // At most one active alert per (OwnerId, VariantId).
            entity.HasIndex(row => new { row.OwnerId, row.VariantId })
                .HasDatabaseName("UX_SkuStockAlerts_Owner_Variant_Active")
                .IsUnique()
                .HasFilter("[State] = 'active'");

            entity.HasIndex(row => new { row.VariantId, row.State })
                .HasDatabaseName("IX_SkuStockAlerts_Variant_State");
        });

        builder.Entity<SkuStockNotification>(entity =>
        {
            entity.ToTable("SkuStockNotifications", table =>
            {
                table.HasCheckConstraint("CK_SkuStockNotifications_Qty", "[AvailableQuantity] > 0");
                table.HasCheckConstraint(
                    "CK_SkuStockNotifications_Time",
                    "DATEPART(TZOFFSET,[At])=0 AND ([ReadAt] IS NULL OR (DATEPART(TZOFFSET,[ReadAt])=0 AND [ReadAt]>=[At]))");
            });
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasMaxLength(32).IsUnicode(false);
            entity.Property(row => row.Sequence).UseIdentityColumn();
            entity.Property(row => row.OwnerId).HasMaxLength(64);
            entity.Property(row => row.VariantId).HasMaxLength(64).IsUnicode(false);
            entity.Property(row => row.SubscriptionId).HasMaxLength(32).IsUnicode(false);
            entity.Property(row => row.Sku).HasMaxLength(64);
            entity.Property(row => row.ProductNameFa).HasMaxLength(200);
            entity.Property(row => row.ProductNameEn).HasMaxLength(200);

            entity.HasIndex(row => row.Sequence).IsUnique();
            // Exactly one notification per subscription — prevents concurrent duplicates.
            entity.HasIndex(row => row.SubscriptionId)
                .HasDatabaseName("UX_SkuStockNotifications_Subscription")
                .IsUnique();
            entity.HasIndex(row => new { row.OwnerId, row.Sequence })
                .HasDatabaseName("IX_SkuStockNotifications_Owner_Seq");
        });
    }
}

public sealed partial class NotificationsDbContext
{
    public DbSet<SkuStockAlertSubscription> SkuStockAlerts => Set<SkuStockAlertSubscription>();
    public DbSet<SkuStockNotification> SkuStockNotifications => Set<SkuStockNotification>();
}
