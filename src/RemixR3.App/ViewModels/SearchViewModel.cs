using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using RemixR3.App.Models;
using RemixR3.App.Services;

namespace RemixR3.App.ViewModels;

public partial class SearchViewModel : ObservableObject
{
    private readonly BackendApiClient _apiClient;
    private readonly SettingsService _settings;
    private readonly ClipboardService _clipboardService;
    private readonly ExportService _exportService;
    private readonly LoggingService _logger;

    public ImageGridViewModel GridVm { get; }
    public ObservableCollection<string> PopularSearches { get; } = new();
    public ObservableCollection<string> RecentSearches { get; } = new();
    public ObservableCollection<UrlValidationResult> LastValidationResults { get; } = new();

    [ObservableProperty]
    private string _query = string.Empty;

    [ObservableProperty]
    private string _searchMode = "galleries"; // "galleries" or "deep"

    [ObservableProperty]
    private double _galleriesCount = 100;

    [ObservableProperty]
    private double _picsPerGallery = 12;

    [ObservableProperty]
    private int _directLimit = 100;

    [ObservableProperty]
    private bool _includePornPics = true;

    [ObservableProperty]
    private bool _includeBabeSource = true;

    [ObservableProperty]
    private bool _includeEroMe = true;

    [ObservableProperty]
    private bool _includeSexHd = true;

    [ObservableProperty]
    private bool _isHeaderExpanded = true;

    [ObservableProperty]
    private bool _isFiltersExpanded = true;

    [ObservableProperty]
    private string _sitePriority = "balanced";

    [ObservableProperty]
    private bool _forceRefresh;

    [ObservableProperty]
    private bool _isBusy;

    [ObservableProperty]
    private bool _hasMore;

    [ObservableProperty]
    private int _nextOffset;

    [ObservableProperty]
    private int _nextGalleryOffset;

    [ObservableProperty]
    private string _searchStatusBanner = "Enter a query and press Search to scrape selected providers.";

    [ObservableProperty]
    private string _providerCountsSummary = "PornPics: 0 | BabeSource: 0 | EroMe: 0 | SexHD: 0";

    public SearchViewModel(
        BackendApiClient apiClient,
        SettingsService settings,
        ClipboardService clipboardService,
        ExportService exportService,
        LoggingService logger,
        ImageGridViewModel gridVm)
    {
        _apiClient = apiClient;
        _settings = settings;
        _clipboardService = clipboardService;
        _exportService = exportService;
        _logger = logger;
        GridVm = gridVm;

        _galleriesCount = Math.Clamp(settings.Current.DefaultGalleriesCount, 1, 5000);
        _picsPerGallery = Math.Clamp(settings.Current.DefaultPicsPerGallery, 1, 999);
        SyncRecentSearches();
    }

    partial void OnIncludePornPicsChanged(bool value) => SyncActiveProvidersFilter();
    partial void OnIncludeBabeSourceChanged(bool value) => SyncActiveProvidersFilter();
    partial void OnIncludeEroMeChanged(bool value) => SyncActiveProvidersFilter();
    partial void OnIncludeSexHdChanged(bool value) => SyncActiveProvidersFilter();

    private void SyncActiveProvidersFilter()
    {
        var providers = GetSelectedProviders();
        GridVm.SetActiveProviders(providers);
    }

    public event Action? OpenGalleryExplorerRequested;

    [RelayCommand]
    private void OpenGalleryExplorer()
    {
        OpenGalleryExplorerRequested?.Invoke();
    }

    [RelayCommand]
    private void ToggleHeaderDrawer() => IsHeaderExpanded = !IsHeaderExpanded;

    [RelayCommand]
    private void ToggleFiltersDrawer() => IsFiltersExpanded = !IsFiltersExpanded;

    [RelayCommand]
    private void ToggleMaximizeGrid()
    {
        bool bothCollapsed = !IsHeaderExpanded && !IsFiltersExpanded;
        IsHeaderExpanded = bothCollapsed;
        IsFiltersExpanded = bothCollapsed;
    }

    [RelayCommand]
    private void SetAllPicsPerGallery()
    {
        PicsPerGallery = 999;
    }

