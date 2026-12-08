using Microsoft.EntityFrameworkCore.Migrations;
namespace Shop.Api.Migrations.Sales;
public partial class ProductSalesProjection : Migration {
    protected override void Up(MigrationBuilder migrationBuilder) {
        migrationBuilder.Sql("""
            CREATE VIEW [sales].[ProductSalesV1] AS
            SELECT lines.ProductId, MIN(lines.Name) AS Name, SUM(CONVERT(bigint, lines.Quantity)) AS SoldQuantity,
              SUM(CONVERT(decimal(38,0), lines.LineTotalRial)) AS RevenueRial
            FROM (
              SELECT l.ProductId, l.Name, l.Quantity, l.LineTotalRial FROM sales.OrderLines l
              JOIN sales.Orders o ON o.Id=l.OrderId
              WHERE o.SnapshotVersion IS NULL AND o.ContainsDemo=0 AND o.State IN ('Paid','CreditApproved','Fulfilled')
              UNION ALL
              SELECT l.ProductId, l.Name, l.Quantity, l.LineTotalRial FROM sales.OrderLinesV2 l
              JOIN sales.Orders o ON o.Id=l.OrderId
              WHERE o.SnapshotVersion=2 AND o.ContainsDemo=0 AND l.ContainsDemo=0 AND o.State IN ('Paid','CreditApproved','Fulfilled')
            ) lines GROUP BY lines.ProductId
            """);
    }
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("DROP VIEW [sales].[ProductSalesV1]");
}
