using ShopSmart.Application.Interfaces;

namespace ShopSmart.Api.Services;

public class DailyAutoBackupHostedService : BackgroundService
{
    private readonly IServiceProvider _services;
    private readonly ILogger<DailyAutoBackupHostedService> _logger;

    public DailyAutoBackupHostedService(IServiceProvider services, ILogger<DailyAutoBackupHostedService> logger)
    {
        _services = services;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _services.CreateScope();
                var backupService = scope.ServiceProvider.GetRequiredService<IBackupService>();
                var status = await backupService.GetStatusAsync();

                if (status.DatabaseProvider.StartsWith("SQLite", StringComparison.OrdinalIgnoreCase))
                {
                    var todayFile = $"auto_{DateTime.UtcNow:yyyyMMdd}.db";
                    if (!status.Backups.Any(b => b.FileName.Equals(todayFile, StringComparison.OrdinalIgnoreCase)))
                    {
                        await backupService.CreateBackupAsync("AutoDaily");
                    }

                    var oldAutos = status.Backups
                        .Where(b => b.BackupType == "AutoDaily")
                        .OrderByDescending(b => b.CreatedAtUtc)
                        .Skip(14)
                        .ToList();

                    foreach (var old in oldAutos)
                    {
                        var path = Path.Combine(status.BackupDirectory, old.FileName);
                        if (File.Exists(path)) File.Delete(path);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Daily auto-backup check encountered an error.");
            }

            await Task.Delay(TimeSpan.FromHours(12), stoppingToken);
        }
    }
}
