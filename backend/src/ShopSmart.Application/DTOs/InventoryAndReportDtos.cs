using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.DTOs;

public record StockAdjustmentRequest(
    Guid ProductId,
    decimal Quantity,
    StockTransactionType AdjustmentType,
    string Reason
);

public record StockTransactionDto(
    Guid Id,
    Guid ProductId,
    string ProductName,
    StockTransactionType TransactionType,
    Guid? ReferenceId,
    decimal QuantityIn,
    decimal QuantityOut,
    decimal BalanceAfter,
    string? Notes,
    string CreatedByName,
    DateTime CreatedAt
);

public record CurrentStockDto(
    Guid ProductId,
    string ProductName,
    string? SKU,
    string CategoryName,
    decimal CurrentStock,
    string UnitName,
    decimal MinimumStock,
    bool IsLowStock,
    decimal SellingPrice,
    decimal PurchasePrice
);

public record DashboardSummaryDto(
    decimal TodaysSales,
    int TodaysBillsCount,
    int TotalProducts,
    decimal TotalStockItems,
    int LowStockCount,
    decimal TodaysPurchases,
    decimal TodaysProfit = 0m
);

public record RecentSaleSummaryDto(
    Guid Id,
    string InvoiceNumber,
    DateTime SaleDate,
    decimal GrandTotal,
    PaymentMethod PaymentMethod,
    int ItemCount,
    string? CustomerName = null,
    decimal PaidAmount = 0m,
    decimal BalanceDue = 0m
);

public record TopProductDto(
    Guid ProductId,
    string ProductName,
    decimal QuantitySold,
    decimal TotalRevenue
);

public record SalesReportItemDto(
    Guid SaleId,
    string InvoiceNumber,
    DateTime SaleDate,
    int TotalItems,
    decimal SubTotal,
    decimal Discount,
    decimal GrandTotal,
    PaymentMethod PaymentMethod,
    string Status,
    string? ShopName = null,
    string? CustomerName = null,
    decimal PaidAmount = 0m,
    decimal BalanceDue = 0m,
    decimal TotalCost = 0m
);

public record PurchaseReportItemDto(
    Guid PurchaseId,
    string PurchaseNumber,
    DateTime PurchaseDate,
    string? SupplierName,
    int TotalItems,
    decimal TotalAmount,
    string Status,
    string? ShopName = null
);

public record StockReportItemDto(
    Guid ProductId,
    string ProductName,
    string CategoryName,
    decimal CurrentStock,
    string UnitName,
    decimal PurchasePrice,
    decimal StockValue,
    decimal MinimumStock,
    bool IsLowStock,
    string? ShopName = null
);

public record ProductWiseSaleReportDto(
    Guid ProductId,
    string ProductName,
    string CategoryName,
    decimal TotalQuantitySold,
    decimal TotalSalesAmount,
    decimal TotalCostAmount,
    decimal GrossProfit,
    string? ShopName = null
);

public record ProfitReportDto(
    DateTime FromDate,
    DateTime ToDate,
    decimal TotalRevenue,
    decimal CostOfGoodsSold,
    decimal EstimatedGrossProfit,
    decimal ProfitMarginPercentage,
    string? ShopName = null
);

