using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.DTOs;

public record LoginRequest(string Username, string Password);

public record LoginResponse(
    string Token,
    Guid UserId,
    string Name,
    string Username,
    UserRole Role,
    Guid? ShopId,
    string? ShopName
);

public record RefreshTokenRequest(string Token);

public record CreateUserRequest(
    string Name,
    string Username,
    string Password,
    UserRole Role
);

public record UpdateUserRequest(
    string Name,
    UserRole Role,
    string? NewPassword
);

public record UserDto(
    Guid Id,
    Guid? ShopId,
    string Name,
    string Username,
    UserRole Role,
    bool IsActive,
    DateTime CreatedAt
);

public record ShopDto(
    Guid Id,
    string ShopName,
    string? Address,
    string PhoneNumber,
    string? Email,
    string? GSTNumber,
    string? LogoUrl,
    string? InvoiceFooter,
    bool IsActive,
    DateTime CreatedAt
);

public record CreateShopRequest(
    string ShopName,
    string? Address,
    string PhoneNumber,
    string? Email,
    string? GSTNumber,
    string OwnerName,
    string OwnerUsername,
    string OwnerPassword
);

public record UpdateShopRequest(
    string ShopName,
    string? Address,
    string PhoneNumber,
    string? Email,
    string? GSTNumber,
    string? InvoiceFooter,
    bool? IsActive = null
);

