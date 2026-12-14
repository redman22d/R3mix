using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using Microsoft.UI.Xaml.Media.Imaging;
using RemixR3.App.Models;
using RemixR3.App.Services;
using RemixR3.App.ViewModels;
using Windows.System;
using Windows.UI;

namespace RemixR3.App.Controls;

public sealed partial class GalleryTile : UserControl
{
    private static readonly ConcurrentDictionary<string, List<string>> _galleryPreviewCache = new(StringComparer.OrdinalIgnoreCase);

    private readonly ImageDownloadService _downloadService;
    private readonly BackendApiClient _apiClient;
    private readonly ClipboardService _clipboardService;
    private readonly ImageGridViewModel _gridVm;
    private readonly GalleryExplorerViewModel _galleryVm;

    private CancellationTokenSource? _loadCts;
    private CancellationTokenSource? _detailCts;
    private GalleryItem? _currentGallery;
    private List<string> _previewUrls = new();
    private int _previewIndex;
    private int _bmpPixelWidth;
    private int _bmpPixelHeight;
    private bool _isVmSubscribed;
    private bool _hasRequestedDetails;

    public GalleryTile()
    {
        InitializeComponent();
        _downloadService = App.Services.GetRequiredService<ImageDownloadService>();
        _apiClient = App.Services.GetRequiredService<BackendApiClient>();
        _clipboardService = App.Services.GetRequiredService<ClipboardService>();
        _gridVm = App.Services.GetRequiredService<ImageGridViewModel>();
        _galleryVm = App.Services.GetRequiredService<GalleryExplorerViewModel>();
    }

    private void UserControl_Loaded(object sender, RoutedEventArgs e)
    {
        if (!_isVmSubscribed)
        {
            _gridVm.PropertyChanged += GridVm_PropertyChanged;
            _isVmSubscribed = true;
        }
        ApplyVisualSettings();
        ApplyImageFitMode();
    }

    private async void UserControl_DataContextChanged(FrameworkElement sender, DataContextChangedEventArgs args)
    {
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = null;

        _detailCts?.Cancel();
        _detailCts?.Dispose();
        _detailCts = null;

        _bmpPixelWidth = 0;
        _bmpPixelHeight = 0;
        _previewIndex = 0;
        _hasRequestedDetails = false;

        if (_currentGallery is not null)
        {
            _currentGallery.PropertyChanged -= GalleryItem_PropertyChanged;
        }

        if (args.NewValue is not GalleryItem gal)
        {
            _currentGallery = null;
            _previewUrls.Clear();
            CoverImageControl.Source = null;
            return;
        }

        _currentGallery = gal;
        _currentGallery.PropertyChanged += GalleryItem_PropertyChanged;

        BuildPreviewUrlList(gal);
        if (!string.IsNullOrWhiteSpace(gal.Url) && _galleryPreviewCache.TryGetValue(gal.Url, out var cachedUrls))
        {
            MergePreviewUrls(cachedUrls);
            _hasRequestedDetails = true;
        }

        TitleTextBlock.Text = string.IsNullOrWhiteSpace(gal.Title) ? "Untitled Gallery" : gal.Title;
        ProviderBadgeText.Text = string.IsNullOrWhiteSpace(gal.SourceSiteName) ? (gal.SourceSite ?? "PornPics") : gal.SourceSiteName;
        UpdateSelectionBorder(gal.IsSelected);
        UpdatePicsAndFrameBadge();
        SelectCheckBox.IsChecked = gal.IsSelected;

        ApplyVisualSettings();
        ApplyImageFitMode();

        await LoadActiveCoverPreviewAsync();
    }

    private void UserControl_Unloaded(object sender, RoutedEventArgs e)
    {
        if (_isVmSubscribed)
        {
            _gridVm.PropertyChanged -= GridVm_PropertyChanged;
            _isVmSubscribed = false;
        }
        if (_currentGallery is not null)
        {
            _currentGallery.PropertyChanged -= GalleryItem_PropertyChanged;
        }
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = null;
        _detailCts?.Cancel();
        _detailCts?.Dispose();
        _detailCts = null;
    }

    private void BuildPreviewUrlList(GalleryItem gal)
    {
        var list = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void TryAdd(string? u)
        {
            if (string.IsNullOrWhiteSpace(u)) return;
            if (seen.Add(u.Trim())) list.Add(u.Trim());
        }

        TryAdd(!string.IsNullOrWhiteSpace(gal.CoverThumbnail) ? gal.CoverThumbnail : gal.CoverHighRes);
        if (gal.PreviewThumbnails is not null)
        {
            foreach (var p in gal.PreviewThumbnails) TryAdd(p);
        }

        _previewUrls = list;
    }

