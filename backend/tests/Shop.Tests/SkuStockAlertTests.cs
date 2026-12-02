using Microsoft.EntityFrameworkCore;
using Shop.Modules.Notifications;
using Shop.SharedKernel;
using Xunit;

namespace Shop.Tests;

public sealed class SkuStockAlertTests
{
    private static NotificationsDbContext CreateOfflineContext() =>
        new(new DbContextOptionsBuilder<NotificationsDbContext>()
            .UseSqlServer("Server=unused;Database=NeverConnect;TrustServerCertificate=true")
            .Options);

    [Fact]
    public void ModelEnforcesUniqueActiveSubscriptionUniqueNotificationAndRowVersion()
    {
        using var db = CreateOfflineContext();

        var subEntity = db.Model.FindEntityType(typeof(SkuStockAlertSubscription));
        Assert.NotNull(subEntity);
        Assert.Equal("SkuStockAlerts", subEntity!.GetTableName());
        Assert.Equal("notifications", subEntity.GetSchema());

        var activeUniqueIdx = subEntity.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "UX_SkuStockAlerts_Owner_Variant_Active");
        Assert.NotNull(activeUniqueIdx);
        Assert.True(activeUniqueIdx!.IsUnique);
        Assert.Contains("active", activeUniqueIdx.GetFilter() ?? "", StringComparison.Ordinal);

        var versionProp = subEntity.FindProperty(nameof(SkuStockAlertSubscription.Version));
        Assert.NotNull(versionProp);
        Assert.True(versionProp!.IsConcurrencyToken);

        var notifEntity = db.Model.FindEntityType(typeof(SkuStockNotification));
        Assert.NotNull(notifEntity);
        Assert.Equal("SkuStockNotifications", notifEntity!.GetTableName());
        var subUniqueIdx = notifEntity.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "UX_SkuStockNotifications_Subscription");
        Assert.NotNull(subUniqueIdx);
        Assert.True(subUniqueIdx!.IsUnique);
    }

    [Fact]
    public async Task SubscribeRejectsPositiveFreeStockAndInvalidIdentifiersBeforeDbAccess()
    {
        await using var db = CreateOfflineContext();
        var service = new SkuStockAlertService(db);

        var inStockEx = await Assert.ThrowsAsync<BusinessException>(() =>
            service.SubscribeAsync("user-1", "var-100", freeAvailableQuantity: 1));
        Assert.Equal("sku_already_in_stock", inStockEx.Code);

        var badOwner = await Assert.ThrowsAsync<BusinessException>(() =>
            service.SubscribeAsync("   ", "var-100", freeAvailableQuantity: 0));
        Assert.Equal("invalid_owner", badOwner.Code);

        var badVariant = await Assert.ThrowsAsync<BusinessException>(() =>
            service.SubscribeAsync("user-1", "", freeAvailableQuantity: 0));
        Assert.Equal("invalid_variant", badVariant.Code);
    }

    [Fact]
    public async Task DispatchReturnsZeroWhenFreeStockIsZeroOrNegativeWithoutTouchingDb()
    {
        await using var db = CreateOfflineContext();
        var service = new SkuStockAlertService(db);

        var zero = await service.DispatchForAvailableSkuAsync(
            "var-300", "SKU-300", "گوشی", "Phone", freeAvailableQuantity: 0);
        Assert.Equal(0, zero.DispatchedCount);

        var negative = await service.DispatchForAvailableSkuAsync(
            "var-300", "SKU-300", "گوشی", "Phone", freeAvailableQuantity: -2);
        Assert.Equal(0, negative.DispatchedCount);
    }

    [Fact]
    public async Task AdminDemandCountsReturnEmptyForBlankVariantList()
    {
        await using var db = CreateOfflineContext();
        var service = new SkuStockAlertService(db);

        var empty = await service.GetAdminDemandCountsAsync([" ", ""]);
        Assert.Empty(empty);
    }
}
