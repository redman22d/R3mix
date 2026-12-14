using System;
using System.Collections.ObjectModel;
using System.Threading.Tasks;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using RemixR3.App.Models;
using RemixR3.App.Services;

namespace RemixR3.App.ViewModels;

public partial class SettingsViewModel : ObservableObject
{
    private readonly SettingsService _settingsService;
    private readonly ImageCacheService _imageCacheService;
    private readonly BackendApiClient _apiClient;
    private readonly LoggingService _logger;
    private readonly ImageGridViewModel _gridVm;

    public ObservableCollection<PrewarmHostStatusDto> PrewarmedHosts { get; } = new();

    [ObservableProperty]
    private string _imageFitMode = "smart";

    [ObservableProperty]
    private double _gridTileWidth = 172;

    [ObservableProperty]
    private double _gridTileHeight = 224;

    [ObservableProperty]
    private bool _gridCleanMode;

    [ObservableProperty]
    private bool _showTileBadges = true;

    [ObservableProperty]
    private bool _showTileTitles = true;

    [ObservableProperty]
    private string _nsfwMode = "revealed";

    [ObservableProperty]
    private string _thumbQuality = "300";

    [ObservableProperty]
    private string _orderMode = "sequential";

    [ObservableProperty]
    private double _batchSize = 15;

    [ObservableProperty]
    private double _batchTimeoutMs = 1200;

    [ObservableProperty]
    private bool _enablePreload = true;

    [ObservableProperty]
    private bool _showShimmerNumbers = true;

    [ObservableProperty]
    private bool _serverCacheEnabled = true;

    [ObservableProperty]
    private int _cacheTtlSeconds = 86400;

    [ObservableProperty]
    private double _maxDiskSizeMb = 1024;

    [ObservableProperty]
    private bool _cacheImagesOnDisk = true;

    [ObservableProperty]
    private bool _keepAlivePooling = true;

    [ObservableProperty]
    private string _localThumbnailCacheSummary = "0 files (0.0 MB)";

    [ObservableProperty]
    private string _backendJsonCacheSummary = "0 entries (0.0 MB)";

    [ObservableProperty]
    private string _backendImageCacheSummary = "0 files (0.0 MB)";

    [ObservableProperty]
    private string _cacheHitRatioSummary = "Hits: 0 | Misses: 0";

    [ObservableProperty]
    private string _statusMessage = "Settings & Storage ready.";

    public string SettingsFilePath => _settingsService.SettingsFilePath;
    public string ThumbnailsDirectory => _imageCacheService.ThumbnailsCacheDirectory;
    public string LogsDirectory => _logger.LogsDirectory;

    public SettingsViewModel(
        SettingsService settingsService,
        ImageCacheService imageCacheService,
        BackendApiClient apiClient,
        LoggingService logger,
        ImageGridViewModel gridVm)
    {
        _settingsService = settingsService;
        _imageCacheService = imageCacheService;
        _apiClient = apiClient;
        _logger = logger;
        _gridVm = gridVm;

        LoadFromSettingsModel();
    }

    private void LoadFromSettingsModel()
    {
        var s = _settingsService.Current;
        ImageFitMode = string.IsNullOrWhiteSpace(s.ImageFitMode) ? "smart" : s.ImageFitMode;
        GridTileWidth = s.GridTileWidth <= 0 ? 172 : s.GridTileWidth;
        GridTileHeight = s.GridTileHeight <= 0 ? 224 : s.GridTileHeight;
        GridCleanMode = s.GridCleanMode;
        ShowTileBadges = s.ShowTileBadges;
        ShowTileTitles = s.ShowTileTitles;
        NsfwMode = string.IsNullOrWhiteSpace(s.NsfwMode) ? "revealed" : s.NsfwMode;
        ThumbQuality = s.ThumbQuality;
        OrderMode = s.OrderMode;
        BatchSize = s.BatchSize;
        BatchTimeoutMs = s.BatchTimeoutMs;
        EnablePreload = s.EnablePreload;
        ShowShimmerNumbers = s.ShowShimmerNumbers;
        ServerCacheEnabled = s.CacheConfig.Enabled;
        CacheTtlSeconds = s.CacheConfig.TtlSeconds;
        MaxDiskSizeMb = s.CacheConfig.MaxDiskSizeMb;
        CacheImagesOnDisk = s.CacheConfig.CacheImagesOnDisk;
        KeepAlivePooling = s.CacheConfig.KeepAlivePooling;
    }

