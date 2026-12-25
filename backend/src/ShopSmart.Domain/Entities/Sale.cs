using ShopSmart.Domain.Common;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Domain.Entities;

public class Sale : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public string InvoiceNumber { get; set; } = string.Empty;
    public DateTime SaleDate { get; set; } = DateTime.UtcNow;
    public decimal SubTotal { get; set; } = 0.00m;
    public decimal Discount { get; set; } = 0.00m;
    public decimal GrandTotal { get; set; } = 0.00m;
    public decimal PaidAmount { get; set; } = 0.00m;
    public decimal BalanceDue { get; set; } = 0.00m;
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.Cash;
    public SaleStatus Status { get; set; } = SaleStatus.Completed;
    
    public Guid? CustomerId { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }

    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Shop? Shop { get; set; }
    public User? Creator { get; set; }
    public Customer? Customer { get; set; }
    public ICollection<SaleItem> Items { get; set; } = new List<SaleItem>();
    public ICollection<SalePayment> Payments { get; set; } = new List<SalePayment>();
}

public class SaleItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SaleId { get; set; }
    public Guid ProductId { get; set; }
    public decimal Quantity { get; set; }
    public decimal ReturnedQuantity { get; set; } = 0.00m;
    public int UnitId { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal CostPriceAtSale { get; set; } // Historical purchase cost per unit
    public decimal TotalAmount { get; set; }

    // Navigation properties
    public Sale? Sale { get; set; }
    public Product? Product { get; set; }
    public Unit? Unit { get; set; }
}

public class SalePayment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SaleId { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public decimal Amount { get; set; }
    public string? ReferenceNumber { get; set; }

    public Sale? Sale { get; set; }
}

