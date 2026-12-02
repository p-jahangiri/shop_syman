using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Shop.Modules.Catalog.Infrastructure;
using Shop.Modules.Cms;
using Shop.Modules.Inventory;
using Shop.SharedKernel;

public sealed record DynamicBatchReadInput(string[] RecordIds);
public sealed record DynamicValuesPatchInput(Dictionary<string, JsonElement> Values);

public static class AdminDynamicWorkspaceEndpoints
{
    public static void MapAdminDynamicWorkspace(this RouteGroupBuilder admin)
    {
        var group = admin.MapGroup("/dynamic");

        // 1. Dynamic Field Definitions
        group.MapGet("/fields", async (string? entityKey, bool? includeInactive, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var items = await service.ListFieldsAsync(entityKey, includeInactive == true, ct);
            return Results.Ok(new
            {
                Entities = DynamicFieldMergeService.SupportedEntities.OrderBy(x => x).ToArray(),
                FieldTypes = DynamicFieldMergeService.SupportedFieldTypes.OrderBy(x => x).ToArray(),
                Items = items.Select(MapField).ToArray(),
            });
        }).RequireAuthorization("staff_mfa");

        group.MapPost("/fields", async (DynamicFieldDefinitionInput input, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var saved = await service.SaveFieldAsync(null, input, ActorId(user), ct);
            return Results.Ok(MapField(saved));
        }).RequireAuthorization("cms.write");

        group.MapPut("/fields/{id}", async (string id, DynamicFieldDefinitionInput input, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var saved = await service.SaveFieldAsync(id, input, ActorId(user), ct);
            return Results.Ok(MapField(saved));
        }).RequireAuthorization("cms.write");

        group.MapDelete("/fields/{id}", async (string id, bool? permanent, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            await service.DeleteFieldAsync(id, ActorId(user), permanent == true, ct);
            return Results.NoContent();
        }).RequireAuthorization("cms.write");

        // 2. Grid Layouts (Saved Views per user or shared team)
        group.MapGet("/grid-layouts/{gridKey}", async (string gridKey, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var items = await service.ListGridLayoutsAsync(gridKey, ActorId(user), ct);
            return Results.Ok(new { Items = items.Select(MapLayout).ToArray() });
        }).RequireAuthorization("staff_mfa");

        group.MapPost("/grid-layouts/{gridKey}", async (string gridKey, GridLayoutInput input, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var saved = await service.SaveGridLayoutAsync(gridKey, null, input, ActorId(user), CanManageShared(user), ct);
            return Results.Ok(MapLayout(saved));
        }).RequireAuthorization("staff_mfa");

        group.MapPut("/grid-layouts/{gridKey}/{id}", async (string gridKey, string id, GridLayoutInput input, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var saved = await service.SaveGridLayoutAsync(gridKey, id, input, ActorId(user), CanManageShared(user), ct);
            return Results.Ok(MapLayout(saved));
        }).RequireAuthorization("staff_mfa");

        group.MapDelete("/grid-layouts/{gridKey}/{id}", async (string gridKey, string id, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            await service.DeleteGridLayoutAsync(gridKey, id, ActorId(user), CanManageShared(user), ct);
            return Results.NoContent();
        }).RequireAuthorization("staff_mfa");

        // 3. Dynamic Admin Menu Configuration
        group.MapGet("/menu", async (DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var (version, config) = await service.ReadMenuConfigAsync(ct);
            return Results.Ok(new { Version = version, Config = config });
        }).RequireAuthorization("staff_mfa");

        group.MapPut("/menu", async (MenuConfigInput input, ClaimsPrincipal user, DynamicWorkspaceService service, CancellationToken ct) =>
        {
            var version = await service.SaveMenuConfigAsync(input, ActorId(user), ct);
            return Results.Ok(new { Version = version });
        }).RequireAuthorization("cms.write");

        // 4. Dynamic Record Values (Direct SQL JSON columns on Stock, Product, ProductVariant + Universal Store for others)
        group.MapPost("/values/{entityKey}/batch", async (
            string entityKey,
            DynamicBatchReadInput input,
            ClaimsPrincipal user,
            DynamicWorkspaceService dynamicService,
            InventoryDbContext inventoryDb,
            CatalogDbContext catalogDb,
            CancellationToken ct) =>
        {
            DynamicFieldMergeService.ValidateEntityKey(entityKey);
            EnsureEntityPermission(user, entityKey, write: false);
            var ids = (input.RecordIds ?? []).Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.OrdinalIgnoreCase).Take(500).ToArray();
            if (ids.Length == 0) return Results.Ok(new { Items = new Dictionary<string, Dictionary<string, JsonNode?>>() });

            var defs = await dynamicService.ListFieldsAsync(entityKey, includeInactive: false, ct);
            if (defs.Count == 0) return Results.Ok(new { Items = new Dictionary<string, Dictionary<string, JsonNode?>>() });

            var result = new Dictionary<string, Dictionary<string, JsonNode?>>(StringComparer.OrdinalIgnoreCase);
            switch (entityKey)
            {
                case "inventory":
                {
                    var rows = await inventoryDb.Stock.AsNoTracking()
                        .Where(x => ids.Contains(x.VariantId))
                        .Select(x => new { x.VariantId, x.DynamicFieldsJson })
                        .ToListAsync(ct);
                    foreach (var row in rows)
                        result[row.VariantId] = DynamicFieldMergeService.ProjectRead(row.DynamicFieldsJson, defs);
                    break;
                }
                case "product":
                {
                    var rows = await catalogDb.Products.AsNoTracking()
                        .Where(x => ids.Contains(x.Id))
                        .Select(x => new { x.Id, x.DynamicFieldsJson })
                        .ToListAsync(ct);
                    foreach (var row in rows)
                        result[row.Id] = DynamicFieldMergeService.ProjectRead(row.DynamicFieldsJson, defs);
                    break;
                }
                case "product_variant":
                {
                    var rows = await catalogDb.Variants.AsNoTracking()
                        .Where(x => ids.Contains(x.Id))
                        .Select(x => new { x.Id, x.DynamicFieldsJson })
                        .ToListAsync(ct);
                    foreach (var row in rows)
                        result[row.Id] = DynamicFieldMergeService.ProjectRead(row.DynamicFieldsJson, defs);
                    break;
                }
                default:
                    result = await dynamicService.ReadRecordValuesBatchAsync(entityKey, ids, ct);
                    break;
            }
            return Results.Ok(new { Items = result });
        }).RequireAuthorization("staff_mfa");

