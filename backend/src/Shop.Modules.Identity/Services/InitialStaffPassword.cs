using Microsoft.EntityFrameworkCore;
using Shop.SharedKernel;

namespace Shop.Modules.Identity;

public sealed partial class AuthService
{
    private AuthResult PendingInitialPassword(ShopUser user) => new(
        CreateAccess(user, [], [], "staff_password_change", 5), 300, null, false, false,
        new { user.Id, user.DisplayName, user.UserName }, RequiresPasswordChange: true);

    public async Task<AuthResult> ChangeInitialStaffPasswordAsync(string userId, string stamp,
        ChangeInitialStaffPasswordInput input, string traceId, CancellationToken ct)
    {
        StaffProvisioningRules.Password(input.NewPassword);
        var displayName = input.DisplayName?.Trim();
        var phone = PersianText.Normalize(input.PhoneNumber ?? "").Replace(" ", "");
        var email = input.Email?.Trim();
        if (displayName is not { Length: >= 3 and <= 100 } || displayName.Any(c => char.IsControl(c) || c is >= '\u202a' and <= '\u202e' or >= '\u2066' and <= '\u2069')
            || !System.Text.RegularExpressions.Regex.IsMatch(phone, @"\A09[0-9]{9}\z")
            || email is not { Length: >= 3 and <= 256 } || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email))
            throw new BusinessException("invalid_staff_profile", "Provide a full name, Iranian mobile number and valid email.");
        await using var transaction = await MfaAccount.BeginAsync(db, userId, ct);
        var user = await MfaAccount.CurrentAsync(users, db, userId, stamp, ct);
        if (!user.ProvisionedByAdministrator || !user.MustChangePassword
            || !(await users.GetRolesAsync(user)).Any(ShopPermissions.Roles.ContainsKey)) throw Invalid();
        if (await users.CheckPasswordAsync(user, input.NewPassword))
            throw new BusinessException("staff_password_reused", "Choose a password different from the initial password.");
        foreach (var validator in users.PasswordValidators)
            Ensure(await validator.ValidateAsync(users, user, input.NewPassword));

        if (await db.Users.AnyAsync(u => u.Id != userId && (u.NormalizedEmail == users.NormalizeEmail(email) || u.PhoneNumber == phone), ct))
            throw new BusinessException("staff_contact_conflict", "This contact belongs to another account.");
        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase)) user.EmailConfirmed = false;
        if (user.PhoneNumber != phone) user.PhoneNumberConfirmed = false;
        user.DisplayName = displayName;
        user.Email = email;
        user.NormalizedEmail = users.NormalizeEmail(email);
        user.PhoneNumber = phone;

        // Stamp rotation consumes this grant and fences concurrent password/MFA transitions.
        user.PasswordHash = users.PasswordHasher.HashPassword(user, input.NewPassword);
        user.MustChangePassword = false;
        user.RequireMfa = true;
        Ensure(await users.UpdateSecurityStampAsync(user));
        await db.Sessions.Where(x => x.UserId == userId && x.RevokedAt == null)
            .ExecuteUpdateAsync(update => update.SetProperty(x => x.RevokedAt, time.GetUtcNow()), ct);
        db.Audit.Add(new() { ActorId = userId, Action = "STAFF_INITIAL_PASSWORD_CHANGED",
            Resource = "/staff/" + userId, TraceId = traceId, At = time.GetUtcNow() });
        await db.SaveChangesAsync(ct);
        var result = PendingMfa(user);
        await transaction.CommitAsync(ct);
        return result;
    }
}
