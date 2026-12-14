using System;
using System.ComponentModel;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using RemixR3.App.ViewModels;

namespace RemixR3.App.Views;

public sealed partial class SearchPage : Page
{
    public SearchViewModel ViewModel { get; }

    public SearchPage()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<SearchViewModel>();
        Loaded += SearchPage_Loaded;
        Unloaded += SearchPage_Unloaded;
        ResultsGridView.Loaded += (_, _) => ApplyGridTileDimensions();
        ResultsGridView.SizeChanged += (_, _) => ApplyGridTileDimensions();
    }

    private void SearchPage_Loaded(object sender, RoutedEventArgs e)
    {
        ViewModel.GridVm.PropertyChanged += GridVm_PropertyChanged;
        ApplyGridTileDimensions();
    }

    private void SearchPage_Unloaded(object sender, RoutedEventArgs e)
    {
        ViewModel.GridVm.PropertyChanged -= GridVm_PropertyChanged;
    }

    private void GridVm_PropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName is nameof(ImageGridViewModel.GridTileWidth)
            or nameof(ImageGridViewModel.GridTileHeight)
            or nameof(ImageGridViewModel.ImageColumns)
            or nameof(ImageGridViewModel.GridCleanMode)
            or nameof(ImageGridViewModel.ShowTileTitles))
        {
            ApplyGridTileDimensions();
        }
        else if (e.PropertyName == nameof(ImageGridViewModel.CurrentPage))
        {
            ScrollMainViewportToTop();
        }
    }

    private void ScrollMainViewportToTop()
    {
        var scrollViewer = FindVisualChild<ScrollViewer>(ResultsGridView);
        scrollViewer?.ChangeView(null, 0, null, false);
    }

    private static T? FindVisualChild<T>(DependencyObject parent) where T : DependencyObject
    {
        int count = VisualTreeHelper.GetChildrenCount(parent);
        for (int i = 0; i < count; i++)
        {
            var child = VisualTreeHelper.GetChild(parent, i);
            if (child is T typed) return typed;
            var nested = FindVisualChild<T>(child);
            if (nested is not null) return nested;
        }
        return null;
    }

    private void ApplyGridTileDimensions()
    {
        if (ResultsGridView?.ItemsPanelRoot is not ItemsWrapGrid wrapGrid) return;

        int cols = ViewModel.GridVm.ImageColumns;
        bool showFooter = !ViewModel.GridVm.GridCleanMode && ViewModel.GridVm.ShowTileTitles;
        double footerReserve = showFooter ? 26.0 : 0.0;
        double availableWidth = ResultsGridView.ActualWidth > 140
            ? ResultsGridView.ActualWidth - 26
            : 1120;

        int desiredTileWidth = Math.Clamp(ViewModel.GridVm.GridTileWidth, 110, 420);
        int effectiveCols = cols > 0
            ? cols
            : Math.Max(2, (int)Math.Floor(availableWidth / (desiredTileWidth + 6.0)));

        double targetWidth = Math.Max(84, Math.Floor((availableWidth - (effectiveCols * 6)) / effectiveCols));
        // Standard 3:4 image box + compact footer identical to Gallery Mode
        double targetHeight = Math.Round((targetWidth * 4.0) / 3.0) + footerReserve;

        if (wrapGrid.MaximumRowsOrColumns != effectiveCols)
        {
            wrapGrid.MaximumRowsOrColumns = effectiveCols;
        }
        if (Math.Abs(wrapGrid.ItemWidth - targetWidth) > 0.5)
        {
            wrapGrid.ItemWidth = targetWidth;
        }
        if (Math.Abs(wrapGrid.ItemHeight - targetHeight) > 0.5)
        {
            wrapGrid.ItemHeight = targetHeight;
        }
    }

    private async void QuerySearchBox_QuerySubmitted(AutoSuggestBox sender, AutoSuggestBoxQuerySubmittedEventArgs args)
    {
        ViewModel.Query = args.QueryText;
        await ViewModel.ExecuteSearchCommand.ExecuteAsync(null);
    }

    private void SearchModeCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
        if (SearchModeCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.SearchMode = tag;
        }
    }

    private void PriorityCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null) return;
        if (PriorityCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.SitePriority = tag;
        }
    }
}
