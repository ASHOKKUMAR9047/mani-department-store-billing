using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class AuthService : IAuthService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;
    private readonly IConfiguration _config;

    public AuthService(IShopSmartDbContext context, ICurrentShopContext currentShop, IConfiguration config)
    {
        _context = context;
        _currentShop = currentShop;
        _config = config;
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request)
    {
        var user = await _context.Users
            .Include(u => u.Shop)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == request.Username.Trim().ToLower());

        if (user == null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedAccessException("Invalid username or password.");
        }

        // Super Admin is always active
        if (user.Role == UserRole.SuperAdmin && !user.IsActive)
        {
            user.IsActive = true;
            await _context.SaveChangesAsync();
        }

        // If the shop is active and this is the Shop Owner, ensure owner is active
        if (user.ShopId.HasValue && user.Shop != null && user.Shop.IsActive && user.Role == UserRole.ShopOwner && !user.IsActive)
        {
            user.IsActive = true;
            await _context.SaveChangesAsync();
        }

        if (!user.IsActive)
        {
            throw new UnauthorizedAccessException("Your user account has been deactivated. Please contact your administrator.");
        }

        if (user.ShopId.HasValue && user.Shop != null && !user.Shop.IsActive)
        {
            throw new UnauthorizedAccessException("The shop associated with this account is inactive.");
        }

        var token = GenerateJwtToken(user);

        return new LoginResponse(
            Token: token,
            UserId: user.Id,
            Name: user.Name,
            Username: user.Username,
            Role: user.Role,
            ShopId: user.ShopId,
            ShopName: user.Shop?.ShopName
        );
    }

    public async Task<List<UserDto>> GetUsersAsync()
    {
        var query = _context.Users.AsNoTracking();

        if (!_currentShop.IsSuperAdmin)
        {
            if (!_currentShop.ShopId.HasValue)
                throw new UnauthorizedAccessException("Shop context is missing.");
            query = query.Where(u => u.ShopId == _currentShop.ShopId.Value);
        }

        return await query
            .OrderBy(u => u.Name)
            .Select(u => new UserDto(
                u.Id,
                u.ShopId,
                u.Name,
                u.Username,
                u.Role,
                u.IsActive,
                u.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<UserDto> CreateUserAsync(CreateUserRequest request)
    {
        if (!_currentShop.ShopId.HasValue && !_currentShop.IsSuperAdmin)
            throw new UnauthorizedAccessException("Shop context is required to create a user.");

        var existing = await _context.Users.AnyAsync(u => u.Username.ToLower() == request.Username.Trim().ToLower());
        if (existing)
            throw new InvalidOperationException($"Username '{request.Username}' is already taken.");

        var user = new User
        {
            ShopId = _currentShop.ShopId,
            Name = request.Name.Trim(),
            Username = request.Username.Trim().ToLower(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = request.Role,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        return new UserDto(user.Id, user.ShopId, user.Name, user.Username, user.Role, user.IsActive, user.CreatedAt);
    }

    public async Task<UserDto> UpdateUserAsync(Guid userId, UpdateUserRequest request)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            throw new KeyNotFoundException("User not found.");

        if (!_currentShop.IsSuperAdmin && user.ShopId != _currentShop.ShopId)
            throw new UnauthorizedAccessException("Cannot modify user from another shop.");

        user.Name = request.Name.Trim();
        user.Role = request.Role;

        if (!string.IsNullOrWhiteSpace(request.NewPassword))
        {
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        }

        await _context.SaveChangesAsync();

        return new UserDto(user.Id, user.ShopId, user.Name, user.Username, user.Role, user.IsActive, user.CreatedAt);
    }

    public async Task<bool> ToggleUserStatusAsync(Guid userId)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            throw new KeyNotFoundException("User not found.");

        if (!_currentShop.IsSuperAdmin && user.ShopId != _currentShop.ShopId)
            throw new UnauthorizedAccessException("Cannot modify user from another shop.");

        user.IsActive = !user.IsActive;
        await _context.SaveChangesAsync();
        return user.IsActive;
    }

    private string GenerateJwtToken(User user)
    {
        var jwtKey = _config["Jwt:Key"] ?? "ShopSmart_SuperSecret_Jwt_Security_Key_2026_ShopSaaS!";
        var issuer = _config["Jwt:Issuer"] ?? "ShopSmart";
        var audience = _config["Jwt:Audience"] ?? "ShopSmartApp";

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new("name", user.Name),
            new(ClaimTypes.Role, user.Role.ToString()),
        };

        if (user.ShopId.HasValue)
        {
            claims.Add(new Claim("ShopId", user.ShopId.Value.ToString()));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

