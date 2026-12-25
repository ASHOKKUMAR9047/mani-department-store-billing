using System.ComponentModel.DataAnnotations.Schema;
using ShopSmart.Domain.Common;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Domain.Entities;

public class Customer : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GSTIN { get; set; }
    public decimal CreditLimit { get; set; } = 0.00m;
    public decimal OutstandingBalance { get; set; } = 0.00m; // Positive means customer owes shop
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Shop? Shop { get; set; }
    public ICollection<CustomerPayment> Payments { get; set; } = new List<CustomerPayment>();
    public ICollection<Sale> Sales { get; set; } = new List<Sale>();
}

public class CustomerPayment : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public Guid CustomerId { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.UtcNow;
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.Cash;
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Shop? Shop { get; set; }
    public Customer? Customer { get; set; }
    [ForeignKey("CreatedBy")]
    public User? Creator { get; set; }
}

