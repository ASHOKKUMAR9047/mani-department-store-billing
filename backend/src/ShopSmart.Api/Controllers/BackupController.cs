using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopSmart.Application.DTOs;
using ShopSmart.Application.Interfaces;

namespace ShopSmart.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SuperAdmin,ShopOwner")]
public class BackupController : ControllerBase
{
    private readonly IBackupService _backupService;

    public BackupController(IBackupService backupService)
    {
        _backupService = backupService;
    }

    [HttpGet("status")]
    public async Task<ActionResult<BackupStatusDto>> GetStatus()
    {
        return Ok(await _backupService.GetStatusAsync());
    }

    [HttpPost("create")]
    public async Task<ActionResult<BackupFileDto>> CreateBackup()
    {
        var result = await _backupService.CreateBackupAsync("Manual");
        return Ok(result);
    }

    [HttpGet("download/{fileName}")]
    public async Task<IActionResult> DownloadBackup(string fileName)
    {
        var (content, safeName) = await _backupService.DownloadBackupAsync(fileName);
        return File(content, "application/octet-stream", safeName);
    }

    [HttpPost("restore-existing")]
    public async Task<IActionResult> RestoreExisting([FromQuery] string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName))
            return BadRequest(new { message = "Backup fileName is required." });

        var msg = await _backupService.RestoreBackupFromFileAsync(fileName);
        return Ok(new { message = msg });
    }

    [HttpPost("restore")]
    public async Task<IActionResult> RestoreBackup(IFormFile? file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Please select a .db backup file to restore." });

        using var stream = file.OpenReadStream();
        var message = await _backupService.RestoreBackupFromStreamAsync(stream);
        return Ok(new { message });
    }

    [HttpGet("sync-status")]
    public async Task<ActionResult<CloudSyncStatusDto>> GetSyncStatus()
    {
        return Ok(await _backupService.GetCloudSyncStatusAsync());
    }

    [HttpPost("sync-now")]
    public async Task<ActionResult<CloudSyncResultDto>> SyncNow([FromBody] SyncNowRequest? request)
    {
        var res = await _backupService.SyncToCloudAsync(request?.TargetConnection);
        return Ok(res);
    }
}

public record SyncNowRequest(string? TargetConnection = null);
