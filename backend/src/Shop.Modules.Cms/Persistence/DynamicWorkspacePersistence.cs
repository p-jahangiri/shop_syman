using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Shop.SharedKernel;

namespace Shop.Modules.Cms;

public sealed partial class CmsDbContext
{
    public DbSet<AdminDynamicFieldDefinition> DynamicFieldDefinitions => Set<AdminDynamicFieldDefinition>();
    public DbSet<AdminGridLayout> GridLayouts => Set<AdminGridLayout>();
    public DbSet<AdminMenuConfig> MenuConfigs => Set<AdminMenuConfig>();
    public DbSet<DynamicRecordValue> DynamicRecordValues => Set<DynamicRecordValue>();

    private static void ConfigureDynamicWorkspace(ModelBuilder b)
    {
        b.Entity<AdminDynamicFieldDefinition>(e =>
        {
            e.ToTable("AdminDynamicFieldDefinitions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32);
            e.Property(x => x.EntityKey).HasMaxLength(64);
            e.Property(x => x.FieldKey).HasMaxLength(64);
            e.Property(x => x.LabelFa).HasMaxLength(120);
            e.Property(x => x.LabelEn).HasMaxLength(120);
            e.Property(x => x.DescriptionFa).HasMaxLength(400);
            e.Property(x => x.FieldType).HasMaxLength(32);
            e.Property(x => x.SectionKey).HasMaxLength(64);
            e.Property(x => x.RequiredPermission).HasMaxLength(64);
            e.Property(x => x.UpdatedBy).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => new { x.EntityKey, x.FieldKey }).IsUnique();
            e.HasIndex(x => new { x.EntityKey, x.IsActive, x.SortOrder });
        });

        b.Entity<AdminGridLayout>(e =>
        {
            e.ToTable("AdminGridLayouts");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32);
            e.Property(x => x.GridKey).HasMaxLength(80);
            e.Property(x => x.OwnerUserId).HasMaxLength(64);
            e.Property(x => x.LayoutName).HasMaxLength(100);
            e.Property(x => x.UpdatedBy).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => new { x.GridKey, x.OwnerUserId });
        });

        b.Entity<AdminMenuConfig>(e =>
        {
            e.ToTable("AdminMenuConfigs");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32);
            e.Property(x => x.UpdatedBy).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
        });

        b.Entity<DynamicRecordValue>(e =>
        {
            e.ToTable("DynamicRecordValues");
            e.HasKey(x => new { x.EntityKey, x.RecordId });
            e.Property(x => x.EntityKey).HasMaxLength(64);
            e.Property(x => x.RecordId).HasMaxLength(64);
            e.Property(x => x.UpdatedBy).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
        });
    }
}

public sealed record DynamicFieldDefinitionInput(
    string EntityKey,
    string FieldKey,
    string LabelFa,
    string LabelEn,
    string DescriptionFa,
    string FieldType,
    string OptionsJson,
    string ValidationJson,
    string? DefaultValueJson,
    string SectionKey,
    bool ShowInTable,
    bool ShowInForm,
    bool Filterable,
    bool Sortable,
    bool ReadOnly,
    string? RequiredPermission,
    int SortOrder,
    bool IsActive,
    string? Version);

public sealed record GridLayoutInput(
    string LayoutName,
    JsonObject Layout,
    bool IsDefault,
    bool IsShared,
    string? Version);

public sealed record MenuConfigInput(
    JsonObject Config,
    string? Version);

