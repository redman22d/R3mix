using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using RemixR3.App.Models;
using RemixR3.App.Services;

namespace RemixR3.App.ViewModels;

public partial class ImageGridViewModel : ObservableObject
{
    private readonly SettingsService _settings;
    private readonly List<PicResult> _allResults = new();
    private HashSet<string> _activeProviders = new(StringComparer.OrdinalIgnoreCase)
    {
        "pornpics",
        "babesource",
        "erome",
        "sexhd",
        "imported"
    };

    public ObservableCollection<PicResult> DisplayedPageItems { get; } = new();
    public ObservableCollection<PicResult> CompareQueue { get; } = new();

    [ObservableProperty]
    private string _textFilter = string.Empty;

    [ObservableProperty]
    private string _sourceFilter = "all";

    [ObservableProperty]
    private string _orientationFilter = "all";

    [ObservableProperty]
    private string _imageTypeFilter = "all";

    [ObservableProperty]
    private string _selectionFilter = "all";

    [ObservableProperty]
    private string _tagFilter = string.Empty;

    [ObservableProperty]
    private string _sortOption = "relevance";

    [ObservableProperty]
    private string _sitePriority = "balanced";

    [ObservableProperty]
    private string _viewLayout = "grid-mini";

    [ObservableProperty]
    private string _imageFitMode = "smart";

    [ObservableProperty]
    private int _gridTileWidth = 168;

    [ObservableProperty]
    private int _gridTileHeight = 224;

    [ObservableProperty]
    private int _imageColumns; // 0 = Auto

    [ObservableProperty]
    private bool _gridCleanMode;

    [ObservableProperty]
    private bool _showTileBadges = true;

    [ObservableProperty]
    private bool _showTileTitles = true;

    [ObservableProperty]
    private string _nsfwMode = "revealed";

    [ObservableProperty]
    private int _pageSize = 100;

    [ObservableProperty]
    private int _currentPage = 1;

    [ObservableProperty]
    private int _totalPages = 1;

    [ObservableProperty]
    private int _totalCount;

    [ObservableProperty]
    private int _filteredCount;

    [ObservableProperty]
    private int _selectedCount;

    [ObservableProperty]
    private string _selectionSummaryText = "0 / 0 selected";

    [ObservableProperty]
    private string _nsfwModeBadgeText = "NSFW: REVEALED";

    [ObservableProperty]
    private string _pageSummaryText = "Page 1 of 1";

    // Batch Rename Settings
    [ObservableProperty]
    private string _renamePattern = "{title}_{index}";

    [ObservableProperty]
    private string _renamePrefix = string.Empty;

    [ObservableProperty]
    private string _renameSuffix = string.Empty;

    [ObservableProperty]
    private string _renameCaseStyle = "original";

    [ObservableProperty]
    private int _renamePadDigits = 3;

    [ObservableProperty]
    private string _renameFindText = string.Empty;

    [ObservableProperty]
    private string _renameReplaceText = string.Empty;

    [ObservableProperty]
    private bool _removeNumericIds = true;

    public ImageGridViewModel(SettingsService settings)
    {
        _settings = settings;
        ReloadGridSettingsFromService();
    }

    public void ReloadGridSettingsFromService()
    {
        var cur = _settings.Current;
        _viewLayout = string.IsNullOrWhiteSpace(cur.ViewLayout) ? "grid-mini" : cur.ViewLayout;
        ImageFitMode = string.IsNullOrWhiteSpace(cur.ImageFitMode) ? "smart" : cur.ImageFitMode;
        GridTileWidth = Math.Clamp(cur.GridTileWidth <= 0 ? 168 : cur.GridTileWidth, 110, 420);
        GridTileHeight = (int)Math.Round((GridTileWidth * 4.0) / 3.0);
        ImageColumns = Math.Clamp(cur.ImageColumns, 0, 12);
        GridCleanMode = cur.GridCleanMode;
        ShowTileBadges = cur.ShowTileBadges;
        ShowTileTitles = cur.ShowTileTitles;
        NsfwMode = string.IsNullOrWhiteSpace(cur.NsfwMode) ? "revealed" : cur.NsfwMode;
        _pageSize = cur.PageSize <= 0 ? 100 : cur.PageSize;
        UpdateNsfwBadge();
    }

    public IReadOnlyList<PicResult> AllResults => _allResults;

    public List<PicResult> GetSelectedResults() => _allResults.Where(p => p.IsSelected).ToList();

    public void SetActiveProviders(IEnumerable<string> providers)
    {
        _activeProviders = new HashSet<string>(providers, StringComparer.OrdinalIgnoreCase)
        {
            "imported"
        };
        CurrentPage = 1;
        RefreshFilteredView();
    }

