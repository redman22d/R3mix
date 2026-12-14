using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.UI.Xaml.Media.Imaging;
using RemixR3.App.Models;
using Windows.Storage.Streams;

namespace RemixR3.App.Services;

public sealed class ImageDownloadService
{
    private readonly HttpClient _http;
    private readonly BackendApiClient _apiClient;
    private readonly ImageCacheService _cacheService;
    private readonly SettingsService _settings;
    private readonly LoggingService _logger;
    private readonly SemaphoreSlim _downloadSemaphore = new(16, 16);

    public ImageDownloadService(
        HttpClient http,
        BackendApiClient apiClient,
        ImageCacheService cacheService,
        SettingsService settings,
        LoggingService logger)
    {
        _http = http;
        _apiClient = apiClient;
        _cacheService = cacheService;
        _settings = settings;
        _logger = logger;
    }

    public Task<BitmapImage?> GetThumbnailBitmapAsync(PicResult pic, CancellationToken ct = default)
    {
        var rawThumb = !string.IsNullOrWhiteSpace(pic.ThumbnailUrl) ? pic.ThumbnailUrl : pic.PictureUrl;
        return GetRemoteImageBitmapAsync(
            rawThumb,
            cachedPath => pic.LocalCachedThumbnailPath = cachedPath,
            $"#{pic.Index}",
            ct);
    }