    [RelayCommand]
    private void ResetSearch()
    {
        if (ExecuteSearchCommand.CanBeCanceled)
        {
            ExecuteSearchCancelCommand.Execute(null);
        }
        Query = string.Empty;
        IncludePornPics = true;
        IncludeBabeSource = true;
        IncludeEroMe = true;
        IncludeSexHd = true;
        SitePriority = "balanced";
        HasMore = false;
        NextOffset = 0;
        NextGalleryOffset = 0;
        ProviderCountsSummary = "PornPics: 0 | BabeSource: 0 | EroMe: 0 | SexHD: 0";
        GridVm.ClearAllResults();
        SearchStatusBanner = "Search reset. Enter a new query to search selected providers.";
    }

    public int SafeGalleriesCount => double.IsNaN(GalleriesCount) ? 100 : Math.Clamp((int)Math.Round(GalleriesCount), 1, 5000);
    public int SafePicsPerGallery => double.IsNaN(PicsPerGallery) ? 999 : Math.Clamp((int)Math.Round(PicsPerGallery), 1, 999);

    public List<string> GetSelectedProviders()
    {
        var list = new List<string>();
        if (IncludePornPics) list.Add("pornpics");
        if (IncludeBabeSource) list.Add("babesource");
        if (IncludeEroMe) list.Add("erome");
        if (IncludeSexHd) list.Add("sexhd");

        // Enforce at least one provider selected
        if (list.Count == 0)
        {
            _includePornPics = true;
            OnPropertyChanged(nameof(IncludePornPics));
            list.Add("pornpics");
        }
        return list;
    }

