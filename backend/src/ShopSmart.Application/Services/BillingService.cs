using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class BillingService : IBillingService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public BillingService(IShopSmartDbContext context, ICurrentShopContext currentShop)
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

    public async Task<List<SaleDto>> GetSalesAsync(DateTime? fromDate = null, DateTime? toDate = null)
    {
        var shopId = EnsureShopId();
        var query = _context.Sales
            .AsNoTracking()
            .Include(s => s.Creator)
            .Include(s => s.Payments)
            .Include(s => s.Items)
                .ThenInclude(i => i.Product)
            .Include(s => s.Items)
                .ThenInclude(i => i.Unit)
            .Where(s => s.ShopId == shopId);

        if (fromDate.HasValue)
            query = query.Where(s => s.SaleDate >= fromDate.Value.ToUniversalTime());

        if (toDate.HasValue)
            query = query.Where(s => s.SaleDate <= toDate.Value.ToUniversalTime());

        var sales = await query
            .OrderByDescending(s => s.SaleDate)
            .ToListAsync();

        return sales.Select(s => MapToDto(s)).ToList();
    }

    public async Task<SaleDto?> GetSaleByIdAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var s = await _context.Sales
            .AsNoTracking()
            .Include(s => s.Creator)
            .Include(s => s.Payments)
            .Include(s => s.Items)
                .ThenInclude(i => i.Product)
            .Include(s => s.Items)
                .ThenInclude(i => i.Unit)
            .FirstOrDefaultAsync(s => s.Id == id && s.ShopId == shopId);

        return s == null ? null : MapToDto(s);
    }

    public async Task<SaleDto> CreateSaleAsync(CreateSaleRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Items == null || !request.Items.Any())
            throw new ArgumentException("At least one product item is required for completing a sale.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            var count = await _context.Sales.CountAsync(s => s.ShopId == shopId);
            var invoiceNumber = $"INV-{DateTime.UtcNow:yyyyMM}-{count + 1:D4}";

            var sale = new Sale
            {
                ShopId = shopId,
                InvoiceNumber = invoiceNumber,
                SaleDate = DateTime.UtcNow,
                Discount = request.Discount < 0 ? 0 : request.Discount,
                PaymentMethod = request.PaymentMethod,
                Status = SaleStatus.Completed,
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };

            decimal subTotal = 0m;

            foreach (var itemReq in request.Items)
            {
                if (itemReq.Quantity <= 0)
                    throw new ArgumentException("Sale quantity must be greater than zero.");

                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == itemReq.ProductId && p.ShopId == shopId);
                if (product == null)
                    throw new KeyNotFoundException($"Product with ID {itemReq.ProductId} not found.");

                if (!product.IsActive)
                    throw new InvalidOperationException($"Product '{product.ProductName}' is inactive and cannot be billed.");

                // Validate stock availability
                if (product.CurrentStock < itemReq.Quantity)
                {
                    throw new InvalidOperationException(
                        $"Insufficient stock for '{product.ProductName}'. Available: {product.CurrentStock}, Requested: {itemReq.Quantity}."
                    );
                }

                decimal itemTotal = itemReq.Quantity * itemReq.UnitPrice;
                subTotal += itemTotal;

                var item = new SaleItem
                {
                    SaleId = sale.Id,
                    ProductId = product.Id,
                    Quantity = itemReq.Quantity,
                    ReturnedQuantity = 0,
                    UnitId = itemReq.UnitId,
                    UnitPrice = itemReq.UnitPrice,
                    CostPriceAtSale = product.PurchasePrice, // Snapshot cost price
                    TotalAmount = itemTotal
                };
                sale.Items.Add(item);

                // Reduce stock
                product.CurrentStock -= itemReq.Quantity;
                product.UpdatedAt = DateTime.UtcNow;

                // Record stock audit transaction
                var stockTx = new StockTransaction
                {
                    ShopId = shopId,
                    ProductId = product.Id,
                    TransactionType = StockTransactionType.Sale,
                    ReferenceId = sale.Id,
                    QuantityIn = 0,
                    QuantityOut = itemReq.Quantity,
                    BalanceAfter = product.CurrentStock,
                    Notes = $"Sale Invoice {sale.InvoiceNumber}",
                    CreatedBy = userId,
                    CreatedAt = DateTime.UtcNow
                };
                _context.StockTransactions.Add(stockTx);
            }

            sale.SubTotal = subTotal;
            sale.GrandTotal = Math.Max(0, subTotal - sale.Discount);

            // Customer & Payment Tender Logic
            Customer? customer = null;
            if (request.CustomerId.HasValue)
            {
                customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == request.CustomerId.Value && c.ShopId == shopId);
            }

            if (request.PaymentMethod == PaymentMethod.Credit)
            {
                if (customer == null && string.IsNullOrWhiteSpace(request.CustomerName))
                    throw new ArgumentException("A customer must be selected for Credit (Udhaar) sales.");

                if (customer != null)
                {
                    if (customer.CreditLimit > 0 && (customer.OutstandingBalance + sale.GrandTotal) > customer.CreditLimit)
                    {
                        throw new InvalidOperationException(
                            $"Credit limit of ₹{customer.CreditLimit:F2} exceeded for {customer.CustomerName}. Current outstanding is ₹{customer.OutstandingBalance:F2}."
                        );
                    }
                    customer.OutstandingBalance += sale.GrandTotal;
                    customer.UpdatedAt = DateTime.UtcNow;
                }

                sale.PaidAmount = 0m;
                sale.BalanceDue = sale.GrandTotal;
            }
            else if (request.PaymentMethod == PaymentMethod.Split)
            {
                if (request.SplitPayments == null || !request.SplitPayments.Any())
                    throw new ArgumentException("Split payments breakdown is required.");

                decimal splitSum = request.SplitPayments.Sum(p => p.Amount);
                if (Math.Abs(splitSum - sale.GrandTotal) > 0.05m)
                    throw new ArgumentException($"Split payments sum (₹{splitSum:F2}) does not match invoice total (₹{sale.GrandTotal:F2}).");

                foreach (var sp in request.SplitPayments)
                {
                    sale.Payments.Add(new SalePayment
                    {
                        SaleId = sale.Id,
                        PaymentMethod = sp.Method,
                        Amount = sp.Amount,
                        ReferenceNumber = sp.ReferenceNumber
                    });
                }

                sale.PaidAmount = sale.GrandTotal;
                sale.BalanceDue = 0m;
            }
            else
            {
                // Full Cash / UPI / Card
                sale.PaidAmount = sale.GrandTotal;
                sale.BalanceDue = 0m;
                sale.Payments.Add(new SalePayment
                {
                    SaleId = sale.Id,
                    PaymentMethod = request.PaymentMethod,
                    Amount = sale.GrandTotal
                });
            }

            sale.CustomerId = customer?.Id ?? request.CustomerId;
            sale.CustomerName = customer?.CustomerName ?? request.CustomerName?.Trim();
            sale.CustomerPhone = customer?.PhoneNumber ?? request.CustomerPhone?.Trim();

            _context.Sales.Add(sale);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return (await GetSaleByIdAsync(sale.Id))!;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<SaleReturnResultDto> ReturnSaleAsync(Guid saleId, ReturnSaleRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        var sale = await _context.Sales
            .Include(s => s.Items)
            .Include(s => s.Customer)
            .FirstOrDefaultAsync(s => s.Id == saleId && s.ShopId == shopId);

        if (sale == null) throw new KeyNotFoundException("Sale not found.");
        if (sale.Status == SaleStatus.Cancelled) throw new InvalidOperationException("Sale is already cancelled.");

        if (request.Items == null || !request.Items.Any())
            throw new ArgumentException("At least one return item is required.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            decimal totalRefund = 0m;
            decimal totalRestocked = 0m;

            foreach (var retReq in request.Items)
            {
                if (retReq.Quantity <= 0) continue;

                var saleItem = sale.Items.FirstOrDefault(i => i.ProductId == retReq.ProductId);
                if (saleItem == null)
                    throw new KeyNotFoundException($"Product with ID {retReq.ProductId} was not found on this invoice.");

                decimal remainingBilled = saleItem.Quantity - saleItem.ReturnedQuantity;
                if (retReq.Quantity > remainingBilled)
                {
                    throw new InvalidOperationException($"Cannot return {retReq.Quantity} units. Only {remainingBilled} available to return.");
                }

                saleItem.ReturnedQuantity += retReq.Quantity;

                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == retReq.ProductId && p.ShopId == shopId);
                if (product != null)
                {
                    product.CurrentStock += retReq.Quantity;
                    product.UpdatedAt = DateTime.UtcNow;

                    var stockTx = new StockTransaction
                    {
                        ShopId = shopId,
                        ProductId = product.Id,
                        TransactionType = StockTransactionType.SalesReturn,
                        ReferenceId = sale.Id,
                        QuantityIn = retReq.Quantity,
                        QuantityOut = 0,
                        BalanceAfter = product.CurrentStock,
                        Notes = $"Sales Return Invoice {sale.InvoiceNumber}: {retReq.Reason ?? "Customer Return"}",
                        CreatedBy = userId,
                        CreatedAt = DateTime.UtcNow
                    };
                    _context.StockTransactions.Add(stockTx);
                }

                decimal itemRefund = retReq.Quantity * saleItem.UnitPrice;
                totalRefund += itemRefund;
                totalRestocked += retReq.Quantity;
            }

            // If customer was on credit, reduce outstanding debt
            if (sale.PaymentMethod == PaymentMethod.Credit && sale.Customer != null)
            {
                sale.Customer.OutstandingBalance = Math.Max(0, sale.Customer.OutstandingBalance - totalRefund);
                sale.BalanceDue = Math.Max(0, sale.BalanceDue - totalRefund);
            }

            // Check if all items are completely returned
            if (sale.Items.All(i => i.Quantity == i.ReturnedQuantity))
            {
                sale.Status = SaleStatus.Cancelled;
            }

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return new SaleReturnResultDto(
                sale.Id,
                totalRefund,
                totalRestocked,
                $"Successfully returned {totalRestocked} items. Total refund: ₹{totalRefund:F2}"
            );
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> CancelSaleAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        var sale = await _context.Sales
            .Include(s => s.Items)
            .FirstOrDefaultAsync(s => s.Id == id && s.ShopId == shopId);

        if (sale == null)
            throw new KeyNotFoundException("Sale not found.");

        if (sale.Status == SaleStatus.Cancelled)
            throw new InvalidOperationException("Sale is already cancelled.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            sale.Status = SaleStatus.Cancelled;

            foreach (var item in sale.Items)
            {
                var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId && p.ShopId == shopId);
                if (product != null)
                {
                    product.CurrentStock += item.Quantity;
                    product.UpdatedAt = DateTime.UtcNow;

                    var stockTx = new StockTransaction
                    {
                        ShopId = shopId,
                        ProductId = product.Id,
                        TransactionType = StockTransactionType.SaleCancellation,
                        ReferenceId = sale.Id,
                        QuantityIn = item.Quantity,
                        QuantityOut = 0,
                        BalanceAfter = product.CurrentStock,
                        Notes = $"Cancelled Sale Invoice {sale.InvoiceNumber}",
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

    public async Task<InvoiceDto?> GetInvoiceAsync(Guid saleId)
    {
        var shopId = EnsureShopId();
        var sale = await _context.Sales
            .AsNoTracking()
            .Include(s => s.Creator)
            .Include(s => s.Payments)
            .Include(s => s.Items)
                .ThenInclude(i => i.Product)
            .Include(s => s.Items)
                .ThenInclude(i => i.Unit)
            .FirstOrDefaultAsync(s => s.Id == saleId && s.ShopId == shopId);

        if (sale == null) return null;

        var shop = await _context.Shops.AsNoTracking().FirstOrDefaultAsync(sh => sh.Id == shopId);

        return new InvoiceDto(
            SaleId: sale.Id,
            InvoiceNumber: sale.InvoiceNumber,
            SaleDate: sale.SaleDate,
            ShopName: shop?.ShopName ?? "ShopSmart Store",
            ShopAddress: shop?.Address,
            ShopPhone: shop?.PhoneNumber ?? string.Empty,
            GSTNumber: shop?.GSTNumber,
            InvoiceFooter: shop?.InvoiceFooter ?? "Thank you for shopping with us!",
            SubTotal: sale.SubTotal,
            Discount: sale.Discount,
            GrandTotal: sale.GrandTotal,
            PaidAmount: sale.PaidAmount,
            BalanceDue: sale.BalanceDue,
            PaymentMethod: sale.PaymentMethod,
            CustomerName: sale.CustomerName,
            CustomerPhone: sale.CustomerPhone,
            CashierName: sale.Creator?.Name ?? "Cashier",
            Items: sale.Items.Select(i => new SaleItemDto(
                i.Id,
                i.ProductId,
                i.Product?.ProductName ?? "Item",
                i.Product?.SKU,
                i.Quantity,
                i.ReturnedQuantity,
                i.UnitId,
                i.Unit?.UnitName ?? string.Empty,
                i.UnitPrice,
                i.CostPriceAtSale,
                i.TotalAmount
            )).ToList(),
            Payments: sale.Payments.Select(p => new SalePaymentDto(
                p.PaymentMethod,
                p.Amount,
                p.ReferenceNumber
            )).ToList()
        );
    }

    private static SaleDto MapToDto(Sale s)
    {
        return new SaleDto(
            s.Id,
            s.InvoiceNumber,
            s.SaleDate,
            s.SubTotal,
            s.Discount,
            s.GrandTotal,
            s.PaidAmount,
            s.BalanceDue,
            s.PaymentMethod,
            s.Status,
            s.CustomerId,
            s.CustomerName,
            s.CustomerPhone,
            s.CreatedBy,
            s.Creator?.Name ?? "Unknown",
            s.CreatedAt,
            s.Items.Select(i => new SaleItemDto(
                i.Id,
                i.ProductId,
                i.Product?.ProductName ?? "Unknown",
                i.Product?.SKU,
                i.Quantity,
                i.ReturnedQuantity,
                i.UnitId,
                i.Unit?.UnitName ?? string.Empty,
                i.UnitPrice,
                i.CostPriceAtSale,
                i.TotalAmount
            )).ToList(),
            s.Payments.Select(p => new SalePaymentDto(
                p.PaymentMethod,
                p.Amount,
                p.ReferenceNumber
            )).ToList()
        );
    }
}