    private void MergePreviewUrls(IEnumerable<string> urls)
    {
        var seen = new HashSet<string>(_previewUrls, StringComparer.OrdinalIgnoreCase);
        foreach (var u in urls)
        {
            if (!string.IsNullOrWhiteSpace(u) && seen.Add(u.Trim()))
            {
                _previewUrls.Add(u.Trim());
                if (_previewUrls.Count >= 16) break;
            }
        }
    }

    private void UpdatePicsAndFrameBadge()
    {
        if (_currentGallery is null) return;
        var countText = _currentGallery.EstimatedPicsCount is > 0 ? $"~{_currentGallery.EstimatedPicsCount} pics" : "Gallery";
        PicsCountBadge.Text = _previewUrls.Count > 1
            ? $"{countText} · {_previewIndex + 1}/{_previewUrls.Count}"
            : countText;
    }

    private void UpdateSelectionBorder(bool isSelected)
    {
        CardRootBorder.BorderBrush = isSelected
            ? new SolidColorBrush(Color.FromArgb(255, 139, 92, 246))
            : new SolidColorBrush(Color.FromArgb(255, 38, 44, 66));
        CardRootBorder.BorderThickness = new Thickness(1);
    }

    private async Task LoadActiveCoverPreviewAsync()
    {
        if (_currentGallery is null || _previewUrls.Count == 0)
        {
            LoadingRing.IsActive = false;
            return;
        }

        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = new CancellationTokenSource();
        var ct = _loadCts.Token;

        _previewIndex = Math.Clamp(_previewIndex, 0, _previewUrls.Count - 1);
        var url = _previewUrls[_previewIndex];

        LoadingRing.IsActive = true;
        var bmp = await _downloadService.GetRemoteImageBitmapAsync(url, null, _currentGallery.Title, ct);
        if (!ct.IsCancellationRequested)
        {
            if (bmp is not null)
            {
                _bmpPixelWidth = bmp.PixelWidth;
                _bmpPixelHeight = bmp.PixelHeight;
                ApplyImageFitMode();
                CoverImageControl.Source = bmp;
            }
            LoadingRing.IsActive = false;
        }
        UpdatePicsAndFrameBadge();
    }

    private async Task EnsureGalleryPreviewUrlsLoadedAsync(bool advanceAfterLoad = false, int stepDelta = 1)
    {
        if (_currentGallery is null || _hasRequestedDetails) return;
        _hasRequestedDetails = true;

        var gal = _currentGallery;
        _detailCts?.Cancel();
        _detailCts?.Dispose();
        _detailCts = new CancellationTokenSource();
        var ct = _detailCts.Token;

        try
        {
            var detail = await _apiClient.GetGalleryDetailAsync(gal.Url, gal.SourceSite, ct);
            if (ct.IsCancellationRequested || !detail.Success || detail.Pics.Count == 0) return;

            var fetched = detail.Pics
                .Select(p => !string.IsNullOrWhiteSpace(p.ThumbnailUrl) ? p.ThumbnailUrl : p.PictureUrl)
                .Where(u => !string.IsNullOrWhiteSpace(u))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(16)
                .ToList();

            if (fetched.Count > 0)
            {
                _galleryPreviewCache[gal.Url] = fetched;
                if (ReferenceEquals(_currentGallery, gal))
                {
                    MergePreviewUrls(fetched);
                    if (advanceAfterLoad && _previewUrls.Count > 1)
                    {
                        _previewIndex = (_previewIndex + stepDelta + _previewUrls.Count) % _previewUrls.Count;
                        await LoadActiveCoverPreviewAsync();
                    }
                    else
                    {
                        UpdatePicsAndFrameBadge();
                    }
                }
            }
        }
        catch
        {
            // Ignore transient hover preview errors
        }
    }

