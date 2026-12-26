using ShopSmart.Application.DTOs;

namespace ShopSmart.Application.Interfaces;

public interface IBackupService
{
    Task<BackupStatusDto> GetStatusAsync();
    Task<BackupFileDto> CreateBackupAsync(string backupType = "Manual");
    Task<(byte[] Content, string FileName)> DownloadBackupAsync(string fileName);
    Task<string> RestoreBackupFromStreamAsync(Stream backupStream);
    Task<string> RestoreBackupFromFileAsync(string fileName);
    Task<CloudSyncStatusDto> GetCloudSyncStatusAsync();
    Task<CloudSyncResultDto> SyncToCloudAsync(string? targetPostgresUrl = null);
}
