using System.Threading.Tasks;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using RemixR3.App.Services;

namespace RemixR3.App.ViewModels;

public partial class MainViewModel : ObservableObject
{
    private readonly BackendProcessService _backendProcess;
    private readonly LoggingService _logger;

    public SearchViewModel SearchVm { get; }
    public GalleryExplorerViewModel GalleryVm { get; }
    public ImageGridViewModel GridVm { get; }
    public SettingsViewModel SettingsVm { get; }

    [ObservableProperty]
    private bool _isBackendReady;

    [ObservableProperty]
    private bool _isBackendAlertOpen;

    [ObservableProperty]
    private string _backendErrorMessage = string.Empty;

    [ObservableProperty]
    private string _backendStatusBadge = "STARTING HELPER...";

    [ObservableProperty]
    private string _loopbackEndpointLabel = "127.0.0.1:--";

    [ObservableProperty]
    private string _statusMessage = "Initializing local scraper engine...";

    public MainViewModel(
        BackendProcessService backendProcess,
        LoggingService logger,
        SearchViewModel searchVm,
        GalleryExplorerViewModel galleryVm,
        ImageGridViewModel gridVm,
        SettingsViewModel settingsVm)
    {
        _backendProcess = backendProcess;
        _logger = logger;
        SearchVm = searchVm;
        GalleryVm = galleryVm;
        GridVm = gridVm;
        SettingsVm = settingsVm;

        SearchVm.OpenGalleryExplorerRequested += () =>
        {
            if (string.IsNullOrWhiteSpace(GalleryVm.GalleryQuery) && !string.IsNullOrWhiteSpace(SearchVm.Query))
            {
                GalleryVm.GalleryQuery = SearchVm.Query;
            }
            RequestNavigation("GalleryExplorerPage");
        };

        GalleryVm.OpenDirectPhotosRequested += () =>
        {
            RequestNavigation("SearchPage");
        };
    }

    public async Task InitializeBackendAsync()
    {
        StatusMessage = "Starting bundled local Node helper on 127.0.0.1...";
        BackendStatusBadge = "STARTING...";
        IsBackendAlertOpen = false;

        var (success, error) = await _backendProcess.StartAsync();
        if (success)
        {
            IsBackendReady = true;
            LoopbackEndpointLabel = $"LOOPBACK 127.0.0.1:{_backendProcess.LoopbackPort}";
            BackendStatusBadge = "ENGINE ONLINE • 64 SOCKETS";
            StatusMessage = "Ready — Native WinUI 3 Engine connected over loopback.";
            await SearchVm.LoadPopularSearchesAsync();
        }
        else
        {
            IsBackendReady = false;
            IsBackendAlertOpen = true;
            BackendErrorMessage = error;
            BackendStatusBadge = "ENGINE OFFLINE";
            StatusMessage = "Local backend startup failed. Check logs.";
        }
    }

    public event System.Action<string>? NavigationRequested;

    public void RequestNavigation(string pageTag)
    {
        NavigationRequested?.Invoke(pageTag);
    }

    [RelayCommand]
    private void NavigateToPage(string pageTag)
    {
        RequestNavigation(pageTag);
    }

    [RelayCommand]
    private async Task RetryBackendAsync()
    {
        await InitializeBackendAsync();
    }

    [RelayCommand]
    private void OpenLogFolder()
    {
        _logger.OpenLogsFolderInExplorer();
    }

    public async Task ShutdownBackendAsync()
    {
        await _backendProcess.StopAsync();
    }
}
