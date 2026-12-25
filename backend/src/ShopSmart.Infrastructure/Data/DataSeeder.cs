using Microsoft.EntityFrameworkCore;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Infrastructure.Data;

public static class DataSeeder
{
    public static async Task SeedAsync(ShopSmartDbContext context)
    {
        // 1. Seed Units
        if (!await context.Units.AnyAsync())
        {
            var units = new List<Unit>
            {
                new() { Id = 1, UnitName = "Piece", ShortCode = "pc", IsDecimalAllowed = false },
                new() { Id = 2, UnitName = "Packet", ShortCode = "pkt", IsDecimalAllowed = false },
                new() { Id = 3, UnitName = "Kg", ShortCode = "kg", IsDecimalAllowed = true },
                new() { Id = 4, UnitName = "Gram", ShortCode = "g", IsDecimalAllowed = true },
                new() { Id = 5, UnitName = "Litre", ShortCode = "l", IsDecimalAllowed = true },
                new() { Id = 6, UnitName = "Millilitre", ShortCode = "ml", IsDecimalAllowed = true },
                new() { Id = 7, UnitName = "Box", ShortCode = "box", IsDecimalAllowed = false },
                new() { Id = 8, UnitName = "Saram", ShortCode = "saram", IsDecimalAllowed = false },
                new() { Id = 9, UnitName = "Bag", ShortCode = "bag", IsDecimalAllowed = false },
            };
            await context.Units.AddRangeAsync(units);
            await context.SaveChangesAsync();
        }
        else if (!await context.Units.AnyAsync(u => u.ShortCode == "bag"))
        {
            await context.Units.AddAsync(new Unit { Id = 9, UnitName = "Bag", ShortCode = "bag", IsDecimalAllowed = false });
            await context.SaveChangesAsync();
        }

        // 2. Seed Super Admin
        var superAdmin = await context.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Role == UserRole.SuperAdmin);
        if (superAdmin == null)
        {
            superAdmin = new User
            {
                Name = "System Super Admin",
                Username = "admin",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
                Role = UserRole.SuperAdmin,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            await context.Users.AddAsync(superAdmin);
            await context.SaveChangesAsync();
        }
        else if (!superAdmin.IsActive)
        {
            superAdmin.IsActive = true;
            await context.SaveChangesAsync();
        }
    }
}
