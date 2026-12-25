using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class PurchaseService : IPurchaseService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public PurchaseService(IShopSmartDbContext context, ICurrentShopContext currentShop)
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

    public async Task<List<PurchaseDto>> GetPurchasesAsync(DateTime? fromDate = null, DateTime? toDate = null)
    {
        var shopId = EnsureShopId();
        var query = _context.Purchases
            .AsNoTracking()
            .Include(p => p.Creator)
            .Include(p => p.Items)
                .ThenInclude(i => i.Product)
            .Include(p => p.Items)
                .ThenInclude(i => i.Unit)
            .Where(p => p.ShopId == shopId);

        if (fromDate.HasValue)
            query = query.Where(p => p.PurchaseDate >= fromDate.Value.ToUniversalTime());

        if (toDate.HasValue)
            query = query.Where(p => p.PurchaseDate <= toDate.Value.ToUniversalTime());

        var purchases = await query
            .OrderByDescending(p => p.PurchaseDate)
            .ToListAsync();

        return purchases.Select(p => MapToDto(p)).ToList();
    }

    public async Task<PurchaseDto?> GetPurchaseByIdAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var p = await _context.Purchases
            .AsNoTracking()
            .Include(p => p.Creator)
            .Include(p => p.Items)
                .ThenInclude(i => i.Product)
            .Include(p => p.Items)
                .ThenInclude(i => i.Unit)
            .FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);

        return p == null ? null : MapToDto(p);
    }

    public async Task<PurchaseDto> CreatePurchaseAsync(CreatePurchaseRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Items == null || !request.Items.Any())
            throw new ArgumentException("At least one product item is required for purchase.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            var count = await _context.Purchases.CountAsync(p => p.ShopId == shopId);
            var purchaseNumber = $"PUR-{DateTime.UtcNow:yyyyMM}-{count + 1:D4}";

            var purchase = new Purchase
            {
                ShopId = shopId,
                PurchaseNumber = purchaseNumber,
                PurchaseDate = request.PurchaseDate.ToUniversalTime(),
                SupplierName = request.SupplierName?.Trim(),
                Status = PurchaseStatus.Completed,
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };

            decimal totalAmount = 0m;

            foreach (var itemReq in request.Items)
            {
                if (itemReq.Quantity <= 0)
                    throw new ArgumentException("Purchase quantity must be greater than zero.");
                if (itemReq.UnitPrice < 0)
                    throw new ArgumentException("Unit price cannot be negative.");

                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == itemReq.ProductId && p.ShopId == shopId);
                if (product == null)
                    throw new KeyNotFoundException($"Product with ID {itemReq.ProductId} not found.");

                // Calculate base quantity in SalesUnits
                decimal conversionRatio = 1.0m;
                if (itemReq.UnitId == product.PurchaseUnitId && product.PurchaseUnitId != product.SalesUnitId)
                {
                    conversionRatio = product.ConversionQuantity;
                }
                decimal baseQty = itemReq.Quantity * conversionRatio;
                decimal itemTotal = itemReq.Quantity * itemReq.UnitPrice;
                totalAmount += itemTotal;

                // Create PurchaseItem
                var item = new PurchaseItem
                {
                    PurchaseId = purchase.Id,
                    ProductId = product.Id,
                    Quantity = itemReq.Quantity,
                    UnitId = itemReq.UnitId,
                    ConversionQuantityAtPurchase = conversionRatio,
                    BaseQuantity = baseQty,
                    UnitPrice = itemReq.UnitPrice,
                    TotalAmount = itemTotal
                };
                purchase.Items.Add(item);

                // Update product current stock & purchase price
                product.CurrentStock += baseQty;
                product.PurchasePrice = itemReq.UnitPrice / conversionRatio; // Normalise to unit cost
                product.UpdatedAt = DateTime.UtcNow;

                // Create stock audit record
                var stockTx = new StockTransaction
                {
                    ShopId = shopId,
                    ProductId = product.Id,
                    TransactionType = StockTransactionType.Purchase,
                    ReferenceId = purchase.Id,
                    QuantityIn = baseQty,
                    QuantityOut = 0,
                    BalanceAfter = product.CurrentStock,
                    Notes = $"Purchase {purchase.PurchaseNumber}",
                    CreatedBy = userId,
                    CreatedAt = DateTime.UtcNow
                };
                _context.StockTransactions.Add(stockTx);
            }

            purchase.TotalAmount = totalAmount;

            Supplier? supplier = null;
            if (request.SupplierId.HasValue)
            {
                supplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == request.SupplierId.Value && s.ShopId == shopId);
            }

            decimal paidAmount = request.PaidAmount ?? totalAmount;
            purchase.PaidAmount = Math.Min(totalAmount, Math.Max(0, paidAmount));
            purchase.BalanceDue = Math.Max(0, totalAmount - purchase.PaidAmount);
            purchase.SupplierId = supplier?.Id ?? request.SupplierId;
            purchase.SupplierName = supplier?.SupplierName ?? request.SupplierName?.Trim();
            purchase.DueDate = request.DueDate?.ToUniversalTime();

            if (supplier != null && purchase.BalanceDue > 0)
            {
                supplier.OutstandingBalance += purchase.BalanceDue;
                supplier.UpdatedAt = DateTime.UtcNow;
            }

            _context.Purchases.Add(purchase);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return (await GetPurchaseByIdAsync(purchase.Id))!;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<PurchaseDto> UpdatePurchaseAsync(Guid id, CreatePurchaseRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        var purchase = await _context.Purchases
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);

        if (purchase == null)
            throw new KeyNotFoundException("Purchase not found.");

        if (purchase.Status == PurchaseStatus.Cancelled)
            throw new InvalidOperationException("Cannot edit a cancelled purchase.");

        if (request.Items == null || !request.Items.Any())
            throw new ArgumentException("At least one product item is required for purchase.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            // 1. Revert previous stock of existing items
            foreach (var item in purchase.Items)
            {
                var prod = await _context.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId && p.ShopId == shopId);
                if (prod != null)
                {
                    prod.CurrentStock -= item.BaseQuantity;
                    prod.UpdatedAt = DateTime.UtcNow;
                }
            }

            // Remove existing items from database
            _context.PurchaseItems.RemoveRange(purchase.Items);
            purchase.Items.Clear();

            // 2. Apply updated header fields
            purchase.SupplierName = request.SupplierName?.Trim();
            purchase.PurchaseDate = request.PurchaseDate.ToUniversalTime();

            // 3. Process new items
            decimal totalAmount = 0m;
            foreach (var itemReq in request.Items)
            {
                if (itemReq.Quantity <= 0)
                    throw new ArgumentException("Purchase quantity must be greater than zero.");
                if (itemReq.UnitPrice < 0)
                    throw new ArgumentException("Unit price cannot be negative.");

                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == itemReq.ProductId && p.ShopId == shopId);
                if (product == null)
                    throw new KeyNotFoundException($"Product with ID {itemReq.ProductId} not found.");

                decimal conversionRatio = 1.0m;
                if (itemReq.UnitId == product.PurchaseUnitId && product.PurchaseUnitId != product.SalesUnitId)
                {
                    conversionRatio = product.ConversionQuantity;
                }
                decimal baseQty = itemReq.Quantity * conversionRatio;
                decimal itemTotal = itemReq.Quantity * itemReq.UnitPrice;
                totalAmount += itemTotal;

                var item = new PurchaseItem
                {
                    PurchaseId = purchase.Id,
                    ProductId = product.Id,
                    Quantity = itemReq.Quantity,
                    UnitId = itemReq.UnitId,
                    ConversionQuantityAtPurchase = conversionRatio,
                    BaseQuantity = baseQty,
                    UnitPrice = itemReq.UnitPrice,
                    TotalAmount = itemTotal
                };
                purchase.Items.Add(item);

                product.CurrentStock += baseQty;
                product.PurchasePrice = itemReq.UnitPrice / conversionRatio;
                product.UpdatedAt = DateTime.UtcNow;

                var stockTx = new StockTransaction
                {
                    ShopId = shopId,
                    ProductId = product.Id,
                    TransactionType = StockTransactionType.Purchase,
                    ReferenceId = purchase.Id,
                    QuantityIn = baseQty,
                    QuantityOut = 0,
                    BalanceAfter = product.CurrentStock,
                    Notes = $"Edited Purchase {purchase.PurchaseNumber}",
                    CreatedBy = userId,
                    CreatedAt = DateTime.UtcNow
                };
                _context.StockTransactions.Add(stockTx);
            }

            purchase.TotalAmount = totalAmount;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return (await GetPurchaseByIdAsync(purchase.Id))!;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> CancelPurchaseAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        var purchase = await _context.Purchases
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);

        if (purchase == null)
            throw new KeyNotFoundException("Purchase not found.");

        if (purchase.Status == PurchaseStatus.Cancelled)
            throw new InvalidOperationException("Purchase is already cancelled.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            purchase.Status = PurchaseStatus.Cancelled;

            foreach (var item in purchase.Items)
            {
                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId && p.ShopId == shopId);
                if (product != null)
                {
                    product.CurrentStock -= item.BaseQuantity;
                    product.UpdatedAt = DateTime.UtcNow;

                    var stockTx = new StockTransaction
                    {
                        ShopId = shopId,
                        ProductId = product.Id,
                        TransactionType = StockTransactionType.PurchaseCancellation,
                        ReferenceId = purchase.Id,
                        QuantityIn = 0,
                        QuantityOut = item.BaseQuantity,
                        BalanceAfter = product.CurrentStock,
                        Notes = $"Cancelled Purchase {purchase.PurchaseNumber}",
                        CreatedBy = userId,
                        CreatedAt = DateTime.UtcNow
                    };
                    _context.StockTransactions.Add(stockTx);
                }
            }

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

    private static PurchaseDto MapToDto(Purchase p)
    {
        return new PurchaseDto(
            p.Id,
            p.PurchaseNumber,
            p.PurchaseDate,
            p.SupplierId,
            p.SupplierName,
            p.TotalAmount,
            p.PaidAmount,
            p.BalanceDue,
            p.DueDate,
            p.Status,
            p.CreatedBy,
            p.Creator?.Name ?? "Unknown",
            p.CreatedAt,
            p.Items.Select(i => new PurchaseItemDto(
                i.Id,
                i.ProductId,
                i.Product?.ProductName ?? "Unknown",
                i.Quantity,
                i.UnitId,
                i.Unit?.UnitName ?? string.Empty,
                i.ConversionQuantityAtPurchase,
                i.BaseQuantity,
                i.UnitPrice,
                i.TotalAmount
            )).ToList()
        );
    }
}

