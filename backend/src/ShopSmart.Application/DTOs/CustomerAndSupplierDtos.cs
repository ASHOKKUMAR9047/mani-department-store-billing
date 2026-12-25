using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.DTOs;

public record CustomerDto(
    Guid Id,
    string CustomerName,
    string PhoneNumber,
    string? Email,
    string? Address,
    string? GSTIN,
    decimal CreditLimit,
    decimal OutstandingBalance,
    bool IsActive,
    DateTime CreatedAt
);

public record CreateCustomerRequest(
    string CustomerName,
    string PhoneNumber,
    string? Email,
    string? Address,
    string? GSTIN,
    decimal CreditLimit
);

public record CustomerPaymentDto(
    Guid Id,
    Guid CustomerId,
    string CustomerName,
    DateTime PaymentDate,
    decimal Amount,
    PaymentMethod PaymentMethod,
    string? ReferenceNumber,
    string? Notes,
    DateTime CreatedAt
);

public record RecordCustomerPaymentRequest(
    decimal Amount,
    PaymentMethod PaymentMethod,
    string? ReferenceNumber,
    string? Notes
);

public record SupplierDto(
    Guid Id,
    string SupplierName,
    string? ContactPerson,
    string PhoneNumber,
    string? Email,
    string? GSTIN,
    string? Address,
    decimal OutstandingBalance,
    bool IsActive,
    DateTime CreatedAt
);

public record CreateSupplierRequest(
    string SupplierName,
    string? ContactPerson,
    string PhoneNumber,
    string? Email,
    string? GSTIN,
    string? Address
);

public record SupplierPaymentDto(
    Guid Id,
    Guid SupplierId,
    string SupplierName,
    DateTime PaymentDate,
    decimal Amount,
    PaymentMethod PaymentMethod,
    string? ReferenceNumber,
    string? Notes,
    DateTime CreatedAt
);

public record RecordSupplierPaymentRequest(
    decimal Amount,
    PaymentMethod PaymentMethod,
    string? ReferenceNumber,
    string? Notes
);