    private void GalleryItem_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName == nameof(GalleryItem.IsSelected) && _currentGallery is not null)
        {
            SelectCheckBox.IsChecked = _currentGallery.IsSelected;
            UpdateSelectionBorder(_currentGallery.IsSelected);
        }
    }

    private void GridVm_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName is nameof(ImageGridViewModel.ImageFitMode))
        {
            ApplyImageFitMode();
        }
        if (e.PropertyName is nameof(ImageGridViewModel.NsfwMode)
            or nameof(ImageGridViewModel.GridCleanMode)
            or nameof(ImageGridViewModel.ShowTileBadges)
            or nameof(ImageGridViewModel.ShowTileTitles))
        {
            ApplyVisualSettings();
            ApplyImageFitMode();
        }
    }

    private void ApplyVisualSettings()
    {
        NsfwBlurOverlay.Visibility = _gridVm.NsfwMode != "revealed"
            ? Visibility.Visible
            : Visibility.Collapsed;
        CoverImageControl.Opacity = _gridVm.NsfwMode == "hidden" ? 0.05 :
                                    _gridVm.NsfwMode == "blurred" ? 0.25 : 1.0;

        var showBadges = !_gridVm.GridCleanMode && _gridVm.ShowTileBadges;
        var badgeVis = showBadges ? Visibility.Visible : Visibility.Collapsed;
        ProviderBadgeBorder.Visibility = badgeVis;
        PicsCountBorder.Visibility = badgeVis;

        var showFooter = !_gridVm.GridCleanMode && _gridVm.ShowTileTitles;
        MetaFooterPanel.Visibility = showFooter ? Visibility.Visible : Visibility.Collapsed;
    }

    private void ApplyImageFitMode()
    {
        var fit = (_gridVm.ImageFitMode ?? "smart").ToLowerInvariant();
        double imgRatio = _bmpPixelWidth > 0 && _bmpPixelHeight > 0
            ? _bmpPixelWidth / (double)_bmpPixelHeight
            : 0.75;

        // Always fit landscape cover images inside the standard 3:4 box so they never crop
        if (fit != "cover" || imgRatio > 1.02)
        {
            CoverImageControl.Stretch = Stretch.Uniform;
            return;
        }

        CoverImageControl.Stretch = Stretch.UniformToFill;
    }

    private async void CardRootBorder_PointerEntered(object sender, PointerRoutedEventArgs e)
    {
        PrevCoverArrowButton.Opacity = 1.0;
        NextCoverArrowButton.Opacity = 1.0;
        if (!_hasRequestedDetails && _currentGallery is not null)
        {
            await Task.Delay(200);
            await EnsureGalleryPreviewUrlsLoadedAsync(advanceAfterLoad: false);
        }
    }

    private void CardRootBorder_PointerExited(object sender, PointerRoutedEventArgs e)
    {
        PrevCoverArrowButton.Opacity = 0.75;
        NextCoverArrowButton.Opacity = 0.75;
    }

    private async void PrevPreview_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        if (!_hasRequestedDetails && _previewUrls.Count <= 1)
        {
            await EnsureGalleryPreviewUrlsLoadedAsync(advanceAfterLoad: true, stepDelta: -1);
            return;
        }
        if (_previewUrls.Count <= 1) return;
        _previewIndex = (_previewIndex - 1 + _previewUrls.Count) % _previewUrls.Count;
        await LoadActiveCoverPreviewAsync();
    }

    private async void NextPreview_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        if (!_hasRequestedDetails && _previewUrls.Count <= 1)
        {
            await EnsureGalleryPreviewUrlsLoadedAsync(advanceAfterLoad: true, stepDelta: 1);
            return;
        }
        if (_previewUrls.Count <= 1) return;
        _previewIndex = (_previewIndex + 1) % _previewUrls.Count;
        await LoadActiveCoverPreviewAsync();
    }

    private void SelectCheckBox_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        _currentGallery.IsSelected = SelectCheckBox.IsChecked ?? false;
        UpdateSelectionBorder(_currentGallery.IsSelected);
    }

    private void Cover_Tapped(object sender, TappedRoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        _currentGallery.IsSelected = !_currentGallery.IsSelected;
        SelectCheckBox.IsChecked = _currentGallery.IsSelected;
        UpdateSelectionBorder(_currentGallery.IsSelected);
    }

    private async void Cover_DoubleTapped(object sender, DoubleTappedRoutedEventArgs e)
    {
        await ShowGalleryInspectorDialogAsync();
    }

    private async void InspectGallery_Click(object sender, RoutedEventArgs e)
    {
        await ShowGalleryInspectorDialogAsync();
    }

    private async void LoadSingleGallery_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        await _galleryVm.LoadSingleGalleryPhotosAsync(_currentGallery);
    }

    private void ToggleSelection_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        _currentGallery.IsSelected = !_currentGallery.IsSelected;
        SelectCheckBox.IsChecked = _currentGallery.IsSelected;
        UpdateSelectionBorder(_currentGallery.IsSelected);
    }

    private void CopyGalleryUrl_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        _clipboardService.CopySingleText(_currentGallery.Url);
    }

    private async void OpenGalleryBrowser_Click(object sender, RoutedEventArgs e)
    {
        if (_currentGallery is null) return;
        if (Uri.TryCreate(_currentGallery.Url, UriKind.Absolute, out var uri))
        {
            await Launcher.LaunchUriAsync(uri);
        }
    }

    private async Task ShowGalleryInspectorDialogAsync()
    {
        if (_currentGallery is null || XamlRoot is null) return;
        var gal = _currentGallery;

        var statusText = new TextBlock
        {
            Text = $"Loading photos from {gal.SourceSiteName} gallery...",
            FontSize = 12,
            Opacity = 0.85
        };

        var replaceCheck = new CheckBox
        {
            Content = "Replace existing Photo Grid (show only these selected photos)",
            IsChecked = _galleryVm.ReplaceGridWhenLoading
        };

        var loadingBar = new ProgressBar
        {
            IsIndeterminate = true,
            Visibility = Visibility.Visible
        };

        var galleryPics = new ObservableCollection<PicResult>();
        double dialogTargetWidth = XamlRoot.Size.Width > 300
            ? Math.Clamp(XamlRoot.Size.Width - 110, 680, 1080)
            : 940;

        var previewGrid = new GridView
        {
            ItemsSource = galleryPics,
            SelectionMode = ListViewSelectionMode.None,
            IsItemClickEnabled = false,
            Height = 500,
            Width = dialogTargetWidth
        };

        if (Application.Current.Resources.TryGetValue("RemixUniformGridViewItemStyle", out var itemStyleObj) &&
            itemStyleObj is Style itemStyle)
        {
            previewGrid.ItemContainerStyle = itemStyle;
        }

        ScrollViewer.SetHorizontalScrollMode(previewGrid, ScrollMode.Auto);
        ScrollViewer.SetHorizontalScrollBarVisibility(previewGrid, ScrollBarVisibility.Auto);
        ScrollViewer.SetVerticalScrollMode(previewGrid, ScrollMode.Enabled);
        ScrollViewer.SetVerticalScrollBarVisibility(previewGrid, ScrollBarVisibility.Auto);

        previewGrid.ItemTemplate = CreateInspectorItemTemplate();
        previewGrid.ItemsPanel = CreateInspectorItemsPanel();

        void SyncInspectorTileSizes()
        {
            if (previewGrid.ItemsPanelRoot is not ItemsWrapGrid wrapGrid) return;
            double avail = previewGrid.ActualWidth > 200 ? previewGrid.ActualWidth - 26 : dialogTargetWidth - 26;
            int cols = Math.Max(3, (int)Math.Floor(avail / 156.0));
            double tileW = Math.Max(120, Math.Floor((avail - (cols * 6)) / cols));
            bool showFooter = !_gridVm.GridCleanMode && _gridVm.ShowTileTitles;
            double tileH = Math.Round((tileW * 4.0) / 3.0) + (showFooter ? 26.0 : 0.0);
            wrapGrid.MaximumRowsOrColumns = cols;
            wrapGrid.ItemWidth = tileW;
            wrapGrid.ItemHeight = tileH;
        }

        previewGrid.Loaded += (_, _) => SyncInspectorTileSizes();
        previewGrid.SizeChanged += (_, _) => SyncInspectorTileSizes();

        var gridContainer = new StackPanel { Spacing = 8 };
        gridContainer.Children.Add(statusText);
        gridContainer.Children.Add(replaceCheck);
        gridContainer.Children.Add(loadingBar);
        gridContainer.Children.Add(previewGrid);

        var lightboxContainer = new StackPanel
        {
            Spacing = 8,
            Visibility = Visibility.Collapsed
        };

        var backToGridBtn = new Button
        {
            Content = "← Back to Inspected Gallery Grid",
            FontWeight = Microsoft.UI.Text.FontWeights.SemiBold,
            Padding = new Thickness(12, 6, 12, 6)
        };
        var lightboxHost = new ContentControl
        {
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            VerticalContentAlignment = VerticalAlignment.Stretch
        };
        backToGridBtn.Click += (_, _) =>
        {
            lightboxHost.Content = null;
            lightboxContainer.Visibility = Visibility.Collapsed;
            gridContainer.Visibility = Visibility.Visible;
        };
        lightboxContainer.Children.Add(backToGridBtn);
        lightboxContainer.Children.Add(lightboxHost);

        ImageTile.ActiveInspectorPreviewHandler = clickedPic =>
        {
            var lb = new ImageLightbox(clickedPic, galleryPics)
            {
                Width = dialogTargetWidth,
                Height = 520
            };
            lightboxHost.Content = lb;
            gridContainer.Visibility = Visibility.Collapsed;
            lightboxContainer.Visibility = Visibility.Visible;
        };

        var rootPanel = new Grid();
        rootPanel.Children.Add(gridContainer);
        rootPanel.Children.Add(lightboxContainer);

        var dialog = new ContentDialog
        {
            XamlRoot = XamlRoot,
            Title = string.IsNullOrWhiteSpace(gal.Title) ? "Inspect Gallery" : gal.Title,
            Content = rootPanel,
            PrimaryButtonText = "Load Selected into Photo Grid",
            CloseButtonText = "Close",
            DefaultButton = ContentDialogButton.Primary
        };
        dialog.Resources["ContentDialogMaxWidth"] = 1240.0;
        dialog.Resources["ContentDialogMaxHeight"] = 880.0;

        using var cts = new CancellationTokenSource();
        _ = Task.Run(async () =>
        {
            try
            {
                var detail = await _apiClient.GetGalleryDetailAsync(gal.Url, gal.SourceSite, cts.Token);
                DispatcherQueue.TryEnqueue(() =>
                {
                    loadingBar.Visibility = Visibility.Collapsed;
                    if (!detail.Success || detail.Pics.Count == 0)
                    {
                        statusText.Text = detail.Error ?? "No direct photos returned for this gallery.";
                        return;
                    }

                    int idx = 1;
                    foreach (var p in detail.Pics)
                    {
                        p.Index = idx++;
                        p.IsSelected = false;
                        if (string.IsNullOrWhiteSpace(p.SourceSite)) p.SourceSite = gal.SourceSite;
                        if (string.IsNullOrWhiteSpace(p.SourceSiteName)) p.SourceSiteName = gal.SourceSiteName;
                        galleryPics.Add(p);
                    }

                    SyncInspectorTileSizes();

                    var tagsSuffix = detail.Tags is { Count: > 0 }
                        ? $" · Tags: {string.Join(", ", detail.Tags.Take(6))}"
                        : string.Empty;
                    statusText.Text = $"Loaded {galleryPics.Count:N0} photos from gallery{tagsSuffix}";
                });
            }
            catch (Exception ex)
            {
                DispatcherQueue.TryEnqueue(() =>
                {
                    loadingBar.Visibility = Visibility.Collapsed;
                    statusText.Text = $"Failed to inspect gallery: {ex.Message}";
                });
            }
        }, cts.Token);

        ContentDialogResult result;
        try
        {
            result = await dialog.ShowAsync();
        }
        finally
        {
            ImageTile.ActiveInspectorPreviewHandler = null;
            cts.Cancel();
        }

        if (result == ContentDialogResult.Primary && galleryPics.Count > 0)
        {
            _galleryVm.ReplaceGridWhenLoading = replaceCheck.IsChecked ?? true;
            var chosen = galleryPics.Where(p => p.IsSelected).ToList();
            if (chosen.Count == 0) chosen = galleryPics.ToList();
            _galleryVm.AddInspectedPhotosToWorkspace(chosen, gal.Title);
        }
    }

    private static ItemsPanelTemplate CreateInspectorItemsPanel()
    {
        const string xaml = @"
<ItemsPanelTemplate xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation"">
    <ItemsWrapGrid Orientation=""Horizontal"" ItemWidth=""150"" ItemHeight=""226"" />
</ItemsPanelTemplate>";
        return (ItemsPanelTemplate)Microsoft.UI.Xaml.Markup.XamlReader.Load(xaml);
    }

    private static DataTemplate CreateInspectorItemTemplate()
    {
        const string xaml = @"
<DataTemplate xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
              xmlns:controls=""using:RemixR3.App.Controls"">
    <controls:ImageTile Margin=""0"" />
</DataTemplate>";
        return (DataTemplate)Microsoft.UI.Xaml.Markup.XamlReader.Load(xaml);
    }
}
