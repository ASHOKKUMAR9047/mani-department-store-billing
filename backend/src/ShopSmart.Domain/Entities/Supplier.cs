using System.ComponentModel.DataAnnotations.Schema;
using ShopSmart.Domain.Common;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Domain.Entities;

public class Supplier : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? GSTIN { get; set; }
    public string? Address { get; set; }
    public decimal OutstandingBalance { get; set; } = 0.00m; // Positive means shop owes supplier
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Shop? Shop { get; set; }
    public ICollection<SupplierPayment> Payments { get; set; } = new List<SupplierPayment>();
    public ICollection<Purchase> Purchases { get; set; } = new List<Purchase>();
}

public class SupplierPayment : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public Guid SupplierId { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.UtcNow;
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.Cash;
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Shop? Shop { get; set; }
    public Supplier? Supplier { get; set; }
    [ForeignKey("CreatedBy")]
    public User? Creator { get; set; }
}

