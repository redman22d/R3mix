using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Threading;
using System.Threading.Tasks;

namespace RemixR3.App.Services;

public sealed class BackendProcessService : IDisposable
{
    private readonly LoggingService _logger;
    private readonly HttpClient _httpClient;
    private Process? _backendProcess;

    public int LoopbackPort { get; private set; }
    public string BaseUrl => $"http://127.0.0.1:{LoopbackPort}";
    public bool IsRunning => _backendProcess is { HasExited: false };

    public BackendProcessService(LoggingService logger, HttpClient httpClient)
    {
        _logger = logger;
        _httpClient = httpClient;
    }

    public async Task<(bool Success, string ErrorMessage)> StartAsync(CancellationToken ct = default)
    {
        try
        {
            if (IsRunning && await CheckHealthAsync(ct))
            {
                return (true, string.Empty);
            }

            await StopAsync();

            LoopbackPort = ReserveFreeLoopbackPort();
            var baseDir = AppContext.BaseDirectory;

            // Locate bundled node.exe and server.mjs in the installed application directory
            var bundledNodePath = Path.Combine(baseDir, "backend", "node.exe");
            var bundledServerScript = Path.Combine(baseDir, "backend", "server.mjs");

            // Fallback for developer debug build inside Visual Studio before Publish-Native.ps1 runs
            if (!File.Exists(bundledNodePath))
            {
                bundledNodePath = "node.exe";
            }
            if (!File.Exists(bundledServerScript))
            {
                var devCandidates = new[]
                {
                    Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "..", "backend", "server.mjs")),
                    Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "..", "server.ts"))
                };
                foreach (var candidate in devCandidates)
                {
                    if (File.Exists(candidate))
                    {
                        bundledServerScript = candidate;
                        break;
                    }
                }
            }

            var startInfo = new ProcessStartInfo
            {
                FileName = bundledNodePath,
                Arguments = $"\"{bundledServerScript}\"",
                WorkingDirectory = Path.GetDirectoryName(bundledServerScript) ?? baseDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };

            // Strictly bind backend to 127.0.0.1 loopback only in native mode
            // and store backend JSON/image cache inside writable %LOCALAPPDATA%\RemixR3\backend-cache
            var backendCacheDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "RemixR3",
                "backend-cache");
            Directory.CreateDirectory(backendCacheDir);

            startInfo.Environment["HOST"] = "127.0.0.1";
            startInfo.Environment["PORT"] = LoopbackPort.ToString();
            startInfo.Environment["NODE_ENV"] = "production";
            startInfo.Environment["NATIVE_BACKEND_ONLY"] = "1";
            startInfo.Environment["R4_CACHE_DIR"] = backendCacheDir;

            _logger.LogInfo($"Starting headless backend process: {startInfo.FileName} {startInfo.Arguments} on 127.0.0.1:{LoopbackPort}");

            _backendProcess = new Process { StartInfo = startInfo, EnableRaisingEvents = true };
            _backendProcess.OutputDataReceived += (_, e) =>
            {
                if (e.Data is not null) _logger.LogBackendOutput(e.Data, isError: false);
            };
            _backendProcess.ErrorDataReceived += (_, e) =>
            {
                if (e.Data is not null) _logger.LogBackendOutput(e.Data, isError: true);
            };

            if (!_backendProcess.Start())
            {
                return (false, "Failed to spawn backend/node.exe helper process.");
            }

            _backendProcess.BeginOutputReadLine();
            _backendProcess.BeginErrorReadLine();

            // Wait up to 12 seconds for GET /api/health to respond on 127.0.0.1
            var deadline = DateTime.UtcNow.AddSeconds(12);
            while (DateTime.UtcNow < deadline && !ct.IsCancellationRequested)
            {
                if (_backendProcess.HasExited)
                {
                    return (false, $"Backend helper exited prematurely with code {_backendProcess.ExitCode}. Check backend.log.");
                }

                if (await CheckHealthAsync(ct))
                {
                    _logger.LogInfo($"Backend helper healthy on {BaseUrl} (PID {_backendProcess.Id}).");
                    return (true, string.Empty);
                }

                await Task.Delay(250, ct);
            }

            return (false, $"Timed out waiting for loopback health check at {BaseUrl}/api/health.");
        }
        catch (Exception ex)
        {
            _logger.LogError("BackendProcessService.StartAsync failed", ex);
            return (false, $"Failed to start local scraper helper: {ex.Message}");
        }
    }

    public async Task<bool> CheckHealthAsync(CancellationToken ct = default)
    {
        if (LoopbackPort <= 0) return false;
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            cts.CancelAfter(TimeSpan.FromSeconds(2));
            using var res = await _httpClient.GetAsync($"{BaseUrl}/api/health", cts.Token);
            return res.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    public async Task StopAsync()
    {
        if (_backendProcess is null) return;
        try
        {
            if (!_backendProcess.HasExited)
            {
                _logger.LogInfo($"Stopping backend helper process (PID {_backendProcess.Id})...");
                _backendProcess.Kill(entireProcessTree: true);
                await _backendProcess.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(3));
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning($"Exception while stopping backend process: {ex.Message}");
        }
        finally
        {
            _backendProcess.Dispose();
            _backendProcess = null;
        }
    }

    private static int ReserveFreeLoopbackPort()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    public void Dispose()
    {
        try
        {
            if (_backendProcess is { HasExited: false })
            {
                _backendProcess.Kill(entireProcessTree: true);
            }
            _backendProcess?.Dispose();
        }
        catch
        {
            // Ignore shutdown errors
        }
    }
}
