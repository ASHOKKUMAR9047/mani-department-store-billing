using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Common.Interfaces;

public interface ICurrentShopContext
{
    Guid? ShopId { get; }
    Guid? UserId { get; }
    string? Username { get; }
    UserRole? Role { get; }
    bool IsAuthenticated { get; }
    bool IsSuperAdmin => Role == UserRole.SuperAdmin;
}

