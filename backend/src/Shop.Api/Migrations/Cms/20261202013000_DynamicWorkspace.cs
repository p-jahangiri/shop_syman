using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Shop.Api.Migrations.Cms
{
    /// <inheritdoc />
    public partial class DynamicWorkspace : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AdminDynamicFieldDefinitions",
                schema: "cms",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    EntityKey = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    FieldKey = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    LabelFa = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    LabelEn = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    DescriptionFa = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    FieldType = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    OptionsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ValidationJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DefaultValueJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SectionKey = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    ShowInTable = table.Column<bool>(type: "bit", nullable: false),
                    ShowInForm = table.Column<bool>(type: "bit", nullable: false),
                    Filterable = table.Column<bool>(type: "bit", nullable: false),
                    Sortable = table.Column<bool>(type: "bit", nullable: false),
                    ReadOnly = table.Column<bool>(type: "bit", nullable: false),
                    RequiredPermission = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Version = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdminDynamicFieldDefinitions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AdminGridLayouts",
                schema: "cms",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    GridKey = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    OwnerUserId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                    LayoutName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    LayoutJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    IsDefault = table.Column<bool>(type: "bit", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Version = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdminGridLayouts", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AdminMenuConfigs",
                schema: "cms",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    ConfigJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Version = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdminMenuConfigs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DynamicRecordValues",
                schema: "cms",
                columns: table => new
                {
                    EntityKey = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    RecordId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    DynamicFieldsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Version = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DynamicRecordValues", x => new { x.EntityKey, x.RecordId });
                });

            migrationBuilder.CreateIndex(
                name: "IX_AdminDynamicFieldDefinitions_EntityKey_FieldKey",
                schema: "cms",
                table: "AdminDynamicFieldDefinitions",
                columns: new[] { "EntityKey", "FieldKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdminDynamicFieldDefinitions_EntityKey_IsActive_SortOrder",
                schema: "cms",
                table: "AdminDynamicFieldDefinitions",
                columns: new[] { "EntityKey", "IsActive", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_AdminGridLayouts_GridKey_OwnerUserId",
                schema: "cms",
                table: "AdminGridLayouts",
                columns: new[] { "GridKey", "OwnerUserId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "AdminDynamicFieldDefinitions", schema: "cms");
            migrationBuilder.DropTable(name: "AdminGridLayouts", schema: "cms");
            migrationBuilder.DropTable(name: "AdminMenuConfigs", schema: "cms");
            migrationBuilder.DropTable(name: "DynamicRecordValues", schema: "cms");
        }
    }
}
