using ShopSmart.Application.DTOs;

namespace ShopSmart.Application.Interfaces;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(LoginRequest request);
    Task<List<UserDto>> GetUsersAsync();
    Task<UserDto> CreateUserAsync(CreateUserRequest request);
    Task<UserDto> UpdateUserAsync(Guid userId, UpdateUserRequest request);
    Task<bool> ToggleUserStatusAsync(Guid userId);
}