public sealed class DynamicWorkspaceService(CmsDbContext db)
{
    public async Task<IReadOnlyList<AdminDynamicFieldDefinition>> ListFieldsAsync(string? entityKey, bool includeInactive, CancellationToken ct)
    {
        var query = db.DynamicFieldDefinitions.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(entityKey))
        {
            DynamicFieldMergeService.ValidateEntityKey(entityKey);
            query = query.Where(x => x.EntityKey == entityKey.Trim());
        }
        if (!includeInactive) query = query.Where(x => x.IsActive);
        return await query.OrderBy(x => x.EntityKey).ThenBy(x => x.SortOrder).ThenBy(x => x.FieldKey).ToListAsync(ct);
    }

    public async Task<AdminDynamicFieldDefinition> SaveFieldAsync(string? id, DynamicFieldDefinitionInput input, string actorId, CancellationToken ct)
    {
        AdminDynamicFieldDefinition entity;
        if (string.IsNullOrWhiteSpace(id))
        {
            entity = new AdminDynamicFieldDefinition
            {
                Id = Guid.NewGuid().ToString("N"),
                EntityKey = input.EntityKey.Trim(),
                FieldKey = input.FieldKey.Trim(),
            };
            db.DynamicFieldDefinitions.Add(entity);
        }
        else
        {
            entity = await db.DynamicFieldDefinitions.SingleOrDefaultAsync(x => x.Id == id, ct)
                ?? throw new BusinessException("not_found", "Dynamic field definition was not found.");
            if (input.Version is not null && input.Version != Convert.ToBase64String(entity.Version))
                throw new BusinessException("version_conflict", "Dynamic field definition changed. Reload first.");
            if (!string.Equals(entity.EntityKey, input.EntityKey.Trim(), StringComparison.Ordinal)
                || !string.Equals(entity.FieldKey, input.FieldKey.Trim(), StringComparison.Ordinal))
                throw new BusinessException("invalid_dynamic_field", "Entity key and field key cannot be changed after creation.");
        }

        entity.LabelFa = input.LabelFa.Trim();
        entity.LabelEn = (input.LabelEn ?? "").Trim();
        entity.DescriptionFa = (input.DescriptionFa ?? "").Trim();
        entity.FieldType = input.FieldType.Trim();
        entity.OptionsJson = string.IsNullOrWhiteSpace(input.OptionsJson) ? "[]" : input.OptionsJson.Trim();
        entity.ValidationJson = string.IsNullOrWhiteSpace(input.ValidationJson) ? "{}" : input.ValidationJson.Trim();
        entity.DefaultValueJson = string.IsNullOrWhiteSpace(input.DefaultValueJson) ? null : input.DefaultValueJson.Trim();
        entity.SectionKey = string.IsNullOrWhiteSpace(input.SectionKey) ? "general" : input.SectionKey.Trim();
        entity.ShowInTable = input.ShowInTable;
        entity.ShowInForm = input.ShowInForm;
        entity.Filterable = input.Filterable;
        entity.Sortable = input.Sortable;
        entity.ReadOnly = input.ReadOnly;
        entity.RequiredPermission = string.IsNullOrWhiteSpace(input.RequiredPermission) ? null : input.RequiredPermission.Trim();
        entity.SortOrder = input.SortOrder;
        entity.IsActive = input.IsActive;
        entity.UpdatedBy = actorId;
        entity.UpdatedAt = DateTimeOffset.UtcNow;

        DynamicFieldMergeService.ValidateDefinition(entity);

        var duplicate = await db.DynamicFieldDefinitions.AsNoTracking()
            .AnyAsync(x => x.EntityKey == entity.EntityKey && x.FieldKey == entity.FieldKey && x.Id != entity.Id, ct);
        if (duplicate)
            throw new BusinessException("duplicate_dynamic_field", $"A field with key '{entity.FieldKey}' already exists for '{entity.EntityKey}'.");

        await db.SaveChangesAsync(ct);
        return entity;
    }

    public async Task DeleteFieldAsync(string id, string actorId, bool permanent, CancellationToken ct)
    {
        var entity = await db.DynamicFieldDefinitions.SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new BusinessException("not_found", "Dynamic field definition was not found.");
        if (permanent)
        {
            db.DynamicFieldDefinitions.Remove(entity);
        }
        else
        {
            // Soft-deactivate so existing JSON values remain intact and recoverable.
            entity.IsActive = false;
            entity.UpdatedBy = actorId;
            entity.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<AdminGridLayout>> ListGridLayoutsAsync(string gridKey, string userId, CancellationToken ct)
    {
        var key = ValidateGridKey(gridKey);
        return await db.GridLayouts.AsNoTracking()
            .Where(x => x.GridKey == key && (x.OwnerUserId == null || x.OwnerUserId == userId))
            .OrderByDescending(x => x.OwnerUserId == userId)
            .ThenByDescending(x => x.IsDefault)
            .ThenBy(x => x.LayoutName)
            .ToListAsync(ct);
    }

    public async Task<AdminGridLayout> SaveGridLayoutAsync(string gridKey, string? id, GridLayoutInput input, string userId, bool canManageShared, CancellationToken ct)
    {
        var key = ValidateGridKey(gridKey);
        if (string.IsNullOrWhiteSpace(input.LayoutName) || input.LayoutName.Trim().Length > 100)
            throw new BusinessException("invalid_grid_layout", "Layout name is required (max 100 characters).");
        var owner = input.IsShared ? null : userId;
        if (input.IsShared && !canManageShared)
            throw new BusinessException("forbidden", "Shared team layouts require administrative write permission.");

        AdminGridLayout entity;
        if (string.IsNullOrWhiteSpace(id))
        {
            entity = new AdminGridLayout
            {
                Id = Guid.NewGuid().ToString("N"),
                GridKey = key,
                OwnerUserId = owner,
            };
            db.GridLayouts.Add(entity);
        }
        else
        {
            entity = await db.GridLayouts.SingleOrDefaultAsync(x => x.Id == id && x.GridKey == key, ct)
                ?? throw new BusinessException("not_found", "Grid layout was not found.");
            if (entity.OwnerUserId != null && entity.OwnerUserId != userId)
                throw new BusinessException("forbidden", "Cannot modify another user's private layout.");
            if (entity.OwnerUserId == null && !canManageShared)
                throw new BusinessException("forbidden", "Shared team layouts require administrative write permission.");
            if (input.Version is not null && input.Version != Convert.ToBase64String(entity.Version))
                throw new BusinessException("version_conflict", "Grid layout changed. Reload first.");
        }

        if (input.IsDefault)
        {
            var others = await db.GridLayouts
                .Where(x => x.GridKey == key && x.OwnerUserId == entity.OwnerUserId && x.Id != entity.Id && x.IsDefault)
                .ToListAsync(ct);
            foreach (var other in others) other.IsDefault = false;
        }

        entity.LayoutName = input.LayoutName.Trim();
        entity.LayoutJson = input.Layout.ToJsonString();
        entity.IsDefault = input.IsDefault;
        entity.UpdatedBy = userId;
        entity.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return entity;
    }

    public async Task DeleteGridLayoutAsync(string gridKey, string id, string userId, bool canManageShared, CancellationToken ct)
    {
        var key = ValidateGridKey(gridKey);
        var entity = await db.GridLayouts.SingleOrDefaultAsync(x => x.Id == id && x.GridKey == key, ct)
            ?? throw new BusinessException("not_found", "Grid layout was not found.");
        if (entity.OwnerUserId != null && entity.OwnerUserId != userId)
            throw new BusinessException("forbidden", "Cannot delete another user's private layout.");
        if (entity.OwnerUserId == null && !canManageShared)
            throw new BusinessException("forbidden", "Shared team layouts require administrative write permission.");
        db.GridLayouts.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public async Task<(string? Version, JsonObject Config)> ReadMenuConfigAsync(CancellationToken ct)
    {
        var row = await db.MenuConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == "default", ct);
        if (row is null) return (null, new JsonObject());
        var parsed = JsonNode.Parse(row.ConfigJson) as JsonObject ?? new JsonObject();
        return (Convert.ToBase64String(row.Version), parsed);
    }

    public async Task<string> SaveMenuConfigAsync(MenuConfigInput input, string actorId, CancellationToken ct)
    {
        var row = await db.MenuConfigs.SingleOrDefaultAsync(x => x.Id == "default", ct);
        if (row is null)
        {
            row = new AdminMenuConfig { Id = "default" };
            db.MenuConfigs.Add(row);
        }
        else if (input.Version is not null && input.Version != Convert.ToBase64String(row.Version))
        {
            throw new BusinessException("version_conflict", "Menu configuration changed. Reload first.");
        }

        row.ConfigJson = input.Config.ToJsonString();
        row.UpdatedBy = actorId;
        row.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return Convert.ToBase64String(row.Version);
    }

    public async Task<Dictionary<string, Dictionary<string, JsonNode?>>> ReadRecordValuesBatchAsync(
        string entityKey,
        IReadOnlyList<string> recordIds,
        CancellationToken ct)
    {
        DynamicFieldMergeService.ValidateEntityKey(entityKey);
        var defs = await ListFieldsAsync(entityKey, includeInactive: false, ct);
        var result = new Dictionary<string, Dictionary<string, JsonNode?>>(StringComparer.OrdinalIgnoreCase);
        if (defs.Count == 0 || recordIds.Count == 0) return result;

        var distinct = recordIds.Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.OrdinalIgnoreCase).Take(500).ToArray();
        var rows = await db.DynamicRecordValues.AsNoTracking()
            .Where(x => x.EntityKey == entityKey && distinct.Contains(x.RecordId))
            .ToListAsync(ct);

        foreach (var row in rows)
        {
            result[row.RecordId] = DynamicFieldMergeService.ProjectRead(row.DynamicFieldsJson, defs);
        }
        return result;
    }

    public async Task<Dictionary<string, JsonNode?>> PatchRecordValuesAsync(
        string entityKey,
        string recordId,
        IReadOnlyDictionary<string, JsonElement> values,
        string actorId,
        CancellationToken ct)
    {
        DynamicFieldMergeService.ValidateEntityKey(entityKey);
        if (string.IsNullOrWhiteSpace(recordId) || recordId.Length > 64)
            throw new BusinessException("invalid_record_id", "Record identifier is required.");

        var defs = await ListFieldsAsync(entityKey, includeInactive: false, ct);
        var row = await db.DynamicRecordValues.SingleOrDefaultAsync(x => x.EntityKey == entityKey && x.RecordId == recordId, ct);
        var merged = DynamicFieldMergeService.MergePatch(row?.DynamicFieldsJson, defs, values);

        if (row is null)
        {
            row = new DynamicRecordValue
            {
                EntityKey = entityKey,
                RecordId = recordId,
                DynamicFieldsJson = merged,
                UpdatedBy = actorId,
                UpdatedAt = DateTimeOffset.UtcNow,
            };
            db.DynamicRecordValues.Add(row);
        }
        else
        {
            row.DynamicFieldsJson = merged;
            row.UpdatedBy = actorId;
            row.UpdatedAt = DateTimeOffset.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        return DynamicFieldMergeService.ProjectRead(row.DynamicFieldsJson, defs);
    }

    private static string ValidateGridKey(string gridKey)
    {
        var key = (gridKey ?? "").Trim();
        if (key.Length is < 2 or > 80 || key.Any(c => !(char.IsLetterOrDigit(c) || c is '-' or '_')))
            throw new BusinessException("invalid_grid_key", "Grid key is invalid.");
        return key;
    }
}
