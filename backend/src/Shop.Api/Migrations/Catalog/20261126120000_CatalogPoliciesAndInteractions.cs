using Microsoft.EntityFrameworkCore.Migrations;
namespace Shop.Api.Migrations.Catalog;
public partial class CatalogPoliciesAndInteractions : Migration {
    protected override void Up(MigrationBuilder migrationBuilder) {
        migrationBuilder.Sql("""
            CREATE VIEW [catalog].[VariantDiscountsV1] AS
            SELECT [Id] AS [VariantId], CONVERT(decimal(38,18), CASE WHEN [CompareAtPriceRial] > 0
              THEN CONVERT(decimal(20,0), [CompareAtPriceRial] - [PriceRial]) / CONVERT(decimal(20,0), [CompareAtPriceRial])
              ELSE 0 END) AS [Ratio] FROM [catalog].[Variants]
            """);
        migrationBuilder.AddColumn<string>(name: "VideoUrl", schema: "catalog", table: "UsedItemInspections", type: "nvarchar(1500)", maxLength: 1500, nullable: true);
        migrationBuilder.AddColumn<string>(name: "ReturnPolicyFa", schema: "catalog", table: "Products", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "ReturnPolicyEn", schema: "catalog", table: "Products", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "InsuranceFa", schema: "catalog", table: "Products", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "InsuranceEn", schema: "catalog", table: "Products", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "InsuranceFa", schema: "catalog", table: "Variants", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "InsuranceEn", schema: "catalog", table: "Variants", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "ReturnPolicyFa", schema: "catalog", table: "Brands", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "ReturnPolicyEn", schema: "catalog", table: "Brands", type: "nvarchar(2000)", maxLength: 2000, nullable: false, defaultValue: "");
        migrationBuilder.CreateTable(name: "Interactions", schema: "catalog", columns: table => new {
            Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
            Kind = table.Column<string>(type: "nvarchar(8)", maxLength: 8, nullable: false),
            ProductId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
            Query = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
            At = table.Column<System.DateTimeOffset>(type: "datetimeoffset", nullable: false)
        }, constraints: table => table.PrimaryKey("PK_Interactions", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_Interactions_Kind_At_ProductId", schema: "catalog", table: "Interactions", columns: new[] { "Kind", "At", "ProductId" });
    }
    protected override void Down(MigrationBuilder migrationBuilder) {
        migrationBuilder.Sql("DROP VIEW [catalog].[VariantDiscountsV1]");
        migrationBuilder.DropColumn(name: "VideoUrl", schema: "catalog", table: "UsedItemInspections");
        migrationBuilder.DropTable(name: "Interactions", schema: "catalog");
        migrationBuilder.DropColumn(name: "ReturnPolicyFa", schema: "catalog", table: "Products");
        migrationBuilder.DropColumn(name: "ReturnPolicyEn", schema: "catalog", table: "Products");
        migrationBuilder.DropColumn(name: "InsuranceFa", schema: "catalog", table: "Products");
        migrationBuilder.DropColumn(name: "InsuranceEn", schema: "catalog", table: "Products");
        migrationBuilder.DropColumn(name: "InsuranceFa", schema: "catalog", table: "Variants");
        migrationBuilder.DropColumn(name: "InsuranceEn", schema: "catalog", table: "Variants");
        migrationBuilder.DropColumn(name: "ReturnPolicyFa", schema: "catalog", table: "Brands");
        migrationBuilder.DropColumn(name: "ReturnPolicyEn", schema: "catalog", table: "Brands");
    }
}
