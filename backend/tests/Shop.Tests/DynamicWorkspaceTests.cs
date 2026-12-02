using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Shop.Modules.Catalog.Infrastructure;
using Shop.Modules.Cms;
using Shop.Modules.Inventory;
using Shop.SharedKernel;
using Xunit;

namespace Shop.Tests;

public sealed class DynamicWorkspaceTests
{
    private static AdminDynamicFieldDefinition Def(
        string key,
        string type = "text",
        string entity = "inventory",
        string optionsJson = "[]",
        string validationJson = "{}",
        bool readOnly = false,
        bool isActive = true) => new()
    {
        EntityKey = entity,
        FieldKey = key,
        LabelFa = key,
        FieldType = type,
        OptionsJson = optionsJson,
        ValidationJson = validationJson,
        ReadOnly = readOnly,
        IsActive = isActive,
    };

    private static Dictionary<string, JsonElement> ParseDict(string json) =>
        JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json)!;

    [Fact]
    public void MergePatchPreservesUnknownKeysAndNormalizesMoneyRial()
    {
        var defs = new[]
        {
            Def("shelf_code", "text"),
            Def("handling_fee", "money_rial", validationJson: """{"min":0}"""),
            Def("fragile", "boolean"),
        };
        var result = DynamicFieldMergeService.MergePatch(
            """{"legacy_key":"keep_me","shelf_code":"A-1"}""",
            defs,
            ParseDict("""{"shelf_code":"B-2","handling_fee":"150000","fragile":true}"""));

        var parsed = JsonNode.Parse(result)!.AsObject();
        Assert.Equal("keep_me", parsed["legacy_key"]!.GetValue<string>());
        Assert.Equal("B-2", parsed["shelf_code"]!.GetValue<string>());
        Assert.Equal("150000", parsed["handling_fee"]!.GetValue<string>());
        Assert.True(parsed["fragile"]!.GetValue<bool>());
    }

    [Fact]
    public void MergePatchRejectsUnknownReadOnlyAndReservedKeys()
    {
        var defs = new[] { Def("warehouse_zone", "text", readOnly: true) };
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"unknown_key":"x"}""")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"warehouse_zone":"Z1"}""")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.ValidateDefinition(Def("sku", "text")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.ValidateDefinition(Def("onHand", "number")));
    }

    [Fact]
    public void MergePatchValidatesSelectMultiSelectAndCorruptJson()
    {
        var defs = new[]
        {
            Def("grade", "select", optionsJson: """[{"value":"A","labelFa":"درجه A","labelEn":"Grade A"}]"""),
            Def("tags", "multiselect", optionsJson: """[{"value":"vip","labelFa":"ویژه","labelEn":"VIP"},{"value":"express","labelFa":"فوری","labelEn":"Express"}]"""),
        };

        var merged = DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"grade":"A","tags":["vip","express"]}"""));
        var projected = DynamicFieldMergeService.ProjectRead(merged, defs);
        Assert.Equal("A", projected["grade"]!.GetValue<string>());
        Assert.Equal(2, projected["tags"]!.AsArray().Count);

        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"grade":"INVALID"}""")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{not-json", defs, ParseDict("""{"grade":"A"}""")));
    }

    [Fact]
    public void ProjectReadNeverDisclosesUnmappedKeys()
    {
        var defs = new[] { Def("shelf_code", "text") };
        var projected = DynamicFieldMergeService.ProjectRead("""{"shelf_code":"A-3","secret_internal":"hidden"}""", defs);
        Assert.Single(projected);
        Assert.Equal("A-3", projected["shelf_code"]!.GetValue<string>());
        Assert.False(projected.ContainsKey("secret_internal"));
    }

    [Fact]
    public void UpdatedContextsHaveNoPendingModelChanges()
    {
        using var cms = new CmsFactory().CreateDbContext([]);
        using var inventory = new InventoryFactory().CreateDbContext([]);
        using var catalog = new CatalogFactory().CreateDbContext([]);

        Assert.False(cms.Database.HasPendingModelChanges());
        Assert.False(inventory.Database.HasPendingModelChanges());
        Assert.False(catalog.Database.HasPendingModelChanges());
    }

    [Fact]
    public void MergePatchValidatesExtendedFieldTypes()
    {
        var defs = new[]
        {
            Def("discount_pct", "percent"),
            Def("quality_stars", "rating"),
            Def("contact_phone", "phone"),
            Def("contact_email", "email"),
            Def("buyer_nid", "national_code"),
            Def("free_tags", "tags"),
            Def("scheduled_at", "datetime"),
            Def("meta_payload", "json"),
        };

        var merged = DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""
            {
              "discount_pct": 25.5,
              "quality_stars": 5,
              "contact_phone": "۰۹۱۲۳۴۵۶۷۸۹",
              "contact_email": "Info@Sayman.IR",
              "buyer_nid": "0013520849",
              "free_tags": ["فوری", "ویژه", "فوری"],
              "scheduled_at": "2026-12-02T10:30:00Z",
              "meta_payload": {"box": 2}
            }
            """));

        var projected = DynamicFieldMergeService.ProjectRead(merged, defs);
        Assert.Equal(25.5m, projected["discount_pct"]!.GetValue<decimal>());
        Assert.Equal(5, projected["quality_stars"]!.GetValue<int>());
        Assert.Equal("09123456789", projected["contact_phone"]!.GetValue<string>());
        Assert.Equal("info@sayman.ir", projected["contact_email"]!.GetValue<string>());
        Assert.Equal("0013520849", projected["buyer_nid"]!.GetValue<string>());
        Assert.Equal(2, projected["free_tags"]!.AsArray().Count);
        Assert.Equal(2, projected["meta_payload"]!["box"]!.GetValue<int>());

        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"buyer_nid":"1111111111"}""")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"quality_stars":6}""")));
        Assert.Throws<BusinessException>(() =>
            DynamicFieldMergeService.MergePatch("{}", defs, ParseDict("""{"discount_pct":150}""")));
    }
}
