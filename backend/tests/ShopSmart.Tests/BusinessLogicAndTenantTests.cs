using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Services;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;
using ShopSmart.Infrastructure.Data;
using Xunit;

namespace ShopSmart.Tests;

public class TestShopContext : ICurrentShopContext
{
    public Guid? ShopId { get; set; }
    public Guid? UserId { get; set; }
    public string? Username { get; set; }
    public UserRole? Role { get; set; }
    public bool IsAuthenticated => true;
}

public class BusinessLogicAndTenantTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ShopSmartDbContext _context;
    private readonly TestShopContext _shopContext;

    public BusinessLogicAndTenantTests()
    {
        _connection = new SqliteConnection("Filename=:memory:");
        _connection.Open();

        _shopContext = new TestShopContext();

        var options = new DbContextOptionsBuilder<ShopSmartDbContext>()
            .UseSqlite(_connection)
            .Options;

        _context = new ShopSmartDbContext(options, _shopContext);
        _context.Database.EnsureCreated();
        DataSeeder.SeedAsync(_context).Wait();
    }

    public void Dispose()
    {
        _connection.Dispose();
        _context.Dispose();
    }

    [Fact]
    public async Task Test_MultiShopTenantIsolation_ShopsCannotSeeEachOtherData()
    {
        // Masala Store
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var masalaProducts = await productService.GetProductsAsync();

        Assert.NotEmpty(masalaProducts);
        Assert.All(masalaProducts, p => Assert.Contains("Masala", p.ProductName));

        // Switch context to Grocery Store
        var groceryShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Grocery"));
        _shopContext.ShopId = groceryShop.Id;

        var groceryProducts = await productService.GetProductsAsync();
        Assert.NotEmpty(groceryProducts);
        Assert.All(groceryProducts, p => Assert.DoesNotContain("Masala", p.ProductName));
    }

    [Fact]
    public async Task Test_UnitConversion_Purchase20Saram_Increases200Packets()
    {
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        var owner = await _context.Users.FirstAsync(u => u.ShopId == masalaShop.Id && u.Role == UserRole.ShopOwner);
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.UserId = owner.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var purchaseService = new PurchaseService(_context, _shopContext);

        var chickenMasala = (await productService.GetProductsAsync()).First(p => p.ProductName.Contains("Chicken Masala"));
        var initialStock = chickenMasala.CurrentStock; // 200

        // Purchase 20 Saram (Conversion is 10 Packets per Saram)
        var purchaseReq = new CreatePurchaseRequest(
            PurchaseDate: DateTime.UtcNow,
            SupplierName: "Aachi Supplier",
            Items: new List<CreatePurchaseItemRequest>
            {
                new(chickenMasala.Id, Quantity: 20, UnitId: chickenMasala.PurchaseUnitId, UnitPrice: 80.00m)
            }
        );

        var purchase = await purchaseService.CreatePurchaseAsync(purchaseReq);
        Assert.NotNull(purchase);

        var updated = await productService.GetProductByIdAsync(chickenMasala.Id);
        Assert.Equal(initialStock + 200m, updated!.CurrentStock); // 200 + 200 = 400
    }

    [Fact]
    public async Task Test_Billing_Sell3Packets_DecreasesStockBy3()
    {
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        var owner = await _context.Users.FirstAsync(u => u.ShopId == masalaShop.Id && u.Role == UserRole.ShopOwner);
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.UserId = owner.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var billingService = new BillingService(_context, _shopContext);

        var chickenMasala = (await productService.GetProductsAsync()).First(p => p.ProductName.Contains("Chicken Masala"));
        var initialStock = chickenMasala.CurrentStock;

        // Sell 3 Packets
        var saleReq = new CreateSaleRequest(
            Discount: 0,
            PaymentMethod: PaymentMethod.Cash,
            Items: new List<CreateSaleItemRequest>
            {
                new(chickenMasala.Id, Quantity: 3, UnitId: chickenMasala.SalesUnitId, UnitPrice: 10.00m)
            }
        );

        var sale = await billingService.CreateSaleAsync(saleReq);
        Assert.NotNull(sale);
        Assert.Equal(30.00m, sale.GrandTotal);

        var updated = await productService.GetProductByIdAsync(chickenMasala.Id);
        Assert.Equal(initialStock - 3m, updated!.CurrentStock);
    }

    [Fact]
    public async Task Test_OversellingValidation_ThrowsExceptionWhenSellingMoreThanStock()
    {
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        var owner = await _context.Users.FirstAsync(u => u.ShopId == masalaShop.Id && u.Role == UserRole.ShopOwner);
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.UserId = owner.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var billingService = new BillingService(_context, _shopContext);

        var chickenMasala = (await productService.GetProductsAsync()).First(p => p.ProductName.Contains("Chicken Masala"));

        // Attempt to sell 9999 packets (more than available)
        var saleReq = new CreateSaleRequest(
            Discount: 0,
            PaymentMethod: PaymentMethod.Cash,
            Items: new List<CreateSaleItemRequest>
            {
                new(chickenMasala.Id, Quantity: 9999, UnitId: chickenMasala.SalesUnitId, UnitPrice: 10.00m)
            }
        );

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => billingService.CreateSaleAsync(saleReq));
        Assert.Contains("Insufficient stock", ex.Message);
    }

    [Fact]
    public async Task Test_DamageAdjustment_DecreasesStockBy2()
    {
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        var owner = await _context.Users.FirstAsync(u => u.ShopId == masalaShop.Id && u.Role == UserRole.ShopOwner);
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.UserId = owner.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var inventoryService = new InventoryService(_context, _shopContext);

        var chickenMasala = (await productService.GetProductsAsync()).First(p => p.ProductName.Contains("Chicken Masala"));
        var initialStock = chickenMasala.CurrentStock;

        var adjReq = new StockAdjustmentRequest(
            ProductId: chickenMasala.Id,
            Quantity: 2,
            AdjustmentType: StockTransactionType.Damage,
            Reason: "Packet tore during shelf rearrangement"
        );

        var result = await inventoryService.AdjustStockAsync(adjReq);
        Assert.True(result);

        var updated = await productService.GetProductByIdAsync(chickenMasala.Id);
        Assert.Equal(initialStock - 2m, updated!.CurrentStock);
    }

    [Fact]
    public async Task Test_SaleCancellation_ReversesStock()
    {
        var masalaShop = await _context.Shops.FirstAsync(s => s.ShopName.Contains("Masala"));
        var owner = await _context.Users.FirstAsync(u => u.ShopId == masalaShop.Id && u.Role == UserRole.ShopOwner);
        _shopContext.ShopId = masalaShop.Id;
        _shopContext.UserId = owner.Id;
        _shopContext.Role = UserRole.ShopOwner;

        var productService = new ProductService(_context, _shopContext);
        var billingService = new BillingService(_context, _shopContext);

        var chickenMasala = (await productService.GetProductsAsync()).First(p => p.ProductName.Contains("Chicken Masala"));
        var initialStock = chickenMasala.CurrentStock;

        // Complete sale of 5 packets
        var saleReq = new CreateSaleRequest(
            Discount: 0,
            PaymentMethod: PaymentMethod.Cash,
            Items: new List<CreateSaleItemRequest>
            {
                new(chickenMasala.Id, Quantity: 5, UnitId: chickenMasala.SalesUnitId, UnitPrice: 10.00m)
            }
        );

        var sale = await billingService.CreateSaleAsync(saleReq);
        var stockAfterSale = (await productService.GetProductByIdAsync(chickenMasala.Id))!.CurrentStock;
        Assert.Equal(initialStock - 5m, stockAfterSale);

        // Cancel sale
        var cancelled = await billingService.CancelSaleAsync(sale.Id);
        Assert.True(cancelled);

        var stockAfterCancel = (await productService.GetProductByIdAsync(chickenMasala.Id))!.CurrentStock;
        Assert.Equal(initialStock, stockAfterCancel);
    }
}

