using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shop.Modules.Catalog.Application;
using Shop.Modules.Catalog.Infrastructure;
using Shop.Modules.Cms;
using Shop.Modules.Identity;
using Shop.Modules.Inventory;
using Shop.Modules.Sales;
using Shop.SharedKernel;
using Xunit;

namespace Shop.SqlTests;
public sealed class QualityRepairSqlTests(SqlFixture sql) : IClassFixture<SqlFixture>
{
    [Fact]
    public async Task PoliciesInsuranceGroupsRankingAndInteractionsPersistWithoutInventedMetrics()
    {
        await using var scope = sql.Factory.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var db = services.GetRequiredService<CatalogDbContext>();
        Assert.False(db.Database.HasPendingModelChanges());
        Assert.False(services.GetRequiredService<SalesDbContext>().Database.HasPendingModelChanges());
        var catalog = services.GetRequiredService<ICatalogService>();
        TranslationInput[] Text(string name) => [new("fa", name), new("en", "Quality test")];
        var unique = Guid.NewGuid().ToString("N");
        var brand = await catalog.SaveBrandAsync(null, new("Quality " + unique, "quality-" + unique, "", true, null, "شرایط برند", "Brand policy"), default);
        var attribute = await catalog.SaveAttributeAsync(null, new("quality-" + unique, Shop.Modules.Catalog.Domain.AttributeDataType.Text, null, Text("اندازه"), [], null), default);
        var category = await catalog.SaveCategoryAsync(null, new("quality-" + unique, null, "/products/phone-silver.svg", 0, true, Text("دسته"), [new(attribute, GroupName: "display")], null), default);
        var method = (await services.GetRequiredService<IPurchaseConfiguration>().MethodsAsync("fa", default)).First(x => x.Enabled && x.Kind == "online").Id;
        var input = new ProductInput(category, brand, "quality-" + unique, "Published", false, false, Text("کالای بررسی"), [new(attribute, "اندازه", "Size")],
            [new(null, "QUALITY-" + unique, "100000", "9223372036854775807", "#112233", "آبی", "Blue", "تنوع", "Variant", "گارانتی", "Warranty", true, [], [], null, "بیمه تنوع", "Variant insurance")],
            ["/products/phone-silver.svg"], [method], [], null, ReturnPolicyFa: "شرایط کالا", ReturnPolicyEn: "Product policy", InsuranceFa: "بیمه مدل", InsuranceEn: "Model insurance");
        var product = await catalog.SaveProductAsync(null, input, "quality-test", default);
        var read = Assert.Single(await catalog.LookupAsync("fa", new(ProductIds: [product]), default));
        Assert.Equal("شرایط کالا", read.ReturnPolicy); Assert.Equal("شرایط برند", read.BrandReturnPolicy);
        Assert.Equal("بیمه مدل", read.Insurance); Assert.Equal("بیمه تنوع", Assert.Single(read.Variants).Insurance);
        var english = Assert.Single(await catalog.LookupAsync("en", new(ProductIds: [product]), default));
        Assert.Equal("Product policy", english.ReturnPolicy); Assert.Equal("Variant insurance", english.Variants[0].Insurance);
        var metadata = await catalog.ReadMetadataAsync("en", default);
        Assert.Equal("display", Assert.Single(metadata.Categories.Single(c => c.Key == category).AttributeRules).GroupName);
        using (var admin = await Staff()) {
            var variant = read.Variants[0].Id;
            var before = await Json(await admin.GetAsync("/api/admin/used-items/" + variant));
            var condition = new UsedItemConditionData(Guid.NewGuid().ToString("N"), "passed", "unknown", null, "intact", "intact", "unknown", "بررسی", "Inspected", DateTimeOffset.UtcNow.AddMinutes(-1), VideoUrl: "https://example.test/inspection.mp4");
            var saved = await Json(await admin.PutAsJsonAsync("/api/admin/used-items/" + variant + "/commands/" + Guid.NewGuid().ToString("N"), new SaveUsedItemInput(before["variantVersion"]!.GetValue<string>(), condition)));
            Assert.Equal(condition.VideoUrl, saved["detail"]!["inspection"]!["videoUrl"]!.GetValue<string>());
            var after = await Json(await admin.GetAsync("/api/admin/used-items/" + variant));
            Assert.Equal(condition.VideoUrl, after["inspection"]!["videoUrl"]!.GetValue<string>());
        }
        var analytics = services.GetRequiredService<CatalogAnalytics>();
        var receipt = Guid.NewGuid().ToString("N");
        await analytics.RecordAsync(new(receipt, "view", product), default);
        await analytics.RecordAsync(new(receipt, "view", product), default);
        Assert.Equal(1, await db.Set<CatalogInteraction>().CountAsync(x => x.Id == receipt));
        foreach (var sort in new[] { "most-visited", "best-selling", "most-discounted" })
            Assert.Equal(product, Assert.Single((await catalog.SearchAsync("fa", new(CategoryId: category, Sort: sort), default)).Products).Id);
    }

