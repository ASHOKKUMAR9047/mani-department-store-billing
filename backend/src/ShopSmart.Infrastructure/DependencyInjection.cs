using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ShopSmart.Application.Common.Interfaces;
using ShopSmart.Infrastructure.Data;

namespace ShopSmart.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");

        services.AddDbContext<ShopSmartDbContext>((serviceProvider, options) =>
        {
            if (!string.IsNullOrWhiteSpace(connectionString) &&
                (connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
                 connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase) ||
                 connectionString.Contains("Host=", StringComparison.OrdinalIgnoreCase)))
            {
                // Neon PostgreSQL
                string npgsqlConnection = connectionString;
                if (connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
                    connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
                {
                    // Convert URI format to standard Npgsql connection string format
                    var uri = new Uri(connectionString);
                    var userInfo = uri.UserInfo.Split(':');
                    var port = uri.Port > 0 ? uri.Port : 5432;
                    var db = uri.AbsolutePath.TrimStart('/');
                    npgsqlConnection = $"Host={uri.Host};Port={port};Database={db};Username={userInfo[0]};Password={userInfo[1]};SSL Mode=Require;Trust Server Certificate=true";
                }
                options.UseNpgsql(npgsqlConnection);
            }
            else
            {
                // Project-isolated SQLite file fallback
                var dbPath = configuration["Database:SqlitePath"] ?? Path.Combine(AppContext.BaseDirectory, "shopsmart.db");
                options.UseSqlite($"Data Source={dbPath}");
            }
        });

        services.AddScoped<IShopSmartDbContext>(provider => provider.GetRequiredService<ShopSmartDbContext>());

        return services;
    }
}

