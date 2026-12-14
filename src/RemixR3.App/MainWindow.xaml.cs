using System;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using RemixR3.App.Controls;
using RemixR3.App.ViewModels;
using RemixR3.App.Views;
using Windows.System;

namespace RemixR3.App;

public sealed partial class MainWindow : Window
{
    public MainViewModel ViewModel { get; }
    private bool _isFocusMode;
    private bool _prevSearchHeader = true;
    private bool _prevSearchFilters = true;
    private bool _prevGalleryHeader = true;

    public MainWindow()
    {
        InitializeComponent();

        // Single unified Windows 11 Mica titlebar eliminating stacked OS + app headers
        ExtendsContentIntoTitleBar = true;
        SetTitleBar(AppTitleBarDragArea);
        try
        {
            SystemBackdrop = new Microsoft.UI.Xaml.Media.MicaBackdrop();
        }
        catch
        {
            // Fallback gracefully on systems without Mica DWM support
        }

        ViewModel = App.Services.GetRequiredService<MainViewModel>();
        ViewModel.NavigationRequested += NavigateToSection;
        Closed += MainWindow_Closed;

        NavigateToSection("SearchPage");
    }

    private async void MainWindow_Closed(object sender, WindowEventArgs args)
    {
        ViewModel.NavigationRequested -= NavigateToSection;
        await ViewModel.ShutdownBackendAsync();
    }

    public void NavigateToSection(string tag)
    {
        foreach (var itemObj in RootNavView.MenuItems)
        {
            if (itemObj is NavigationViewItem navItem && string.Equals(navItem.Tag as string, tag, StringComparison.Ordinal))
            {
                RootNavView.SelectedItem = navItem;
                NavigateFrameByTag(tag);
                return;
            }
        }
        foreach (var itemObj in RootNavView.FooterMenuItems)
        {
            if (itemObj is NavigationViewItem navItem && string.Equals(navItem.Tag as string, tag, StringComparison.Ordinal))
            {
                RootNavView.SelectedItem = navItem;
                NavigateFrameByTag(tag);
                return;
            }
        }
        NavigateFrameByTag(tag);
    }

    private void NavigateFrameByTag(string tag)
    {
        switch (tag)
        {
            case "SearchPage":
                ContentFrame.Navigate(typeof(SearchPage));
                UpdateTopModeButtons("SearchPage");
                break;
            case "GalleryExplorerPage":
                ContentFrame.Navigate(typeof(GalleryExplorerPage));
                UpdateTopModeButtons("GalleryExplorerPage");
                break;
            case "SettingsPage":
                ContentFrame.Navigate(typeof(SettingsPage));
                UpdateTopModeButtons("SettingsPage");
                break;
            case "AboutPage":
                ContentFrame.Navigate(typeof(AboutPage));
                UpdateTopModeButtons("AboutPage");
                break;
        }
    }

    private void UpdateTopModeButtons(string activeTag)
    {
        Application.Current.Resources.TryGetValue("RemixPrimaryAccentButtonStyle", out var violetStyleObj);
        Application.Current.Resources.TryGetValue("RemixTitleBarModeButtonStyle", out var idleStyleObj);
        var activeStyle = violetStyleObj as Style;
        var idleStyle = idleStyleObj as Style;

        if (activeStyle is not null && idleStyle is not null)
        {
            ModeDirectButton.Style = activeTag == "SearchPage" ? activeStyle : idleStyle;
            ModeGalleriesButton.Style = activeTag == "GalleryExplorerPage" ? activeStyle : idleStyle;
            OpenSettingsButton.Style = activeTag == "SettingsPage" ? activeStyle : idleStyle;
        }
    }

    private void RootNavView_SelectionChanged(NavigationView sender, NavigationViewSelectionChangedEventArgs args)
    {
        if (args.SelectedItemContainer is NavigationViewItem item && item.Tag is string tag)
        {
            NavigateFrameByTag(tag);
        }
    }

