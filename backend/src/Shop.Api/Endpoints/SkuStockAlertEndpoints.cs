using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Shop.Modules.Catalog.Infrastructure;
using Shop.Modules.Inventory;
using Shop.Modules.Notifications;
using Shop.SharedKernel;

public static class SkuStockAlertEndpoints
{
    private static string RequireUserId(ClaimsPrincipal user) =>
        user.FindFirstValue("sub")
        ?? throw new BusinessException("invalid_credentials", "User identity is missing.");

    public static void MapSkuStockAlerts(this WebApplication app)
    {
        var group = app.MapGroup("/api/stock-alerts").RequireAuthorization("customer");

        group.MapGet("/my", async (
            ClaimsPrincipal user,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var result = await alerts.ListMyAlertsAsync(RequireUserId(user), ct);
            return Results.Ok(result);
        });

        group.MapGet("/{variantId}", async (
            string variantId,
            ClaimsPrincipal user,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var result = await alerts.GetStatusAsync(RequireUserId(user), variantId, ct);
            return Results.Ok(result);
        });

        group.MapPost("/{variantId}", async (
            string variantId,
            ClaimsPrincipal user,
            CatalogDbContext catalogDb,
            InventoryDbContext inventoryDb,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var variantExists = await catalogDb.Variants
                .AsNoTracking()
                .AnyAsync(v => v.Id == variantId && v.IsActive, ct);
            if (!variantExists)
                return Results.NotFound(new { code = "variant_not_found", message = "تنوع کالا یافت نشد." });

            var stock = await inventoryDb.Stock
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.VariantId == variantId, ct);

            var freeAvailable = stock is null
                ? 0
                : StockAvailability.Available(stock.OnHand, stock.Reserved, stock.SourcingReserved);

            var result = await alerts.SubscribeAsync(RequireUserId(user), variantId, freeAvailable, ct);
            return Results.Ok(result);
        });

        group.MapDelete("/{variantId}", async (
            string variantId,
            ClaimsPrincipal user,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var result = await alerts.UnsubscribeAsync(RequireUserId(user), variantId, ct);
            return Results.Ok(result);
        });

        group.MapPost("/notifications/{id}/read", async (
            string id,
            ClaimsPrincipal user,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var updated = await alerts.MarkNotificationReadAsync(RequireUserId(user), id, ct);
            return updated ? Results.NoContent() : Results.NotFound();
        });
    }

    public static void MapAdminSkuStockAlerts(this RouteGroupBuilder admin)
    {
        var group = admin.MapGroup("/stock-alerts");

        // Counts only per SKU — strictly zero customer contact/PII exposed.
        group.MapGet("/counts", async (
            string? variantIds,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var ids = string.IsNullOrWhiteSpace(variantIds)
                ? Array.Empty<string>()
                : variantIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            var counts = await alerts.GetAdminDemandCountsAsync(ids, ct);
            return Results.Ok(new { items = counts });
        }).RequireAuthorization("inventory.read");

        // Dispatches back-in-stock alerts ONLY when confirmed free stock > 0; never creates a reservation.
        group.MapPost("/dispatch/{variantId}", async (
            string variantId,
            CatalogDbContext catalogDb,
            InventoryDbContext inventoryDb,
            SkuStockAlertService alerts,
            CancellationToken ct) =>
        {
            var variant = await catalogDb.Variants
                .AsNoTracking()
                .Where(v => v.Id == variantId)
                .Select(v => new { v.Id, v.Sku, v.ProductId })
                .FirstOrDefaultAsync(ct);

            if (variant is null)
                return Results.NotFound(new { code = "variant_not_found", message = "تنوع کالا یافت نشد." });

            var translations = await catalogDb.Set<Shop.Modules.Catalog.Domain.ProductTranslation>()
                .AsNoTracking()
                .Where(t => t.ProductId == variant.ProductId)
                .Select(t => new { t.Locale, t.Name })
                .ToListAsync(ct);

            var nameFa = translations.FirstOrDefault(t => t.Locale == "fa")?.Name ?? variant.Sku;
            var nameEn = translations.FirstOrDefault(t => t.Locale == "en")?.Name ?? nameFa;

            var stock = await inventoryDb.Stock
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.VariantId == variantId, ct);

            var freeAvailable = stock is null
                ? 0
                : StockAvailability.Available(stock.OnHand, stock.Reserved, stock.SourcingReserved);

            var latestMovementId = await inventoryDb.Movements
                .AsNoTracking()
                .Where(m => m.VariantId == variantId)
                .OrderByDescending(m => m.Id)
                .Select(m => (long?)m.Id)
                .FirstOrDefaultAsync(ct);

            var result = await alerts.DispatchForAvailableSkuAsync(
                variantId,
                variant.Sku,
                nameFa,
                nameEn,
                freeAvailable,
                latestMovementId,
                ct);

            return Results.Ok(result);
        }).RequireAuthorization("inventory.write");
    }
}
