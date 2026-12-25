using Microsoft.EntityFrameworkCore;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Domain.Entities;
using ShopSmart.Domain.Enums;

namespace ShopSmart.Application.Services;

public class ProductService : IProductService
{
    private readonly IShopSmartDbContext _context;
    private readonly ICurrentShopContext _currentShop;

    public ProductService(IShopSmartDbContext context, ICurrentShopContext currentShop)
    {
        _context = context;
        _currentShop = currentShop;
    }

    private Guid EnsureShopId()
    {
        if (!_currentShop.ShopId.HasValue)
            throw new UnauthorizedAccessException("Shop context is missing.");
        return _currentShop.ShopId.Value;
    }

    public async Task<List<ProductDto>> GetProductsAsync(string? search = null, Guid? categoryId = null, bool activeOnly = true)
    {
        var shopId = EnsureShopId();
        var query = _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.PurchaseUnit)
            .Include(p => p.SalesUnit)
            .Where(p => p.ShopId == shopId);

        if (activeOnly)
            query = query.Where(p => p.IsActive);

        if (categoryId.HasValue)
            query = query.Where(p => p.CategoryId == categoryId.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p => p.ProductName.ToLower().Contains(term) ||
                                     (p.SKU != null && p.SKU.ToLower().Contains(term)) ||
                                     (p.Barcode != null && p.Barcode.ToLower().Contains(term)));
        }

        return await query
            .OrderBy(p => p.ProductName)
            .Select(p => new ProductDto(
                p.Id,
                p.ShopId,
                p.CategoryId,
                p.Category != null ? p.Category.CategoryName : string.Empty,
                p.ProductName,
                p.SKU,
                p.Barcode,
                p.PurchasePrice,
                p.SellingPrice,
                p.PurchaseUnitId,
                p.PurchaseUnit != null ? p.PurchaseUnit.UnitName : string.Empty,
                p.SalesUnitId,
                p.SalesUnit != null ? p.SalesUnit.UnitName : string.Empty,
                p.ConversionQuantity,
                p.CurrentStock,
                p.MinimumStock,
                p.IsActive,
                p.CreatedAt,
                p.UpdatedAt
            ))
            .ToListAsync();
    }

    public async Task<ProductDto?> GetProductByIdAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var p = await _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.PurchaseUnit)
            .Include(p => p.SalesUnit)
            .FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);

        if (p == null) return null;

        return new ProductDto(
            p.Id,
            p.ShopId,
            p.CategoryId,
            p.Category != null ? p.Category.CategoryName : string.Empty,
            p.ProductName,
            p.SKU,
            p.Barcode,
            p.PurchasePrice,
            p.SellingPrice,
            p.PurchaseUnitId,
            p.PurchaseUnit != null ? p.PurchaseUnit.UnitName : string.Empty,
            p.SalesUnitId,
            p.SalesUnit != null ? p.SalesUnit.UnitName : string.Empty,
            p.ConversionQuantity,
            p.CurrentStock,
            p.MinimumStock,
            p.IsActive,
            p.CreatedAt,
            p.UpdatedAt
        );
    }

    public async Task<ProductDto> CreateProductAsync(CreateProductRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (string.IsNullOrWhiteSpace(request.ProductName))
            throw new ArgumentException("Product Name is required.");

        if (request.PurchasePrice < 0 || request.SellingPrice < 0)
            throw new ArgumentException("Prices cannot be negative.");

        if (request.ConversionQuantity <= 0)
            throw new ArgumentException("Conversion Quantity must be greater than zero.");

        if (request.OpeningStock < 0)
            throw new ArgumentException("Opening Stock cannot be negative.");

        // SKU uniqueness validation within the same shop
        if (!string.IsNullOrWhiteSpace(request.SKU))
        {
            var skuExists = await _context.Products.AnyAsync(p => p.ShopId == shopId && p.SKU == request.SKU.Trim());
            if (skuExists)
                throw new InvalidOperationException($"SKU '{request.SKU}' already exists in your shop.");
        }

        decimal normalizedCostPrice = (request.PurchaseUnitId != request.SalesUnitId && request.ConversionQuantity > 0)
            ? (request.PurchasePrice / request.ConversionQuantity)
            : request.PurchasePrice;

        var product = new Product
        {
            ShopId = shopId,
            CategoryId = request.CategoryId,
            ProductName = request.ProductName.Trim(),
            SKU = string.IsNullOrWhiteSpace(request.SKU) ? null : request.SKU.Trim(),
            Barcode = string.IsNullOrWhiteSpace(request.Barcode) ? null : request.Barcode.Trim(),
            PurchasePrice = normalizedCostPrice,
            SellingPrice = request.SellingPrice,
            PurchaseUnitId = request.PurchaseUnitId,
            SalesUnitId = request.SalesUnitId,
            ConversionQuantity = request.ConversionQuantity,
            CurrentStock = request.OpeningStock,
            MinimumStock = request.MinimumStock,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        // If units are different, configure conversion
        if (request.PurchaseUnitId != request.SalesUnitId)
        {
            product.UnitConversions.Add(new ProductUnitConversion
            {
                ProductId = product.Id,
                FromUnitId = request.PurchaseUnitId,
                ToUnitId = request.SalesUnitId,
                ConversionQuantity = request.ConversionQuantity
            });
        }

        _context.Products.Add(product);

        // Opening Stock Transaction
        if (request.OpeningStock > 0)
        {
            var stockTx = new StockTransaction
            {
                ShopId = shopId,
                ProductId = product.Id,
                TransactionType = StockTransactionType.OpeningStock,
                QuantityIn = request.OpeningStock,
                QuantityOut = 0,
                BalanceAfter = request.OpeningStock,
                Notes = "Initial Opening Stock",
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
            };
            _context.StockTransactions.Add(stockTx);
        }

        await _context.SaveChangesAsync();

        return (await GetProductByIdAsync(product.Id))!;
    }

    public async Task<ProductDto> UpdateProductAsync(Guid id, UpdateProductRequest request)
    {
        var shopId = EnsureShopId();
        var product = await _context.Products
            .Include(p => p.UnitConversions)
            .FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);

        if (product == null)
            throw new KeyNotFoundException("Product not found.");

        if (string.IsNullOrWhiteSpace(request.ProductName))
            throw new ArgumentException("Product Name is required.");

        if (request.PurchasePrice < 0 || request.SellingPrice < 0)
            throw new ArgumentException("Prices cannot be negative.");

        if (request.ConversionQuantity <= 0)
            throw new ArgumentException("Conversion Quantity must be greater than zero.");

        if (!string.IsNullOrWhiteSpace(request.SKU))
        {
            var skuExists = await _context.Products.AnyAsync(p => p.ShopId == shopId && p.Id != id && p.SKU == request.SKU.Trim());
            if (skuExists)
                throw new InvalidOperationException($"SKU '{request.SKU}' is already used by another product.");
        }

        decimal normalizedCostPrice = (request.PurchaseUnitId != request.SalesUnitId && request.ConversionQuantity > 0)
            ? (request.PurchasePrice / request.ConversionQuantity)
            : request.PurchasePrice;

        product.CategoryId = request.CategoryId;
        product.ProductName = request.ProductName.Trim();
        product.SKU = string.IsNullOrWhiteSpace(request.SKU) ? null : request.SKU.Trim();
        product.Barcode = string.IsNullOrWhiteSpace(request.Barcode) ? null : request.Barcode.Trim();
        product.PurchasePrice = normalizedCostPrice;
        product.SellingPrice = request.SellingPrice;
        product.PurchaseUnitId = request.PurchaseUnitId;
        product.SalesUnitId = request.SalesUnitId;
        product.ConversionQuantity = request.ConversionQuantity;
        product.MinimumStock = request.MinimumStock;
        product.UpdatedAt = DateTime.UtcNow;

        // Update conversion if units changed
        var conversion = product.UnitConversions.FirstOrDefault();
        if (request.PurchaseUnitId != request.SalesUnitId)
        {
            if (conversion == null)
            {
                product.UnitConversions.Add(new ProductUnitConversion
                {
                    ProductId = product.Id,
                    FromUnitId = request.PurchaseUnitId,
                    ToUnitId = request.SalesUnitId,
                    ConversionQuantity = request.ConversionQuantity
                });
            }
            else
            {
                conversion.FromUnitId = request.PurchaseUnitId;
                conversion.ToUnitId = request.SalesUnitId;
                conversion.ConversionQuantity = request.ConversionQuantity;
            }
        }
        else if (conversion != null)
        {
            _context.ProductUnitConversions.Remove(conversion);
        }

        await _context.SaveChangesAsync();

        return (await GetProductByIdAsync(product.Id))!;
    }

    public async Task<bool> ToggleProductStatusAsync(Guid id)
    {
        var shopId = EnsureShopId();
        var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == id && p.ShopId == shopId);
        if (product == null)
            throw new KeyNotFoundException("Product not found.");

        product.IsActive = !product.IsActive;
        product.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return product.IsActive;
    }

    public async Task<List<CategoryDto>> GetCategoriesAsync()
    {
        var shopId = EnsureShopId();
        return await _context.Categories
            .AsNoTracking()
            .Where(c => c.ShopId == shopId && c.IsActive)
            .OrderBy(c => c.CategoryName)
            .Select(c => new CategoryDto(c.Id, c.CategoryName, c.IsActive, c.CreatedAt))
            .ToListAsync();
    }

    public async Task<CategoryDto> CreateCategoryAsync(CreateCategoryRequest request)
    {
        var shopId = EnsureShopId();
        if (string.IsNullOrWhiteSpace(request.CategoryName))
            throw new ArgumentException("Category name is required.");

        var exists = await _context.Categories.AnyAsync(c => c.ShopId == shopId && c.CategoryName.ToLower() == request.CategoryName.Trim().ToLower());
        if (exists)
            throw new InvalidOperationException($"Category '{request.CategoryName}' already exists.");

        var cat = new Category
        {
            ShopId = shopId,
            CategoryName = request.CategoryName.Trim(),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        _context.Categories.Add(cat);
        await _context.SaveChangesAsync();

        return new CategoryDto(cat.Id, cat.CategoryName, cat.IsActive, cat.CreatedAt);
    }

    public async Task<List<UnitDto>> GetUnitsAsync()
    {
        return await _context.Units
            .AsNoTracking()
            .OrderBy(u => u.Id)
            .Select(u => new UnitDto(u.Id, u.UnitName, u.ShortCode, u.IsDecimalAllowed))
            .ToListAsync();
    }

    public async Task<BulkProductUploadResultDto> BulkUploadProductsAsync(BulkProductUploadRequest request)
    {
        var shopId = EnsureShopId();
        var userId = _currentShop.UserId ?? Guid.Empty;

        if (request.Products == null || request.Products.Count == 0)
        {
            return new BulkProductUploadResultDto(0, 0, 0, new List<string> { "No products provided in request." });
        }

        var units = await _context.Units.ToListAsync();
        var defaultUnit = units.FirstOrDefault(u => u.ShortCode.ToLower() == "pkt") ?? units.First();

        var existingCategories = await _context.Categories
            .Where(c => c.ShopId == shopId)
            .ToListAsync();
        var catMap = existingCategories.ToDictionary(c => c.CategoryName.Trim().ToLower(), c => c);

        var existingSkus = await _context.Products
            .Where(p => p.ShopId == shopId && p.SKU != null)
            .Select(p => p.SKU!.ToLower())
            .ToHashSetAsync();

        var existingBarcodes = await _context.Products
            .Where(p => p.ShopId == shopId && p.Barcode != null)
            .Select(p => p.Barcode!.ToLower())
            .ToHashSetAsync();

        int added = 0;
        int skipped = 0;
        var messages = new List<string>();
        int autoSkuIndex = 1;

        using var tx = await _context.BeginTransactionAsync();
        try
        {
            foreach (var item in request.Products)
            {
                if (string.IsNullOrWhiteSpace(item.ProductName))
                {
                    skipped++;
                    messages.Add("Skipped entry with empty Product Name.");
                    continue;
                }

                var catName = string.IsNullOrWhiteSpace(item.CategoryName) ? "General" : item.CategoryName.Trim();
                var catKey = catName.ToLower();
                if (!catMap.TryGetValue(catKey, out var category))
                {
                    category = new Category
                    {
                        ShopId = shopId,
                        CategoryName = catName,
                        IsActive = true,
                        CreatedAt = DateTime.UtcNow
                    };
                    _context.Categories.Add(category);
                    await _context.SaveChangesAsync();
                    catMap[catKey] = category;
                }

                // Resolve Unit
                var unitCode = (item.UnitCode ?? "").Trim().ToLower();
                var unit = units.FirstOrDefault(u => u.ShortCode.ToLower() == unitCode || u.UnitName.ToLower() == unitCode) ?? defaultUnit;

                // Handle SKU
                string sku = (item.SKU ?? "").Trim();
                if (string.IsNullOrWhiteSpace(sku))
                {
                    do
                    {
                        sku = $"ITM-{autoSkuIndex++:D4}";
                    } while (existingSkus.Contains(sku.ToLower()));
                }
                else if (existingSkus.Contains(sku.ToLower()))
                {
                    skipped++;
                    messages.Add($"Skipped '{item.ProductName}': SKU '{sku}' already exists.");
                    continue;
                }

                // Handle Barcode
                string? barcode = string.IsNullOrWhiteSpace(item.Barcode) ? null : item.Barcode.Trim();
                if (!string.IsNullOrEmpty(barcode) && existingBarcodes.Contains(barcode.ToLower()))
                {
                    skipped++;
                    messages.Add($"Skipped '{item.ProductName}': Barcode '{barcode}' already exists.");
                    continue;
                }

                decimal convQty = item.ConversionRatio.GetValueOrDefault(1) > 0 ? item.ConversionRatio.GetValueOrDefault(1) : 1;
                decimal costPrice = item.PurchasePrice >= 0 ? item.PurchasePrice : 0;
                decimal sellPrice = item.SellingPrice >= 0 ? item.SellingPrice : costPrice;
                decimal openStock = item.OpeningStock.GetValueOrDefault(0) >= 0 ? item.OpeningStock.GetValueOrDefault(0) : 0;
                decimal minStock = item.MinimumStock.GetValueOrDefault(5) >= 0 ? item.MinimumStock.GetValueOrDefault(5) : 5;

                var prod = new Product
                {
                    ShopId = shopId,
                    CategoryId = category.Id,
                    ProductName = item.ProductName.Trim(),
                    SKU = sku,
                    Barcode = barcode,
                    PurchasePrice = costPrice,
                    SellingPrice = sellPrice,
                    PurchaseUnitId = unit.Id,
                    SalesUnitId = unit.Id,
                    ConversionQuantity = convQty,
                    CurrentStock = openStock,
                    MinimumStock = minStock,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };

                _context.Products.Add(prod);
                existingSkus.Add(sku.ToLower());
                if (!string.IsNullOrEmpty(barcode))
                {
                    existingBarcodes.Add(barcode.ToLower());
                }

                if (openStock > 0)
                {
                    _context.StockTransactions.Add(new StockTransaction
                    {
                        ShopId = shopId,
                        ProductId = prod.Id,
                        TransactionType = StockTransactionType.OpeningStock,
                        QuantityIn = openStock,
                        QuantityOut = 0,
                        BalanceAfter = openStock,
                        Notes = "Opening stock via Bulk Import",
                        CreatedBy = userId,
                        CreatedAt = DateTime.UtcNow
                    });
                }

                added++;
            }

            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            messages.Insert(0, $"Successfully imported {added} products. {skipped} entries skipped.");
            return new BulkProductUploadResultDto(request.Products.Count, added, skipped, messages);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync();
            throw new InvalidOperationException($"Bulk upload failed: {ex.Message}", ex);
        }
    }
}

