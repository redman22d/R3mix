using System;
using System.Net.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using RemixR3.App.Services;
using RemixR3.App.ViewModels;

namespace RemixR3.App;

public partial class App : Application
{
    private Window? _window;

    public static IServiceProvider Services { get; private set; } = null!;
    public static Window? CurrentMainWindow { get; private set; }

    public App()
    {
        InitializeComponent();
        Services = ConfigureServices();

        UnhandledException += OnUnhandledException;
    }

    private static IServiceProvider ConfigureServices()
    {
        var services = new ServiceCollection();

        // Core Services
        services.AddSingleton<LoggingService>();
        services.AddSingleton<SettingsService>();
        services.AddSingleton<BackendProcessService>();
        services.AddSingleton<HttpClient>(_ => new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(45)
        });
        services.AddSingleton<BackendApiClient>();
        services.AddSingleton<ImageCacheService>();
        services.AddSingleton<ImageDownloadService>();
        services.AddSingleton<ClipboardService>();
        services.AddSingleton<ExportService>();

        // ViewModels
        services.AddSingleton<ImageGridViewModel>();
        services.AddSingleton<SearchViewModel>();
        services.AddSingleton<GalleryExplorerViewModel>();
        services.AddSingleton<SettingsViewModel>();
        services.AddSingleton<MainViewModel>();

        return services.BuildServiceProvider();
    }

    protected override async void OnLaunched(LaunchActivatedEventArgs args)
    {
        var logger = Services.GetRequiredService<LoggingService>();
        var settings = Services.GetRequiredService<SettingsService>();
        await settings.LoadAsync();

        logger.LogInfo("Launching Remix R3 Native WinUI 3 Application...");

        _window = new MainWindow();
        CurrentMainWindow = _window;
        _window.Activate();

        var mainVm = Services.GetRequiredService<MainViewModel>();
        await mainVm.InitializeBackendAsync();
    }

    private void OnUnhandledException(object sender, Microsoft.UI.Xaml.UnhandledExceptionEventArgs e)
    {
        try
        {
            var logger = Services.GetRequiredService<LoggingService>();
            logger.LogError("Unhandled UI Exception", e.Exception);
        }
        catch
        {
            // Prevent recursive crash during logging
        }
    }
}
