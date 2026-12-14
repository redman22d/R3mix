using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using RemixR3.App.Models;
using Windows.Storage.Pickers;
using WinRT.Interop;

namespace RemixR3.App.Services;

public sealed class ExportService
{
    private readonly ImageDownloadService _imageDownloadService;
    private readonly SettingsService _settingsService;
    private readonly LoggingService _logger;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true
    };

    public ExportService(
        ImageDownloadService imageDownloadService,
        SettingsService settingsService,
        LoggingService logger)
    {
        _imageDownloadService = imageDownloadService;
        _settingsService = settingsService;
        _logger = logger;
    }

    public async Task<string?> ExportToCsvAsync(IReadOnlyList<PicResult> items, string suggestedBaseName)
    {
        if (items.Count == 0) return null;

        var picker = CreateFileSavePicker(
            suggestedFileName: $"{SanitizeBaseName(suggestedBaseName)}_{DateTime.Now:yyyyMMdd_HHmm}.csv",
            fileTypeLabel: "CSV Spreadsheet (*.csv)",
            extension: ".csv");

        var file = await picker.PickSaveFileAsync();
        if (file is null) return null;

        var sb = new StringBuilder();
        sb.AppendLine("Index,Title,CustomName,PictureUrl,ThumbnailUrl,GalleryUrl,SourceSite,Orientation,Ratio,ImageType,Tags");

        foreach (var p in items)
        {
            var tagsJoined = p.Tags is { Count: > 0 } ? string.Join("|", p.Tags) : string.Empty;
            sb.AppendLine(string.Join(",",
                p.Index,
                EscapeCsv(p.Title),
                EscapeCsv(p.DisplayName),
                EscapeCsv(p.PictureUrl),
                EscapeCsv(p.ThumbnailUrl),
                EscapeCsv(p.GalleryUrl),
                EscapeCsv(p.SourceSiteName ?? p.SourceSite ?? "pornpics"),
                EscapeCsv(p.Orientation ?? "portrait"),
                EscapeCsv(p.Ratio ?? ""),
                EscapeCsv(p.ImageType ?? "jpg"),
                EscapeCsv(tagsJoined)));
        }

        await File.WriteAllTextAsync(file.Path, sb.ToString(), Encoding.UTF8);
        _logger.LogInfo($"Exported {items.Count} rows to CSV: {file.Path}");
        return file.Path;
    }

    public async Task<string?> ExportToTxtUrlListAsync(IReadOnlyList<PicResult> items, string suggestedBaseName)
    {
        if (items.Count == 0) return null;

        var picker = CreateFileSavePicker(
            suggestedFileName: $"{SanitizeBaseName(suggestedBaseName)}_urls_{DateTime.Now:yyyyMMdd_HHmm}.txt",
            fileTypeLabel: "Plain Text URL List (*.txt)",
            extension: ".txt");

        var file = await picker.PickSaveFileAsync();
        if (file is null) return null;

        var lines = items.Select(p => p.PictureUrl);
        await File.WriteAllLinesAsync(file.Path, lines, Encoding.UTF8);
        _logger.LogInfo($"Exported {items.Count} URLs to TXT: {file.Path}");
        return file.Path;
    }

    public async Task<string?> ExportToJsonAsync(IReadOnlyList<PicResult> items, string query, string suggestedBaseName)
    {
        if (items.Count == 0) return null;

        var picker = CreateFileSavePicker(
            suggestedFileName: $"{SanitizeBaseName(suggestedBaseName)}_{DateTime.Now:yyyyMMdd_HHmm}.json",
            fileTypeLabel: "JSON Document (*.json)",
            extension: ".json");

        var file = await picker.PickSaveFileAsync();
        if (file is null) return null;

        var payload = new
        {
            ExportedAtUtc = DateTime.UtcNow,
            Query = query,
            TotalExported = items.Count,
            Items = items
        };

        var json = JsonSerializer.Serialize(payload, _jsonOptions);
        await File.WriteAllTextAsync(file.Path, json, Encoding.UTF8);
        _logger.LogInfo($"Exported {items.Count} items to JSON: {file.Path}");
        return file.Path;
    }

    public async Task<(string? FolderPath, int Saved, int Skipped, int Failed, long TotalBytes)> PickFolderAndDownloadBatchAsync(
        IReadOnlyList<PicResult> items,
        string subfolderQuery,
        bool overwriteExisting,
        IProgress<(int Completed, int Total, string CurrentFile)>? progress = null,
        CancellationToken ct = default)
    {
        if (items.Count == 0) return (null, 0, 0, 0, 0L);

        var folderPicker = new FolderPicker
        {
            SuggestedStartLocation = PickerLocationId.PicturesLibrary,
            ViewMode = PickerViewMode.Thumbnail
        };
        folderPicker.FileTypeFilter.Add("*");
        AttachWindowHandle(folderPicker);

        var pickedFolder = await folderPicker.PickSingleFolderAsync();
        if (pickedFolder is null) return (null, 0, 0, 0, 0L);

        _settingsService.Current.DefaultDownloadFolder = pickedFolder.Path;
        await _settingsService.SaveAsync();

        var targetDir = string.IsNullOrWhiteSpace(subfolderQuery)
            ? pickedFolder.Path
            : Path.Combine(pickedFolder.Path, SanitizeBaseName(subfolderQuery));

        var result = await _imageDownloadService.DownloadBatchToFolderAsync(
            items,
            targetDir,
            overwriteExisting,
            progress,
            ct);

        _logger.LogInfo($"Batch downloaded {result.SavedCount} high-res images to {targetDir}");
        return (targetDir, result.SavedCount, result.SkippedCount, result.FailedCount, result.TotalBytes);
    }

    public void OpenFolderInExplorer(string folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath) || !Directory.Exists(folderPath)) return;
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = "explorer.exe",
                Arguments = $"\"{folderPath}\"",
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            _logger.LogError("Failed to launch explorer.exe", ex);
        }
    }

    private static FileSavePicker CreateFileSavePicker(string suggestedFileName, string fileTypeLabel, string extension)
    {
        var picker = new FileSavePicker
        {
            SuggestedStartLocation = PickerLocationId.DocumentsLibrary,
            SuggestedFileName = suggestedFileName
        };
        picker.FileTypeChoices.Add(fileTypeLabel, new List<string> { extension });
        AttachWindowHandle(picker);
        return picker;
    }

    private static void AttachWindowHandle(object picker)
    {
        if (App.CurrentMainWindow is not null)
        {
            var hwnd = WindowNative.GetWindowHandle(App.CurrentMainWindow);
            InitializeWithWindow.Initialize(picker, hwnd);
        }
    }

    private static string EscapeCsv(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "\"\"";
        var escaped = value.Replace("\"", "\"\"");
        return $"\"{escaped}\"";
    }

    private static string SanitizeBaseName(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "remix_r3_export";
        var invalid = Path.GetInvalidFileNameChars();
        var clean = new string(raw.Trim().Select(c => invalid.Contains(c) ? '_' : c).ToArray());
        return string.IsNullOrWhiteSpace(clean) ? "remix_r3_export" : clean;
    }
}
