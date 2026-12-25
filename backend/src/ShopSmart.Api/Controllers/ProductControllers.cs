using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;

namespace ShopSmart.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProductsController : ControllerBase
{
    private readonly IProductService _productService;

    public ProductsController(IProductService productService)
    {
        _productService = productService;
    }

    [HttpGet]
    public async Task<ActionResult<List<ProductDto>>> GetProducts([FromQuery] string? search, [FromQuery] Guid? categoryId, [FromQuery] bool activeOnly = true)
    {
        var products = await _productService.GetProductsAsync(search, categoryId, activeOnly);
        return Ok(products);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProductDto>> GetProductById(Guid id)
    {
        var product = await _productService.GetProductByIdAsync(id);
        if (product == null) return NotFound(new { message = "Product not found." });
        return Ok(product);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<ProductDto>> CreateProduct([FromBody] CreateProductRequest request)
    {
        var product = await _productService.CreateProductAsync(request);
        return CreatedAtAction(nameof(GetProductById), new { id = product.Id }, product);
    }

    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<BulkProductUploadResultDto>> BulkUploadProducts([FromBody] BulkProductUploadRequest request)
    {
        var result = await _productService.BulkUploadProductsAsync(request);
        return Ok(result);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<ProductDto>> UpdateProduct(Guid id, [FromBody] UpdateProductRequest request)
    {
        var product = await _productService.UpdateProductAsync(id, request);
        return Ok(product);
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<bool>> ToggleProductStatus(Guid id)
    {
        var status = await _productService.ToggleProductStatusAsync(id);
        return Ok(new { isActive = status });
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CategoriesController : ControllerBase
{
    private readonly IProductService _productService;

    public CategoriesController(IProductService productService)
    {
        _productService = productService;
    }

    [HttpGet]
    public async Task<ActionResult<List<CategoryDto>>> GetCategories()
    {
        var categories = await _productService.GetCategoriesAsync();
        return Ok(categories);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,ShopOwner")]
    public async Task<ActionResult<CategoryDto>> CreateCategory([FromBody] CreateCategoryRequest request)
    {
        var category = await _productService.CreateCategoryAsync(request);
        return Ok(category);
    }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UnitsController : ControllerBase
{
    private readonly IProductService _productService;

    public UnitsController(IProductService productService)
    {
        _productService = productService;
    }

    [HttpGet]
    public async Task<ActionResult<List<UnitDto>>> GetUnits()
    {
        var units = await _productService.GetUnitsAsync();
        return Ok(units);
    }
}

