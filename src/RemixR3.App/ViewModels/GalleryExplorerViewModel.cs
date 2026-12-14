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

public partial class GalleryExplorerViewModel : ObservableObject
{
    private readonly BackendApiClient _apiClient;
    private readonly SearchViewModel _searchVm;
    private readonly ImageGridViewModel _gridVm;
    private readonly SettingsService _settings;
    private readonly LoggingService _logger;
    private readonly List<GalleryItem> _allGalleries = new();

    public ObservableCollection<GalleryItem> Galleries { get; } = new();
    public SearchViewModel SearchVm => _searchVm;
    public ImageGridViewModel GridVm => _gridVm;

    public event Action? OpenDirectPhotosRequested;

    [ObservableProperty]
    private string _galleryQuery = string.Empty;

    [ObservableProperty]
    private double _galleryLimit = 100;

    [ObservableProperty]
    private double _picsPerSelectedGallery = 999;

    [ObservableProperty]
    private double _topNCount = 10;

    [ObservableProperty]
    private string _siteFilter = "all";

    [ObservableProperty]
    private string _textFilter = string.Empty;

    [ObservableProperty]
    private string _sortOption = "default";

    [ObservableProperty]
    private bool _forceRefresh;

    [ObservableProperty]
    private bool _isHeaderExpanded = true;

    [ObservableProperty]
    private bool _replaceGridWhenLoading = true;

    [ObservableProperty]
    private int _galleryColumns; // 0 = Auto

    [ObservableProperty]
    private bool _isCarouselStripVisible = true;

    [ObservableProperty]
    private bool _autoNavigateToGridAfterLoad = true;

    [ObservableProperty]
    private bool _isLoading;

    [ObservableProperty]
    private string _statusText = "Search galleries across providers (up to 5,000), select the ones you want, and load their high-res photos.";

    [ObservableProperty]
    private string _providerCountsSummary = "PornPics: 0 | BabeSource: 0 | EroMe: 0 | SexHD: 0";

    [ObservableProperty]
    private int _selectedGalleriesCount;

    public GalleryExplorerViewModel(
        BackendApiClient apiClient,
        SearchViewModel searchVm,
        ImageGridViewModel gridVm,
        SettingsService settings,
        LoggingService logger)
    {
        _apiClient = apiClient;
        _searchVm = searchVm;
        _gridVm = gridVm;
        _settings = settings;
        _logger = logger;

        _searchVm.PropertyChanged += (_, e) =>
        {
            if (e.PropertyName is nameof(SearchViewModel.IncludePornPics)
                or nameof(SearchViewModel.IncludeBabeSource)
                or nameof(SearchViewModel.IncludeEroMe)
                or nameof(SearchViewModel.IncludeSexHd))
            {
                ApplyGalleryFilter();
            }
        };
    }

    public int SafeGalleryLimit => double.IsNaN(GalleryLimit) ? 100 : Math.Clamp((int)Math.Round(GalleryLimit), 1, 5000);
    public int SafePicsPerSelectedGallery => double.IsNaN(PicsPerSelectedGallery) ? 999 : Math.Clamp((int)Math.Round(PicsPerSelectedGallery), 1, 999);
    public int SafeTopNCount => double.IsNaN(TopNCount) ? 10 : Math.Clamp((int)Math.Round(TopNCount), 1, 5000);

    partial void OnSiteFilterChanged(string value) => ApplyGalleryFilter();
    partial void OnTextFilterChanged(string value) => ApplyGalleryFilter();
    partial void OnSortOptionChanged(string value) => ApplyGalleryFilter();

    [RelayCommand]
    private void ToggleHeaderDrawer() => IsHeaderExpanded = !IsHeaderExpanded;

    [RelayCommand]
    private void OpenDirectPhotos()
    {
        OpenDirectPhotosRequested?.Invoke();
    }

    [RelayCommand]
    private void ResetGallerySearch()
    {
        if (SearchGalleriesCommand.CanBeCanceled)
        {
            SearchGalleriesCancelCommand.Execute(null);
        }
        GalleryQuery = string.Empty;
        TextFilter = string.Empty;
        SiteFilter = "all";
        SortOption = "default";
        _searchVm.IncludePornPics = true;
        _searchVm.IncludeBabeSource = true;
        _searchVm.IncludeEroMe = true;
        _searchVm.IncludeSexHd = true;
        _searchVm.SitePriority = "balanced";
        _allGalleries.Clear();
        Galleries.Clear();
        SelectedGalleriesCount = 0;
        ProviderCountsSummary = "PornPics: 0 | BabeSource: 0 | EroMe: 0 | SexHD: 0";
        StatusText = "Gallery search reset. Enter a new query to discover galleries.";
    }

