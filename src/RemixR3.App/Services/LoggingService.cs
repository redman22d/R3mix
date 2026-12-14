using System;
using System.Diagnostics;
using System.IO;
using System.Text;

namespace RemixR3.App.Services;

public sealed class LoggingService
{
    private readonly object _sync = new();
    private const long MaxLogFileBytes = 5 * 1024 * 1024; // 5 MB rotating threshold

    public string AppDataRoot { get; }
    public string LogsDirectory { get; }
    public string AppLogPath { get; }
    public string BackendLogPath { get; }

    public LoggingService()
    {
        AppDataRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "RemixR3");
        LogsDirectory = Path.Combine(AppDataRoot, "Logs");
        Directory.CreateDirectory(LogsDirectory);

        AppLogPath = Path.Combine(LogsDirectory, "app.log");
        BackendLogPath = Path.Combine(LogsDirectory, "backend.log");
    }

    public void LogInfo(string message) => WriteEntry(AppLogPath, "INFO", message);

    public void LogWarning(string message) => WriteEntry(AppLogPath, "WARN", message);

    public void LogError(string message, Exception? ex = null)
    {
        var full = ex is null ? message : $"{message} | {ex.GetType().Name}: {ex.Message}\n{ex.StackTrace}";
        WriteEntry(AppLogPath, "ERROR", full);
    }

    public void LogBackendOutput(string line, bool isError = false)
    {
        if (string.IsNullOrWhiteSpace(line)) return;
        WriteEntry(BackendLogPath, isError ? "STDERR" : "STDOUT", line);
    }

    public void OpenLogsFolderInExplorer()
    {
        try
        {
            Directory.CreateDirectory(LogsDirectory);
            Process.Start(new ProcessStartInfo
            {
                FileName = "explorer.exe",
                Arguments = $"\"{LogsDirectory}\"",
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            LogError("Failed to open Logs directory in Explorer", ex);
        }
    }

    private void WriteEntry(string filePath, string level, string message)
    {
        lock (_sync)
        {
            try
            {
                RotateIfNeeded(filePath);
                var line = $"[{DateTime.UtcNow:yyyy-MM-dd HH:mm:ss.fff}Z] [{level}] {message}{Environment.NewLine}";
                File.AppendAllText(filePath, line, Encoding.UTF8);
            }
            catch
            {
                // Ignore I/O contention during logging
            }
        }
    }

    private static void RotateIfNeeded(string filePath)
    {
        var info = new FileInfo(filePath);
        if (info.Exists && info.Length > MaxLogFileBytes)
        {
            var archivePath = filePath + ".1";
            if (File.Exists(archivePath))
            {
                File.Delete(archivePath);
            }
            File.Move(filePath, archivePath);
        }
    }
}
