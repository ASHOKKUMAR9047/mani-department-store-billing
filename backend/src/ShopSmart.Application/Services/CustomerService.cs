using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;

namespace ShopSmart.Application.Services;

public class CustomerService : ICustomerService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public CustomerService(IShopSmartDbContext context, ICurrentShopContext currentShop)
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

    public async Task<List<CustomerDto>> GetCustomersAsync(string? search = null)
    {
        var shopId = EnsureShopId();
        var query = _context.Customers
            .AsNoTracking()
            .Where(c => c.ShopId == shopId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(c => c.CustomerName.ToLower().Contains(term) || c.PhoneNumber.Contains(term));
        }

        return await query
            .OrderBy(c => c.CustomerName)
            .Select(c => new CustomerDto(
                c.Id,
                c.CustomerName,
                c.PhoneNumber,
                c.Email,
                c.Address,
                c.GSTIN,
                c.CreditLimit,
                c.OutstandingBalance,
                c.IsActive,
                c.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<CustomerDto?> GetCustomerByIdAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var c = await _context.Customers
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id && c.ShopId == shopId);

        return c == null ? null : new CustomerDto(
            c.Id,
            c.CustomerName,
            c.PhoneNumber,
            c.Email,
            c.Address,
            c.GSTIN,
            c.CreditLimit,
            c.OutstandingBalance,
            c.IsActive,
            c.CreatedAt
        );
    }

    public async Task<CustomerDto> CreateCustomerAsync(CreateCustomerRequest request)
    {
        var shopId = EnsureShopId();

        if (string.IsNullOrWhiteSpace(request.CustomerName))
            throw new ArgumentException("Customer name is required.");
        if (string.IsNullOrWhiteSpace(request.PhoneNumber))
            throw new ArgumentException("Phone number is required.");

        var customer = new Customer
        {
            ShopId = shopId,
            CustomerName = request.CustomerName.Trim(),
            PhoneNumber = request.PhoneNumber.Trim(),
            Email = request.Email?.Trim(),
            Address = request.Address?.Trim(),
            GSTIN = request.GSTIN?.Trim(),
            CreditLimit = Math.Max(0, request.CreditLimit),
            OutstandingBalance = 0.00m,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Customers.Add(customer);
        await _context.SaveChangesAsync();

        return (await GetCustomerByIdAsync(customer.Id))!;
    }

    public async Task<CustomerDto> UpdateCustomerAsync(Guid id, CreateCustomerRequest request)
    {
        var shopId = EnsureShopId();
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id && c.ShopId == shopId);
        if (customer == null) throw new KeyNotFoundException("Customer not found.");

        customer.CustomerName = request.CustomerName.Trim();
        customer.PhoneNumber = request.PhoneNumber.Trim();
        customer.Email = request.Email?.Trim();
        customer.Address = request.Address?.Trim();
        customer.GSTIN = request.GSTIN?.Trim();
        customer.CreditLimit = Math.Max(0, request.CreditLimit);
        customer.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return (await GetCustomerByIdAsync(customer.Id))!;
    }

    public async Task<List<CustomerPaymentDto>> GetCustomerPaymentsAsync(Guid customerId)
    {
        var shopId = EnsureShopId();
        return await _context.CustomerPayments
            .AsNoTracking()
            .Include(p => p.Customer)
            .Where(p => p.CustomerId == customerId && p.ShopId == shopId)
            .OrderByDescending(p => p.PaymentDate)
            .Select(p => new CustomerPaymentDto(
                p.Id,
                p.CustomerId,
                p.Customer != null ? p.Customer.CustomerName : string.Empty,
                p.PaymentDate,
                p.Amount,
                p.PaymentMethod,
                p.ReferenceNumber,
                p.Notes,
                p.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<CustomerPaymentDto> RecordCustomerPaymentAsync(Guid customerId, RecordCustomerPaymentRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Amount <= 0)
            throw new ArgumentException("Payment amount must be greater than zero.");

        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == customerId && c.ShopId == shopId);
        if (customer == null) throw new KeyNotFoundException("Customer not found.");

        using var transaction = await _context.BeginTransactionAsync();
        try
        {
            var payment = new CustomerPayment
            {
                ShopId = shopId,
                CustomerId = customer.Id,
                PaymentDate = DateTime.UtcNow,
                Amount = request.Amount,
                PaymentMethod = request.PaymentMethod,
                ReferenceNumber = request.ReferenceNumber?.Trim(),
                Notes = request.Notes?.Trim(),
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };

            _context.CustomerPayments.Add(payment);

            // Deduct from customer's outstanding balance
            customer.OutstandingBalance = Math.Max(0, customer.OutstandingBalance - request.Amount);
            customer.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return new CustomerPaymentDto(
                payment.Id,
                customer.Id,
                customer.CustomerName,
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