    private void ApplyGalleryFilter()
    {
        var activeProviders = _searchVm.GetSelectedProviders();
        IEnumerable<GalleryItem> query = _allGalleries;

        query = query.Where(g =>
        {
            var site = string.IsNullOrWhiteSpace(g.SourceSite) ? "pornpics" : g.SourceSite;
            return activeProviders.Contains(site, StringComparer.OrdinalIgnoreCase);
        });

        if (!string.Equals(SiteFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(g =>
            {
                var site = string.IsNullOrWhiteSpace(g.SourceSite) ? "pornpics" : g.SourceSite;
                return string.Equals(site, SiteFilter, StringComparison.OrdinalIgnoreCase);
            });
        }

        if (!string.IsNullOrWhiteSpace(TextFilter))
        {
            var term = TextFilter.Trim();
            query = query.Where(g =>
                g.Title.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                g.Url.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                (g.ModelName?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false));
        }

        query = (SortOption ?? "default").ToLowerInvariant() switch
        {
            "pics-desc" => query.OrderByDescending(g => g.EstimatedPicsCount ?? 0),
            "title-asc" => query.OrderBy(g => g.Title, StringComparer.OrdinalIgnoreCase),
            "site" => query.OrderBy(g => g.SourceSite).ThenBy(g => g.Title, StringComparer.OrdinalIgnoreCase),
            _ => query
        };

        Galleries.Clear();
        foreach (var g in query)
        {
            Galleries.Add(g);
        }

        UpdateProviderCountsSummary();
        SelectedGalleriesCount = _allGalleries.Count(x => x.IsSelected);
    }

    private void UpdateProviderCountsSummary()
    {
        int pp = 0, bs = 0, em = 0, sh = 0;
        foreach (var g in _allGalleries)
        {
            switch ((g.SourceSite ?? "pornpics").ToLowerInvariant())
            {
                case "pornpics": pp++; break;
                case "babesource": bs++; break;
                case "erome": em++; break;
                case "sexhd": sh++; break;
            }
        }
        ProviderCountsSummary = $"PornPics: {pp:N0} | BabeSource: {bs:N0} | EroMe: {em:N0} | SexHD: {sh:N0}";
    }

    [RelayCommand]
    private void SetAllPicsPerSelectedGallery()
    {
        PicsPerSelectedGallery = 999;
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task SearchGalleriesAsync(CancellationToken ct)
    {
        var q = string.IsNullOrWhiteSpace(GalleryQuery) ? _searchVm.Query : GalleryQuery;
        if (string.IsNullOrWhiteSpace(q))
        {
            StatusText = "Enter a gallery search query.";
            return;
        }

        GalleryQuery = q.Trim();

        try
        {
            IsLoading = true;
            var providers = _searchVm.GetSelectedProviders();
            var limit = SafeGalleryLimit;
            StatusText = $"Searching up to {limit:N0} galleries for \"{GalleryQuery}\" across [{string.Join(", ", providers)}]...";

            await _settings.AddRecentSearchAsync(GalleryQuery);

            var res = await _apiClient.SearchGalleriesAsync(
                query: GalleryQuery,
                limit: limit,
                sources: providers,
                sitePriority: _searchVm.SitePriority,
                forceRefresh: ForceRefresh,
                ct: ct);

            if (!res.Success)
            {
                StatusText = $"Gallery search error: {res.Error}";
                return;
            }

            _allGalleries.Clear();
            foreach (var g in res.Galleries)
            {
                g.PropertyChanged += (_, e) =>
                {
                    if (e.PropertyName == nameof(GalleryItem.IsSelected))
                    {
                        SelectedGalleriesCount = _allGalleries.Count(x => x.IsSelected);
                    }
                };
                _allGalleries.Add(g);
            }

            ApplyGalleryFilter();
            var cacheTag = res.Cached ? $" [{res.CacheSource?.ToUpperInvariant()} CACHE]" : string.Empty;
            StatusText = $"Found {Galleries.Count:N0} galleries for \"{GalleryQuery}\"{cacheTag}. Select galleries and load photos into grid.";
        }
        catch (OperationCanceledException)
        {
            StatusText = "Gallery search cancelled.";
        }
        catch (Exception ex)
        {
            _logger.LogError("SearchGalleriesAsync failed", ex);
            StatusText = $"Gallery search error: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    [RelayCommand]
    private void SelectAllGalleries()
    {
        foreach (var g in Galleries) g.IsSelected = true;
        SelectedGalleriesCount = _allGalleries.Count(x => x.IsSelected);
    }

    [RelayCommand]
    private void ClearGallerySelection()
    {
        foreach (var g in _allGalleries) g.IsSelected = false;
        SelectedGalleriesCount = 0;
    }

    [RelayCommand]
    private void InvertGallerySelection()
    {
        foreach (var g in Galleries) g.IsSelected = !g.IsSelected;
        SelectedGalleriesCount = _allGalleries.Count(x => x.IsSelected);
    }

    [RelayCommand]
    private void SelectTopGalleries(int topN)
    {
        for (int i = 0; i < Galleries.Count; i++)
        {
            Galleries[i].IsSelected = i < topN;
        }
        SelectedGalleriesCount = _allGalleries.Count(x => x.IsSelected);
    }

    [RelayCommand]
    private void SelectTopCustom()
    {
        SelectTopGalleries(SafeTopNCount);
    }

    public async Task LoadSingleGalleryPhotosAsync(GalleryItem gal, CancellationToken ct = default)
    {
        try
        {
            IsLoading = true;
            var perGal = SafePicsPerSelectedGallery;
            StatusText = $"Loading photos from \"{gal.Title}\"...";

            var res = await _apiClient.LoadMultiGalleryPhotosAsync(
                new List<GalleryItem> { gal },
                perGal,
                _searchVm.SitePriority,
                ct);

            if (!res.Success || res.Pics.Count == 0)
            {
                StatusText = $"No photos returned for \"{gal.Title}\".";
                return;
            }

            if (ReplaceGridWhenLoading)
            {
                _gridVm.ReplaceResults(res.Pics, _searchVm.SitePriority);
                StatusText = $"Loaded {res.Pics.Count:N0} photos from \"{gal.Title}\" into grid.";
            }
            else
            {
                var added = _gridVm.AppendResultsDeduplicated(res.Pics);
                StatusText = $"Added {added:N0} unique photos from \"{gal.Title}\" to photo grid.";
            }

            if (!string.IsNullOrWhiteSpace(GalleryQuery))
            {
                _searchVm.Query = GalleryQuery;
            }

            if (AutoNavigateToGridAfterLoad)
            {
                OpenDirectPhotosRequested?.Invoke();
            }
        }
        catch (Exception ex)
        {
            _logger.LogError("LoadSingleGalleryPhotosAsync failed", ex);
            StatusText = $"Error loading gallery: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    public void AddInspectedPhotosToWorkspace(IList<PicResult> photos, string? galleryTitle = null)
    {
        if (photos.Count == 0) return;

        if (ReplaceGridWhenLoading)
        {
            _gridVm.ReplaceResults(photos, _searchVm.SitePriority);
            StatusText = $"Replaced grid with {photos.Count:N0} inspected photos from \"{galleryTitle ?? "gallery"}\".";
        }
        else
        {
            var added = _gridVm.AppendResultsDeduplicated(photos);
            StatusText = $"Added {added:N0} unique photos from \"{galleryTitle ?? "gallery"}\" to photo grid.";
        }

        if (!string.IsNullOrWhiteSpace(GalleryQuery))
        {
            _searchVm.Query = GalleryQuery;
        }

        if (AutoNavigateToGridAfterLoad)
        {
            OpenDirectPhotosRequested?.Invoke();
        }
    }

    [RelayCommand(IncludeCancelCommand = true)]
    private async Task LoadSelectedGalleriesPhotosAsync(CancellationToken ct)
    {
        var selected = _allGalleries.Where(g => g.IsSelected).ToList();
        if (selected.Count == 0)
        {
            StatusText = "Select at least one gallery first (click tiles or Select All).";
            return;
        }

        try
        {
            IsLoading = true;
            var perGal = SafePicsPerSelectedGallery;
            StatusText = $"Scraping {(perGal >= 999 ? "all" : $"up to {perGal}")} photos from {selected.Count:N0} selected galleries...";

            var res = await _apiClient.LoadMultiGalleryPhotosAsync(
                selected,
                perGal,
                _searchVm.SitePriority,
                ct);

            if (!res.Success)
            {
                StatusText = $"Failed to load gallery photos: {res.Error}";
                return;
            }

            if (ReplaceGridWhenLoading)
            {
                _gridVm.ReplaceResults(res.Pics, _searchVm.SitePriority);
                StatusText = $"Loaded {res.Pics.Count:N0} photos from {selected.Count:N0} galleries into Photo Grid.";
            }
            else
            {
                var added = _gridVm.AppendResultsDeduplicated(res.Pics);
                StatusText = $"Added {added:N0} unique photos from {selected.Count:N0} galleries to Photo Grid.";
            }

            if (!string.IsNullOrWhiteSpace(GalleryQuery))
            {
                _searchVm.Query = GalleryQuery;
            }

            if (AutoNavigateToGridAfterLoad && res.Pics.Count > 0)
            {
                OpenDirectPhotosRequested?.Invoke();
            }
        }
        catch (OperationCanceledException)
        {
            StatusText = "Bulk gallery photo loading cancelled.";
        }
        catch (Exception ex)
        {
            _logger.LogError("LoadSelectedGalleriesPhotosAsync failed", ex);
            StatusText = $"Error loading gallery photos: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }
}
