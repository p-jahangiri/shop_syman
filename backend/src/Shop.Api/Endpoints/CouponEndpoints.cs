using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Shop.Modules.Identity;
using Shop.Modules.Sales;

public sealed class IdentityCouponUserPhoneReader(IdentityDbContext identity) : ICouponUserPhoneReader
{
    public async Task<string?> ReadCanonicalPhoneAsync(string userId, CancellationToken ct) =>
        await identity.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.CanonicalPhone)
            .SingleOrDefaultAsync(ct);
}

public sealed record CouponToggleInput(bool IsActive);

public static class CouponEndpoints
{
    public static void MapCoupons(this WebApplication app, RouteGroupBuilder admin, string[] origins)
    {
        // Customer / Guest validation endpoint
        var pub = app.MapGroup("/api/coupons").RequireRateLimiting("cart");
        pub.AddEndpointFilter(InputValidation.Filter);
        pub.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            if (!HttpMethods.IsGet(http.Request.Method) && !origins.Contains(http.Request.Headers.Origin.ToString(), StringComparer.Ordinal))
                return Results.StatusCode(403);
            return await next(context);
        });
        pub.MapPost("/validate", async (CouponValidateInput input, HttpContext http, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.ValidateForCustomerAsync(CartEndpoints.Identity(http), input, ct)))
            .AllowAnonymous();

        // Admin CRUD & analytics endpoints
        var adminCoupons = admin.MapGroup("/coupons");
        adminCoupons.MapGet("", async (string? q, string? status, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.ListAdminAsync(q, status, ct))).RequireAuthorization("sales.read");
        adminCoupons.MapGet("/{id}", async (string id, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.GetAdminAsync(id, ct))).RequireAuthorization("sales.read");
        adminCoupons.MapPost("", async (CouponUpsertInput input, ClaimsPrincipal user, CouponService service, CancellationToken ct) =>
        {
            var created = await service.CreateAdminAsync(input, user.FindFirstValue("sub") ?? "admin", ct);
            return Results.Created($"/api/admin/coupons/{created.Id}", created);
        }).RequireAuthorization("sales.write");
        adminCoupons.MapPut("/{id}", async (string id, CouponUpsertInput input, ClaimsPrincipal user, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.UpdateAdminAsync(id, input, user.FindFirstValue("sub") ?? "admin", ct))).RequireAuthorization("sales.write");
        adminCoupons.MapPatch("/{id}/toggle", async (string id, CouponToggleInput input, ClaimsPrincipal user, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.ToggleAdminAsync(id, input.IsActive, user.FindFirstValue("sub") ?? "admin", ct))).RequireAuthorization("sales.write");
        adminCoupons.MapDelete("/{id}", async (string id, ClaimsPrincipal user, CouponService service, CancellationToken ct) =>
        {
            var hardDeleted = await service.DeleteAdminAsync(id, user.FindFirstValue("sub") ?? "admin", ct);
            return Results.Ok(new { deleted = true, hardDeleted });
        }).RequireAuthorization("sales.write");
        adminCoupons.MapGet("/{id}/redemptions", async (string id, CouponService service, CancellationToken ct) =>
            Results.Ok(await service.ListRedemptionsAsync(id, ct))).RequireAuthorization("sales.read");
    }
}