    private void ModeDirectButton_Click(object sender, RoutedEventArgs e)
    {
        NavigateToSection("SearchPage");
    }

    private void ModeGalleriesButton_Click(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(ViewModel.GalleryVm.GalleryQuery) && !string.IsNullOrWhiteSpace(ViewModel.SearchVm.Query))
        {
            ViewModel.GalleryVm.GalleryQuery = ViewModel.SearchVm.Query;
        }
        NavigateToSection("GalleryExplorerPage");
    }

    private void OpenSettingsButton_Click(object sender, RoutedEventArgs e)
    {
        NavigateToSection("SettingsPage");
    }

    private void FocusModeToggleButton_Click(object sender, RoutedEventArgs e)
    {
        ToggleFocusMode();
    }

    private void ToggleFocusMode()
    {
        Application.Current.Resources.TryGetValue("RemixPrimaryAccentButtonStyle", out var violetStyleObj);
        Application.Current.Resources.TryGetValue("RemixTitleBarModeButtonStyle", out var idleStyleObj);
        var activeStyle = violetStyleObj as Style;
        var idleStyle = idleStyleObj as Style;

        if (!_isFocusMode)
        {
            _prevSearchHeader = ViewModel.SearchVm.IsHeaderExpanded;
            _prevSearchFilters = ViewModel.SearchVm.IsFiltersExpanded;
            _prevGalleryHeader = ViewModel.GalleryVm.IsHeaderExpanded;

            RootNavView.IsPaneVisible = false;
            ViewModel.SearchVm.IsHeaderExpanded = false;
            ViewModel.SearchVm.IsFiltersExpanded = false;
            ViewModel.GalleryVm.IsHeaderExpanded = false;

            _isFocusMode = true;
            FocusModeToggleButton.Content = "Standard Workspace";
            if (activeStyle is not null) FocusModeToggleButton.Style = activeStyle;
            ViewModel.StatusMessage = "Focus Mode active — sidebars and drawers hidden.";
        }
        else
        {
            RootNavView.IsPaneVisible = true;
            bool anyRestored = _prevSearchHeader || _prevSearchFilters || _prevGalleryHeader;
            ViewModel.SearchVm.IsHeaderExpanded = anyRestored ? _prevSearchHeader : true;
            ViewModel.SearchVm.IsFiltersExpanded = anyRestored ? _prevSearchFilters : true;
            ViewModel.GalleryVm.IsHeaderExpanded = anyRestored ? _prevGalleryHeader : true;

            _isFocusMode = false;
            FocusModeToggleButton.Content = "Focus Mode";
            if (idleStyle is not null) FocusModeToggleButton.Style = idleStyle;
            ViewModel.StatusMessage = "Standard Workspace restored.";
        }
    }

    private async void RootGrid_KeyDown(object sender, KeyRoutedEventArgs e)
    {
        var ctrlState = Microsoft.UI.Input.InputKeyboardSource.GetKeyStateForCurrentThread(VirtualKey.Control);
        bool isCtrlDown = (ctrlState & Windows.UI.Core.CoreVirtualKeyStates.Down) == Windows.UI.Core.CoreVirtualKeyStates.Down;

        if (e.Key == VirtualKey.F4)
        {
            e.Handled = true;
            ToggleFocusMode();
        }
        else if (isCtrlDown && e.Key == VirtualKey.E)
        {
            e.Handled = true;
            await ViewModel.SearchVm.ExportCsvCommand.ExecuteAsync(null);
        }
        else if (isCtrlDown && e.Key == VirtualKey.D)
        {
            e.Handled = true;
            await ViewModel.SearchVm.DownloadSelectedToFolderCommand.ExecuteAsync(null);
        }
        else if (isCtrlDown && e.Key == VirtualKey.A)
        {
            e.Handled = true;
            ViewModel.GridVm.SelectAllFilteredCommand.Execute(null);
        }
    }

    private async void OpenBatchRenameDialog_Click(object sender, RoutedEventArgs e)
    {
        var patternBox = new TextBox
        {
            Header = "Filename Pattern ({title}, {index}, {site}, {orientation}, {ext})",
            Text = ViewModel.GridVm.RenamePattern
        };
        var prefixBox = new TextBox { Header = "Prefix", Text = ViewModel.GridVm.RenamePrefix };
        var suffixBox = new TextBox { Header = "Suffix", Text = ViewModel.GridVm.RenameSuffix };
        var stripIdsCheck = new CheckBox
        {
            Content = "Remove trailing numeric IDs from scraped titles",
            IsChecked = ViewModel.GridVm.RemoveNumericIds
        };

        var panel = new StackPanel { Spacing = 10, MinWidth = 420 };
        panel.Children.Add(patternBox);
        panel.Children.Add(prefixBox);
        panel.Children.Add(suffixBox);
        panel.Children.Add(stripIdsCheck);

        var dialog = new ContentDialog
        {
            XamlRoot = Content.XamlRoot,
            Title = "Batch Rename Selected Photos",
            Content = panel,
            PrimaryButtonText = "Apply Batch Rename",
            CloseButtonText = "Cancel",
            DefaultButton = ContentDialogButton.Primary
        };

        if (await dialog.ShowAsync() == ContentDialogResult.Primary)
        {
            ViewModel.GridVm.RenamePattern = patternBox.Text;
            ViewModel.GridVm.RenamePrefix = prefixBox.Text;
            ViewModel.GridVm.RenameSuffix = suffixBox.Text;
            ViewModel.GridVm.RemoveNumericIds = stripIdsCheck.IsChecked ?? true;
            ViewModel.GridVm.ApplyBatchRenameCommand.Execute(null);
        }
    }

    private async void OpenBulkTagDialog_Click(object sender, RoutedEventArgs e)
    {
        var tagBox = new TextBox
        {
            Header = "Tags to add (comma-separated)",
            PlaceholderText = "glamour, portrait, hd, studio"
        };

        var dialog = new ContentDialog
        {
            XamlRoot = Content.XamlRoot,
            Title = "Bulk Tag Selected Photos",
            Content = tagBox,
            PrimaryButtonText = "Assign Tags",
            CloseButtonText = "Cancel",
            DefaultButton = ContentDialogButton.Primary
        };

        if (await dialog.ShowAsync() == ContentDialogResult.Primary && !string.IsNullOrWhiteSpace(tagBox.Text))
        {
            ViewModel.GridVm.ApplyBulkTags(tagBox.Text);
        }
    }

    private async void OpenCompareDialog_Click(object sender, RoutedEventArgs e)
    {
        var compareControl = new ComparePanel(ViewModel.GridVm);
        var dialog = new ContentDialog
        {
            XamlRoot = Content.XamlRoot,
            Title = "Side-by-Side Photo Comparison (Max 4)",
            Content = compareControl,
            CloseButtonText = "Close",
            DefaultButton = ContentDialogButton.Close
        };
        await dialog.ShowAsync();
    }

    private async void OpenImportCdnDialog_Click(object sender, RoutedEventArgs e)
    {
        var urlBox = new TextBox
        {
            Header = "Paste direct image URLs (one per line)",
            AcceptsReturn = true,
            TextWrapping = TextWrapping.Wrap,
            Height = 200,
            MinWidth = 460,
            PlaceholderText = "https://cdni.pornpics.com/1280/...\nhttps://media.babesource.com/..."
        };

        var dialog = new ContentDialog
        {
            XamlRoot = Content.XamlRoot,
            Title = "Import Direct CDN Image URLs",
            Content = urlBox,
            PrimaryButtonText = "Import & Deduplicate",
            CloseButtonText = "Cancel",
            DefaultButton = ContentDialogButton.Primary
        };

        if (await dialog.ShowAsync() == ContentDialogResult.Primary && !string.IsNullOrWhiteSpace(urlBox.Text))
        {
            ViewModel.SearchVm.ImportDirectCdnUrls(urlBox.Text);
        }
    }
}
