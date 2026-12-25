using ShopSmart.Domain.Common;

namespace ShopSmart.Domain.Entities;

public class Unit
{
    public int Id { get; set; }
    public string UnitName { get; set; } = string.Empty;
    public string ShortCode { get; set; } = string.Empty;
    public bool IsDecimalAllowed { get; set; } = false;
}

public class Category : IShopEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ShopId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Shop? Shop { get; set; }
    public ICollection<Product> Products { get; set; } = new List<Product>();
}