    [Fact]
    public async Task TemplateCreateReloadDefaultAndConflictAndNarrowVisibilityPublicationUseRealSql()
    {
        using var admin = await Staff();
        await using var scope = sql.Factory.Services.CreateAsyncScope();
        var category = await scope.ServiceProvider.GetRequiredService<CatalogDbContext>().Categories.Select(x => x.Id).FirstAsync();
        foreach (var kind in new[] { "warranty", "insurance" }) {
            var path = "/api/admin/catalog/" + kind + "-templates";
            var library = await Json(await admin.GetAsync(path));
            var input = new { version = library["version"]?.GetValue<string>(), items = new[] { new { id = Guid.NewGuid().ToString("N"), nameFa = "الگوی بررسی", nameEn = "Quality template", detailsFa = "شرایط کامل", detailsEn = "Full conditions", categoryIds = new[] { category }, defaultCategoryIds = new[] { category } } } };
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync(path, input)).StatusCode);
            var stored = await Json(await admin.GetAsync(path));
            Assert.Equal("شرایط کامل", stored["items"]![0]!["detailsFa"]!.GetValue<string>());
            Assert.Equal(category, stored["items"]![0]!["defaultCategoryIds"]![0]!.GetValue<string>());
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync(path, input)).StatusCode);
        }
        var cms = scope.ServiceProvider.GetRequiredService<CmsDbContext>();
        var document = await cms.Documents.SingleAsync(x => x.Key == "site" && x.Locale == "fa");
        var draft = JsonNode.Parse(document.DraftJson)!.AsObject(); draft["tagline"] = "پیش‌نویس منتشرنشده";
        document.DraftJson = draft.ToJsonString(); await cms.SaveChangesAsync();
        var published = JsonNode.Parse(document.PublishedJson!)!["tagline"]!.GetValue<string>();
        var visibility = await Json(await admin.GetAsync("/api/admin/content/used-visibility"));
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync("/api/admin/content/used-visibility", new { enabled = false, version = visibility["version"]!.GetValue<string>() })).StatusCode);
        await cms.Entry(document).ReloadAsync();
        Assert.Equal(published, JsonNode.Parse(document.PublishedJson!)!["tagline"]!.GetValue<string>());
        Assert.Equal("پیش‌نویس منتشرنشده", JsonNode.Parse(document.DraftJson)!["tagline"]!.GetValue<string>());
        Assert.False(JsonNode.Parse(document.PublishedJson!)!["appearance"]!["showUsedProducts"]!.GetValue<bool>());
    }

    [Fact]
    public async Task InventoryTotalsCoverRowsBeyondTheFirstPage()
    {
        await using var scope = sql.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();
        var variant = "quality-" + Guid.NewGuid().ToString("N");
        for (var i = 0; i < 60; i++) db.Movements.Add(new() { VariantId = variant, Delta = 1, Balance = i + 1, Reason = "Quality fixture", ActorId = "quality", RequestId = Guid.NewGuid().ToString("N"), At = DateTimeOffset.UtcNow });
        await db.SaveChangesAsync();
        var service = scope.ServiceProvider.GetRequiredService<IStockMovementHistory>();
        var filter = StockMovementFilter.Create(variant);
        Assert.Equal(50, (await service.ReadAsync(filter, null, default)).Items.Length);
        var total = await service.TotalsAsync(filter, default);
        Assert.Equal("60", total.Count); Assert.Equal("60", total.NetChange);
    }
    [Fact]
    public async Task ProductHelpPublicationAndClearingUseTheSavedVersion()
    {
        using var admin = await Staff(); var id = Guid.NewGuid().ToString("N");
        var path = "/api/admin/content/product-help-" + id + "/fa";
        var readPath = "/api/admin/content/product-help/fa/" + id;
        var content = new { accessoriesEnabled = true, accessoryIds = Array.Empty<string>(), questions = new[] { new { question = "پرسش راهنما", answer = "پاسخ کامل راهنما" } }, isDemo = false };
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync(path, new { version = (string?)null, content })).StatusCode);
        var document = (await Json(await admin.GetAsync(readPath)))["document"]!;
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync(path + "/publish", new { version = document["version"]!.GetValue<string>() })).StatusCode);
        using var anonymous = sql.Factory.CreateClient(new() { HandleCookies = false });
        Assert.Single((await Json(await anonymous.GetAsync("/api/content/product-help/fa/" + id)))["questions"]!.AsArray());
        document = (await Json(await admin.GetAsync(readPath)))["document"]!;
        var empty = new { accessoriesEnabled = false, accessoryIds = Array.Empty<string>(), questions = Array.Empty<object>(), isDemo = false };
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync(path, new { version = document["version"]!.GetValue<string>(), content = empty })).StatusCode);
        document = (await Json(await admin.GetAsync(readPath)))["document"]!;
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync(path + "/publish", new { version = document["version"]!.GetValue<string>() })).StatusCode);
        Assert.Empty((await Json(await anonymous.GetAsync("/api/content/product-help/fa/" + id)))["questions"]!.AsArray());
    }
    private static async Task<JsonNode> Json(HttpResponseMessage response) { var text = await response.Content.ReadAsStringAsync(); Assert.True(response.IsSuccessStatusCode, text); return JsonNode.Parse(text)!; }
    private async Task<HttpClient> Staff() {
        var account = await sql.CreateAdministratorAsync();
        var client = sql.Factory.CreateClient(new() { HandleCookies = false });
        client.DefaultRequestHeaders.Add("Origin", "http://127.0.0.1:3173"); client.DefaultRequestHeaders.Add("X-Sayman-Client", "admin"); client.DefaultRequestHeaders.Add("X-Sayman-Admin", "1");
        var login = await Json(await client.PostAsJsonAsync("/api/auth/password", new { Identifier = account.Username, account.Password })); client.DefaultRequestHeaders.Authorization = new("Bearer", login["accessToken"]!.GetValue<string>());
        var setup = await Json(await client.PostAsJsonAsync("/api/auth/mfa/setup", new { })); client.DefaultRequestHeaders.Authorization = new("Bearer", setup["accessToken"]!.GetValue<string>());
        var session = await Json(await client.PostAsJsonAsync("/api/auth/mfa/verify", new { Code = Totp.Code(setup["secret"]!.GetValue<string>(), DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30) })); client.DefaultRequestHeaders.Authorization = new("Bearer", session["accessToken"]!.GetValue<string>());
        return client;
    }
}
