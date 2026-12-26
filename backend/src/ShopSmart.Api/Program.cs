using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using ShopSmart.Api.Middleware;
using ShopSmart.Api.Services;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Application.Interfaces;
using ShopSmart.Application.Services;
using ShopSmart.Infrastructure;
using ShopSmart.Infrastructure.Data;
using ShopSmart.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

// Add Controllers with Enum string serializer
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddOpenApi();

// Register HttpContextAccessor & Tenant Context
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentShopContext, CurrentShopContext>();

// Register Application Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.AddScoped<IPurchaseService, PurchaseService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IReportService, ReportService>();
builder.Services.AddScoped<IShopService, ShopService>();
builder.Services.AddScoped<ICustomerService, CustomerService>();
builder.Services.AddScoped<ISupplierService, SupplierService>();
builder.Services.AddScoped<IBackupService, BackupService>();
builder.Services.AddHostedService<DailyAutoBackupHostedService>();

// Register Infrastructure (EF Core DbContext with Neon PostgreSQL / SQLite fallback)
builder.Services.AddInfrastructure(builder.Configuration);

// Configure JWT Authentication
var jwtKey = builder.Configuration["Jwt:Key"] ?? "ShopSmart_SuperSecret_Jwt_Security_Key_2026_ShopSaaS!";
var issuer = builder.Configuration["Jwt:Issuer"] ?? "ShopSmart";
var audience = builder.Configuration["Jwt:Audience"] ?? "ShopSmartApp";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = false;
        options.SaveToken = true;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    });

builder.Services.AddAuthorization();

// Configure CORS
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
var defaultOrigins = new[]
{
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:5000",
    "https://manidepartmentstore.com",
    "https://www.manidepartmentstore.com",
    "https://manidepartmentstore.in",
    "https://www.manidepartmentstore.in",
    "https://manidepartmentstore.vercel.app",
    "https://mani-department-store-billing-1.onrender.com"
};
var allowedOrigins = defaultOrigins.Concat(configuredOrigins).Distinct().ToArray();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
                string.IsNullOrEmpty(origin) ||
                origin == "null" ||
                origin.StartsWith("file://", StringComparison.OrdinalIgnoreCase) ||
                origin.StartsWith("http://localhost", StringComparison.OrdinalIgnoreCase) ||
                origin.StartsWith("http://127.0.0.1", StringComparison.OrdinalIgnoreCase) ||
                allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase))
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

if (args.Contains("--clean-sample-data"))
{
    using var cleanScope = app.Services.CreateScope();
    var cleanDb = cleanScope.ServiceProvider.GetRequiredService<ShopSmartDbContext>();
    cleanDb.SaleItems.RemoveRange(cleanDb.SaleItems.IgnoreQueryFilters());
    cleanDb.Sales.RemoveRange(cleanDb.Sales.IgnoreQueryFilters());
    cleanDb.PurchaseItems.RemoveRange(cleanDb.PurchaseItems.IgnoreQueryFilters());
    cleanDb.Purchases.RemoveRange(cleanDb.Purchases.IgnoreQueryFilters());
    cleanDb.StockTransactions.RemoveRange(cleanDb.StockTransactions.IgnoreQueryFilters());
    cleanDb.ProductUnitConversions.RemoveRange(cleanDb.ProductUnitConversions.IgnoreQueryFilters());
    cleanDb.Products.RemoveRange(cleanDb.Products.IgnoreQueryFilters());
    cleanDb.Categories.RemoveRange(cleanDb.Categories.IgnoreQueryFilters());
    cleanDb.Users.RemoveRange(cleanDb.Users.IgnoreQueryFilters().Where(u => u.Role != ShopSmart.Domain.Enums.UserRole.SuperAdmin));
    cleanDb.Shops.RemoveRange(cleanDb.Shops.IgnoreQueryFilters());
    await cleanDb.SaveChangesAsync();
    Console.WriteLine(">>> ALL_SAMPLE_DATA_CLEANED_SUCCESSFULLY <<<");
    return;
}

