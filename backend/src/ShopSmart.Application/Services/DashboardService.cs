using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class DashboardService : IDashboardService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public DashboardService(IShopSmartDbContext context, ICurrentShopContext currentShop)
    {
        _context = context;
        _currentShop = currentShop;
    }

    private Guid EnsureShopId()
    {
        if (!_currentShop.ShopId.HasValue)
            throw new UnauthorizedAccessException("Shop context is missing.");
        return _currentShop.ShopId.Value;
    }

    public async Task<DashboardSummaryDto> GetSummaryAsync()
    {
        var todayUtc = DateTime.UtcNow.Date;

        var todaySalesQuery = _context.Sales
            .AsNoTracking()
            .Where(s => s.Status == SaleStatus.Completed && s.SaleDate >= todayUtc);

        var productsQuery = _context.Products
            .AsNoTracking()
            .Where(p => p.IsActive);

        var purchasesQuery = _context.Purchases
            .AsNoTracking()
            .Where(p => p.Status == PurchaseStatus.Completed && p.PurchaseDate >= todayUtc);

        if (!_currentShop.IsSuperAdmin)
        {
            var shopId = EnsureShopId();
            todaySalesQuery = todaySalesQuery.Where(s => s.ShopId == shopId);
            productsQuery = productsQuery.Where(p => p.ShopId == shopId);
            purchasesQuery = purchasesQuery.Where(p => p.ShopId == shopId);
        }

        var todaysSales = await todaySalesQuery.SumAsync(s => s.GrandTotal);
        var todaysCogs = await todaySalesQuery
            .SelectMany(s => s.Items)
            .SumAsync(i => (i.Quantity - i.ReturnedQuantity) * i.CostPriceAtSale);
        var todaysReturnedAmount = await todaySalesQuery
            .SelectMany(s => s.Items)
            .SumAsync(i => i.ReturnedQuantity * i.UnitPrice);
        var netTodaysSales = Math.Max(0m, todaysSales - todaysReturnedAmount);
        var todaysProfit = netTodaysSales - todaysCogs;

        var todaysBillsCount = await todaySalesQuery.CountAsync();
        var totalProducts = await productsQuery.CountAsync();
        var totalStock = await productsQuery.SumAsync(p => p.CurrentStock);
        var lowStockCount = await productsQuery.CountAsync(p => p.CurrentStock <= p.MinimumStock);
        var todaysPurchases = await purchasesQuery.SumAsync(p => p.TotalAmount);

        return new DashboardSummaryDto(
            TodaysSales: netTodaysSales,
            TodaysBillsCount: todaysBillsCount,
            TotalProducts: totalProducts,
            TotalStockItems: totalStock,
            LowStockCount: lowStockCount,
            TodaysPurchases: todaysPurchases,
            TodaysProfit: todaysProfit
        );
    }

    public async Task<List<RecentSaleSummaryDto>> GetRecentSalesAsync(int limit = 5)
    {
        var query = _context.Sales
            .AsNoTracking()
            .Include(s => s.Customer)
            .AsQueryable();
        if (!_currentShop.IsSuperAdmin)
        {
            var shopId = EnsureShopId();
            query = query.Where(s => s.ShopId == shopId);
        }

        return await query
            .OrderByDescending(s => s.SaleDate)
            .Take(limit)
            .Select(s => new RecentSaleSummaryDto(
                s.Id,
                s.InvoiceNumber,
                s.SaleDate,
                s.GrandTotal,
                s.PaymentMethod,
                s.Items.Count,
                s.CustomerName ?? (s.Customer != null ? s.Customer.CustomerName : null),
                s.PaidAmount,
                s.BalanceDue
            ))
            .ToListAsync();
    }

    public async Task<List<CurrentStockDto>> GetLowStockAsync(int limit = 5)
    {
        var query = _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.SalesUnit)
            .Where(p => p.IsActive && p.CurrentStock <= p.MinimumStock);

        if (!_currentShop.IsSuperAdmin)
        {
            var shopId = EnsureShopId();
            query = query.Where(p => p.ShopId == shopId);
        }

        var items = await query
            .Select(p => new CurrentStockDto(
                p.Id,
                p.ProductName,
                p.SKU,
                p.Category != null ? p.Category.CategoryName : string.Empty,
                p.CurrentStock,
                p.SalesUnit != null ? p.SalesUnit.UnitName : string.Empty,
                p.MinimumStock,
                true,
                p.SellingPrice,
                p.PurchasePrice
            ))
            .ToListAsync();

        return items
            .OrderBy(p => p.CurrentStock)
            .Take(limit)
            .ToList();
    }

    public async Task<List<TopProductDto>> GetTopSellingProductsAsync(int limit = 5)
    {
        var query = _context.SaleItems
            .AsNoTracking()
            .Include(i => i.Product)
            .Where(i => i.Sale != null && i.Sale.Status == SaleStatus.Completed);

        if (!_currentShop.IsSuperAdmin)
        {
            var shopId = EnsureShopId();
            query = query.Where(i => i.Sale!.ShopId == shopId);
        }

        var grouped = await query
            .GroupBy(i => new { i.ProductId, ProductName = i.Product != null ? i.Product.ProductName : "Unknown" })
            .Select(g => new
            {
                g.Key.ProductId,
                g.Key.ProductName,
                QuantitySold = g.Sum(x => x.Quantity),
                TotalRevenue = g.Sum(x => x.TotalAmount)
            })
            .ToListAsync();

        return grouped
            .OrderByDescending(x => x.QuantitySold)
            .Take(limit)
            .Select(x => new TopProductDto(x.ProductId, x.ProductName, x.QuantitySold, x.TotalRevenue))
            .ToList();
    }
}
