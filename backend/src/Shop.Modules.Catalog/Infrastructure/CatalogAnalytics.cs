using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Shop.SharedKernel;

namespace Shop.Modules.Catalog.Infrastructure;

// Anonymous interaction receipts contain no account, address, cookie or network identifier.
public sealed class CatalogInteraction
{
    public string Id { get; set; } = "";
    public string Kind { get; set; } = "";
    public string ProductId { get; set; } = "";
    public string Query { get; set; } = "";
    public DateTimeOffset At { get; set; }
}
// Read model exported by Sales; only non-demo orders in paid/approved/fulfilled states contribute.
public sealed class ProductSalesV1
{
    public string ProductId { get; set; } = "";
    public string Name { get; set; } = "";
    public long SoldQuantity { get; set; }
    public decimal RevenueRial { get; set; }
}
public sealed class VariantDiscountV1 { public string VariantId { get; set; } = ""; public decimal Ratio { get; set; } }
public sealed record CatalogInteractionInput(string Id, string Kind, string? ProductId = null, string? Query = null);
public sealed class CatalogAnalytics(CatalogDbContext db, TimeProvider time)
{
    public async Task RecordAsync(CatalogInteractionInput input, CancellationToken ct)
    {
        if (!Guid.TryParseExact(input.Id, "N", out var id) || id == Guid.Empty || input.Kind is not ("view" or "search")) throw new BusinessException("invalid_catalog_interaction", "Invalid interaction receipt.");
        var product = input.ProductId ?? "";
        var query = PersianText.Normalize(input.Query ?? "");
        if (query.Length > 200 || product.Length > 64 || (input.Kind == "search" && (query.Length == 0 || product.Length != 0)) || (input.Kind == "view" && (product.Length == 0 || query.Length != 0))) throw new BusinessException("invalid_catalog_interaction", "Invalid interaction scope.");
        // Search analytics excludes apparent contact details and identifiers.
        if (query.Contains('@') || System.Text.RegularExpressions.Regex.IsMatch(query, @"[0-9]{8,}")) return;
        if (input.Kind == "view" && !await db.Products.AnyAsync(p => p.Id == product && p.Status == "Published" && p.ArchivedAt == null, ct)) return;
        var previous = await db.Set<CatalogInteraction>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id.ToString("N"), ct);
        if (previous is not null) {
            if (previous.Kind != input.Kind || previous.ProductId != product || previous.Query != query) throw new BusinessException("catalog_interaction_conflict", "This interaction receipt belongs to another payload.");
            return;
        }
        db.Add(new CatalogInteraction { Id = id.ToString("N"), Kind = input.Kind, ProductId = product, Query = query, At = time.GetUtcNow() });
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException error) when (error.InnerException is Microsoft.Data.SqlClient.SqlException { Number: 2601 or 2627 }) { db.ChangeTracker.Clear(); }
    }

    public async Task<object> ReadAsync(CancellationToken ct)
    {
        var through = time.GetUtcNow(); var from = through.AddDays(-30);
        var events = db.Set<CatalogInteraction>().AsNoTracking().Where(x => x.At >= from && x.At <= through);
        var searches = await events.Where(x => x.Kind == "search").GroupBy(x => x.Query).Select(g => new { Query = g.Key, Count = g.LongCount() }).OrderByDescending(x => x.Count).ThenBy(x => x.Query).Take(10).ToArrayAsync(ct);
        var views = await events.Where(x => x.Kind == "view").LongCountAsync(ct);
        return new { From = from, Through = through, Views = views.ToString(CultureInfo.InvariantCulture), Searches = searches.Select(x => new { x.Query, Count = x.Count.ToString(CultureInfo.InvariantCulture) }) };
    }
    public async Task<object> SalesAsync(CancellationToken ct) => new {
        Items = (await db.Set<ProductSalesV1>().AsNoTracking().Where(s => db.Products.Any(p => p.Id == s.ProductId && p.ArchivedAt == null)).OrderByDescending(s => s.SoldQuantity).ThenBy(s => s.ProductId).Take(10).ToArrayAsync(ct))
            .Select(s => new { s.ProductId, s.Name, Quantity = s.SoldQuantity.ToString(CultureInfo.InvariantCulture), RevenueRial = s.RevenueRial.ToString("0", CultureInfo.InvariantCulture) })
    };
}
