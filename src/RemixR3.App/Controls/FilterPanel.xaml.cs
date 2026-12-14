using System;
using System.ComponentModel;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using RemixR3.App.ViewModels;

namespace RemixR3.App.Controls;

public sealed partial class FilterPanel : UserControl
{
    public ImageGridViewModel ViewModel { get; }
    private bool _isSyncingCombos;

    public FilterPanel()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<ImageGridViewModel>();
        Loaded += FilterPanel_Loaded;
        Unloaded += FilterPanel_Unloaded;
    }

    private void FilterPanel_Loaded(object sender, RoutedEventArgs e)
    {
        ViewModel.PropertyChanged += ViewModel_PropertyChanged;
        SyncFitAndPageSizeCombos();
    }

    private void FilterPanel_Unloaded(object sender, RoutedEventArgs e)
    {
        ViewModel.PropertyChanged -= ViewModel_PropertyChanged;
    }

    private void ViewModel_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName is nameof(ImageGridViewModel.ImageFitMode)
            or nameof(ImageGridViewModel.PageSize)
            or nameof(ImageGridViewModel.ImageColumns))
        {
            SyncFitAndPageSizeCombos();
        }
    }

    private void SyncFitAndPageSizeCombos()
    {
        _isSyncingCombos = true;
        try
        {
            foreach (var obj in ImageFitCombo.Items)
            {
                if (obj is ComboBoxItem item &&
                    item.Tag is string tag &&
                    string.Equals(tag, ViewModel.ImageFitMode, StringComparison.OrdinalIgnoreCase))
                {
                    ImageFitCombo.SelectedItem = item;
                    break;
                }
            }
            foreach (var obj in PageSizeCombo.Items)
            {
                if (obj is ComboBoxItem item &&
                    item.Tag is string tag &&
                    int.TryParse(tag, out int size) &&
                    size == ViewModel.PageSize)
                {
                    PageSizeCombo.SelectedItem = item;
                    break;
                }
            }
            foreach (var obj in ImageColumnsCombo.Items)
            {
                if (obj is ComboBoxItem item &&
                    item.Tag is string tag &&
                    int.TryParse(tag, out int cols) &&
                    cols == ViewModel.ImageColumns)
                {
                    ImageColumnsCombo.SelectedItem = item;
                    break;
                }
            }
        }
        finally
        {
            _isSyncingCombos = false;
        }
    }

    private void SourceFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
        if (SourceFilterCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.SourceFilter = tag;
        }
    }

    private void OrientationCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
        if (OrientationCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.OrientationFilter = tag;
        }
    }

    private void ImageTypeCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
        if (ImageTypeCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.ImageTypeFilter = tag;
        }
    }

    private void SortOptionCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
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
            ViewModel.ImageFitMode = tag;
        }
    }

    private void ImageColumnsCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (ImageColumnsCombo.SelectedItem is ComboBoxItem item &&
            item.Tag is string tag &&
            int.TryParse(tag, out int cols))
        {
            ViewModel.ImageColumns = cols;
        }
    }

    private void TilePresetCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (TilePresetCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.ImageColumns = 0;
            ViewModel.ApplyGridPresetCommand.Execute(tag);
        }
    }

    private void PageSizeCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (PageSizeCombo.SelectedItem is ComboBoxItem item &&
            item.Tag is string tag &&
            int.TryParse(tag, out int pageSize))
        {
            ViewModel.PageSize = pageSize;
        }
    }

    private void SelectTop25_Click(object sender, RoutedEventArgs e)
    {
        ViewModel.SelectTopNCommand.Execute(25);
    }

    private void SelectTop100_Click(object sender, RoutedEventArgs e)
    {
        ViewModel.SelectTopNCommand.Execute(100);
    }
}
