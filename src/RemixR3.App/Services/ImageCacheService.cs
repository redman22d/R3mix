using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;

namespace RemixR3.App.Services;

public sealed class ImageCacheService
{
    private readonly LoggingService _logger;
    public string ThumbnailsCacheDirectory { get; }

    public ImageCacheService(LoggingService logger)
    {
        _logger = logger;
        ThumbnailsCacheDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "RemixR3",
            "Cache",
            "Thumbnails");
        Directory.CreateDirectory(ThumbnailsCacheDirectory);
    }

    public string GetCachedThumbnailFilePath(string rawUrl, string qualityTier = "300")
    {
        var normalized = NormalizeThumbnailUrl(rawUrl, qualityTier);
        using var sha = SHA256.Create();
        var hashBytes = sha.ComputeHash(Encoding.UTF8.GetBytes(normalized));
        var hashHex = Convert.ToHexString(hashBytes).ToLowerInvariant()[..28];

        var ext = InferExtension(normalized);
        return Path.Combine(ThumbnailsCacheDirectory, $"{hashHex}.{ext}");
    }

    public bool TryGetCachedThumbnail(string rawUrl, string qualityTier, out string cachedFilePath)
    {
        cachedFilePath = GetCachedThumbnailFilePath(rawUrl, qualityTier);
        if (!File.Exists(cachedFilePath)) return false;

        var info = new FileInfo(cachedFilePath);
        return info.Length > 0;
    }

    public async Task<string> SaveThumbnailBytesAsync(string rawUrl, string qualityTier, byte[] imageBytes)
    {
        Directory.CreateDirectory(ThumbnailsCacheDirectory);
        var path = GetCachedThumbnailFilePath(rawUrl, qualityTier);
        var tempPath = path + ".tmp";
        await File.WriteAllBytesAsync(tempPath, imageBytes);
        File.Move(tempPath, path, overwrite: true);
        return path;
    }

    public (int FileCount, long TotalBytes) GetLocalThumbnailCacheUsage()
    {
        try
        {
            if (!Directory.Exists(ThumbnailsCacheDirectory)) return (0, 0L);
            var files = Directory.GetFiles(ThumbnailsCacheDirectory);
            long total = files.Sum(f => new FileInfo(f).Length);
            return (files.Length, total);
        }
        catch (Exception ex)
        {
            _logger.LogWarning($"Failed to calculate thumbnail cache usage: {ex.Message}");
            return (0, 0L);
        }
    }

    public Task<int> ClearLocalThumbnailsAsync()
    {
        return Task.Run(() =>
        {
            int deleted = 0;
            try
            {
                if (!Directory.Exists(ThumbnailsCacheDirectory)) return 0;
                foreach (var file in Directory.GetFiles(ThumbnailsCacheDirectory))
                {
                    try
                    {
                        File.Delete(file);
                        deleted++;
                    }
                    catch
                    {
                        // Ignore locked thumbnail file
                    }
                }
                _logger.LogInfo($"Cleared {deleted} cached thumbnail files from {ThumbnailsCacheDirectory}.");
            }
            catch (Exception ex)
            {
                _logger.LogError("Error clearing local thumbnail cache", ex);
            }
            return deleted;
        });
    }

    public static string NormalizeThumbnailUrl(string rawUrl, string qualityTier)
    {
        if (string.IsNullOrWhiteSpace(rawUrl)) return string.Empty;
        var url = rawUrl.Trim();
        if (url.Contains("cdni.pornpics.com", StringComparison.OrdinalIgnoreCase))
        {
            var targetSegment = qualityTier == "460" ? "/460/" : "/300/";
            url = url.Replace("/1280/", targetSegment, StringComparison.OrdinalIgnoreCase)
                     .Replace("/460/", targetSegment, StringComparison.OrdinalIgnoreCase)
                     .Replace("/300/", targetSegment, StringComparison.OrdinalIgnoreCase);
        }
        return url;
    }

    private static string InferExtension(string url)
    {
        var clean = url.Split('?')[0].ToLowerInvariant();
        if (clean.EndsWith(".webp")) return "webp";
        if (clean.EndsWith(".png")) return "png";
        return "jpg";
    }
}