    public async Task<BitmapImage?> GetRemoteImageBitmapAsync(
        string? rawUrl,
        Action<string>? onCachedPathResolved = null,
        string logLabel = "image",
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawUrl)) return null;

        var quality = _settings.Current.ThumbQuality;
        var decodeWidth = quality == "460" ? 460 : 300;
        var normalizedUrl = ImageCacheService.NormalizeThumbnailUrl(rawUrl, quality);

        try
        {
            if (_cacheService.TryGetCachedThumbnail(normalizedUrl, quality, out var cachedFilePath))
            {
                onCachedPathResolved?.Invoke(cachedFilePath);
                var bmp = new BitmapImage
                {
                    DecodePixelWidth = decodeWidth,
                    DecodePixelType = DecodePixelType.Logical,
                    UriSource = new Uri(cachedFilePath)
                };
                return bmp;
            }

            await _downloadSemaphore.WaitAsync(ct);
            try
            {
                var proxyUrl = _apiClient.GetProxyImageUrl(normalizedUrl);
                using var response = await _http.GetAsync(proxyUrl, ct);
                if (!response.IsSuccessStatusCode)
                {
                    return null;
                }

                var bytes = await response.Content.ReadAsByteArrayAsync(ct);
                if (bytes.Length == 0) return null;

                var savedPath = await _cacheService.SaveThumbnailBytesAsync(normalizedUrl, quality, bytes);
                onCachedPathResolved?.Invoke(savedPath);

                var bitmap = new BitmapImage
                {
                    DecodePixelWidth = decodeWidth,
                    DecodePixelType = DecodePixelType.Logical,
                    UriSource = new Uri(savedPath)
                };
                return bitmap;
            }
            finally
            {
                _downloadSemaphore.Release();
            }
        }
        catch (OperationCanceledException)
        {
            return null;
        }
        catch (Exception ex)
        {
            _logger.LogWarning($"Thumbnail download failed for {logLabel}: {ex.Message}");
            return null;
        }
    }

    public async Task<BitmapImage?> GetHighResLightboxBitmapAsync(PicResult pic, CancellationToken ct = default)
    {
        var candidateUrls = new List<string>();
        if (!string.IsNullOrWhiteSpace(pic.PictureUrl))
        {
            candidateUrls.Add(pic.PictureUrl.Trim());
        }
        if (!string.IsNullOrWhiteSpace(pic.ThumbnailUrl) &&
            !string.Equals(pic.ThumbnailUrl.Trim(), pic.PictureUrl?.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            candidateUrls.Add(pic.ThumbnailUrl.Trim());
        }

        foreach (var candidateUrl in candidateUrls)
        {
            try
            {
                var proxyUrl = _apiClient.GetProxyImageUrl(candidateUrl);
                using var response = await _http.GetAsync(proxyUrl, ct);
                if (!response.IsSuccessStatusCode) continue;

                var bytes = await response.Content.ReadAsByteArrayAsync(ct);
                if (bytes.Length == 0) continue;

                var memStream = new InMemoryRandomAccessStream();
                var writerStream = memStream.AsStreamForWrite();
                await writerStream.WriteAsync(bytes, 0, bytes.Length, ct);
                await writerStream.FlushAsync(ct);
                memStream.Seek(0);

                var bitmap = new BitmapImage();
                await bitmap.SetSourceAsync(memStream);
                return bitmap;
            }
            catch (OperationCanceledException)
            {
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogWarning($"High-res lightbox fetch failed for #{pic.Index} ({candidateUrl}): {ex.Message}");
            }
        }

        return await GetThumbnailBitmapAsync(pic, ct);
    }

    public async Task<(int SavedCount, int SkippedCount, int FailedCount, long TotalBytes)> DownloadBatchToFolderAsync(
        IReadOnlyList<PicResult> items,
        string destinationFolder,
        bool overwriteExisting,
        IProgress<(int Completed, int Total, string CurrentFile)>? progress = null,
        CancellationToken ct = default)
    {
        Directory.CreateDirectory(destinationFolder);

        int saved = 0;
        int skipped = 0;
        int failed = 0;
        long totalBytes = 0;
        int completed = 0;

        using var batchLimiter = new SemaphoreSlim(6, 6);
        var tasks = new List<Task>();

        for (int i = 0; i < items.Count; i++)
        {
            var pic = items[i];
            var seqIndex = pic.Index > 0 ? pic.Index : i + 1;

            tasks.Add(Task.Run(async () =>
            {
                await batchLimiter.WaitAsync(ct);
                try
                {
                    var ext = string.IsNullOrWhiteSpace(pic.ImageType) ? "jpg" : pic.ImageType.ToLowerInvariant();
                    var safeName = SanitizeFileName(pic.DisplayName);
                    var fileName = $"{seqIndex:D4}_{safeName}.{ext}";
                    var fullPath = Path.Combine(destinationFolder, fileName);

                    if (!overwriteExisting && File.Exists(fullPath) && new FileInfo(fullPath).Length > 0)
                    {
                        Interlocked.Increment(ref skipped);
                        return;
                    }

                    var targetUrl = !string.IsNullOrWhiteSpace(pic.PictureUrl) ? pic.PictureUrl : pic.ThumbnailUrl;
                    var proxyUrl = _apiClient.GetProxyImageUrl(targetUrl);

                    using var res = await _http.GetAsync(proxyUrl, ct);
                    if (!res.IsSuccessStatusCode)
                    {
                        Interlocked.Increment(ref failed);
                        return;
                    }

                    var bytes = await res.Content.ReadAsByteArrayAsync(ct);
                    await File.WriteAllBytesAsync(fullPath, bytes, ct);

                    Interlocked.Increment(ref saved);
                    Interlocked.Add(ref totalBytes, bytes.Length);
                }
                catch
                {
                    Interlocked.Increment(ref failed);
                }
                finally
                {
                    var done = Interlocked.Increment(ref completed);
                    progress?.Report((done, items.Count, pic.DisplayName));
                    batchLimiter.Release();
                }
            }, ct));
        }

        await Task.WhenAll(tasks);
        return (saved, skipped, failed, totalBytes);
    }

    private static string SanitizeFileName(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "photo";
        var invalid = Path.GetInvalidFileNameChars();
        var chars = raw.Trim().ToCharArray();
        for (int i = 0; i < chars.Length; i++)
        {
            if (Array.IndexOf(invalid, chars[i]) >= 0)
            {
                chars[i] = '_';
            }
        }
        var cleaned = new string(chars);
        return cleaned.Length > 100 ? cleaned[..100] : cleaned;
    }
}
