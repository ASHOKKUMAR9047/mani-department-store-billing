using ShopSmart.Domain.Common;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Domain.Entities;

public class Purchase : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public string PurchaseNumber { get; set; } = string.Empty;
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public Guid? SupplierId { get; set; }
    public string? SupplierName { get; set; }
    public decimal TotalAmount { get; set; } = 0.00m;
    public decimal PaidAmount { get; set; } = 0.00m;
    public decimal BalanceDue { get; set; } = 0.00m;
    public DateTime? DueDate { get; set; }
    public PurchaseStatus Status { get; set; } = PurchaseStatus.Completed;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Shop? Shop { get; set; }
    public Supplier? Supplier { get; set; }
    public User? Creator { get; set; }
    public ICollection<PurchaseItem> Items { get; set; } = new List<PurchaseItem>();
}

public class PurchaseItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PurchaseId { get; set; }
    public Guid ProductId { get; set; }
    public decimal Quantity { get; set; }
    public int UnitId { get; set; }
    public decimal ConversionQuantityAtPurchase { get; set; } = 1.0000m;
    public decimal BaseQuantity { get; set; } // Quantity in product's Sales Unit
    public decimal UnitPrice { get; set; }
    public decimal TotalAmount { get; set; }

    // Navigation properties
    public Purchase? Purchase { get; set; }
    public Product? Product { get; set; }
    public Unit? Unit { get; set; }
}

