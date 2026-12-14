using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using RemixR3.App.Models;

namespace RemixR3.App.Services;

public sealed class SettingsService
{
    private readonly LoggingService _logger;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    public string SettingsFilePath { get; }
    public AppSettings Current { get; private set; } = new();

    public SettingsService(LoggingService logger)
    {
        _logger = logger;
        var root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "RemixR3");
        Directory.CreateDirectory(root);
        SettingsFilePath = Path.Combine(root, "settings.json");
    }

    public async Task LoadAsync()
    {
        try
        {
            if (!File.Exists(SettingsFilePath))
            {
                Current = CreateDefaultSettings();
                await SaveAsync();
                return;
            }

            await using var stream = File.OpenRead(SettingsFilePath);
            var loaded = await JsonSerializer.DeserializeAsync<AppSettings>(stream, _jsonOptions);
            Current = loaded ?? CreateDefaultSettings();

            if (string.IsNullOrWhiteSpace(Current.DefaultDownloadFolder))
            {
                Current.DefaultDownloadFolder = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.MyPictures),
                    "RemixR3_Exports");
            }
        }
        catch (Exception ex)
        {
            _logger.LogError("Failed to load settings.json; falling back to defaults.", ex);
            Current = CreateDefaultSettings();
        }
    }

    public async Task SaveAsync()
    {
        try
        {
            var tempPath = SettingsFilePath + ".tmp";
            await using (var stream = File.Create(tempPath))
            {
                await JsonSerializer.SerializeAsync(stream, Current, _jsonOptions);
            }
            File.Move(tempPath, SettingsFilePath, overwrite: true);
        }
        catch (Exception ex)
        {
            _logger.LogError("Failed to save settings.json", ex);
        }
    }

    public async Task ResetToDefaultsAsync()
    {
        Current = CreateDefaultSettings();
        await SaveAsync();
        _logger.LogInfo("User preferences reset to defaults (cache files preserved).");
    }

    public async Task AddRecentSearchAsync(string query)
    {
        var clean = query.Trim();
        if (string.IsNullOrWhiteSpace(clean)) return;

        Current.RecentSearches.RemoveAll(q => string.Equals(q, clean, StringComparison.OrdinalIgnoreCase));
        Current.RecentSearches.Insert(0, clean);
        if (Current.RecentSearches.Count > 20)
        {
            Current.RecentSearches.RemoveRange(20, Current.RecentSearches.Count - 20);
        }
        await SaveAsync();
    }

    private static AppSettings CreateDefaultSettings()
    {
        return new AppSettings
        {
            DefaultDownloadFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.MyPictures),
                "RemixR3_Exports")
        };
    }
}