// Global Exception Handler Middleware
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("AllowFrontend");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Ensure Database and Seed initial data
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<ShopSmartDbContext>();
        await db.Database.EnsureCreatedAsync();

        // Idempotent PostgreSQL schema migration (only runs when connected to Npgsql/PostgreSQL; SQLite uses EnsureCreatedAsync)
        if (db.Database.IsNpgsql())
        {
            await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS ""Customers"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""ShopId"" uuid NOT NULL REFERENCES ""Shops""(""Id"") ON DELETE RESTRICT,
                ""CustomerName"" varchar(200) NOT NULL,
                ""PhoneNumber"" varchar(30) NOT NULL,
                ""Email"" text NULL,
                ""Address"" text NULL,
                ""GSTIN"" text NULL,
                ""CreditLimit"" numeric(18,2) NOT NULL DEFAULT 0.00,
                ""OutstandingBalance"" numeric(18,2) NOT NULL DEFAULT 0.00,
                ""IsActive"" boolean NOT NULL DEFAULT true,
                ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ""UpdatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS ""CustomerPayments"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""ShopId"" uuid NOT NULL REFERENCES ""Shops""(""Id"") ON DELETE RESTRICT,
                ""CustomerId"" uuid NOT NULL REFERENCES ""Customers""(""Id"") ON DELETE CASCADE,
                ""PaymentDate"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ""Amount"" numeric(18,2) NOT NULL,
                ""PaymentMethod"" varchar(50) NOT NULL,
                ""ReferenceNumber"" text NULL,
                ""Notes"" text NULL,
                ""CreatedBy"" uuid NOT NULL,
                ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS ""Suppliers"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""ShopId"" uuid NOT NULL REFERENCES ""Shops""(""Id"") ON DELETE RESTRICT,
                ""SupplierName"" varchar(200) NOT NULL,
                ""ContactPerson"" text NULL,
                ""PhoneNumber"" varchar(30) NOT NULL,
                ""Email"" text NULL,
                ""GSTIN"" text NULL,
                ""Address"" text NULL,
                ""OutstandingBalance"" numeric(18,2) NOT NULL DEFAULT 0.00,
                ""IsActive"" boolean NOT NULL DEFAULT true,
                ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ""UpdatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS ""SupplierPayments"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""ShopId"" uuid NOT NULL REFERENCES ""Shops""(""Id"") ON DELETE RESTRICT,
                ""SupplierId"" uuid NOT NULL REFERENCES ""Suppliers""(""Id"") ON DELETE CASCADE,
                ""PaymentDate"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ""Amount"" numeric(18,2) NOT NULL,
                ""PaymentMethod"" varchar(50) NOT NULL,
                ""ReferenceNumber"" text NULL,
                ""Notes"" text NULL,
                ""CreatedBy"" uuid NOT NULL,
                ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS ""SalePayments"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""SaleId"" uuid NOT NULL REFERENCES ""Sales""(""Id"") ON DELETE CASCADE,
                ""PaymentMethod"" varchar(50) NOT NULL,
                ""Amount"" numeric(18,2) NOT NULL,
                ""ReferenceNumber"" text NULL
            );

            ALTER TABLE ""Sales"" ADD COLUMN IF NOT EXISTS ""CustomerId"" uuid NULL REFERENCES ""Customers""(""Id"") ON DELETE RESTRICT;
            ALTER TABLE ""Sales"" ADD COLUMN IF NOT EXISTS ""CustomerName"" text NULL;
            ALTER TABLE ""Sales"" ADD COLUMN IF NOT EXISTS ""CustomerPhone"" text NULL;
            ALTER TABLE ""Sales"" ADD COLUMN IF NOT EXISTS ""PaidAmount"" numeric(18,2) NOT NULL DEFAULT 0.00;
            ALTER TABLE ""Sales"" ADD COLUMN IF NOT EXISTS ""BalanceDue"" numeric(18,2) NOT NULL DEFAULT 0.00;
            ALTER TABLE ""SaleItems"" ADD COLUMN IF NOT EXISTS ""ReturnedQuantity"" numeric(18,4) NOT NULL DEFAULT 0.0000;

            ALTER TABLE ""Purchases"" ADD COLUMN IF NOT EXISTS ""SupplierId"" uuid NULL REFERENCES ""Suppliers""(""Id"") ON DELETE RESTRICT;
            ALTER TABLE ""Purchases"" ADD COLUMN IF NOT EXISTS ""PaidAmount"" numeric(18,2) NOT NULL DEFAULT 0.00;
            ALTER TABLE ""Purchases"" ADD COLUMN IF NOT EXISTS ""BalanceDue"" numeric(18,2) NOT NULL DEFAULT 0.00;
            ALTER TABLE ""Purchases"" ADD COLUMN IF NOT EXISTS ""DueDate"" timestamp with time zone NULL;
        ");
        }

        await DataSeeder.SeedAsync(db);
        logger.LogInformation("Database verified and initial seed data applied successfully.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "An error occurred while creating or seeding the database.");
    }
}

app.Run();
