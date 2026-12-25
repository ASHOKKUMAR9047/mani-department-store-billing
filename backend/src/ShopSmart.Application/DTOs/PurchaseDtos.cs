using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.DTOs;

public record PurchaseItemDto(
    Guid Id,
    Guid ProductId,
    string ProductName,
    decimal Quantity,
    int UnitId,
    string UnitName,
    decimal ConversionQuantityAtPurchase,
    decimal BaseQuantity,
    decimal UnitPrice,
    decimal TotalAmount
);

public record PurchaseDto(
    Guid Id,
    string PurchaseNumber,
    DateTime PurchaseDate,
    Guid? SupplierId,
    string? SupplierName,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal BalanceDue,
    DateTime? DueDate,
    PurchaseStatus Status,
    Guid CreatedBy,
    string CreatedByName,
    DateTime CreatedAt,
    List<PurchaseItemDto> Items
);

public record CreatePurchaseItemRequest(
    Guid ProductId,
    decimal Quantity,
    int UnitId,
    decimal UnitPrice
);

public record CreatePurchaseRequest(
    DateTime PurchaseDate,
    string? SupplierName,
    List<CreatePurchaseItemRequest> Items,
    Guid? SupplierId = null,
    decimal? PaidAmount = null,
    DateTime? DueDate = null
);

