using System;
using System.ComponentModel;
using System.Threading;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using RemixR3.App.Models;
using RemixR3.App.Services;
using RemixR3.App.ViewModels;
using Windows.UI;

namespace RemixR3.App.Controls;

public sealed partial class ImageTile : UserControl
{
    public static Action<PicResult>? ActiveInspectorPreviewHandler { get; set; }

    private readonly ImageDownloadService _downloadService;
    private readonly ClipboardService _clipboardService;
    private readonly ImageGridViewModel _gridVm;
    private readonly BackendApiClient _apiClient;
    private CancellationTokenSource? _loadCts;
    private PicResult? _currentPic;
    private int _bmpPixelWidth;
    private int _bmpPixelHeight;
    private bool _isVmSubscribed;

    public ImageTile()
    {
        InitializeComponent();
        _downloadService = App.Services.GetRequiredService<ImageDownloadService>();
        _clipboardService = App.Services.GetRequiredService<ClipboardService>();
        _gridVm = App.Services.GetRequiredService<ImageGridViewModel>();
        _apiClient = App.Services.GetRequiredService<BackendApiClient>();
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
        if (_currentPic is not null)
        {
            UpdateSelectionBorder(_currentPic.IsSelected);
        }
    }

    private async void UserControl_DataContextChanged(FrameworkElement sender, DataContextChangedEventArgs args)
    {
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = null;
        _bmpPixelWidth = 0;
        _bmpPixelHeight = 0;

        if (_currentPic is not null)
        {
            _currentPic.PropertyChanged -= PicResult_PropertyChanged;
        }

        if (args.NewValue is not PicResult pic)
        {
            _currentPic = null;
            ThumbnailImageControl.Source = null;
            return;
        }

        _currentPic = pic;
        _currentPic.PropertyChanged += PicResult_PropertyChanged;

        IndexBadgeText.Text = $"#{pic.Index}";
        TitleTextBlock.Text = pic.DisplayName;
        MetaTextBlock.Text = pic.ResolutionBadge;
        ProviderBadgeText.Text = pic.SourceSiteName ?? pic.SourceSite ?? "PornPics";
        SelectCheckBox.IsChecked = pic.IsSelected;
        UpdateSelectionBorder(pic.IsSelected);

        ApplyVisualSettings();
        ApplyImageFitMode();

        LoadingRing.IsActive = true;
        RetryLoadPanel.Visibility = Visibility.Collapsed;
        ThumbnailImageControl.Source = null;

        await LoadThumbnailAsync(pic);
    }

    private async System.Threading.Tasks.Task LoadThumbnailAsync(PicResult pic)
    {
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = new CancellationTokenSource();
        var ct = _loadCts.Token;

        LoadingRing.IsActive = true;
        RetryLoadPanel.Visibility = Visibility.Collapsed;

        var bmp = await _downloadService.GetThumbnailBitmapAsync(pic, ct);
        if (!ct.IsCancellationRequested && bmp is not null)
        {
            _bmpPixelWidth = bmp.PixelWidth;
            _bmpPixelHeight = bmp.PixelHeight;
            ApplyImageFitMode();
            ThumbnailImageControl.Source = bmp;
            LoadingRing.IsActive = false;
            RetryLoadPanel.Visibility = Visibility.Collapsed;
        }
        else if (!ct.IsCancellationRequested)
        {
            LoadingRing.IsActive = false;
            RetryLoadPanel.Visibility = Visibility.Visible;
        }
    }