        group.MapPut("/values/{entityKey}/{recordId}", async (
            string entityKey,
            string recordId,
            DynamicValuesPatchInput input,
            ClaimsPrincipal user,
            DynamicWorkspaceService dynamicService,
            InventoryDbContext inventoryDb,
            CatalogDbContext catalogDb,
            CancellationToken ct) =>
        {
            DynamicFieldMergeService.ValidateEntityKey(entityKey);
            EnsureEntityPermission(user, entityKey, write: true);
            if (string.IsNullOrWhiteSpace(recordId) || recordId.Length > 64)
                throw new BusinessException("invalid_record_id", "Record identifier is required.");
            var incoming = input.Values ?? new Dictionary<string, JsonElement>();
            var defs = await dynamicService.ListFieldsAsync(entityKey, includeInactive: false, ct);
            var actor = ActorId(user);

            Dictionary<string, JsonNode?> projected;
            switch (entityKey)
            {
                case "inventory":
                {
                    var stock = await inventoryDb.Stock.SingleOrDefaultAsync(x => x.VariantId == recordId, ct);
                    if (stock is null)
                    {
                        var exists = await catalogDb.Variants.AsNoTracking().AnyAsync(v => v.Id == recordId, ct);
                        if (!exists) throw new BusinessException("not_found", "Inventory variant was not found.");
                        stock = new StockItem { VariantId = recordId };
                        inventoryDb.Stock.Add(stock);
                    }
                    stock.DynamicFieldsJson = DynamicFieldMergeService.MergePatch(stock.DynamicFieldsJson, defs, incoming);
                    await inventoryDb.SaveChangesAsync(ct);
                    projected = DynamicFieldMergeService.ProjectRead(stock.DynamicFieldsJson, defs);
                    break;
                }
                case "product":
                {
                    var product = await catalogDb.Products.SingleOrDefaultAsync(x => x.Id == recordId, ct)
                        ?? throw new BusinessException("not_found", "Product was not found.");
                    product.DynamicFieldsJson = DynamicFieldMergeService.MergePatch(product.DynamicFieldsJson, defs, incoming);
                    product.UpdatedAt = DateTimeOffset.UtcNow;
                    await catalogDb.SaveChangesAsync(ct);
                    projected = DynamicFieldMergeService.ProjectRead(product.DynamicFieldsJson, defs);
                    break;
                }
                case "product_variant":
                {
                    var variant = await catalogDb.Variants.SingleOrDefaultAsync(x => x.Id == recordId, ct)
                        ?? throw new BusinessException("not_found", "Product variant was not found.");
                    variant.DynamicFieldsJson = DynamicFieldMergeService.MergePatch(variant.DynamicFieldsJson, defs, incoming);
                    variant.UpdatedAt = DateTimeOffset.UtcNow;
                    await catalogDb.SaveChangesAsync(ct);
                    projected = DynamicFieldMergeService.ProjectRead(variant.DynamicFieldsJson, defs);
                    break;
                }
                default:
                    projected = await dynamicService.PatchRecordValuesAsync(entityKey, recordId, incoming, actor, ct);
                    break;
            }
            return Results.Ok(new { EntityKey = entityKey, RecordId = recordId, Values = projected });
        }).RequireAuthorization("staff_mfa");
    }

    private static string ActorId(ClaimsPrincipal user) =>
        user.FindFirstValue("sub") ?? throw new BusinessException("invalid_credentials", "User identity is missing.");

    private static bool CanManageShared(ClaimsPrincipal user) =>
        user.IsInRole("Admin") || user.HasClaim("permission", "cms.write") || user.HasClaim("permission", "staff.write");

    private static void EnsureEntityPermission(ClaimsPrincipal user, string entityKey, bool write)
    {
        if (user.IsInRole("Admin")) return;
        var required = (entityKey, write) switch
        {
            ("inventory" or "serial_inventory", false) => "inventory.read",
            ("inventory" or "serial_inventory", true) => "inventory.write",
            ("product" or "product_variant" or "used_item", false) => "catalog.read",
            ("product" or "product_variant" or "used_item", true) => "catalog.write",
            ("order" or "return_request", false) => "sales.read",
            ("order" or "return_request", true) => "sales.write",
            ("customer", false) => "customers.read",
            ("customer", true) => "customers.write",
            ("ticket", false) => "support.read",
            ("ticket", true) => "support.write",
            _ => "cms.write",
        };
        if (!user.HasClaim("permission", required))
            throw new BusinessException("forbidden", $"Missing required permission '{required}'.");
    }

    private static object MapField(AdminDynamicFieldDefinition x) => new
    {
        x.Id,
        x.EntityKey,
        x.FieldKey,
        x.LabelFa,
        x.LabelEn,
        x.DescriptionFa,
        x.FieldType,
        x.OptionsJson,
        x.ValidationJson,
        x.DefaultValueJson,
        x.SectionKey,
        x.ShowInTable,
        x.ShowInForm,
        x.Filterable,
        x.Sortable,
        x.ReadOnly,
        x.RequiredPermission,
        x.SortOrder,
        x.IsActive,
        x.UpdatedBy,
        x.UpdatedAt,
        Version = Convert.ToBase64String(x.Version),
    };

    private static object MapLayout(AdminGridLayout x) => new
    {
        x.Id,
        x.GridKey,
        IsShared = x.OwnerUserId is null,
        x.LayoutName,
        Layout = JsonNode.Parse(string.IsNullOrWhiteSpace(x.LayoutJson) ? "{}" : x.LayoutJson),
        x.IsDefault,
        x.UpdatedBy,
        x.UpdatedAt,
        Version = Convert.ToBase64String(x.Version),
    };
}
