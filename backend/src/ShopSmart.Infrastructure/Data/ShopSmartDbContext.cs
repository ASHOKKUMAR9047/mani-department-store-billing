using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Domain.Common;
using ShopSmart.Domain.Entities;

namespace ShopSmart.Infrastructure.Data;

public class ShopSmartDbContext : DbContext, IShopSmartDbContext
{
    private readonly ICurrentShopContext _currentShop;

    public ShopSmartDbContext(DbContextOptions<ShopSmartDbContext> options, ICurrentShopContext currentShop)
        : base(options)
    {
        _currentShop = currentShop;
    }

    public DbSet<Shop> Shops => Set<Shop>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Unit> Units => Set<Unit>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductUnitConversion> ProductUnitConversions => Set<ProductUnitConversion>();
    public DbSet<Purchase> Purchases => Set<Purchase>();
    public DbSet<PurchaseItem> PurchaseItems => Set<PurchaseItem>();
    public DbSet<Sale> Sales => Set<Sale>();
    public DbSet<SaleItem> SaleItems => Set<SaleItem>();
    public DbSet<SalePayment> SalePayments => Set<SalePayment>();
    public DbSet<StockTransaction> StockTransactions => Set<StockTransaction>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<CustomerPayment> CustomerPayments => Set<CustomerPayment>();
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<SupplierPayment> SupplierPayments => Set<SupplierPayment>();

    public async Task<IDbContextTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        return await Database.BeginTransactionAsync(cancellationToken);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        if (_currentShop.ShopId.HasValue)
        {
            foreach (var entry in ChangeTracker.Entries<IShopEntity>())
            {
                if (entry.State == EntityState.Added && entry.Entity.ShopId == Guid.Empty)
                {
                    entry.Entity.ShopId = _currentShop.ShopId.Value;
                }
            }
        }

