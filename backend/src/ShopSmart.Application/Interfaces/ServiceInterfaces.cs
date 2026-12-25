using ShopSmart.Application.DTOs;

namespace ShopSmart.Application.Interfaces;

public interface IPurchaseService
{
    Task<List<PurchaseDto>> GetPurchasesAsync(DateTime? fromDate = null, DateTime? toDate = null);
    Task<PurchaseDto?> GetPurchaseByIdAsync(Guid id);
    Task<PurchaseDto> CreatePurchaseAsync(CreatePurchaseRequest request);
    Task<PurchaseDto> UpdatePurchaseAsync(Guid id, CreatePurchaseRequest request);
    Task<bool> CancelPurchaseAsync(Guid id);
}

public interface IBillingService
{
    Task<List<SaleDto>> GetSalesAsync(DateTime? fromDate = null, DateTime? toDate = null);
    Task<SaleDto?> GetSaleByIdAsync(Guid id);
    Task<SaleDto> CreateSaleAsync(CreateSaleRequest request);
    Task<bool> CancelSaleAsync(Guid id);
    Task<InvoiceDto?> GetInvoiceAsync(Guid saleId);
    Task<SaleReturnResultDto> ReturnSaleAsync(Guid saleId, ReturnSaleRequest request);
}

public interface ICustomerService
{
    Task<List<CustomerDto>> GetCustomersAsync(string? search = null);
    Task<CustomerDto?> GetCustomerByIdAsync(Guid id);
    Task<CustomerDto> CreateCustomerAsync(CreateCustomerRequest request);
    Task<CustomerDto> UpdateCustomerAsync(Guid id, CreateCustomerRequest request);
    Task<List<CustomerPaymentDto>> GetCustomerPaymentsAsync(Guid customerId);
    Task<CustomerPaymentDto> RecordCustomerPaymentAsync(Guid customerId, RecordCustomerPaymentRequest request);
}

public interface ISupplierService
{
    Task<List<SupplierDto>> GetSuppliersAsync(string? search = null);
    Task<SupplierDto?> GetSupplierByIdAsync(Guid id);
    Task<SupplierDto> CreateSupplierAsync(CreateSupplierRequest request);
    Task<SupplierDto> UpdateSupplierAsync(Guid id, CreateSupplierRequest request);
    Task<List<SupplierPaymentDto>> GetSupplierPaymentsAsync(Guid supplierId);
    Task<SupplierPaymentDto> RecordSupplierPaymentAsync(Guid supplierId, RecordSupplierPaymentRequest request);
}

public interface IInventoryService
{
    Task<List<CurrentStockDto>> GetCurrentStockAsync(string? search = null, bool lowStockOnly = false);
    Task<List<CurrentStockDto>> GetLowStockAsync();
    Task<List<StockTransactionDto>> GetProductHistoryAsync(Guid productId);
    Task<bool> AdjustStockAsync(StockAdjustmentRequest request);
}

public interface IDashboardService
{
    Task<DashboardSummaryDto> GetSummaryAsync();
    Task<List<RecentSaleSummaryDto>> GetRecentSalesAsync(int limit = 5);
    Task<List<CurrentStockDto>> GetLowStockAsync(int limit = 5);
    Task<List<TopProductDto>> GetTopSellingProductsAsync(int limit = 5);
}

public interface IReportService
{
    Task<List<SalesReportItemDto>> GetSalesReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null);
    Task<List<PurchaseReportItemDto>> GetPurchaseReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null);
    Task<List<StockReportItemDto>> GetStockReportAsync(Guid? shopId = null);
    Task<List<ProductWiseSaleReportDto>> GetProductWiseSalesReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null);
    Task<ProfitReportDto> GetProfitReportAsync(DateTime fromDate, DateTime toDate, Guid? shopId = null);
}

public interface IShopService
{
    Task<ShopDto?> GetCurrentShopAsync();
    Task<ShopDto> UpdateCurrentShopAsync(UpdateShopRequest request);
    Task<ShopDto> UpdateShopByIdAsync(Guid shopId, UpdateShopRequest request);
    Task<bool> ToggleShopStatusAsync(Guid shopId);
    Task<ShopDto> CreateShopWithOwnerAsync(CreateShopRequest request);
    Task<List<ShopDto>> GetAllShopsAsync();
    Task DeleteShopAsync(Guid shopId);
}

