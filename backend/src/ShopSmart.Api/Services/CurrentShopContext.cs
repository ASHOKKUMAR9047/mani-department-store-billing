using System.Security.Claims;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Api.Services;

public class CurrentShopContext : ICurrentShopContext
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentShopContext(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    private ClaimsPrincipal? User => _httpContextAccessor.HttpContext?.User;

    public Guid? ShopId
    {
        get
        {
            var claim = User?.FindFirst("ShopId")?.Value;
            if (Guid.TryParse(claim, out var shopId))
                return shopId;
            return null;
        }
    }

    public Guid? UserId
    {
        get
        {
            var claim = User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (Guid.TryParse(claim, out var userId))
                return userId;
            return null;
        }
    }

    public string? Username => User?.Identity?.Name;

    public UserRole? Role
    {
        get
        {
            var roleClaim = User?.FindFirst(ClaimTypes.Role)?.Value;
            if (Enum.TryParse<UserRole>(roleClaim, out var role))
                return role;
            return null;
        }
    }

    public bool IsAuthenticated => User?.Identity?.IsAuthenticated ?? false;
}

