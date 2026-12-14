using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Shop.Modules.Sales;

namespace Shop.Api.Migrations.Sales;

[DbContext(typeof(SalesDbContext))]
[Migration("20261209124600_CouponsAndRedemptions")]
public sealed class CouponsAndRedemptions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            IF OBJECT_ID(N'[sales].[Coupons]', N'U') IS NULL
            BEGIN
                CREATE TABLE [sales].[Coupons] (
                    [Id] varchar(32) NOT NULL,
                    [Code] nvarchar(64) NOT NULL,
                    [Title] nvarchar(200) NOT NULL,
                    [Description] nvarchar(1000) NULL,
                    [IsActive] bit NOT NULL CONSTRAINT [DF_Coupons_IsActive] DEFAULT 1,
                    [DiscountType] varchar(24) NOT NULL,
                    [DiscountPercent] int NULL,
                    [DiscountAmountRial] bigint NULL,
                    [MaxDiscountRial] bigint NULL,
                    [MinOrderRial] bigint NULL,
                    [MaxOrderRial] bigint NULL,
                    [MinQuantity] int NULL,
                    [FirstOrderOnly] bit NOT NULL CONSTRAINT [DF_Coupons_FirstOrderOnly] DEFAULT 0,
                    [ExcludeDiscountedItems] bit NOT NULL CONSTRAINT [DF_Coupons_ExcludeDiscounted] DEFAULT 0,
                    [AllowedPurchaseKindsJson] nvarchar(200) NULL,
                    [ProductScope] varchar(24) NOT NULL CONSTRAINT [DF_Coupons_ProductScope] DEFAULT 'all',
                    [IncludedProductIdsJson] nvarchar(max) NULL,
                    [ExcludedProductIdsJson] nvarchar(max) NULL,
                    [IncludedCategoryIdsJson] nvarchar(max) NULL,
                    [ExcludedCategoryIdsJson] nvarchar(max) NULL,
                    [IncludedBrandsJson] nvarchar(max) NULL,
                    [IncludedVariantIdsJson] nvarchar(max) NULL,
                    [UserScope] varchar(24) NOT NULL CONSTRAINT [DF_Coupons_UserScope] DEFAULT 'all',
                    [AllowedUserIdsJson] nvarchar(max) NULL,
                    [AllowedPhonesJson] nvarchar(max) NULL,
                    [StartsAt] datetimeoffset NULL,
                    [EndsAt] datetimeoffset NULL,
                    [AllowedDaysOfWeekJson] nvarchar(64) NULL,
                    [DailyStartMinute] int NULL,
                    [DailyEndMinute] int NULL,
                    [MaxTotalUses] int NULL,
                    [MaxUsesPerUser] int NULL,
                    [CurrentUses] int NOT NULL CONSTRAINT [DF_Coupons_CurrentUses] DEFAULT 0,
                    [CreatedAt] datetimeoffset NOT NULL,
                    [UpdatedAt] datetimeoffset NOT NULL,
                    [CreatedBy] nvarchar(64) NOT NULL,
                    [UpdatedBy] nvarchar(64) NOT NULL,
                    [Version] rowversion NOT NULL,
                    CONSTRAINT [PK_Coupons] PRIMARY KEY ([Id]),
                    CONSTRAINT [CK_Coupon_DiscountType] CHECK ([DiscountType] IN ('percentage','fixed_cart','fixed_item','free_shipping')),
                    CONSTRAINT [CK_Coupon_ProductScope] CHECK ([ProductScope] IN ('all','products','categories','brands','variants')),
                    CONSTRAINT [CK_Coupon_UserScope] CHECK ([UserScope] IN ('all','specific_users','new_customers','returning_customers')),
                    CONSTRAINT [CK_Coupon_Percent] CHECK ([DiscountPercent] IS NULL OR [DiscountPercent] BETWEEN 1 AND 100),
                    CONSTRAINT [CK_Coupon_Amounts] CHECK (([DiscountAmountRial] IS NULL OR [DiscountAmountRial] >= 0) AND ([MaxDiscountRial] IS NULL OR [MaxDiscountRial] >= 0) AND ([MinOrderRial] IS NULL OR [MinOrderRial] >= 0) AND ([MaxOrderRial] IS NULL OR [MaxOrderRial] >= 0)),
                    CONSTRAINT [CK_Coupon_DailyMinutes] CHECK (([DailyStartMinute] IS NULL OR [DailyStartMinute] BETWEEN 0 AND 1439) AND ([DailyEndMinute] IS NULL OR [DailyEndMinute] BETWEEN 0 AND 1439)),
                    CONSTRAINT [CK_Coupon_Uses] CHECK ([CurrentUses] >= 0 AND ([MaxTotalUses] IS NULL OR [MaxTotalUses] >= 1) AND ([MaxUsesPerUser] IS NULL OR [MaxUsesPerUser] >= 1))
                );
                CREATE UNIQUE INDEX [IX_Coupons_Code] ON [sales].[Coupons] ([Code]);
                CREATE INDEX [IX_Coupons_IsActive_StartsAt_EndsAt] ON [sales].[Coupons] ([IsActive], [StartsAt], [EndsAt]);
            END;

            IF OBJECT_ID(N'[sales].[CouponRedemptions]', N'U') IS NULL
            BEGIN
                CREATE TABLE [sales].[CouponRedemptions] (
                    [Id] varchar(32) NOT NULL,
                    [CouponId] varchar(32) NOT NULL,
                    [CouponCode] nvarchar(64) NOT NULL,
                    [OrderId] nvarchar(32) NOT NULL,
                    [UserId] nvarchar(64) NOT NULL,
                    [DiscountRial] bigint NOT NULL,
                    [ShippingDiscountRial] bigint NOT NULL CONSTRAINT [DF_CouponRedemptions_Shipping] DEFAULT 0,
                    [OrderSubtotalRial] bigint NOT NULL,
                    [Status] varchar(24) NOT NULL,
                    [CreatedAt] datetimeoffset NOT NULL,
                    [ReleasedAt] datetimeoffset NULL,
                    CONSTRAINT [PK_CouponRedemptions] PRIMARY KEY ([Id]),
                    CONSTRAINT [CK_CouponRedemption_Status] CHECK ([Status] IN ('Reserved','Redeemed','Released')),
                    CONSTRAINT [CK_CouponRedemption_Amounts] CHECK ([DiscountRial] >= 0 AND [ShippingDiscountRial] >= 0 AND [OrderSubtotalRial] >= 0),
                    CONSTRAINT [FK_CouponRedemptions_Coupons_CouponId] FOREIGN KEY ([CouponId]) REFERENCES [sales].[Coupons] ([Id]) ON DELETE NO ACTION,
                    CONSTRAINT [FK_CouponRedemptions_Orders_OrderId] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders] ([Id]) ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX [IX_CouponRedemptions_OrderId] ON [sales].[CouponRedemptions] ([OrderId]);
                CREATE INDEX [IX_CouponRedemptions_CouponId_UserId_Status] ON [sales].[CouponRedemptions] ([CouponId], [UserId], [Status]);
                CREATE INDEX [IX_CouponRedemptions_CreatedAt] ON [sales].[CouponRedemptions] ([CreatedAt]);
            END;

            IF COL_LENGTH(N'sales.CheckoutQuotes', N'CouponCode') IS NULL
                ALTER TABLE [sales].[CheckoutQuotes] ADD [CouponCode] nvarchar(64) NULL;
            IF COL_LENGTH(N'sales.CheckoutQuotes', N'CouponId') IS NULL
                ALTER TABLE [sales].[CheckoutQuotes] ADD [CouponId] varchar(32) NULL;
            IF COL_LENGTH(N'sales.CheckoutQuotes', N'CouponDiscountRial') IS NULL
                ALTER TABLE [sales].[CheckoutQuotes] ADD [CouponDiscountRial] bigint NOT NULL CONSTRAINT [DF_CheckoutQuotes_CouponDiscountRial] DEFAULT 0;

            IF COL_LENGTH(N'sales.Orders', N'CouponCode') IS NULL
                ALTER TABLE [sales].[Orders] ADD [CouponCode] nvarchar(64) NULL;
            IF COL_LENGTH(N'sales.Orders', N'CouponId') IS NULL
                ALTER TABLE [sales].[Orders] ADD [CouponId] varchar(32) NULL;
            IF COL_LENGTH(N'sales.Orders', N'CouponDiscountRial') IS NULL
                ALTER TABLE [sales].[Orders] ADD [CouponDiscountRial] bigint NOT NULL CONSTRAINT [DF_Orders_CouponDiscountRial] DEFAULT 0;
            """);

        migrationBuilder.Sql("""
            IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Order_Amounts' AND parent_object_id = OBJECT_ID(N'[sales].[Orders]'))
                ALTER TABLE [sales].[Orders] DROP CONSTRAINT [CK_Order_Amounts];

            ALTER TABLE [sales].[Orders] WITH CHECK ADD CONSTRAINT [CK_Order_Amounts]
                CHECK ([ItemsSubtotalRial]>=0 AND [GoodsTotalRial]>=[ItemsSubtotalRial] AND [ShippingRial]>=0 AND [CouponDiscountRial]>=0 AND (([TaxBreakdownKnown]=1 AND [TaxRial] IS NOT NULL AND [TaxRial]>=0) OR ([TaxBreakdownKnown]=0 AND [TaxIncluded]=1 AND [TaxRial] IS NULL)) AND [PayableTotalRial]>=0 AND CAST([PayableTotalRial] AS decimal(38,0))=CAST([GoodsTotalRial] AS decimal(38,0))+[ShippingRial]+CASE WHEN [TaxIncluded]=1 THEN 0 ELSE [TaxRial] END-[CouponDiscountRial]);
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP TABLE IF EXISTS [sales].[CouponRedemptions];
            DROP TABLE IF EXISTS [sales].[Coupons];
            """);
    }
}
