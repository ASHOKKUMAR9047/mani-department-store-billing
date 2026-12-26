namespace ShopSmart.Application.DTOs;

public record BackupFileDto(
    string FileName,
    long SizeBytes,
    DateTime CreatedAtUtc,
    string BackupType
);

public record BackupStatusDto(
    string DatabaseProvider,
    string DatabasePath,
    string BackupDirectory,
    List<BackupFileDto> Backups
);

public record CloudSyncStatusDto(
    bool IsCloudConfigured,
    bool IsInternetAvailable,
    int LocalSalesCount,
    DateTime? LastSyncedAtUtc,
    string Message
);

public record CloudSyncResultDto(
    bool Success,
    int SyncedRecords,
    int SkippedDuplicates,
    string Message
);
