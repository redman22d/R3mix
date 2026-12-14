using System;
using System.ComponentModel;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using RemixR3.App.ViewModels;
using Windows.System;

namespace RemixR3.App.Views;

public sealed partial class GalleryExplorerPage : Page
{
    public GalleryExplorerViewModel ViewModel { get; }
    private bool _isSyncingCombos;

    public GalleryExplorerPage()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<GalleryExplorerViewModel>();
        Loaded += GalleryExplorerPage_Loaded;
        Unloaded += GalleryExplorerPage_Unloaded;
        GalleryGridView.Loaded += (_, _) => ApplyGalleryGridDimensions();
        GalleryGridView.SizeChanged += (_, _) => ApplyGalleryGridDimensions();
    }

    private void GalleryExplorerPage_Loaded(object sender, RoutedEventArgs e)
    {
        ViewModel.PropertyChanged += GalleryVm_PropertyChanged;
        ViewModel.GridVm.PropertyChanged += GridVm_PropertyChanged;
        SyncFitCombo();
        SyncColumnsCombo();
        ApplyGalleryGridDimensions();
    }

    private void GalleryExplorerPage_Unloaded(object sender, RoutedEventArgs e)
    {
        ViewModel.PropertyChanged -= GalleryVm_PropertyChanged;
        ViewModel.GridVm.PropertyChanged -= GridVm_PropertyChanged;
    }

    private void GalleryVm_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName == nameof(GalleryExplorerViewModel.GalleryColumns))
        {
            SyncColumnsCombo();
            ApplyGalleryGridDimensions();
        }
    }

    private void GridVm_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName == nameof(ImageGridViewModel.ImageFitMode))
        {
            SyncFitCombo();
        }
        else if (e.PropertyName is nameof(ImageGridViewModel.GridCleanMode)
                 or nameof(ImageGridViewModel.ShowTileTitles))
        {
            ApplyGalleryGridDimensions();
        }
    }

    private void ApplyGalleryGridDimensions()
    {
        if (GalleryGridView?.ItemsPanelRoot is not ItemsWrapGrid wrapGrid) return;

        int cols = ViewModel.GalleryColumns;
        double availableWidth = GalleryGridView.ActualWidth > 140
            ? GalleryGridView.ActualWidth - 26
            : 1120;

        int effectiveCols = cols > 0
            ? cols
            : Math.Max(2, (int)Math.Floor(availableWidth / 186.0));

        // Subtract 6px per column to account for the 2px GridViewItem margin on each side + safety buffer
        double targetWidth = Math.Max(84, Math.Floor((availableWidth - (effectiveCols * 6)) / effectiveCols));

        if (wrapGrid.MaximumRowsOrColumns != effectiveCols)
        {
            wrapGrid.MaximumRowsOrColumns = effectiveCols;
        }

        bool showFooter = !ViewModel.GridVm.GridCleanMode && ViewModel.GridVm.ShowTileTitles;

        // Standard 3:4 cover frame + compact single-line title footer
        double targetHeight = Math.Round((targetWidth * 4.0) / 3.0)
                              + (showFooter ? 26.0 : 0.0);

        if (Math.Abs(wrapGrid.ItemWidth - targetWidth) > 0.5)
        {
            wrapGrid.ItemWidth = targetWidth;
        }
        if (Math.Abs(wrapGrid.ItemHeight - targetHeight) > 0.5)
        {
            wrapGrid.ItemHeight = targetHeight;
        }
    }

    private void SyncFitCombo()
    {
        if (ImageFitCombo is null || ViewModel is null) return;
        _isSyncingCombos = true;
        try
        {
            foreach (var obj in ImageFitCombo.Items)
            {
                if (obj is ComboBoxItem item &&
                    item.Tag is string tag &&
                    string.Equals(tag, ViewModel.GridVm.ImageFitMode, StringComparison.OrdinalIgnoreCase))
                {
                    ImageFitCombo.SelectedItem = item;
                    break;
                }
            }
        }
        finally
        {
            _isSyncingCombos = false;
        }
    }

    private void SyncColumnsCombo()
    {
        if (GalleryColumnsCombo is null || ViewModel is null) return;
        _isSyncingCombos = true;
        try
        {
            var targetTag = ViewModel.GalleryColumns.ToString();
            foreach (var obj in GalleryColumnsCombo.Items)
            {
                if (obj is ComboBoxItem item &&
                    item.Tag is string tag &&
                    string.Equals(tag, targetTag, StringComparison.OrdinalIgnoreCase))
                {
                    GalleryColumnsCombo.SelectedItem = item;
                    break;
                }
            }
        }
        finally
        {
            _isSyncingCombos = false;
        }
    }

    private async void GalleryQueryTextBox_KeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Enter)
        {
            e.Handled = true;
            await ViewModel.SearchGalleriesCommand.ExecuteAsync(null);
        }
    }

    private void SiteFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (SiteFilterCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.SiteFilter = tag;
        }
    }

    private void SortOptionCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (SortOptionCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.SortOption = tag;
        }
    }

    private void ImageFitCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (ImageFitCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.GridVm.ImageFitMode = tag;
        }
    }

    private void GalleryColumnsCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (GalleryColumnsCombo.SelectedItem is ComboBoxItem item &&
            item.Tag is string tag &&
            int.TryParse(tag, out int cols))
        {
            ViewModel.GalleryColumns = cols;
            ApplyGalleryGridDimensions();
        }
    }
}
