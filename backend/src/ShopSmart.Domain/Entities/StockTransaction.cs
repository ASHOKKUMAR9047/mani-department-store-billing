using ShopSmart.Domain.Common;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Domain.Entities;

public class StockTransaction : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public Guid ProductId { get; set; }
    public StockTransactionType TransactionType { get; set; }
    public Guid? ReferenceId { get; set; } // SaleId, PurchaseId, or AdjustmentId
    public decimal QuantityIn { get; set; } = 0.0000m;
    public decimal QuantityOut { get; set; } = 0.0000m;
    public decimal BalanceAfter { get; set; } = 0.0000m;
    public string? Notes { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Shop? Shop { get; set; }
    public Product? Product { get; set; }
    public User? Creator { get; set; }
}

