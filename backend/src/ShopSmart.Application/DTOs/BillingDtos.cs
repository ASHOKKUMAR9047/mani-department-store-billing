using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.DTOs;

public record SalePaymentDto(
    PaymentMethod PaymentMethod,
    decimal Amount,
    string? ReferenceNumber
);

public record CreateSplitPaymentRequest(
    PaymentMethod Method,
    decimal Amount,
    string? ReferenceNumber = null
);

public record SaleItemDto(
    Guid Id,
    Guid ProductId,
    string ProductName,
    string? SKU,
    decimal Quantity,
    decimal ReturnedQuantity,
    int UnitId,
    string UnitName,
    decimal UnitPrice,
    decimal CostPriceAtSale,
    decimal TotalAmount
);

public record SaleDto(
    Guid Id,
    string InvoiceNumber,
    DateTime SaleDate,
    decimal SubTotal,
    decimal Discount,
    decimal GrandTotal,
    decimal PaidAmount,
    decimal BalanceDue,
    PaymentMethod PaymentMethod,
    SaleStatus Status,
    Guid? CustomerId,
    string? CustomerName,
    string? CustomerPhone,
    Guid CreatedBy,
    string CreatedByName,
    DateTime CreatedAt,
    List<SaleItemDto> Items,
    List<SalePaymentDto> Payments
);

public record CreateSaleItemRequest(
    Guid ProductId,
    decimal Quantity,
    int UnitId,
    decimal UnitPrice
);

public record CreateSaleRequest(
    decimal Discount,
    PaymentMethod PaymentMethod,
    List<CreateSaleItemRequest> Items,
    Guid? CustomerId = null,
    string? CustomerName = null,
    string? CustomerPhone = null,
    List<CreateSplitPaymentRequest>? SplitPayments = null
);

public record SaleReturnItemRequest(
    Guid ProductId,
    decimal Quantity,
    string? Reason = null
);

public record ReturnSaleRequest(
    List<SaleReturnItemRequest> Items,
    string? Notes = null
);

public record SaleReturnResultDto(
    Guid SaleId,
    decimal RefundAmount,
    decimal RestockedQuantity,
    string Message
);

public record InvoiceDto(
    Guid SaleId,
    string InvoiceNumber,
    DateTime SaleDate,
    string ShopName,
    string? ShopAddress,
    string ShopPhone,
    string? GSTNumber,
    string? InvoiceFooter,
    decimal SubTotal,
    decimal Discount,
    decimal GrandTotal,
    decimal PaidAmount,
    decimal BalanceDue,
    PaymentMethod PaymentMethod,
    string? CustomerName,
    string? CustomerPhone,
    string CashierName,
    List<SaleItemDto> Items,
    List<SalePaymentDto> Payments
);