    [RelayCommand]
    public async Task RefreshStatsAsync()
    {
        var (localFiles, localBytes) = _imageCacheService.GetLocalThumbnailCacheUsage();
        LocalThumbnailCacheSummary = $"{localFiles:N0} files ({localBytes / (1024.0 * 1024.0):F2} MB)";

        var stats = await _apiClient.GetCacheStatsAsync();
        if (stats is not null)
        {
            BackendJsonCacheSummary = $"{stats.JsonEntries:N0} JSON entries ({stats.JsonSizeBytes / (1024.0 * 1024.0):F2} MB)";
            BackendImageCacheSummary = $"{stats.ImageEntries:N0} proxy images ({stats.ImageSizeBytes / (1024.0 * 1024.0):F2} MB)";
            CacheHitRatioSummary = $"JSON Hits: {stats.Hits:N0} / Misses: {stats.Misses:N0} | Image Hits: {stats.ImageHits:N0}";

            PrewarmedHosts.Clear();
            foreach (var h in stats.PrewarmedHosts)
            {
                PrewarmedHosts.Add(h);
            }
        }
    }

    [RelayCommand]
    private async Task SaveSettingsAsync()
    {
        var s = _settingsService.Current;
        s.ImageFitMode = string.IsNullOrWhiteSpace(ImageFitMode) ? "smart" : ImageFitMode;
        s.GridTileWidth = double.IsNaN(GridTileWidth) ? 172 : Math.Clamp((int)Math.Round(GridTileWidth), 110, 420);
        s.GridTileHeight = double.IsNaN(GridTileHeight) ? 224 : Math.Clamp((int)Math.Round(GridTileHeight), 120, 480);
        s.GridCleanMode = GridCleanMode;
        s.ShowTileBadges = ShowTileBadges;
        s.ShowTileTitles = ShowTileTitles;
        s.NsfwMode = string.IsNullOrWhiteSpace(NsfwMode) ? "revealed" : NsfwMode;
        s.ThumbQuality = ThumbQuality;
        s.OrderMode = OrderMode;
        s.BatchSize = double.IsNaN(BatchSize) ? 15 : Math.Clamp((int)Math.Round(BatchSize), 5, 50);
        s.BatchTimeoutMs = double.IsNaN(BatchTimeoutMs) ? 1200 : Math.Clamp((int)Math.Round(BatchTimeoutMs), 300, 5000);
        s.EnablePreload = EnablePreload;
        s.ShowShimmerNumbers = ShowShimmerNumbers;
        s.CacheConfig.Enabled = ServerCacheEnabled;
        s.CacheConfig.TtlSeconds = CacheTtlSeconds;
        s.CacheConfig.MaxDiskSizeMb = double.IsNaN(MaxDiskSizeMb) ? 1024 : Math.Clamp((int)Math.Round(MaxDiskSizeMb), 250, 5120);
        s.CacheConfig.CacheImagesOnDisk = CacheImagesOnDisk;
        s.CacheConfig.KeepAlivePooling = KeepAlivePooling;

        _gridVm.ReloadGridSettingsFromService();

        await _settingsService.SaveAsync();
        await _apiClient.UpdateCacheConfigAsync(s.CacheConfig);
        await RefreshStatsAsync();
        StatusMessage = "Saved grid, fit & cache preferences to %LOCALAPPDATA%\\RemixR3\\settings.json.";
    }

    [RelayCommand]
    private async Task ClearLocalImageCacheOnlyAsync()
    {
        var deleted = await _imageCacheService.ClearLocalThumbnailsAsync();
        await _apiClient.ClearBackendCacheAsync("images");
        await RefreshStatsAsync();
        StatusMessage = $"Cleared {deleted:N0} local thumbnail files & proxy images. User settings.json preserved.";
    }

    [RelayCommand]
    private async Task ClearApiJsonCacheOnlyAsync()
    {
        await _apiClient.ClearBackendCacheAsync("json");
        await RefreshStatsAsync();
        StatusMessage = "Cleared scraped JSON API cache. User settings.json and image cache preserved.";
    }

    [RelayCommand]
    private async Task PrewarmHostsAsync()
    {
        StatusMessage = "Pre-warming 64 HTTP Keep-Alive sockets to PornPics, BabeSource, EroMe, and SexHD...";
        await _apiClient.PrewarmHostsAsync();
        await RefreshStatsAsync();
        StatusMessage = "Provider Keep-Alive socket pool pre-warmed.";
    }

    [RelayCommand]
    private async Task ResetPreferencesOnlyAsync()
    {
        await _settingsService.ResetToDefaultsAsync();
        LoadFromSettingsModel();
        _gridVm.ReloadGridSettingsFromService();
        StatusMessage = "Preferences in settings.json reset to defaults (cached files untouched).";
    }
}
