using Microsoft.EntityFrameworkCore;
using Shop.SharedKernel;

namespace Shop.Modules.Notifications;

public sealed record SkuStockAlertStatusResponse(
    string VariantId,
    bool Subscribed,
    string? State,
    DateTimeOffset? SubscribedAt,
    DateTimeOffset? NotifiedAt);

public sealed record SkuStockAlertItemDto(
    string Id,
    string VariantId,
    string State,
    DateTimeOffset CreatedAt,
    DateTimeOffset? NotifiedAt);

public sealed record SkuStockNotificationDto(
    string Id,
    long Sequence,
    string VariantId,
    string Sku,
    string ProductNameFa,
    string ProductNameEn,
    int AvailableQuantity,
    DateTimeOffset At,
    DateTimeOffset? ReadAt);

public sealed record CustomerSkuAlertsResponse(
    IReadOnlyList<SkuStockAlertItemDto> Subscriptions,
    IReadOnlyList<SkuStockNotificationDto> Notifications);

public sealed record AdminSkuDemandCountDto(string VariantId, int ActiveSubscribers);

public sealed record SkuStockDispatchResult(string VariantId, int DispatchedCount);

public sealed class SkuStockAlertService(NotificationsDbContext db)
{
    private static string NormalizeOwner(string ownerId)
    {
        var trimmed = ownerId.Trim();
        if (string.IsNullOrEmpty(trimmed) || trimmed.Length > 64)
            throw new BusinessException("invalid_owner", "شناسه کاربر نامعتبر است.");
        return trimmed;
    }

    private static string NormalizeVariant(string variantId)
    {
        var trimmed = variantId.Trim();
        if (string.IsNullOrEmpty(trimmed) || trimmed.Length > 64)
            throw new BusinessException("invalid_variant", "شناسه تنوع کالا نامعتبر است.");
        return trimmed;
    }

    public async Task<SkuStockAlertStatusResponse> GetStatusAsync(
        string ownerId,
        string variantId,
        CancellationToken ct = default)
    {
        var owner = NormalizeOwner(ownerId);
        var variant = NormalizeVariant(variantId);

        var latest = await db.SkuStockAlerts
            .AsNoTracking()
            .Where(x => x.OwnerId == owner && x.VariantId == variant)
            .OrderByDescending(x => x.UpdatedAt)
            .FirstOrDefaultAsync(ct);

        if (latest is null)
            return new SkuStockAlertStatusResponse(variant, false, null, null, null);

        return new SkuStockAlertStatusResponse(
            variant,
            latest.State == "active",
            latest.State,
            latest.CreatedAt,
            latest.NotifiedAt);
    }