    public void ReplaceResults(IEnumerable<PicResult> items, string sitePriority)
    {
        _allResults.Clear();
        _sitePriority = sitePriority;
        int idx = 1;
        foreach (var item in items)
        {
            item.Index = idx++;
            item.IsSelected = false;
            _allResults.Add(item);
        }
        CurrentPage = 1;
        RefreshFilteredView();
    }

    public int AppendResultsDeduplicated(IEnumerable<PicResult> newItems)
    {
        var seen = new HashSet<string>(
            _allResults.Select(p => NormalizeImageUrlForDedupe(p.PictureUrl)),
            StringComparer.OrdinalIgnoreCase);

        int added = 0;
        int nextIndex = _allResults.Count + 1;

        foreach (var item in newItems)
        {
            var key = NormalizeImageUrlForDedupe(item.PictureUrl);
            if (string.IsNullOrWhiteSpace(key) || !seen.Add(key)) continue;

            item.Index = nextIndex++;
            item.IsSelected = false;
            _allResults.Add(item);
            added++;
        }

        RefreshFilteredView();
        return added;
    }

    public void ClearAllResults()
    {
        _allResults.Clear();
        CompareQueue.Clear();
        TextFilter = string.Empty;
        SourceFilter = "all";
        OrientationFilter = "all";
        ImageTypeFilter = "all";
        SelectionFilter = "all";
        TagFilter = string.Empty;
        CurrentPage = 1;
        RefreshFilteredView();
    }