        return base.SaveChangesAsync(cancellationToken);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Multi-Tenant Global Query Filters
        // If user is SuperAdmin or context has no ShopId, filter is relaxed for admin queries
        modelBuilder.Entity<Category>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<Product>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<Purchase>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<Sale>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<StockTransaction>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<ProductUnitConversion>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || (e.Product != null && e.Product.ShopId == _currentShop.ShopId));
        modelBuilder.Entity<PurchaseItem>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || (e.Purchase != null && e.Purchase.ShopId == _currentShop.ShopId));
        modelBuilder.Entity<SaleItem>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || (e.Sale != null && e.Sale.ShopId == _currentShop.ShopId));
        modelBuilder.Entity<SalePayment>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || (e.Sale != null && e.Sale.ShopId == _currentShop.ShopId));
        modelBuilder.Entity<Customer>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<CustomerPayment>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<Supplier>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);
        modelBuilder.Entity<SupplierPayment>().HasQueryFilter(e => _currentShop.IsSuperAdmin || !_currentShop.ShopId.HasValue || e.ShopId == _currentShop.ShopId);

        // Decimal Precision Configuration
        foreach (var property in modelBuilder.Model.GetEntityTypes()
            .SelectMany(t => t.GetProperties())
            .Where(p => p.ClrType == typeof(decimal) || p.ClrType == typeof(decimal?)))
        {
            if (property.Name.Contains("Quantity") || property.Name.Contains("Stock"))
            {
                property.SetPrecision(18);
                property.SetScale(4);
            }
            else
            {
                property.SetPrecision(18);
                property.SetScale(2);
            }
        }

        // Shop entity configuration
        modelBuilder.Entity<Shop>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.ShopName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.PhoneNumber).HasMaxLength(30).IsRequired();
            entity.Property(e => e.Address).HasMaxLength(500);
            entity.Property(e => e.Email).HasMaxLength(150);
            entity.Property(e => e.GSTNumber).HasMaxLength(50);
        });

        // User configuration
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Username).IsUnique();
            entity.HasIndex(e => new { e.ShopId, e.Username });
            entity.Property(e => e.Username).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Name).HasMaxLength(150).IsRequired();
            entity.Property(e => e.Role).HasConversion<string>();

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.Users)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Category configuration
        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.CategoryName });
            entity.Property(e => e.CategoryName).HasMaxLength(150).IsRequired();

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.Categories)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Unit configuration
        modelBuilder.Entity<Unit>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.UnitName).HasMaxLength(50).IsRequired();
            entity.Property(e => e.ShortCode).HasMaxLength(20).IsRequired();
        });

        // Product configuration
        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.SKU });
            entity.HasIndex(e => new { e.ShopId, e.ProductName });
            entity.Property(e => e.ProductName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.SKU).HasMaxLength(100);
            entity.Property(e => e.Barcode).HasMaxLength(100);

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.Products)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Category)
                .WithMany(c => c.Products)
                .HasForeignKey(e => e.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.PurchaseUnit)
                .WithMany()
                .HasForeignKey(e => e.PurchaseUnitId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.SalesUnit)
                .WithMany()
                .HasForeignKey(e => e.SalesUnitId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ProductUnitConversion configuration
        modelBuilder.Entity<ProductUnitConversion>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Product)
                .WithMany(p => p.UnitConversions)
                .HasForeignKey(e => e.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.FromUnit)
                .WithMany()
                .HasForeignKey(e => e.FromUnitId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ToUnit)
                .WithMany()
                .HasForeignKey(e => e.ToUnitId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Purchases configuration
        modelBuilder.Entity<Purchase>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.PurchaseNumber });
            entity.HasIndex(e => new { e.ShopId, e.PurchaseDate });
            entity.Property(e => e.PurchaseNumber).HasMaxLength(50).IsRequired();
            entity.Property(e => e.Status).HasConversion<string>();

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.Purchases)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Creator)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // PurchaseItems configuration
        modelBuilder.Entity<PurchaseItem>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Purchase)
                .WithMany(p => p.Items)
                .HasForeignKey(e => e.PurchaseId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Product)
                .WithMany()
                .HasForeignKey(e => e.ProductId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Unit)
                .WithMany()
                .HasForeignKey(e => e.UnitId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Sales configuration
        modelBuilder.Entity<Sale>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.InvoiceNumber });
            entity.HasIndex(e => new { e.ShopId, e.SaleDate });
            entity.Property(e => e.InvoiceNumber).HasMaxLength(50).IsRequired();
            entity.Property(e => e.PaymentMethod).HasConversion<string>();
            entity.Property(e => e.Status).HasConversion<string>();

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.Sales)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Creator)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // SaleItems configuration
        modelBuilder.Entity<SaleItem>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Sale)
                .WithMany(s => s.Items)
                .HasForeignKey(e => e.SaleId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Product)
                .WithMany()
                .HasForeignKey(e => e.ProductId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Unit)
                .WithMany()
                .HasForeignKey(e => e.UnitId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // StockTransactions configuration
        modelBuilder.Entity<StockTransaction>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.ProductId, e.CreatedAt });
            entity.HasIndex(e => e.ReferenceId);
            entity.Property(e => e.TransactionType).HasConversion<string>();

            entity.HasOne(e => e.Shop)
                .WithMany(s => s.StockTransactions)
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Product)
                .WithMany(p => p.StockTransactions)
                .HasForeignKey(e => e.ProductId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Creator)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Customer configuration
        modelBuilder.Entity<Customer>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.PhoneNumber });
            entity.Property(e => e.CustomerName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.PhoneNumber).HasMaxLength(30).IsRequired();

            entity.HasOne(e => e.Shop)
                .WithMany()
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // CustomerPayment configuration
        modelBuilder.Entity<CustomerPayment>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.CustomerId, e.PaymentDate });
            entity.Property(e => e.PaymentMethod).HasConversion<string>();

            entity.HasOne(e => e.Customer)
                .WithMany(c => c.Payments)
                .HasForeignKey(e => e.CustomerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Supplier configuration
        modelBuilder.Entity<Supplier>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.SupplierName });
            entity.Property(e => e.SupplierName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.PhoneNumber).HasMaxLength(30).IsRequired();

            entity.HasOne(e => e.Shop)
                .WithMany()
                .HasForeignKey(e => e.ShopId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // SupplierPayment configuration
        modelBuilder.Entity<SupplierPayment>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ShopId, e.SupplierId, e.PaymentDate });
            entity.Property(e => e.PaymentMethod).HasConversion<string>();

            entity.HasOne(e => e.Supplier)
                .WithMany(s => s.Payments)
                .HasForeignKey(e => e.SupplierId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // SalePayment configuration
        modelBuilder.Entity<SalePayment>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.PaymentMethod).HasConversion<string>();

            entity.HasOne(e => e.Sale)
                .WithMany(s => s.Payments)
                .HasForeignKey(e => e.SaleId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}

