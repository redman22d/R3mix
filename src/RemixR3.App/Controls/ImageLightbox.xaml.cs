using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using RemixR3.App.Models;
using RemixR3.App.Services;
using Windows.System;
using Windows.UI;

namespace RemixR3.App.Controls;

public sealed partial class ImageLightbox : UserControl
{
    private readonly ImageDownloadService _downloadService;
    private readonly ClipboardService _clipboardService;
    private readonly IList<PicResult> _items;
    private int _currentIndex;
    private CancellationTokenSource? _cts;
    private CancellationTokenSource? _stripCts;

    public ImageLightbox(PicResult initialItem, IList<PicResult> items)
    {
        InitializeComponent();
        _downloadService = App.Services.GetRequiredService<ImageDownloadService>();
        _clipboardService = App.Services.GetRequiredService<ClipboardService>();
        _items = items;
        _currentIndex = items.IndexOf(initialItem);
        if (_currentIndex < 0) _currentIndex = 0;

        _ = LoadCurrentHighResAsync();
    }

    private async Task LoadCurrentHighResAsync()
    {
        if (_items.Count == 0 || _currentIndex < 0 || _currentIndex >= _items.Count) return;

        _cts?.Cancel();
        _cts?.Dispose();
        _cts = new CancellationTokenSource();
        var ct = _cts.Token;

        var current = _items[_currentIndex];
        CaptionTitleText.Text = $"{_currentIndex + 1} / {_items.Count} · #{current.Index} {current.DisplayName} ({current.SourceSiteName ?? current.SourceSite})";
        CaptionUrlText.Text = !string.IsNullOrWhiteSpace(current.PictureUrl) ? current.PictureUrl : current.ThumbnailUrl;
        ErrorStatusText.Visibility = Visibility.Collapsed;
        HighResRing.IsActive = true;

        RenderMiniCarouselStrip();

        // Immediately display cached thumbnail first so the viewer never shows a black screen
        var previewBmp = await _downloadService.GetThumbnailBitmapAsync(current, ct);
        if (!ct.IsCancellationRequested && previewBmp is not null)
        {
            HighResImage.Source = previewBmp;
            if (previewBmp.PixelWidth > 0 && previewBmp.PixelHeight > 0)
            {
                CaptionTitleText.Text = $"{_currentIndex + 1} / {_items.Count} · #{current.Index} {current.DisplayName} ({current.SourceSiteName ?? current.SourceSite}) · {previewBmp.PixelWidth}×{previewBmp.PixelHeight}px";
            }
        }

        var highResBmp = await _downloadService.GetHighResLightboxBitmapAsync(current, ct);
        if (!ct.IsCancellationRequested)
        {
            if (highResBmp is not null)
            {
                HighResImage.Source = highResBmp;
                if (highResBmp.PixelWidth > 0 && highResBmp.PixelHeight > 0)
                {
                    CaptionTitleText.Text = $"{_currentIndex + 1} / {_items.Count} · #{current.Index} {current.DisplayName} ({current.SourceSiteName ?? current.SourceSite}) · {highResBmp.PixelWidth}×{highResBmp.PixelHeight}px";
                }
            }
            else if (HighResImage.Source is null)
            {
                ErrorStatusText.Text = "Unable to load full-resolution image from provider.";
                ErrorStatusText.Visibility = Visibility.Visible;
            }
            HighResRing.IsActive = false;
        }
    }

    private void RenderMiniCarouselStrip()
    {
        _stripCts?.Cancel();
        _stripCts?.Dispose();
        _stripCts = new CancellationTokenSource();
        var ct = _stripCts.Token;

        ThumbStripPanel.Children.Clear();
        if (_items.Count == 0) return;

        // Render sliding window of up to 37 items centered around active item for instant scrolling
        int halfWindow = 18;
        int start = Math.Max(0, _currentIndex - halfWindow);
        int end = Math.Min(_items.Count - 1, _currentIndex + halfWindow);

        for (int i = start; i <= end; i++)
        {
            int idx = i;
            bool isActive = idx == _currentIndex;
            var pic = _items[idx];

            var img = new Image
            {
                Width = 44,
                Height = 52,
                Stretch = Stretch.UniformToFill
            };

            var border = new Border
            {
                Width = 46,
                Height = 54,
                CornerRadius = new CornerRadius(5),
                BorderThickness = new Thickness(isActive ? 2 : 1),
                BorderBrush = new SolidColorBrush(isActive
                    ? Color.FromArgb(255, 139, 92, 246)
                    : Color.FromArgb(255, 38, 44, 66)),
                Background = new SolidColorBrush(Color.FromArgb(255, 10, 12, 18)),
                Child = img
            };

            var btn = new Button
            {
                Padding = new Thickness(0),
                BorderThickness = new Thickness(0),
                Background = new SolidColorBrush(Colors.Transparent),
                Tag = idx,
                Content = border
            };
            btn.Click += ThumbStripButton_Click;
            ThumbStripPanel.Children.Add(btn);

            _ = LoadCarouselThumbAsync(img, pic, ct);
        }

        // Scroll active thumbnail near center
        int relativePos = _currentIndex - start;
        double targetOffset = Math.Max(0, (relativePos * 52.0) - 340.0);
        ThumbStripScroller.ChangeView(targetOffset, null, null, true);
    }

    private async Task LoadCarouselThumbAsync(Image target, PicResult pic, CancellationToken ct)
    {
        var bmp = await _downloadService.GetThumbnailBitmapAsync(pic, ct);
        if (bmp is null && !string.IsNullOrWhiteSpace(pic.PictureUrl))
        {
            bmp = await _downloadService.GetRemoteImageBitmapAsync(pic.PictureUrl, null, $"thumb-fallback-{pic.Index}", ct);
        }
        if (bmp is not null && !ct.IsCancellationRequested)
        {
            target.Source = bmp;
        }
    }

    private async void ThumbStripButton_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is int idx && idx >= 0 && idx < _items.Count)
        {
            _currentIndex = idx;
            await LoadCurrentHighResAsync();
        }
    }

    private async void Previous_Click(object sender, RoutedEventArgs e)
    {
        await LoadRelativeAsync(-1);
    }

    private async void Next_Click(object sender, RoutedEventArgs e)
    {
        await LoadRelativeAsync(1);
    }

    private void CopyUrl_Click(object sender, RoutedEventArgs e)
    {
        if (_items.Count == 0) return;
        _clipboardService.CopySingleText(_items[_currentIndex].PictureUrl);
    }

    private async void UserControl_KeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Left)
        {
            e.Handled = true;
            await LoadRelativeAsync(-1);
        }
        else if (e.Key == VirtualKey.Right)
        {
            e.Handled = true;
            await LoadRelativeAsync(1);
        }
    }

    private async Task LoadRelativeAsync(int delta)
    {
        if (_items.Count == 0) return;
        _currentIndex = (_currentIndex + delta + _items.Count) % _items.Count;
        await LoadCurrentHighResAsync();
    }
}
