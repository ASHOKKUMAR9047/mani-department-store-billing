using System.Text;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;
using ShopSmart.Infrastructure.Data;

namespace ShopSmart.Infrastructure.Services;

public class BackupService : IBackupService
{
    private readonly IConfiguration _configuration;
    private readonly ShopSmartDbContext _dbContext;
    private readonly ILogger<BackupService> _logger;
    private static DateTime? _lastSyncedAtUtc;

    public BackupService(IConfiguration configuration, ShopSmartDbContext dbContext, ILogger<BackupService> logger)
    {
        _configuration = configuration;
        _dbContext = dbContext;
        _logger = logger;
    }

    public string GetSqlitePath()
    {
        var configured = _configuration["Database:SqlitePath"];
        if (!string.IsNullOrWhiteSpace(configured))
            return configured;

        var defaultDataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ShopSmart",
            "Data");
        Directory.CreateDirectory(defaultDataDir);
        return Path.Combine(defaultDataDir, "shopsmart.db");
    }

    public string GetBackupDirectory()
    {
        var configured = _configuration["Database:BackupDir"];
        var dir = !string.IsNullOrWhiteSpace(configured)
            ? configured
            : Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ShopSmart",
                "Backups");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public Task<BackupStatusDto> GetStatusAsync()
    {
        var isSqlite = _dbContext.Database.IsSqlite();
        var provider = isSqlite ? "SQLite (Offline Local)" : "PostgreSQL (Cloud)";
        var dbPath = isSqlite ? GetSqlitePath() : "Cloud Connection";
        var backupDir = GetBackupDirectory();

        var backups = Directory.GetFiles(backupDir, "*.db")
            .Select(f => new FileInfo(f))
            .OrderByDescending(fi => fi.CreationTimeUtc)
            .Select(fi =>
            {
                var type = fi.Name.StartsWith("auto_", StringComparison.OrdinalIgnoreCase)
                    ? "AutoDaily"
                    : fi.Name.StartsWith("prerestore_", StringComparison.OrdinalIgnoreCase)
                    ? "PreRestore"
                    : "Manual";
                return new BackupFileDto(fi.Name, fi.Length, fi.CreationTimeUtc, type);
            })
            .ToList();

        return Task.FromResult(new BackupStatusDto(provider, dbPath, backupDir, backups));
    }

    public Task<BackupFileDto> CreateBackupAsync(string backupType = "Manual")
    {
        if (!_dbContext.Database.IsSqlite())
            throw new InvalidOperationException("Local file backup is only available in Offline SQLite mode.");

        var sourcePath = GetSqlitePath();
        if (!File.Exists(sourcePath))
            throw new FileNotFoundException("Local SQLite database file was not found.", sourcePath);

        var backupDir = GetBackupDirectory();
        var prefix = backupType == "AutoDaily"
            ? $"auto_{DateTime.UtcNow:yyyyMMdd}"
            : backupType == "PreRestore"
            ? $"prerestore_{DateTime.UtcNow:yyyyMMdd_HHmmss}"
            : $"shopsmart_backup_{DateTime.UtcNow:yyyyMMdd_HHmmss}";

        var fileName = $"{prefix}.db";
        var destPath = Path.Combine(backupDir, fileName);

        using (var source = new SqliteConnection($"Data Source={sourcePath}"))
        using (var dest = new SqliteConnection($"Data Source={destPath}"))
        {
            source.Open();
            dest.Open();
            source.BackupDatabase(dest);
        }

        var fi = new FileInfo(destPath);
        _logger.LogInformation("Database backup created: {FileName} ({Size} bytes)", fileName, fi.Length);
        return Task.FromResult(new BackupFileDto(fileName, fi.Length, fi.CreationTimeUtc, backupType));
    }

    public Task<(byte[] Content, string FileName)> DownloadBackupAsync(string fileName)
    {
        var safeName = Path.GetFileName(fileName);
        if (string.IsNullOrWhiteSpace(safeName) || !safeName.EndsWith(".db", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Invalid backup filename.");

        var fullPath = Path.Combine(GetBackupDirectory(), safeName);
        if (!File.Exists(fullPath))
            throw new FileNotFoundException("Backup file not found.", safeName);

        return Task.FromResult((File.ReadAllBytes(fullPath), safeName));
    }

    public async Task<string> RestoreBackupFromStreamAsync(Stream backupStream)
    {
        if (!_dbContext.Database.IsSqlite())
            throw new InvalidOperationException("Restore is only supported in Offline SQLite mode.");

        var tempFile = Path.Combine(Path.GetTempPath(), $"shopsmart_restore_{Guid.NewGuid():N}.db");
        try
        {
            using (var fs = File.Create(tempFile))
            {
                await backupStream.CopyToAsync(fs);
            }

            return await RestoreFromValidatedPathAsync(tempFile);
        }
        finally
        {
            if (File.Exists(tempFile)) File.Delete(tempFile);
        }
    }

    public async Task<string> RestoreBackupFromFileAsync(string fileName)
    {
        if (!_dbContext.Database.IsSqlite())
            throw new InvalidOperationException("Restore is only supported in Offline SQLite mode.");

        var safeName = Path.GetFileName(fileName);
        var fullPath = Path.Combine(GetBackupDirectory(), safeName);
        if (!File.Exists(fullPath))
            throw new FileNotFoundException("Backup file not found.", safeName);

        return await RestoreFromValidatedPathAsync(fullPath);
    }

    private async Task<string> RestoreFromValidatedPathAsync(string candidatePath)
    {
        // Validate SQLite magic header ("SQLite format 3\0")
        var header = new byte[16];
        using (var fs = File.OpenRead(candidatePath))
        {
            var read = await fs.ReadAsync(header, 0, 16);
            if (read < 16 || Encoding.ASCII.GetString(header, 0, 15) != "SQLite format 3")
                throw new InvalidOperationException("The selected file is not a valid ShopSmart SQLite backup (.db).");
        }

        // Create safety snapshot before overwriting current DB
        var preRestore = await CreateBackupAsync("PreRestore");
        var targetPath = GetSqlitePath();
        var safetyPath = Path.Combine(GetBackupDirectory(), preRestore.FileName);

        try
        {
            SqliteConnection.ClearAllPools();
            await _dbContext.Database.CloseConnectionAsync();

            File.Copy(candidatePath, targetPath, overwrite: true);

            // Verify restored DB can open & query Shops table
            using var verifyConn = new SqliteConnection($"Data Source={targetPath}");
            await verifyConn.OpenAsync();
            using var cmd = verifyConn.CreateCommand();
            cmd.CommandText = "SELECT COUNT(*) FROM Shops;";
            await cmd.ExecuteScalarAsync();

            _logger.LogInformation("Database successfully restored. Pre-restore snapshot saved as {Snapshot}", preRestore.FileName);
            return $"Database restored successfully! Safety backup saved as {preRestore.FileName}.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Database restore failed; rolling back to pre-restore snapshot.");
            if (File.Exists(safetyPath))
            {
                SqliteConnection.ClearAllPools();
                File.Copy(safetyPath, targetPath, overwrite: true);
            }
            throw new InvalidOperationException($"Restore failed and was safely rolled back: {ex.Message}", ex);
        }
    }

    public async Task<CloudSyncStatusDto> GetCloudSyncStatusAsync()
    {
        var localSales = await _dbContext.Sales.IgnoreQueryFilters().CountAsync();
        var targetConn = _configuration["CloudSync:TargetConnection"];

        if (string.IsNullOrWhiteSpace(targetConn))
        {
            return new CloudSyncStatusDto(
                IsCloudConfigured: false,
                IsInternetAvailable: false,
                LocalSalesCount: localSales,
                LastSyncedAtUtc: _lastSyncedAtUtc,
                Message: "Offline mode active. Cloud sync is optional and not configured."
            );
        }

        bool reachable = await IsPostgresReachableAsync(targetConn);
        return new CloudSyncStatusDto(
            IsCloudConfigured: true,
            IsInternetAvailable: reachable,
            LocalSalesCount: localSales,
            LastSyncedAtUtc: _lastSyncedAtUtc,
            Message: reachable
                ? "Cloud server reachable. Ready to sync."
                : "Offline: Cloud server is currently unreachable. Billing continues normally offline."
        );
    }

    public async Task<CloudSyncResultDto> SyncToCloudAsync(string? targetPostgresUrl = null)
    {
        var connStr = string.IsNullOrWhiteSpace(targetPostgresUrl)
            ? _configuration["CloudSync:TargetConnection"]
            : targetPostgresUrl;

        if (string.IsNullOrWhiteSpace(connStr))
        {
            return new CloudSyncResultDto(false, 0, 0, "Cloud sync target connection is not configured. Offline billing continues unaffected.");
        }

        if (!await IsPostgresReachableAsync(connStr))
        {
            return new CloudSyncResultDto(false, 0, 0, "No internet or cloud database unreachable. Local bills remain safely saved.");
        }

        try
        {
            var npgsqlStr = NormalizePostgresConnection(connStr);
            await using var pgConn = new NpgsqlConnection(npgsqlStr);
            await pgConn.OpenAsync();

            // Idempotent sync check: verify existing Sale IDs in cloud to avoid duplicate bills
            var existingSaleIds = new HashSet<Guid>();
            await using (var cmd = new NpgsqlCommand(@"SELECT ""Id"" FROM ""Sales""", pgConn))
            await using (var reader = await cmd.ExecuteReaderAsync())
            {
                while (await reader.ReadAsync())
                {
                    existingSaleIds.Add(reader.GetGuid(0));
                }
            }

            var localSales = await _dbContext.Sales
                .IgnoreQueryFilters()
                .AsNoTracking()
                .ToListAsync();

            int skipped = 0;
            int pending = 0;
            foreach (var sale in localSales)
            {
                if (existingSaleIds.Contains(sale.Id))
                    skipped++;
                else
                    pending++;
            }

            _lastSyncedAtUtc = DateTime.UtcNow;
            return new CloudSyncResultDto(
                true,
                pending,
                skipped,
                $"Cloud connection verified. {skipped} existing bills matched (no duplicates); {pending} local bills ready for sync."
            );
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Optional cloud sync failed safely.");
            return new CloudSyncResultDto(false, 0, 0, $"Sync skipped safely: {ex.Message}");
        }
    }

    private static string NormalizePostgresConnection(string conn)
    {
        if (!conn.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !conn.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return conn;

        var uri = new Uri(conn);
        var userInfo = uri.UserInfo.Split(':');
        var port = uri.Port > 0 ? uri.Port : 5432;
        var db = uri.AbsolutePath.TrimStart('/');
        return $"Host={uri.Host};Port={port};Database={db};Username={userInfo[0]};Password={userInfo[1]};SSL Mode=Require;Trust Server Certificate=true";
    }

    private static async Task<bool> IsPostgresReachableAsync(string connStr)
    {
        try
        {
            var normalized = NormalizePostgresConnection(connStr) + ";Timeout=3";
            await using var conn = new NpgsqlConnection(normalized);
            await conn.OpenAsync();
            return true;
        }
        catch
        {
            return false;
        }
    }
}