    public async Task LoadPopularSearchesAsync()
    {
        var pop = await _apiClient.GetPopularSearchesAsync();
        PopularSearches.Clear();
        foreach (var item in pop.Take(16))
        {
            PopularSearches.Add(item);
        }
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task ExecuteSearchAsync(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(Query))
        {
            SearchStatusBanner = "Please enter a search query.";
            return;
        }

        try
        {
            IsBusy = true;
            var cleanQuery = Query.Trim();
            var providers = GetSelectedProviders();
            var galCount = SafeGalleriesCount;
            var picsCount = SafePicsPerGallery;
            SearchStatusBanner = $"Searching [{string.Join(", ", providers)}] for \"{cleanQuery}\" ({galCount} gal, {(picsCount >= 999 ? "All" : picsCount)}/gal)...";

            await _settings.AddRecentSearchAsync(cleanQuery);
            SyncRecentSearches();

            var response = await _apiClient.SearchPhotosAsync(
                query: cleanQuery,
                mode: SearchMode,
                galleries: galCount,
                picsPerGallery: picsCount,
                limit: DirectLimit,
                offset: 0,
                galleryOffset: 0,
                sources: providers,
                sitePriority: SitePriority,
                forceRefresh: ForceRefresh,
                ct: ct);

            if (!response.Success)
            {
                SearchStatusBanner = $"Search error: {response.Error ?? "Request failed"}";
                return;
            }

            GridVm.SetActiveProviders(providers);
            GridVm.ReplaceResults(response.Pics, SitePriority);
            HasMore = response.HasMore;
            NextOffset = response.NextOffset ?? response.Pics.Count;
            NextGalleryOffset = response.NextGalleryOffset ?? galCount;

            UpdateProviderCounts(response.SourceCounts);
            var cacheTag = response.Cached ? $"CACHE ({response.CacheSource?.ToUpperInvariant()})" : "LIVE SCRAPE";
            SearchStatusBanner = $"Loaded {response.Pics.Count:N0} photos for \"{cleanQuery}\" [{cacheTag}]";
        }
        catch (OperationCanceledException)
        {
            SearchStatusBanner = "Search cancelled by user.";
        }
        catch (Exception ex)
        {
            _logger.LogError("ExecuteSearchAsync failed", ex);
            SearchStatusBanner = $"Search failed: {ex.Message}";
        }
        finally
        {
            IsBusy = false;
        }
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task LoadMoreAsync(CancellationToken ct)
    {
        if (IsBusy || string.IsNullOrWhiteSpace(Query)) return;

        try
        {
            IsBusy = true;
            var providers = GetSelectedProviders();
            var galCount = SafeGalleriesCount;
            var picsCount = SafePicsPerGallery;
            SearchStatusBanner = $"Loading more results for \"{Query}\" (offset {NextOffset})...";

            var response = await _apiClient.SearchPhotosAsync(
                query: Query.Trim(),
                mode: SearchMode,
                galleries: galCount,
                picsPerGallery: picsCount,
                limit: DirectLimit,
                offset: NextOffset,
                galleryOffset: NextGalleryOffset,
                sources: providers,
                sitePriority: SitePriority,
                forceRefresh: false,
                ct: ct);

            if (response.Success && response.Pics.Count > 0)
            {
                var added = GridVm.AppendResultsDeduplicated(response.Pics);
                HasMore = response.HasMore;
                NextOffset = response.NextOffset ?? (NextOffset + response.Pics.Count);
                NextGalleryOffset = response.NextGalleryOffset ?? (NextGalleryOffset + galCount);
                SearchStatusBanner = $"Appended {added:N0} new photos (Total: {GridVm.TotalCount:N0}).";
            }
            else
            {
                HasMore = false;
                SearchStatusBanner = "No additional results returned by providers.";
            }
        }
        catch (OperationCanceledException)
        {
            SearchStatusBanner = "Load more cancelled.";
        }
        catch (Exception ex)
        {
            _logger.LogError("LoadMoreAsync failed", ex);
            SearchStatusBanner = $"Load more error: {ex.Message}";
        }
        finally
        {
            IsBusy = false;
        }
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task ValidateSelectedUrlsAsync(CancellationToken ct)
    {
        var selected = GridVm.GetSelectedResults();
        if (selected.Count == 0)
        {
            SearchStatusBanner = "No photos selected for URL validation.";
            return;
        }

        try
        {
            IsBusy = true;
            SearchStatusBanner = $"Validating {selected.Count:N0} selected image URLs...";

            var reqItems = selected.Select(p => new UrlValidationItemRequest
            {
                Url = p.PictureUrl,
                Index = p.Index,
                Title = p.DisplayName
            }).ToList();

            var res = await _apiClient.ValidateUrlsAsync(reqItems, ct);
            LastValidationResults.Clear();
            foreach (var item in res.Results)
            {
                LastValidationResults.Add(item);
            }

            SearchStatusBanner = $"URL Validation Complete: {res.Summary.Valid} Valid, {res.Summary.Broken} Broken, {res.Summary.AgeGated} Age-Gated (Avg {res.Summary.AvgLatencyMs}ms).";
        }
        catch (Exception ex)
        {
            _logger.LogError("ValidateSelectedUrlsAsync failed", ex);
            SearchStatusBanner = $"URL validation failed: {ex.Message}";
        }
        finally
        {
            IsBusy = false;
        }
    }

    public void ImportDirectCdnUrls(string rawMultilineUrls)
    {
        var lines = rawMultilineUrls
            .Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(l => l.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                        l.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            .ToList();

        var imported = new List<PicResult>();
        int idx = 1;
        foreach (var url in lines)
        {
            imported.Add(new PicResult
            {
                Index = idx++,
                PictureUrl = url,
                ThumbnailUrl = url,
                Title = $"Imported CDN Photo #{idx}",
                GalleryUrl = url,
                SourceSite = "imported",
                SourceSiteName = "Imported CDN",
                Orientation = "portrait",
                ImageType = url.EndsWith(".webp", StringComparison.OrdinalIgnoreCase) ? "webp" :
                            url.EndsWith(".png", StringComparison.OrdinalIgnoreCase) ? "png" : "jpg"
            });
        }

        var added = GridVm.AppendResultsDeduplicated(imported);
        SearchStatusBanner = $"Imported {added:N0} unique direct CDN image URLs.";
    }

    // Native Clipboard & File Export Commands (No Google Sheets or AI needed)
    [RelayCommand]
    private void CopyUrls()
    {
        var count = _clipboardService.CopyRawUrls(GridVm.GetSelectedResults());
        SearchStatusBanner = $"Copied {count:N0} raw image URLs to Windows Clipboard.";
    }

    [RelayCommand]
    private void CopyMarkdown()
    {
        var count = _clipboardService.CopyMarkdownTags(GridVm.GetSelectedResults());
        SearchStatusBanner = $"Copied {count:N0} Markdown image tags to Windows Clipboard.";
    }

    [RelayCommand]
    private void CopyHtml()
    {
        var count = _clipboardService.CopyHtmlImageTags(GridVm.GetSelectedResults());
        SearchStatusBanner = $"Copied {count:N0} HTML <img> tags to Windows Clipboard.";
    }

    [RelayCommand]
    private void CopyJson()
    {
        var count = _clipboardService.CopyJsonArray(GridVm.GetSelectedResults());
        SearchStatusBanner = $"Copied {count:N0} items as JSON array to Windows Clipboard.";
    }

    [RelayCommand]
    private async Task ExportCsvAsync()
    {
        var selected = GridVm.GetSelectedResults();
        var path = await _exportService.ExportToCsvAsync(selected, string.IsNullOrWhiteSpace(Query) ? "remix_r3" : Query);
        if (path is not null)
        {
            SearchStatusBanner = $"Exported {selected.Count:N0} items to CSV: {path}";
        }
    }

    [RelayCommand]
    private async Task ExportTxtAsync()
    {
        var selected = GridVm.GetSelectedResults();
        var path = await _exportService.ExportToTxtUrlListAsync(selected, string.IsNullOrWhiteSpace(Query) ? "remix_r3" : Query);
        if (path is not null)
        {
            SearchStatusBanner = $"Exported {selected.Count:N0} URLs to TXT: {path}";
        }
    }

    [RelayCommand]
    private async Task ExportJsonAsync()
    {
        var selected = GridVm.GetSelectedResults();
        var path = await _exportService.ExportToJsonAsync(selected, Query, string.IsNullOrWhiteSpace(Query) ? "remix_r3" : Query);
        if (path is not null)
        {
            SearchStatusBanner = $"Exported {selected.Count:N0} items to JSON: {path}";
        }
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task DownloadSelectedToFolderAsync(CancellationToken ct)
    {
        var selected = GridVm.GetSelectedResults();
        if (selected.Count == 0)
        {
            SearchStatusBanner = "Select at least one photo to download.";
            return;
        }

        try
        {
            IsBusy = true;
            var progress = new Progress<(int Completed, int Total, string CurrentFile)>(p =>
            {
                SearchStatusBanner = $"Saving to PC folder ({p.Completed}/{p.Total}): {p.CurrentFile}";
            });

            var (folder, saved, skipped, failed, bytes) = await _exportService.PickFolderAndDownloadBatchAsync(
                selected,
                subfolderQuery: Query,
                overwriteExisting: false,
                progress: progress,
                ct: ct);

            if (folder is not null)
            {
                var mb = bytes / (1024.0 * 1024.0);
                SearchStatusBanner = $"Saved {saved:N0} high-res photos ({mb:F1} MB) to {folder} (Skipped: {skipped}, Failed: {failed}).";
                _exportService.OpenFolderInExplorer(folder);
            }
        }
        catch (OperationCanceledException)
        {
            SearchStatusBanner = "Batch folder download cancelled.";
        }
        catch (Exception ex)
        {
            _logger.LogError("DownloadSelectedToFolderAsync failed", ex);
            SearchStatusBanner = $"Folder download error: {ex.Message}";
        }
        finally
        {
            IsBusy = false;
        }
    }

    private void SyncRecentSearches()
    {
        RecentSearches.Clear();
        foreach (var q in _settings.Current.RecentSearches)
        {
            RecentSearches.Add(q);
        }
    }

    private void UpdateProviderCounts(Dictionary<string, int>? counts)
    {
        if (counts is null) return;
        counts.TryGetValue("pornpics", out int pp);
        counts.TryGetValue("babesource", out int bs);
        counts.TryGetValue("erome", out int er);
        counts.TryGetValue("sexhd", out int sh);
        ProviderCountsSummary = $"PornPics: {pp:N0} | BabeSource: {bs:N0} | EroMe: {er:N0} | SexHD: {sh:N0}";
    }
}