    private async void RetryLoad_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        var targetPic = _currentPic;
        AutoHealRetryButton.IsEnabled = false;
        AutoHealRetryButton.Content = "Healing...";
        try
        {
            var resp = await _apiClient.ValidateUrlsAsync(new System.Collections.Generic.List<UrlValidationItemRequest>
            {
                new UrlValidationItemRequest
                {
                    Url = targetPic.PictureUrl,
                    OriginalIndex = targetPic.Index,
                    Title = targetPic.Title,
                    GalleryUrl = targetPic.GalleryUrl
                }
            });
            if (resp.Results is { Count: > 0 } && !string.IsNullOrWhiteSpace(resp.Results[0].ReplacementUrl))
            {
                var healedUrl = resp.Results[0].ReplacementUrl!;
                targetPic.PictureUrl = healedUrl;
                targetPic.ThumbnailUrl = healedUrl.Contains("/1280/", StringComparison.OrdinalIgnoreCase)
                    ? healedUrl.Replace("/1280/", "/460/", StringComparison.OrdinalIgnoreCase)
                    : healedUrl;
            }
        }
        catch
        {
            // Continue to thumbnail reload attempt even if auto-heal call fails
        }
        finally
        {
            AutoHealRetryButton.IsEnabled = true;
            AutoHealRetryButton.Content = "✨ Auto-Heal & Retry";
        }
        await LoadThumbnailAsync(targetPic);
    }

    private void UserControl_Unloaded(object sender, RoutedEventArgs e)
    {
        if (_isVmSubscribed)
        {
            _gridVm.PropertyChanged -= GridVm_PropertyChanged;
            _isVmSubscribed = false;
        }
        if (_currentPic is not null)
        {
            _currentPic.PropertyChanged -= PicResult_PropertyChanged;
        }
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = null;
    }

    private void PicResult_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (_currentPic is null) return;
        if (e.PropertyName == nameof(PicResult.IsSelected))
        {
            SelectCheckBox.IsChecked = _currentPic.IsSelected;
            UpdateSelectionBorder(_currentPic.IsSelected);
        }
        else if (e.PropertyName == nameof(PicResult.DisplayName))
        {
            TitleTextBlock.Text = _currentPic.DisplayName;
        }
    }

    private void UpdateSelectionBorder(bool isSelected)
    {
        CardRootBorder.BorderBrush = isSelected
            ? new SolidColorBrush(Color.FromArgb(255, 139, 92, 246))
            : new SolidColorBrush(Color.FromArgb(255, 38, 44, 66));
        CardRootBorder.BorderThickness = new Thickness(1);
    }

    private void GridVm_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName is nameof(ImageGridViewModel.ImageFitMode)
            or nameof(ImageGridViewModel.GridTileWidth)
            or nameof(ImageGridViewModel.GridTileHeight)
            or nameof(ImageGridViewModel.ImageColumns))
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
        ThumbnailImageControl.Opacity = _gridVm.NsfwMode == "hidden" ? 0.05 :
                                        _gridVm.NsfwMode == "blurred" ? 0.25 : 1.0;

        var showBadges = !_gridVm.GridCleanMode && _gridVm.ShowTileBadges;
        var badgeVisibility = showBadges ? Visibility.Visible : Visibility.Collapsed;
        IndexBadgeBorder.Visibility = badgeVisibility;
        ProviderBadgeBorder.Visibility = badgeVisibility;

        var showFooter = !_gridVm.GridCleanMode && _gridVm.ShowTileTitles;
        MetaFooterPanel.Visibility = showFooter ? Visibility.Visible : Visibility.Collapsed;
    }

    private void ApplyImageFitMode()
    {
        var fit = (_gridVm.ImageFitMode ?? "smart").ToLowerInvariant();

        // Determine actual or metadata aspect ratio
        double imgRatio = 0.75;
        if (_bmpPixelWidth > 0 && _bmpPixelHeight > 0)
        {
            imgRatio = _bmpPixelWidth / (double)_bmpPixelHeight;
        }
        else if (_currentPic?.Width is > 0 && _currentPic?.Height is > 0)
        {
            imgRatio = _currentPic.Width.Value / (double)_currentPic.Height.Value;
        }
        else if (string.Equals(_currentPic?.Orientation, "landscape", StringComparison.OrdinalIgnoreCase))
        {
            imgRatio = 1.45;
        }
        else if (string.Equals(_currentPic?.Orientation, "square", StringComparison.OrdinalIgnoreCase))
        {
            imgRatio = 1.0;
        }

        bool isLandscape = imgRatio > 1.02 ||
                           string.Equals(_currentPic?.Orientation, "landscape", StringComparison.OrdinalIgnoreCase);

        // Keep 3:4 box dimensions fixed and fit full landscape/portrait images inside just like Gallery Mode
        if (fit != "cover" || isLandscape)
        {
            ThumbnailImageControl.Stretch = Stretch.Uniform;
            return;
        }

        ThumbnailImageControl.Stretch = Stretch.UniformToFill;
    }

    private void SyncSelectionWithoutRebuild(bool isSelected)
    {
        if (_currentPic is null) return;
        _currentPic.IsSelected = isSelected;
        SelectCheckBox.IsChecked = isSelected;
        UpdateSelectionBorder(isSelected);

        if (!string.Equals(_gridVm.SelectionFilter, "all", StringComparison.OrdinalIgnoreCase))
        {
            _gridVm.RefreshFilteredView();
        }
        else
        {
            _gridVm.UpdateSelectionCountersOnly();
        }
    }

    private void SelectCheckBox_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        SyncSelectionWithoutRebuild(SelectCheckBox.IsChecked ?? false);
    }

    private void Thumbnail_Tapped(object sender, TappedRoutedEventArgs e)
    {
        if (_currentPic is null) return;
        SyncSelectionWithoutRebuild(!_currentPic.IsSelected);
    }

    private async void Thumbnail_DoubleTapped(object sender, DoubleTappedRoutedEventArgs e)
    {
        e.Handled = true;
        await ShowLightboxAsync();
    }

    private async void PreviewLightbox_Click(object sender, RoutedEventArgs e)
    {
        await ShowLightboxAsync();
    }

    private async System.Threading.Tasks.Task ShowLightboxAsync()
    {
        if (_currentPic is null || XamlRoot is null) return;

        // If inside Gallery Mode Inspector ContentDialog, route to the inspector's inline full-image viewer
        if (ActiveInspectorPreviewHandler is not null)
        {
            ActiveInspectorPreviewHandler.Invoke(_currentPic);
            return;
        }

        var items = _gridVm.DisplayedPageItems.Count > 0
            ? _gridVm.DisplayedPageItems
            : new System.Collections.Generic.List<PicResult> { _currentPic };

        var lightbox = new ImageLightbox(_currentPic, items);
        var dialog = new ContentDialog
        {
            XamlRoot = XamlRoot,
            Title = $"#{_currentPic.Index} — {_currentPic.DisplayName}",
            Content = lightbox,
            CloseButtonText = "Close (Esc)",
            DefaultButton = ContentDialogButton.Close
        };
        dialog.Resources["ContentDialogMaxWidth"] = 1240.0;
        dialog.Resources["ContentDialogMaxHeight"] = 880.0;

        try
        {
            await dialog.ShowAsync();
        }
        catch
        {
            // Guard against overlapping ContentDialog invocation
        }
    }

    private void ToggleSelection_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        SyncSelectionWithoutRebuild(!_currentPic.IsSelected);
    }

    private void ToggleCompare_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        _gridVm.ToggleCompareItemCommand.Execute(_currentPic);
    }

    private void CopyHighResUrl_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        _clipboardService.CopySingleText(_currentPic.PictureUrl);
    }

    private void CopyMarkdownTag_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        _clipboardService.CopyMarkdownTags(new[] { _currentPic });
    }

    private void CopyHtmlTag_Click(object sender, RoutedEventArgs e)
    {
        if (_currentPic is null) return;
        _clipboardService.CopyHtmlImageTags(new[] { _currentPic });
    }
}
