using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class InventoryService : IInventoryService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public InventoryService(IShopSmartDbContext context, ICurrentShopContext currentShop)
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

    public async Task<List<CurrentStockDto>> GetCurrentStockAsync(string? search = null, bool lowStockOnly = false)
    {
        var shopId = EnsureShopId();
        var query = _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.SalesUnit)
            .Where(p => p.ShopId == shopId && p.IsActive);

        if (lowStockOnly)
            query = query.Where(p => p.CurrentStock <= p.MinimumStock);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p => p.ProductName.ToLower().Contains(term) ||
                                     (p.SKU != null && p.SKU.ToLower().Contains(term)));
        }

        return await query
            .OrderBy(p => p.ProductName)
            .Select(p => new CurrentStockDto(
                p.Id,
                p.ProductName,
                p.SKU,
                p.Category != null ? p.Category.CategoryName : string.Empty,
                p.CurrentStock,
                p.SalesUnit != null ? p.SalesUnit.UnitName : string.Empty,
                p.MinimumStock,
                p.CurrentStock <= p.MinimumStock,
                p.SellingPrice,
                p.PurchasePrice
            ))
            .ToListAsync();
    }

    public async Task<List<CurrentStockDto>> GetLowStockAsync()
    {
        return await GetCurrentStockAsync(null, true);
    }

    public async Task<List<StockTransactionDto>> GetProductHistoryAsync(Guid productId)
    {
        var shopId = EnsureShopId();
        return await _context.StockTransactions
            .AsNoTracking()
            .Include(t => t.Product)
            .Include(t => t.Creator)
            .Where(t => t.ShopId == shopId && t.ProductId == productId)
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new StockTransactionDto(
                t.Id,
                t.ProductId,
                t.Product != null ? t.Product.ProductName : string.Empty,
                t.TransactionType,
                t.ReferenceId,
                t.QuantityIn,
                t.QuantityOut,
                t.BalanceAfter,
                t.Notes,
                t.Creator != null ? t.Creator.Name : "System",
                t.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<bool> AdjustStockAsync(StockAdjustmentRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Quantity <= 0)
            throw new ArgumentException("Adjustment quantity must be greater than zero.");

        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new ArgumentException("Adjustment reason is required.");

        var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == request.ProductId && p.ShopId == shopId);
        if (product == null)
            throw new KeyNotFoundException("Product not found.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            decimal qtyIn = 0;
            decimal qtyOut = 0;

            switch (request.AdjustmentType)
            {
                case StockTransactionType.Adjustment:
                case StockTransactionType.OpeningStock:
                case StockTransactionType.SalesReturn:
                    // Positive manual stock increase (Returns and positive adjustments)
                    qtyIn = request.Quantity;
                    product.CurrentStock += request.Quantity;
                    break;

                case StockTransactionType.Damage:
                case StockTransactionType.MissingStock:
                case StockTransactionType.PurchaseReturn:
                default:
                    // Decrement adjustments
                    if (product.CurrentStock < request.Quantity)
                    {
                        throw new InvalidOperationException(
                            $"Cannot decrease {request.Quantity}. Current available stock is {product.CurrentStock}."
                        );
                    }
                    qtyOut = request.Quantity;
                    product.CurrentStock -= request.Quantity;
                    break;
            }

            product.UpdatedAt = DateTime.UtcNow;

            var stockTx = new StockTransaction
            {
                ShopId = shopId,
                ProductId = product.Id,
                TransactionType = request.AdjustmentType,
                QuantityIn = qtyIn,
                QuantityOut = qtyOut,
                BalanceAfter = product.CurrentStock,
                Notes = $"Adjustment: {request.Reason}",
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };

            _context.StockTransactions.Add(stockTx);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return true;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}

