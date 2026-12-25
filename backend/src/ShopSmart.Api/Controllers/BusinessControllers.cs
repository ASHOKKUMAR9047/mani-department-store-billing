using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;

namespace ShopSmart.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PurchasesController : ControllerBase
{
    private readonly IPurchaseService _purchaseService;

    public PurchasesController(IPurchaseService purchaseService)
    {
        _purchaseService = purchaseService;
    }

    [HttpGet]
    public async Task<ActionResult<List<PurchaseDto>>> GetPurchases([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
    {
        var purchases = await _purchaseService.GetPurchasesAsync(fromDate, toDate);
        return Ok(purchases);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PurchaseDto>> GetPurchaseById(Guid id)
    {
        var purchase = await _purchaseService.GetPurchaseByIdAsync(id);
        if (purchase == null) return NotFound(new { message = "Purchase not found." });
        return Ok(purchase);
    }

    [HttpPost]
    public async Task<ActionResult<PurchaseDto>> CreatePurchase([FromBody] CreatePurchaseRequest request)
    {
        var purchase = await _purchaseService.CreatePurchaseAsync(request);
        return CreatedAtAction(nameof(GetPurchaseById), new { id = purchase.Id }, purchase);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<PurchaseDto>> UpdatePurchase(Guid id, [FromBody] CreatePurchaseRequest request)
    {
        var purchase = await _purchaseService.UpdatePurchaseAsync(id, request);
        return Ok(purchase);
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<bool>> CancelPurchase(Guid id)
    {
        var result = await _purchaseService.CancelPurchaseAsync(id);
        return Ok(new { success = result, message = "Purchase cancelled and stock reversed." });
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class SalesController : ControllerBase
{
    private readonly IBillingService _billingService;

    public SalesController(IBillingService billingService)
    {
        _billingService = billingService;
    }

    [HttpGet]
    public async Task<ActionResult<List<SaleDto>>> GetSales([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
    {
        var sales = await _billingService.GetSalesAsync(fromDate, toDate);
        return Ok(sales);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SaleDto>> GetSaleById(Guid id)
    {
        var sale = await _billingService.GetSaleByIdAsync(id);
        if (sale == null) return NotFound(new { message = "Sale not found." });
        return Ok(sale);
    }

    [HttpPost]
    public async Task<ActionResult<SaleDto>> CreateSale([FromBody] CreateSaleRequest request)
    {
        var sale = await _billingService.CreateSaleAsync(request);
        return CreatedAtAction(nameof(GetSaleById), new { id = sale.Id }, sale);
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<bool>> CancelSale(Guid id)
    {
        var result = await _billingService.CancelSaleAsync(id);
        return Ok(new { success = result, message = "Sale cancelled and stock reversed." });
    }

    [HttpPost("{id:guid}/return")]
    public async Task<ActionResult<SaleReturnResultDto>> ReturnSale(Guid id, [FromBody] ReturnSaleRequest request)
    {
        var result = await _billingService.ReturnSaleAsync(id, request);
        return Ok(result);
    }

    [HttpGet("{id:guid}/invoice")]
    public async Task<ActionResult<InvoiceDto>> GetInvoice(Guid id)
    {
        var invoice = await _billingService.GetInvoiceAsync(id);
        if (invoice == null) return NotFound(new { message = "Invoice not found." });
        return Ok(invoice);
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class InventoryController : ControllerBase
{
    private readonly IInventoryService _inventoryService;

    public InventoryController(IInventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    [HttpGet]
    public async Task<ActionResult<List<CurrentStockDto>>> GetStock([FromQuery] string? search, [FromQuery] bool lowStockOnly = false)
    {
        var stock = await _inventoryService.GetCurrentStockAsync(search, lowStockOnly);
        return Ok(stock);
    }

    [HttpGet("low-stock")]
    public async Task<ActionResult<List<CurrentStockDto>>> GetLowStock()
    {
        var lowStock = await _inventoryService.GetLowStockAsync();
        return Ok(lowStock);
    }

    [HttpGet("{productId:guid}/history")]
    public async Task<ActionResult<List<StockTransactionDto>>> GetStockHistory(Guid productId)
    {
        var history = await _inventoryService.GetProductHistoryAsync(productId);
        return Ok(history);
    }

    [HttpPost("adjustments")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult> AdjustStock([FromBody] StockAdjustmentRequest request)
    {
        var success = await _inventoryService.AdjustStockAsync(request);
        return Ok(new { success, message = "Stock adjusted successfully." });
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary()
    {
        var summary = await _dashboardService.GetSummaryAsync();
        return Ok(summary);
    }

    [HttpGet("recent-sales")]
    public async Task<ActionResult<List<RecentSaleSummaryDto>>> GetRecentSales([FromQuery] int limit = 5)
    {
        var recentSales = await _dashboardService.GetRecentSalesAsync(limit);
        return Ok(recentSales);
    }

    [HttpGet("low-stock")]
    public async Task<ActionResult<List<CurrentStockDto>>> GetLowStock([FromQuery] int limit = 5)
    {
        var lowStock = await _dashboardService.GetLowStockAsync(limit);
        return Ok(lowStock);
    }

    [HttpGet("top-products")]
    public async Task<ActionResult<List<TopProductDto>>> GetTopProducts([FromQuery] int limit = 5)
    {
        var top = await _dashboardService.GetTopSellingProductsAsync(limit);
        return Ok(top);
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SuperAdmin,ShopOwner")]
public class ReportsController : ControllerBase
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("sales")]
    public async Task<ActionResult<List<SalesReportItemDto>>> GetSalesReport([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] Guid? shopId)
    {
        var from = fromDate ?? DateTime.UtcNow.AddMonths(-1);
        var to = toDate ?? DateTime.UtcNow;
        var report = await _reportService.GetSalesReportAsync(from, to, shopId);
        return Ok(report);
    }

    [HttpGet("purchases")]
    public async Task<ActionResult<List<PurchaseReportItemDto>>> GetPurchaseReport([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] Guid? shopId)
    {
        var from = fromDate ?? DateTime.UtcNow.AddMonths(-1);
        var to = toDate ?? DateTime.UtcNow;
        var report = await _reportService.GetPurchaseReportAsync(from, to, shopId);
        return Ok(report);
    }

    [HttpGet("stock")]
    public async Task<ActionResult<List<StockReportItemDto>>> GetStockReport([FromQuery] Guid? shopId)
    {
        var report = await _reportService.GetStockReportAsync(shopId);
        return Ok(report);
    }

    [HttpGet("product-sales")]
    public async Task<ActionResult<List<ProductWiseSaleReportDto>>> GetProductWiseSalesReport([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] Guid? shopId)
    {
        var from = fromDate ?? DateTime.UtcNow.AddMonths(-1);
        var to = toDate ?? DateTime.UtcNow;
        var report = await _reportService.GetProductWiseSalesReportAsync(from, to, shopId);
        return Ok(report);
    }

    [HttpGet("profit")]
    public async Task<ActionResult<ProfitReportDto>> GetProfitReport([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] Guid? shopId)
    {
        var from = fromDate ?? DateTime.UtcNow.AddMonths(-1);
        var to = toDate ?? DateTime.UtcNow;
        var report = await _reportService.GetProfitReportAsync(from, to, shopId);
        return Ok(report);
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ShopsController : ControllerBase
{
    private readonly IShopService _shopService;

    public ShopsController(IShopService shopService)
    {
        _shopService = shopService;
    }

    [HttpGet("current")]
    public async Task<ActionResult<ShopDto>> GetCurrentShop()
    {
        var shop = await _shopService.GetCurrentShopAsync();
        if (shop == null) return NotFound(new { message = "Shop profile not found." });
        return Ok(shop);
    }

    [HttpPut("current")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<ShopDto>> UpdateCurrentShop([FromBody] UpdateShopRequest request)
    {
        var updated = await _shopService.UpdateCurrentShopAsync(request);
        return Ok(updated);
    }

    [HttpGet]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<List<ShopDto>>> GetAllShops()
    {
        var shops = await _shopService.GetAllShopsAsync();
        return Ok(shops);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<ShopDto>> CreateShop([FromBody] CreateShopRequest request)
    {
        var shop = await _shopService.CreateShopWithOwnerAsync(request);
        return CreatedAtAction(nameof(GetCurrentShop), new { id = shop.Id }, shop);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<ShopDto>> UpdateShop(Guid id, [FromBody] UpdateShopRequest request)
    {
        var updated = await _shopService.UpdateShopByIdAsync(id, request);
        return Ok(updated);
    }

    [HttpPatch("{id:guid}/toggle-status")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<object>> ToggleShopStatus(Guid id)
    {
        var status = await _shopService.ToggleShopStatusAsync(id);
        return Ok(new { isActive = status });
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> DeleteShop(Guid id)
    {
        await _shopService.DeleteShopAsync(id);
        return NoContent();
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly ICustomerService _customerService;

    public CustomersController(ICustomerService customerService)
    {
        _customerService = customerService;
    }

    [HttpGet]
    public async Task<ActionResult<List<CustomerDto>>> GetCustomers([FromQuery] string? search)
    {
        var customers = await _customerService.GetCustomersAsync(search);
        return Ok(customers);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CustomerDto>> GetCustomerById(Guid id)
    {
        var customer = await _customerService.GetCustomerByIdAsync(id);
        if (customer == null) return NotFound(new { message = "Customer not found." });
        return Ok(customer);
    }

    [HttpPost]
    public async Task<ActionResult<CustomerDto>> CreateCustomer([FromBody] CreateCustomerRequest request)
    {
        var customer = await _customerService.CreateCustomerAsync(request);
        return CreatedAtAction(nameof(GetCustomerById), new { id = customer.Id }, customer);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CustomerDto>> UpdateCustomer(Guid id, [FromBody] CreateCustomerRequest request)
    {
        var customer = await _customerService.UpdateCustomerAsync(id, request);
        return Ok(customer);
    }

    [HttpGet("{id:guid}/payments")]
    public async Task<ActionResult<List<CustomerPaymentDto>>> GetCustomerPayments(Guid id)
    {
        var payments = await _customerService.GetCustomerPaymentsAsync(id);
        return Ok(payments);
    }

    [HttpPost("{id:guid}/payments")]
    public async Task<ActionResult<CustomerPaymentDto>> RecordCustomerPayment(Guid id, [FromBody] RecordCustomerPaymentRequest request)
    {
        var payment = await _customerService.RecordCustomerPaymentAsync(id, request);
        return Ok(payment);
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class SuppliersController : ControllerBase
{
    private readonly ISupplierService _supplierService;

    public SuppliersController(ISupplierService supplierService)
    {
        _supplierService = supplierService;
    }

    [HttpGet]
    public async Task<ActionResult<List<SupplierDto>>> GetSuppliers([FromQuery] string? search)
    {
        var suppliers = await _supplierService.GetSuppliersAsync(search);
        return Ok(suppliers);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SupplierDto>> GetSupplierById(Guid id)
    {
        var supplier = await _supplierService.GetSupplierByIdAsync(id);
        if (supplier == null) return NotFound(new { message = "Supplier not found." });
        return Ok(supplier);
    }

    [HttpPost]
    public async Task<ActionResult<SupplierDto>> CreateSupplier([FromBody] CreateSupplierRequest request)
    {
        var supplier = await _supplierService.CreateSupplierAsync(request);
        return CreatedAtAction(nameof(GetSupplierById), new { id = supplier.Id }, supplier);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SupplierDto>> UpdateSupplier(Guid id, [FromBody] CreateSupplierRequest request)
    {
        var supplier = await _supplierService.UpdateSupplierAsync(id, request);
        return Ok(supplier);
    }

    [HttpGet("{id:guid}/payments")]
    public async Task<ActionResult<List<SupplierPaymentDto>>> GetSupplierPayments(Guid id)
    {
        var payments = await _supplierService.GetSupplierPaymentsAsync(id);
        return Ok(payments);
    }

    [HttpPost("{id:guid}/payments")]
    public async Task<ActionResult<SupplierPaymentDto>> RecordSupplierPayment(Guid id, [FromBody] RecordSupplierPaymentRequest request)
    {
        var payment = await _supplierService.RecordSupplierPaymentAsync(id, request);
        return Ok(payment);
    }
}

