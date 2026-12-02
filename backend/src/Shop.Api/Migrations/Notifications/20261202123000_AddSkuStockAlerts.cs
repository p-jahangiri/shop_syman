using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Shop.Api.Migrations.Notifications
{
    /// <inheritdoc />
    public partial class AddSkuStockAlerts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SkuStockAlerts",
                schema: "notifications",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(32)", unicode: false, maxLength: 32, nullable: false),
                    OwnerId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    VariantId = table.Column<string>(type: "varchar(64)", unicode: false, maxLength: 64, nullable: false),
                    State = table.Column<string>(type: "varchar(16)", unicode: false, maxLength: 16, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    NotifiedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    CancelledAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    NotifiedStockMovementId = table.Column<long>(type: "bigint", nullable: true),
                    Version = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SkuStockAlerts", x => x.Id);
                    table.CheckConstraint("CK_SkuStockAlerts_State", "[State] IN ('active','notified','cancelled')");
                    table.CheckConstraint("CK_SkuStockAlerts_Time", "DATEPART(TZOFFSET,[CreatedAt])=0 AND DATEPART(TZOFFSET,[UpdatedAt])=0 AND ([NotifiedAt] IS NULL OR DATEPART(TZOFFSET,[NotifiedAt])=0) AND ([CancelledAt] IS NULL OR DATEPART(TZOFFSET,[CancelledAt])=0)");
                });

            migrationBuilder.CreateTable(
                name: "SkuStockNotifications",
                schema: "notifications",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(32)", unicode: false, maxLength: 32, nullable: false),
                    Sequence = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    OwnerId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    VariantId = table.Column<string>(type: "varchar(64)", unicode: false, maxLength: 64, nullable: false),
                    SubscriptionId = table.Column<string>(type: "varchar(32)", unicode: false, maxLength: 32, nullable: false),
                    Sku = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    ProductNameFa = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    ProductNameEn = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    AvailableQuantity = table.Column<int>(type: "int", nullable: false),
                    At = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    ReadAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SkuStockNotifications", x => x.Id);
                    table.CheckConstraint("CK_SkuStockNotifications_Qty", "[AvailableQuantity] > 0");
                    table.CheckConstraint("CK_SkuStockNotifications_Time", "DATEPART(TZOFFSET,[At])=0 AND ([ReadAt] IS NULL OR (DATEPART(TZOFFSET,[ReadAt])=0 AND [ReadAt]>=[At]))");
                });

            migrationBuilder.CreateIndex(
                name: "IX_SkuStockAlerts_Variant_State",
                schema: "notifications",
                table: "SkuStockAlerts",
                columns: new[] { "VariantId", "State" });

            migrationBuilder.CreateIndex(
                name: "UX_SkuStockAlerts_Owner_Variant_Active",
                schema: "notifications",
                table: "SkuStockAlerts",
                columns: new[] { "OwnerId", "VariantId" },
                unique: true,
                filter: "[State] = 'active'");

            migrationBuilder.CreateIndex(
                name: "IX_SkuStockNotifications_Owner_Seq",
                schema: "notifications",
                table: "SkuStockNotifications",
                columns: new[] { "OwnerId", "Sequence" });

            migrationBuilder.CreateIndex(
                name: "IX_SkuStockNotifications_Sequence",
                schema: "notifications",
                table: "SkuStockNotifications",
                column: "Sequence",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_SkuStockNotifications_Subscription",
                schema: "notifications",
                table: "SkuStockNotifications",
                column: "SubscriptionId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SkuStockNotifications",
                schema: "notifications");

            migrationBuilder.DropTable(
                name: "SkuStockAlerts",
                schema: "notifications");
        }
    }
}