    partial void OnTextFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnSourceFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnOrientationFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnImageTypeFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnSelectionFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnTagFilterChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnSortOptionChanged(string value) { CurrentPage = 1; RefreshFilteredView(); }
    partial void OnImageFitModeChanged(string value)
    {
        var normalized = string.IsNullOrWhiteSpace(value) ? "smart" : value.ToLowerInvariant();
        if (!string.Equals(_settings.Current.ImageFitMode, normalized, StringComparison.OrdinalIgnoreCase))
        {
            _settings.Current.ImageFitMode = normalized;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnGridTileWidthChanged(int value)
    {
        var clamped = Math.Clamp(value, 110, 420);
        if (_settings.Current.GridTileWidth != clamped)
        {
            _settings.Current.GridTileWidth = clamped;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnGridTileHeightChanged(int value)
    {
        var clamped = Math.Clamp(value, 120, 480);
        if (_settings.Current.GridTileHeight != clamped)
        {
            _settings.Current.GridTileHeight = clamped;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnImageColumnsChanged(int value)
    {
        var clamped = Math.Clamp(value, 0, 12);
        if (_settings.Current.ImageColumns != clamped)
        {
            _settings.Current.ImageColumns = clamped;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnGridCleanModeChanged(bool value)
    {
        if (_settings.Current.GridCleanMode != value)
        {
            _settings.Current.GridCleanMode = value;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnShowTileBadgesChanged(bool value)
    {
        if (_settings.Current.ShowTileBadges != value)
        {
            _settings.Current.ShowTileBadges = value;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnShowTileTitlesChanged(bool value)
    {
        if (_settings.Current.ShowTileTitles != value)
        {
            _settings.Current.ShowTileTitles = value;
            _ = _settings.SaveAsync();
        }
    }

    partial void OnPageSizeChanged(int value)
    {
        _settings.Current.PageSize = value;
        _ = _settings.SaveAsync();
        CurrentPage = 1;
        RefreshFilteredView();
    }

    [RelayCommand]
    private void ApplyGridPreset(string presetKey)
    {
        switch ((presetKey ?? string.Empty).ToLowerInvariant())
        {
            case "mini":
                GridTileWidth = 138;
                GridTileHeight = 184;
                break;
            case "compact":
                GridTileWidth = 168;
                GridTileHeight = 224;
                break;
            case "standard":
                GridTileWidth = 207;
                GridTileHeight = 276;
                break;
            case "large":
                GridTileWidth = 252;
                GridTileHeight = 336;
                break;
            case "square":
            case "wide":
                GridTileWidth = 168;
                GridTileHeight = 224;
                break;
            case "clean":
                GridCleanMode = !GridCleanMode;
                break;
        }
    }

    public void UpdateSelectionCountersOnly()
    {
        TotalCount = _allResults.Count;
        SelectedCount = _allResults.Count(p => p.IsSelected);
        SelectionSummaryText = $"{SelectedCount:N0} / {TotalCount:N0} selected ({FilteredCount:N0} shown)";
    }

    private void RefreshAfterSelectionChange()
    {
        if (!string.Equals(SelectionFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            RefreshFilteredView();
        }
        else
        {
            UpdateSelectionCountersOnly();
        }
    }

    [RelayCommand]
    public void RefreshFilteredView()
    {
        IEnumerable<PicResult> query = _allResults;

        if (!string.IsNullOrWhiteSpace(TextFilter))
        {
            var term = TextFilter.Trim();
            query = query.Where(p =>
                p.DisplayName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.Title.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                (p.SourceGalleryTitle?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false) ||
                p.Tags.Any(t => t.Contains(term, StringComparison.OrdinalIgnoreCase)));
        }

        query = query.Where(p => _activeProviders.Contains(string.IsNullOrWhiteSpace(p.SourceSite) ? "pornpics" : p.SourceSite));

        if (!string.Equals(SourceFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => string.Equals(p.SourceSite, SourceFilter, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.Equals(OrientationFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => string.Equals(p.Orientation, OrientationFilter, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.Equals(ImageTypeFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => string.Equals(p.ImageType, ImageTypeFilter, StringComparison.OrdinalIgnoreCase));
        }

        if (string.Equals(SelectionFilter, "selected", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => p.IsSelected);
        }
        else if (string.Equals(SelectionFilter, "unselected", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => !p.IsSelected);
        }

        if (!string.IsNullOrWhiteSpace(TagFilter))
        {
            var tag = TagFilter.Trim();
            query = query.Where(p => p.Tags.Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase)));
        }

        var sorted = ApplySorting(query, SortOption, SitePriority).ToList();

        TotalCount = _allResults.Count;
        FilteredCount = sorted.Count;
        SelectedCount = _allResults.Count(p => p.IsSelected);
        SelectionSummaryText = $"{SelectedCount:N0} / {TotalCount:N0} selected ({FilteredCount:N0} shown)";

        var safePageSize = PageSize <= 0 ? 100 : PageSize;
        TotalPages = Math.Max(1, (int)Math.Ceiling(sorted.Count / (double)safePageSize));
        if (CurrentPage > TotalPages) CurrentPage = TotalPages;
        if (CurrentPage < 1) CurrentPage = 1;

        PageSummaryText = $"Page {CurrentPage} of {TotalPages} ({safePageSize}/page)";

        var pageSlice = sorted
            .Skip((CurrentPage - 1) * safePageSize)
            .Take(safePageSize)
            .ToList();

        DisplayedPageItems.Clear();
        foreach (var item in pageSlice)
        {
            DisplayedPageItems.Add(item);
        }
    }

    [RelayCommand]
    private void NextPage()
    {
        if (CurrentPage < TotalPages)
        {
            CurrentPage++;
            RefreshFilteredView();
        }
    }

    [RelayCommand]
    private void PreviousPage()
    {
        if (CurrentPage > 1)
        {
            CurrentPage--;
            RefreshFilteredView();
        }
    }

    [RelayCommand]
    private void SelectAllFiltered()
    {
        foreach (var item in DisplayedPageItems) item.IsSelected = true;
        RefreshAfterSelectionChange();
    }

    [RelayCommand]
    private void SelectAllGlobal()
    {
        foreach (var item in _allResults) item.IsSelected = true;
        RefreshAfterSelectionChange();
    }

    [RelayCommand]
    private void ClearSelection()
    {
        foreach (var item in _allResults) item.IsSelected = false;
        RefreshAfterSelectionChange();
    }

    [RelayCommand]
    private void InvertSelection()
    {
        foreach (var item in _allResults) item.IsSelected = !item.IsSelected;
        RefreshAfterSelectionChange();
    }

    [RelayCommand]
    private void SelectTopN(int count)
    {
        for (int i = 0; i < _allResults.Count; i++)
        {
            _allResults[i].IsSelected = i < count;
        }
        RefreshAfterSelectionChange();
    }

    [RelayCommand]
    private void CycleNsfwMode()
    {
        NsfwMode = NsfwMode switch
        {
            "revealed" => "blurred",
            "blurred" => "hidden",
            _ => "revealed"
        };
        _settings.Current.NsfwMode = NsfwMode;
        _ = _settings.SaveAsync();
        UpdateNsfwBadge();
        RefreshFilteredView();
    }

    [RelayCommand]
    private void ToggleCompareItem(PicResult? pic)
    {
        if (pic is null) return;
        if (CompareQueue.Contains(pic))
        {
            CompareQueue.Remove(pic);
            pic.IsInCompareQueue = false;
        }
        else if (CompareQueue.Count < 4)
        {
            CompareQueue.Add(pic);
            pic.IsInCompareQueue = true;
        }
    }

    [RelayCommand]
    private void ApplyBatchRename()
    {
        var selected = GetSelectedResults();
        for (int i = 0; i < selected.Count; i++)
        {
            var pic = selected[i];
            var baseTitle = pic.Title;

            if (RemoveNumericIds)
            {
                baseTitle = Regex.Replace(baseTitle, @"\b\d{4,}\b", "").Trim();
            }

            if (!string.IsNullOrEmpty(RenameFindText))
            {
                baseTitle = baseTitle.Replace(RenameFindText, RenameReplaceText ?? string.Empty, StringComparison.OrdinalIgnoreCase);
            }

            var paddedIndex = (i + 1).ToString().PadLeft(Math.Clamp(RenamePadDigits, 1, 6), '0');
            var formatted = (RenamePattern ?? "{title}_{index}")
                .Replace("{title}", baseTitle, StringComparison.OrdinalIgnoreCase)
                .Replace("{index}", paddedIndex, StringComparison.OrdinalIgnoreCase)
                .Replace("{site}", pic.SourceSite ?? "pornpics", StringComparison.OrdinalIgnoreCase)
                .Replace("{orientation}", pic.Orientation ?? "portrait", StringComparison.OrdinalIgnoreCase)
                .Replace("{ext}", pic.ImageType ?? "jpg", StringComparison.OrdinalIgnoreCase);

            formatted = $"{RenamePrefix}{formatted}{RenameSuffix}".Trim();

            formatted = RenameCaseStyle switch
            {
                "upper" => formatted.ToUpperInvariant(),
                "lower" => formatted.ToLowerInvariant(),
                "title" => CultureInfo.InvariantCulture.TextInfo.ToTitleCase(formatted.ToLowerInvariant()),
                _ => formatted
            };

            pic.CustomName = formatted;
        }
        RefreshFilteredView();
    }

    public void ApplyBulkTags(string commaSeparatedTags)
    {
        var tags = commaSeparatedTags
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (tags.Count == 0) return;

        foreach (var pic in GetSelectedResults())
        {
            var updated = new List<string>(pic.Tags);
            foreach (var t in tags)
            {
                if (!updated.Contains(t, StringComparer.OrdinalIgnoreCase))
                {
                    updated.Add(t);
                }
            }
            pic.Tags = updated;
        }
        RefreshFilteredView();
    }

    [RelayCommand]
    public void RemoveDuplicates()
    {
        if (_allResults.Count <= 1) return;

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var unique = new List<PicResult>(_allResults.Count);

        foreach (var pic in _allResults)
        {
            var key = NormalizeImageUrlForDedupe(
                !string.IsNullOrWhiteSpace(pic.PictureUrl) ? pic.PictureUrl : pic.ThumbnailUrl);
            if (string.IsNullOrWhiteSpace(key) || seen.Add(key))
            {
                unique.Add(pic);
            }
        }

        if (unique.Count == _allResults.Count) return;

        _allResults.Clear();
        for (int i = 0; i < unique.Count; i++)
        {
            unique[i].Index = i + 1;
            _allResults.Add(unique[i]);
        }

        RefreshFilteredView();
    }

    public static string NormalizeImageUrlForDedupe(string? rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl)) return string.Empty;
        var cleaned = rawUrl.Trim().Split('?')[0].ToLowerInvariant();
        cleaned = Regex.Replace(cleaned, @"web\.archive\.org/web/\d+(?:im_)?/", "");
        cleaned = Regex.Replace(cleaned, @"/(300|460|720|1080|1280|1920|thumbs?|small|medium|large)(?=/)", "");
        cleaned = Regex.Replace(cleaned, @"/thumbs/\d+x\d+(?=/)", "");
        return cleaned;
    }

    private void UpdateNsfwBadge()
    {
        NsfwModeBadgeText = $"NSFW: {NsfwMode.ToUpperInvariant()}";
    }

    private static IEnumerable<PicResult> ApplySorting(
        IEnumerable<PicResult> items,
        string sortOption,
        string sitePriority)
    {
        return sortOption switch
        {
            "site-priority" => items.OrderBy(p =>
                string.Equals(p.SourceSite, sitePriority, StringComparison.OrdinalIgnoreCase) ? 0 : 1)
                .ThenBy(p => p.Index),
            "source-site" => items.OrderBy(p => p.SourceSite).ThenBy(p => p.Index),
            "date-desc" => items.OrderByDescending(p => p.Index),
            "date-asc" => items.OrderBy(p => p.Index),
            "title-asc" => items.OrderBy(p => p.DisplayName, StringComparer.OrdinalIgnoreCase),
            "title-desc" => items.OrderByDescending(p => p.DisplayName, StringComparer.OrdinalIgnoreCase),
            "portrait" => items.OrderBy(p => p.Orientation == "portrait" ? 0 : 1).ThenBy(p => p.Index),
            "landscape" => items.OrderBy(p => p.Orientation == "landscape" ? 0 : 1).ThenBy(p => p.Index),
            "ratio" => items.OrderByDescending(p => (double)(p.Width ?? 1) / Math.Max(1, p.Height ?? 1)),
            "gallery" => items.OrderBy(p => p.GalleryUrl).ThenBy(p => p.Index),
            "random" => items.OrderBy(_ => Guid.NewGuid()),
            _ => items.OrderBy(p => p.Index)
        };
    }
}
