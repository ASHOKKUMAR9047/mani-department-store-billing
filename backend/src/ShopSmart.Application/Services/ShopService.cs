using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class ShopService : IShopService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    // Official 15-character Indian GSTIN regex: 2 state digits, 5 PAN alpha, 4 PAN numeric, 1 PAN alpha, 1 entity code, 'Z', 1 checksum char
    private static readonly Regex GstRegex = new(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$", RegexOptions.Compiled);

    public ShopService(IShopSmartDbContext context, ICurrentShopContext currentShop)
    {
        _context = context;
        _currentShop = currentShop;
    }

    private static void ValidateGstNumber(string? gstNumber)
    {
        if (string.IsNullOrWhiteSpace(gstNumber)) return;

        var trimmed = gstNumber.Trim().ToUpper();
        if (!GstRegex.IsMatch(trimmed))
        {
            throw new ArgumentException($"Invalid GSTIN format '{gstNumber}'. Indian GSTIN must be exactly 15 alphanumeric characters (e.g. 33AAAAA0000A1Z5) following official GST rules.");
        }
    }

    public async Task<ShopDto?> GetCurrentShopAsync()
    {
        if (_currentShop.IsSuperAdmin)
            return null;

        if (!_currentShop.ShopId.HasValue)
            throw new UnauthorizedAccessException("Shop context is missing.");

        var shop = await _context.Shops
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == _currentShop.ShopId.Value);

        return shop == null ? null : MapToDto(shop);
    }

    public async Task<ShopDto> UpdateCurrentShopAsync(UpdateShopRequest request)
    {
        if (!_currentShop.ShopId.HasValue)
            throw new UnauthorizedAccessException("Shop context is missing.");

        var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == _currentShop.ShopId.Value);
        if (shop == null)
            throw new KeyNotFoundException("Shop not found.");

        if (string.IsNullOrWhiteSpace(request.ShopName))
            throw new ArgumentException("Shop Name is required.");

        ValidateGstNumber(request.GSTNumber);

        shop.ShopName = request.ShopName.Trim();
        shop.Address = request.Address?.Trim();
        shop.PhoneNumber = request.PhoneNumber.Trim();
        shop.Email = request.Email?.Trim();
        shop.GSTNumber = string.IsNullOrWhiteSpace(request.GSTNumber) ? null : request.GSTNumber.Trim().ToUpper();
        shop.InvoiceFooter = request.InvoiceFooter?.Trim();

        await _context.SaveChangesAsync();
        return MapToDto(shop);
    }

    public async Task<ShopDto> UpdateShopByIdAsync(Guid shopId, UpdateShopRequest request)
    {
        if (!_currentShop.IsSuperAdmin)
            throw new UnauthorizedAccessException("Only Super Admin can update shops directly.");

        var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId);
        if (shop == null)
            throw new KeyNotFoundException($"Shop with ID {shopId} not found.");

        if (string.IsNullOrWhiteSpace(request.ShopName))
            throw new ArgumentException("Shop Name is required.");

        ValidateGstNumber(request.GSTNumber);

        shop.ShopName = request.ShopName.Trim();
        shop.Address = request.Address?.Trim();
        shop.PhoneNumber = request.PhoneNumber.Trim();
        shop.Email = request.Email?.Trim();
        shop.GSTNumber = string.IsNullOrWhiteSpace(request.GSTNumber) ? null : request.GSTNumber.Trim().ToUpper();
        shop.InvoiceFooter = request.InvoiceFooter?.Trim();
        if (request.IsActive.HasValue)
        {
            shop.IsActive = request.IsActive.Value;
            // Cascade status to all users in this shop automatically
            var shopUsers = await _context.Users.IgnoreQueryFilters().Where(u => u.ShopId == shopId).ToListAsync();
            foreach (var u in shopUsers)
            {
                u.IsActive = shop.IsActive;
            }
        }

        await _context.SaveChangesAsync();
        return MapToDto(shop);
    }

    public async Task<bool> ToggleShopStatusAsync(Guid shopId)
    {
        if (!_currentShop.IsSuperAdmin)
            throw new UnauthorizedAccessException("Only Super Admin can toggle shop status.");

        var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId);
        if (shop == null)
            throw new KeyNotFoundException($"Shop with ID {shopId} not found.");

        shop.IsActive = !shop.IsActive;

        // Cascade status to all users in this shop automatically (No manual change needed!)
        var shopUsers = await _context.Users.IgnoreQueryFilters().Where(u => u.ShopId == shopId).ToListAsync();
        foreach (var u in shopUsers)
        {
            u.IsActive = shop.IsActive;
        }

        await _context.SaveChangesAsync();
        return shop.IsActive;
    }

    public async Task DeleteShopAsync(Guid shopId)
    {
        if (!_currentShop.IsSuperAdmin)
            throw new UnauthorizedAccessException("Only Super Admin can delete a shop.");

        var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId);
        if (shop == null)
            throw new KeyNotFoundException($"Shop with ID {shopId} not found.");

        var users = await _context.Users.IgnoreQueryFilters().Where(u => u.ShopId == shopId).ToListAsync();
        _context.Users.RemoveRange(users);

        var saleItems = await _context.SaleItems.IgnoreQueryFilters().Where(si => si.Sale != null && si.Sale.ShopId == shopId).ToListAsync();
        _context.SaleItems.RemoveRange(saleItems);

        var sales = await _context.Sales.IgnoreQueryFilters().Where(s => s.ShopId == shopId).ToListAsync();
        _context.Sales.RemoveRange(sales);

        var purchaseItems = await _context.PurchaseItems.IgnoreQueryFilters().Where(pi => pi.Purchase != null && pi.Purchase.ShopId == shopId).ToListAsync();
        _context.PurchaseItems.RemoveRange(purchaseItems);

        var purchases = await _context.Purchases.IgnoreQueryFilters().Where(p => p.ShopId == shopId).ToListAsync();
        _context.Purchases.RemoveRange(purchases);

        var stockTxs = await _context.StockTransactions.IgnoreQueryFilters().Where(st => st.ShopId == shopId).ToListAsync();
        _context.StockTransactions.RemoveRange(stockTxs);

        var unitConvs = await _context.ProductUnitConversions.IgnoreQueryFilters().Where(puc => puc.Product != null && puc.Product.ShopId == shopId).ToListAsync();
        _context.ProductUnitConversions.RemoveRange(unitConvs);

        var products = await _context.Products.IgnoreQueryFilters().Where(p => p.ShopId == shopId).ToListAsync();
        _context.Products.RemoveRange(products);

        var categories = await _context.Categories.IgnoreQueryFilters().Where(c => c.ShopId == shopId).ToListAsync();
        _context.Categories.RemoveRange(categories);

        _context.Shops.Remove(shop);
        await _context.SaveChangesAsync();
    }

    public async Task<ShopDto> CreateShopWithOwnerAsync(CreateShopRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ShopName))
            throw new ArgumentException("Shop Name is required.");
        if (string.IsNullOrWhiteSpace(request.OwnerUsername))
            throw new ArgumentException("Owner Username is required.");
        if (string.IsNullOrWhiteSpace(request.OwnerPassword))
            throw new ArgumentException("Owner Password is required.");

        ValidateGstNumber(request.GSTNumber);

        var userExists = await _context.Users.AnyAsync(u => u.Username.ToLower() == request.OwnerUsername.Trim().ToLower());
        if (userExists)
            throw new InvalidOperationException($"Username '{request.OwnerUsername}' is already taken.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            var shop = new Shop
            {
                ShopName = request.ShopName.Trim(),
                Address = request.Address?.Trim(),
                PhoneNumber = request.PhoneNumber.Trim(),
                Email = request.Email?.Trim(),
                GSTNumber = string.IsNullOrWhiteSpace(request.GSTNumber) ? null : request.GSTNumber.Trim().ToUpper(),
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            _context.Shops.Add(shop);
            await _context.SaveChangesAsync();

            var owner = new User
            {
                ShopId = shop.Id,
                Name = request.OwnerName.Trim(),
                Username = request.OwnerUsername.Trim().ToLower(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.OwnerPassword),
                Role = UserRole.ShopOwner,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            _context.Users.Add(owner);

            // Seed default categories for the shop
            var defaultCategories = new[] { "General", "Groceries", "Beverages", "Spices", "Snacks" };
            foreach (var catName in defaultCategories)
            {
                _context.Categories.Add(new Category
                {
                    ShopId = shop.Id,
                    CategoryName = catName,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                });
            }

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return MapToDto(shop);
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<List<ShopDto>> GetAllShopsAsync()
    {
        if (!_currentShop.IsSuperAdmin)
            throw new UnauthorizedAccessException("Only Super Admin can view all shops.");

        return await _context.Shops
            .AsNoTracking()
            .OrderBy(s => s.ShopName)
            .Select(s => MapToDto(s))
            .ToListAsync();
    }

    private static ShopDto MapToDto(Shop s)
    {
        return new ShopDto(
            s.Id,
            s.ShopName,
            s.Address,
            s.PhoneNumber,
            s.Email,
            s.GSTNumber,
            s.LogoUrl,
            s.InvoiceFooter,
            s.IsActive,
            s.CreatedAt
        );
    }
}