    public async Task<SkuStockAlertStatusResponse> SubscribeAsync(
        string ownerId,
        string variantId,
        int freeAvailableQuantity,
        CancellationToken ct = default)
    {
        var owner = NormalizeOwner(ownerId);
        var variant = NormalizeVariant(variantId);

        if (freeAvailableQuantity > 0)
            throw new BusinessException("sku_already_in_stock", "این تنوع هم‌اکنون موجود و قابل خرید است.");

        var existing = await db.SkuStockAlerts
            .FirstOrDefaultAsync(x => x.OwnerId == owner && x.VariantId == variant && x.State == "active", ct);

        if (existing is not null)
        {
            return new SkuStockAlertStatusResponse(variant, true, existing.State, existing.CreatedAt, existing.NotifiedAt);
        }

        var now = DateTimeOffset.UtcNow;
        var entity = new SkuStockAlertSubscription
        {
            Id = Guid.NewGuid().ToString("N"),
            OwnerId = owner,
            VariantId = variant,
            State = "active",
            CreatedAt = now,
            UpdatedAt = now,
        };

        db.SkuStockAlerts.Add(entity);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Concurrent duplicate subscribe hit UX_SkuStockAlerts_Owner_Variant_Active: return existing active row.
            db.Entry(entity).State = EntityState.Detached;
            var raced = await db.SkuStockAlerts
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.OwnerId == owner && x.VariantId == variant && x.State == "active", ct);
            if (raced is not null)
                return new SkuStockAlertStatusResponse(variant, true, raced.State, raced.CreatedAt, raced.NotifiedAt);
            throw;
        }

        return new SkuStockAlertStatusResponse(variant, true, entity.State, entity.CreatedAt, entity.NotifiedAt);
    }

    public async Task<SkuStockAlertStatusResponse> UnsubscribeAsync(
        string ownerId,
        string variantId,
        CancellationToken ct = default)
    {
        var owner = NormalizeOwner(ownerId);
        var variant = NormalizeVariant(variantId);

        var active = await db.SkuStockAlerts
            .Where(x => x.OwnerId == owner && x.VariantId == variant && x.State == "active")
            .ToListAsync(ct);

        if (active.Count == 0)
            return new SkuStockAlertStatusResponse(variant, false, "cancelled", null, null);

        var now = DateTimeOffset.UtcNow;
        foreach (var row in active)
        {
            row.State = "cancelled";
            row.CancelledAt = now;
            row.UpdatedAt = now;
        }

        await db.SaveChangesAsync(ct);
        return new SkuStockAlertStatusResponse(variant, false, "cancelled", active[0].CreatedAt, active[0].NotifiedAt);
    }

    public async Task<CustomerSkuAlertsResponse> ListMyAlertsAsync(string ownerId, CancellationToken ct = default)
    {
        var owner = NormalizeOwner(ownerId);

        var subs = await db.SkuStockAlerts
            .AsNoTracking()
            .Where(x => x.OwnerId == owner && (x.State == "active" || x.State == "notified"))
            .OrderByDescending(x => x.UpdatedAt)
            .Take(100)
            .Select(x => new SkuStockAlertItemDto(x.Id, x.VariantId, x.State, x.CreatedAt, x.NotifiedAt))
            .ToListAsync(ct);

        var notifs = await db.SkuStockNotifications
            .AsNoTracking()
            .Where(x => x.OwnerId == owner)
            .OrderByDescending(x => x.Sequence)
            .Take(50)
            .Select(x => new SkuStockNotificationDto(
                x.Id,
                x.Sequence,
                x.VariantId,
                x.Sku,
                x.ProductNameFa,
                x.ProductNameEn,
                x.AvailableQuantity,
                x.At,
                x.ReadAt))
            .ToListAsync(ct);

        return new CustomerSkuAlertsResponse(subs, notifs);
    }

    public async Task<bool> MarkNotificationReadAsync(string ownerId, string notificationId, CancellationToken ct = default)
    {
        var owner = NormalizeOwner(ownerId);
        var id = notificationId.Trim();
        if (string.IsNullOrEmpty(id) || id.Length > 32)
            return false;

        var row = await db.SkuStockNotifications
            .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == owner, ct);
        if (row is null)
            return false;

        if (row.ReadAt is null)
        {
            row.ReadAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
        }

        return true;
    }

    /// <summary>
    /// Emits at most one back-in-stock notification per active subscription when confirmed free stock is positive.
    /// Does NOT reserve stock. Concurrency-safe via optimistic rowversion + unique SubscriptionId index.
    /// </summary>
    public async Task<SkuStockDispatchResult> DispatchForAvailableSkuAsync(
        string variantId,
        string sku,
        string productNameFa,
        string productNameEn,
        int freeAvailableQuantity,
        long? stockMovementId = null,
        CancellationToken ct = default)
    {
        var variant = NormalizeVariant(variantId);
        if (freeAvailableQuantity <= 0)
            return new SkuStockDispatchResult(variant, 0);

        var activeSubs = await db.SkuStockAlerts
            .Where(x => x.VariantId == variant && x.State == "active")
            .OrderBy(x => x.CreatedAt)
            .Take(500)
            .ToListAsync(ct);

        if (activeSubs.Count == 0)
            return new SkuStockDispatchResult(variant, 0);

        var safeSku = (sku ?? "").Trim();
        if (safeSku.Length > 64) safeSku = safeSku[..64];
        var safeFa = (productNameFa ?? "").Trim();
        if (safeFa.Length > 200) safeFa = safeFa[..200];
        var safeEn = (productNameEn ?? "").Trim();
        if (safeEn.Length > 200) safeEn = safeEn[..200];

        var dispatched = 0;
        var now = DateTimeOffset.UtcNow;

        foreach (var sub in activeSubs)
        {
            sub.State = "notified";
            sub.NotifiedAt = now;
            sub.UpdatedAt = now;
            sub.NotifiedStockMovementId = stockMovementId;

            var notification = new SkuStockNotification
            {
                Id = Guid.NewGuid().ToString("N"),
                OwnerId = sub.OwnerId,
                VariantId = variant,
                SubscriptionId = sub.Id,
                Sku = safeSku,
                ProductNameFa = safeFa,
                ProductNameEn = safeEn,
                AvailableQuantity = freeAvailableQuantity,
                At = now,
            };

            db.SkuStockNotifications.Add(notification);

            try
            {
                await db.SaveChangesAsync(ct);
                dispatched++;
            }
            catch (DbUpdateConcurrencyException)
            {
                // Another worker already notified or user cancelled concurrently.
                db.Entry(sub).State = EntityState.Detached;
                db.Entry(notification).State = EntityState.Detached;
            }
            catch (DbUpdateException)
            {
                // Unique SubscriptionId constraint prevented duplicate notification.
                db.Entry(sub).State = EntityState.Detached;
                db.Entry(notification).State = EntityState.Detached;
            }
        }

        return new SkuStockDispatchResult(variant, dispatched);
    }

    /// <summary>
    /// Returns per-SKU active subscriber counts for Admin/Inventory dashboards with zero customer PII.
    /// </summary>
    public async Task<IReadOnlyList<AdminSkuDemandCountDto>> GetAdminDemandCountsAsync(
        IReadOnlyCollection<string> variantIds,
        CancellationToken ct = default)
    {
        var ids = variantIds
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim())
            .Distinct(StringComparer.Ordinal)
            .Take(200)
            .ToList();

        if (ids.Count == 0)
            return [];

        return await db.SkuStockAlerts
            .AsNoTracking()
            .Where(x => ids.Contains(x.VariantId) && x.State == "active")
            .GroupBy(x => x.VariantId)
            .Select(g => new AdminSkuDemandCountDto(g.Key, g.Count()))
            .ToListAsync(ct);
    }
}
