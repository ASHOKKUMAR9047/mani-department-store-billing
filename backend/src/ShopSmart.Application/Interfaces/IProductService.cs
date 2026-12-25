using ShopSmart.Application.DTOs;

namespace ShopSmart.Application.Interfaces;

public interface IProductService
{
    Task<List<ProductDto>> GetProductsAsync(string? search = null, Guid? categoryId = null, bool activeOnly = true);
    Task<ProductDto?> GetProductByIdAsync(Guid id);
    Task<ProductDto> CreateProductAsync(CreateProductRequest request);
    Task<BulkProductUploadResultDto> BulkUploadProductsAsync(BulkProductUploadRequest request);
    Task<ProductDto> UpdateProductAsync(Guid id, UpdateProductRequest request);
    Task<bool> ToggleProductStatusAsync(Guid id);

    Task<List<CategoryDto>> GetCategoriesAsync();
    Task<CategoryDto> CreateCategoryAsync(CreateCategoryRequest request);

    Task<List<UnitDto>> GetUnitsAsync();
}

