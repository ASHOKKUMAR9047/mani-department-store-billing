using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;

namespace ShopSmart.Application.Services;

public class SupplierService : ISupplierService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public SupplierService(IShopSmartDbContext context, ICurrentShopContext currentShop)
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

    public async Task<List<SupplierDto>> GetSuppliersAsync(string? search = null)
    {
        var shopId = EnsureShopId();
        var query = _context.Suppliers
            .AsNoTracking()
            .Where(s => s.ShopId == shopId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(s => s.SupplierName.ToLower().Contains(term) || s.PhoneNumber.Contains(term));
        }

        return await query
            .OrderBy(s => s.SupplierName)
            .Select(s => new SupplierDto(
                s.Id,
                s.SupplierName,
                s.ContactPerson,
                s.PhoneNumber,
                s.Email,
                s.GSTIN,
                s.Address,
                s.OutstandingBalance,
                s.IsActive,
                s.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<SupplierDto?> GetSupplierByIdAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var s = await _context.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == id && s.ShopId == shopId);

        return s == null ? null : new SupplierDto(
            s.Id,
            s.SupplierName,
            s.ContactPerson,
            s.PhoneNumber,
            s.Email,
            s.GSTIN,
            s.Address,
            s.OutstandingBalance,
            s.IsActive,
            s.CreatedAt
        );
    }

    public async Task<SupplierDto> CreateSupplierAsync(CreateSupplierRequest request)
    {
        var shopId = EnsureShopId();

        if (string.IsNullOrWhiteSpace(request.SupplierName))
            throw new ArgumentException("Supplier name is required.");
        if (string.IsNullOrWhiteSpace(request.PhoneNumber))
            throw new ArgumentException("Phone number is required.");

        var supplier = new Supplier
        {
            ShopId = shopId,
            SupplierName = request.SupplierName.Trim(),
            ContactPerson = request.ContactPerson?.Trim(),
            PhoneNumber = request.PhoneNumber.Trim(),
            Email = request.Email?.Trim(),
            GSTIN = request.GSTIN?.Trim(),
            Address = request.Address?.Trim(),
            OutstandingBalance = 0.00m,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Suppliers.Add(supplier);
        await _context.SaveChangesAsync();

        return (await GetSupplierByIdAsync(supplier.Id))!;
    }

    public async Task<SupplierDto> UpdateSupplierAsync(Guid id, CreateSupplierRequest request)
    {
        var shopId = EnsureShopId();
        var supplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == id && s.ShopId == shopId);
        if (supplier == null) throw new KeyNotFoundException("Supplier not found.");

        supplier.SupplierName = request.SupplierName.Trim();
        supplier.ContactPerson = request.ContactPerson?.Trim();
        supplier.PhoneNumber = request.PhoneNumber.Trim();
        supplier.Email = request.Email?.Trim();
        supplier.GSTIN = request.GSTIN?.Trim();
        supplier.Address = request.Address?.Trim();
        supplier.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return (await GetSupplierByIdAsync(supplier.Id))!;
    }

    public async Task<List<SupplierPaymentDto>> GetSupplierPaymentsAsync(Guid supplierId)
    {
        var shopId = EnsureShopId();
        return await _context.SupplierPayments
            .AsNoTracking()
            .Include(p => p.Supplier)
            .Where(p => p.SupplierId == supplierId && p.ShopId == shopId)
            .OrderByDescending(p => p.PaymentDate)
            .Select(p => new SupplierPaymentDto(
                p.Id,
                p.SupplierId,
                p.Supplier != null ? p.Supplier.SupplierName : string.Empty,
                p.PaymentDate,
                p.Amount,
                p.PaymentMethod,
                p.ReferenceNumber,
                p.Notes,
                p.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<SupplierPaymentDto> RecordSupplierPaymentAsync(Guid supplierId, RecordSupplierPaymentRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Amount <= 0)
            throw new ArgumentException("Payment amount must be greater than zero.");

        var supplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == supplierId && s.ShopId == shopId);
        if (supplier == null) throw new KeyNotFoundException("Supplier not found.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            var payment = new SupplierPayment
            {
                ShopId = shopId,
                SupplierId = supplier.Id,
                PaymentDate = DateTime.UtcNow,
                Amount = request.Amount,
                PaymentMethod = request.PaymentMethod,
                ReferenceNumber = request.ReferenceNumber?.Trim(),
                Notes = request.Notes?.Trim(),
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };

            _context.SupplierPayments.Add(payment);

            // Deduct from supplier outstanding
            supplier.OutstandingBalance = Math.Max(0, supplier.OutstandingBalance - request.Amount);
            supplier.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return new SupplierPaymentDto(
                payment.Id,
                supplier.Id,
                supplier.SupplierName,
                payment.PaymentDate,
                payment.Amount,
                payment.PaymentMethod,
                payment.ReferenceNumber,
                payment.Notes,
                payment.CreatedAt
            );
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}

