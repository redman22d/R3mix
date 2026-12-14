using System;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using RemixR3.App.ViewModels;

namespace RemixR3.App.Views;

public sealed partial class SettingsPage : Page
{
    public SettingsViewModel ViewModel { get; }
    private bool _isSyncingCombos;

    public SettingsPage()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<SettingsViewModel>();
    }

    private async void Page_Loaded(object sender, RoutedEventArgs e)
    {
        SyncCombosFromViewModel();
        await ViewModel.RefreshStatsAsync();
    }

    private void SyncCombosFromViewModel()
    {
        _isSyncingCombos = true;
        try
        {
            SelectByTag(ImageFitSettingsCombo, ViewModel.ImageFitMode);
            SelectByTag(NsfwModeSettingsCombo, ViewModel.NsfwMode);
        }
        finally
        {
            _isSyncingCombos = false;
        }
    }

    private static void SelectByTag(ComboBox combo, string targetTag)
    {
        foreach (var obj in combo.Items)
        {
            if (obj is ComboBoxItem item &&
                item.Tag is string tag &&
                string.Equals(tag, targetTag, StringComparison.OrdinalIgnoreCase))
            {
                combo.SelectedItem = item;
                return;
            }
        }
    }

    private void ImageFitSettingsCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (ImageFitSettingsCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.ImageFitMode = tag;
        }
    }

    private void NsfwModeSettingsCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ViewModel is null || _isSyncingCombos) return;
        if (NsfwModeSettingsCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            ViewModel.NsfwMode = tag;
        }
    }
}
