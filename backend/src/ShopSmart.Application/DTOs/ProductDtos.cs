namespace ShopSmart.Application.DTOs;

public record UnitDto(int Id, string UnitName, string ShortCode, bool IsDecimalAllowed);

public record CategoryDto(Guid Id, string CategoryName, bool IsActive, DateTime CreatedAt);
public record CreateCategoryRequest(string CategoryName);

public record ProductDto(
    Guid Id,
    Guid ShopId,
    Guid CategoryId,
    string CategoryName,
    string ProductName,
    string? SKU,
    string? Barcode,
    decimal PurchasePrice,
    decimal SellingPrice,
    int PurchaseUnitId,
    string PurchaseUnitName,
    int SalesUnitId,
    string SalesUnitName,
    decimal ConversionQuantity,
    decimal CurrentStock,
    decimal MinimumStock,
    bool IsActive,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record CreateProductRequest(
    Guid CategoryId,
    string ProductName,
    string? SKU,
    string? Barcode,
    decimal PurchasePrice,
    decimal SellingPrice,
    int PurchaseUnitId,
    int SalesUnitId,
    decimal ConversionQuantity,
    decimal OpeningStock,
    decimal MinimumStock
);

public record UpdateProductRequest(
    Guid CategoryId,
    string ProductName,
    string? SKU,
    string? Barcode,
    decimal PurchasePrice,
    decimal SellingPrice,
    int PurchaseUnitId,
    int SalesUnitId,
    decimal ConversionQuantity,
    decimal MinimumStock
);

public record BulkProductItemRequest(
    string ProductName,
    string? CategoryName,
    string? SKU,
    string? Barcode,
    decimal PurchasePrice,
    decimal SellingPrice,
    decimal? OpeningStock = 0,
    decimal? MinimumStock = 5,
    string? UnitCode = "pkt",
    decimal? ConversionRatio = 1
);

public record BulkProductUploadRequest(
    List<BulkProductItemRequest> Products
);

public record BulkProductUploadResultDto(
    int TotalProcessed,
    int TotalAdded,
    int TotalSkipped,
    List<string> Messages
);

