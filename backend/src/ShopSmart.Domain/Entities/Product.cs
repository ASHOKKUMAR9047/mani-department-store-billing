using ShopSmart.Domain.Common;

namespace ShopSmart.Domain.Entities;

public class Product : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public Guid CategoryId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string? SKU { get; set; }
    public string? Barcode { get; set; }
    public decimal PurchasePrice { get; set; } = 0.00m;
    public decimal SellingPrice { get; set; } = 0.00m;
    public int PurchaseUnitId { get; set; }
    public int SalesUnitId { get; set; }
    public decimal ConversionQuantity { get; set; } = 1.0000m; // 1 PurchaseUnit = X SalesUnits
    public decimal CurrentStock { get; set; } = 0.0000m; // In SalesUnits
    public decimal MinimumStock { get; set; } = 0.0000m;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Shop? Shop { get; set; }
    public Category? Category { get; set; }
    public Unit? PurchaseUnit { get; set; }
    public Unit? SalesUnit { get; set; }
    public ICollection<ProductUnitConversion> UnitConversions { get; set; } = new List<ProductUnitConversion>();
    public ICollection<StockTransaction> StockTransactions { get; set; } = new List<StockTransaction>();
}

public class ProductUnitConversion
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public int FromUnitId { get; set; }
    public int ToUnitId { get; set; }
    public decimal ConversionQuantity { get; set; }

    // Navigation properties
    public Product? Product { get; set; }
    public Unit? FromUnit { get; set; }
    public Unit? ToUnit { get; set; }
}

