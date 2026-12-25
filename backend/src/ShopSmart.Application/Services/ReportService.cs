using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class ReportService : IReportService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public ReportService(IShopSmartDbContext context, ICurrentShopContext currentShop)
    {
        _context = context;
        _currentShop = currentShop;
    }

    private Guid? ResolveTargetShopId(Guid? requestedShopId)
    {
        if (_currentShop.IsSuperAdmin)
        {
            return requestedShopId; // null = platform-wide across all shops, or specific shopId
        }

        if (!_currentShop.ShopId.HasValue)
            throw new UnauthorizedAccessException("Shop context is missing.");

        return _currentShop.ShopId.Value;
    }

    public async Task<List<SalesReportItemDto>> GetSalesReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null)
    {
        var targetShopId = ResolveTargetShopId(shopId);
        var start = fromDate.ToUniversalTime();
        var end = toDate.ToUniversalTime();

        var query = _context.Sales
            .AsNoTracking()
            .Include(s => s.Shop)
            .Include(s => s.Customer)
            .Include(s => s.Items)
            .Where(s => s.SaleDate >= start && s.SaleDate <= end);

        if (targetShopId.HasValue)
        {
            query = query.Where(s => s.ShopId == targetShopId.Value);
        }

        return await query
            .OrderByDescending(s => s.SaleDate)
            .Select(s => new SalesReportItemDto(
                s.Id,
                s.InvoiceNumber,
                s.SaleDate,
                s.Items.Count,
                s.SubTotal,
                s.Discount,
                s.GrandTotal,
                s.PaymentMethod,
                s.Status.ToString(),
                s.Shop != null ? s.Shop.ShopName : null,
                s.CustomerName ?? (s.Customer != null ? s.Customer.CustomerName : null),
                s.PaidAmount,
                s.BalanceDue,
                s.Items.Sum(i => (i.Quantity - i.ReturnedQuantity) * i.CostPriceAtSale)
            ))
            .ToListAsync();
    }

    public async Task<List<PurchaseReportItemDto>> GetPurchaseReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null)
    {
        var targetShopId = ResolveTargetShopId(shopId);
        var start = fromDate.ToUniversalTime();
        var end = toDate.ToUniversalTime();

        var query = _context.Purchases
            .AsNoTracking()
            .Include(p => p.Shop)
            .Include(p => p.Items)
            .Where(p => p.PurchaseDate >= start && p.PurchaseDate <= end);

        if (targetShopId.HasValue)
        {
            query = query.Where(p => p.ShopId == targetShopId.Value);
        }

        return await query
            .OrderByDescending(p => p.PurchaseDate)
            .Select(p => new PurchaseReportItemDto(
                p.Id,
                p.PurchaseNumber,
                p.PurchaseDate,
                p.SupplierName,
                p.Items.Count,
                p.TotalAmount,
                p.Status.ToString(),
                p.Shop != null ? p.Shop.ShopName : null
            ))
            .ToListAsync();
    }

    public async Task<List<StockReportItemDto>> GetStockReportAsync(Guid? shopId = null)
    {
        var targetShopId = ResolveTargetShopId(shopId);

        var query = _context.Products
            .AsNoTracking()
            .Include(p => p.Shop)
            .Include(p => p.Category)
            .Include(p => p.SalesUnit)
            .Where(p => p.IsActive);

        if (targetShopId.HasValue)
        {
            query = query.Where(p => p.ShopId == targetShopId.Value);
        }

        return await query
            .OrderBy(p => p.ProductName)
            .Select(p => new StockReportItemDto(
                p.Id,
                p.ProductName,
                p.Category != null ? p.Category.CategoryName : string.Empty,
                p.CurrentStock,
                p.SalesUnit != null ? p.SalesUnit.UnitName : string.Empty,
                p.PurchasePrice,
                p.CurrentStock * p.PurchasePrice,
                p.MinimumStock,
                p.CurrentStock <= p.MinimumStock,
                p.Shop != null ? p.Shop.ShopName : null
            ))
            .ToListAsync();
    }

    public async Task<List<ProductWiseSaleReportDto>> GetProductWiseSalesReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null)
    {
        var targetShopId = ResolveTargetShopId(shopId);
        var start = fromDate.ToUniversalTime();
        var end = toDate.ToUniversalTime();

        var query = _context.SaleItems
            .AsNoTracking()
            .Include(i => i.Sale)
                .ThenInclude(s => s!.Shop)
            .Include(i => i.Product)
                .ThenInclude(p => p!.Category)
            .Where(i => i.Sale != null && i.Sale.Status == SaleStatus.Completed &&
                        i.Sale.SaleDate >= start && i.Sale.SaleDate <= end);

        if (targetShopId.HasValue)
        {
            query = query.Where(i => i.Sale != null && i.Sale.ShopId == targetShopId.Value);
        }

        var items = await query
            .GroupBy(i => new
            {
                i.ProductId,
                ProductName = i.Product != null ? i.Product.ProductName : "Unknown",
                CategoryName = i.Product != null && i.Product.Category != null ? i.Product.Category.CategoryName : string.Empty,
                ShopName = i.Sale != null && i.Sale.Shop != null ? i.Sale.Shop.ShopName : string.Empty
            })
            .Select(g => new
            {
                g.Key.ProductId,
                g.Key.ProductName,
                g.Key.CategoryName,
                g.Key.ShopName,
                QuantitySold = g.Sum(x => x.Quantity),
                TotalSales = g.Sum(x => x.TotalAmount),
                TotalCost = g.Sum(x => x.Quantity * x.CostPriceAtSale)
            })
            .ToListAsync();

        return items.Select(x => new ProductWiseSaleReportDto(
            x.ProductId,
            x.ProductName,
            x.CategoryName,
            x.QuantitySold,
            x.TotalSales,
            x.TotalCost,
            x.TotalSales - x.TotalCost,
            x.ShopName
        )).OrderByDescending(x => x.TotalSalesAmount).ToList();
    }

    public async Task<ProfitReportDto> GetProfitReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null)
    {
        var productSales = await GetProductWiseSalesReportAsync(fromDate, toDate, shopId);

        var totalRevenue = productSales.Sum(p => p.TotalSalesAmount);
        var totalCogs = productSales.Sum(p => p.TotalCostAmount);
        var grossProfit = totalRevenue - totalCogs;
        var margin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100m : 0m;

        string? shopName = null;
        if (shopId.HasValue)
        {
            var shop = await _context.Shops.AsNoTracking().FirstOrDefaultAsync(s => s.Id == shopId.Value);
            shopName = shop?.ShopName;
        }

        return new ProfitReportDto(
            FromDate: fromDate,
            ToDate: toDate,
            TotalRevenue: totalRevenue,
            CostOfGoodsSold: totalCogs,
            EstimatedGrossProfit: grossProfit,
            ProfitMarginPercentage: Math.Round(margin, 2),
            ShopName: shopName
        );
    }
}
