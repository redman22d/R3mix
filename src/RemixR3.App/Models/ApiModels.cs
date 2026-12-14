using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace RemixR3.App.Models;

public sealed class HealthCheckResponse
{
    [JsonPropertyName("status")]
    public string Status { get; set; } = string.Empty;

    [JsonPropertyName("pid")]
    public int Pid { get; set; }

    [JsonPropertyName("host")]
    public string Host { get; set; } = "127.0.0.1";

    [JsonPropertyName("port")]
    public int Port { get; set; }

    [JsonPropertyName("uptimeSeconds")]
    public int UptimeSeconds { get; set; }
}

public sealed class SearchApiResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("query")]
    public string Query { get; set; } = string.Empty;

    [JsonPropertyName("mode")]
    public string Mode { get; set; } = "galleries";

    [JsonPropertyName("siteAmountOfPics")]
    public int SiteAmountOfPics { get; set; }

    [JsonPropertyName("amountOutOfTarget")]
    public string AmountOutOfTarget { get; set; } = string.Empty;

    [JsonPropertyName("requestedLimit")]
    public int? RequestedLimit { get; set; }

    [JsonPropertyName("requestedGalleries")]
    public int? RequestedGalleries { get; set; }

    [JsonPropertyName("picsPerGallery")]
    public int? PicsPerGallery { get; set; }

    [JsonPropertyName("totalGalleriesScraped")]
    public int? TotalGalleriesScraped { get; set; }

    [JsonPropertyName("pics")]
    public List<PicResult> Pics { get; set; } = new();

    [JsonPropertyName("error")]
    public string? Error { get; set; }

    [JsonPropertyName("hasMore")]
    public bool HasMore { get; set; }

    [JsonPropertyName("nextOffset")]
    public int? NextOffset { get; set; }

    [JsonPropertyName("nextGalleryOffset")]
    public int? NextGalleryOffset { get; set; }

    [JsonPropertyName("sourcesSearched")]
    public List<string>? SourcesSearched { get; set; }

    [JsonPropertyName("sourceCounts")]
    public Dictionary<string, int>? SourceCounts { get; set; }

    [JsonPropertyName("sitePriority")]
    public string? SitePriority { get; set; }

    [JsonPropertyName("cached")]
    public bool Cached { get; set; }

    [JsonPropertyName("cacheSource")]
    public string? CacheSource { get; set; }

    [JsonPropertyName("cacheLatencyMs")]
    public double? CacheLatencyMs { get; set; }
}

public sealed class GallerySearchResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("query")]
    public string Query { get; set; } = string.Empty;

    [JsonPropertyName("totalGalleries")]
    public int TotalGalleries { get; set; }

    [JsonPropertyName("galleries")]
    public List<GalleryItem> Galleries { get; set; } = new();

    [JsonPropertyName("sourcesSearched")]
    public List<string>? SourcesSearched { get; set; }

    [JsonPropertyName("sourceCounts")]
    public Dictionary<string, int>? SourceCounts { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }

    [JsonPropertyName("cached")]
    public bool Cached { get; set; }

    [JsonPropertyName("cacheSource")]
    public string? CacheSource { get; set; }

    [JsonPropertyName("cacheLatencyMs")]
    public double? CacheLatencyMs { get; set; }
}

public sealed class MultiGalleryPhotosRequest
{
    [JsonPropertyName("galleryUrls")]
    public List<string> GalleryUrls { get; set; } = new();

    [JsonPropertyName("galleriesMetadata")]
    public List<GalleryItem> GalleriesMetadata { get; set; } = new();

    [JsonPropertyName("galleries")]
    public List<GalleryItem> Galleries { get; set; } = new();

    [JsonPropertyName("picsPerGallery")]
    public int PicsPerGallery { get; set; } = 999;

    [JsonPropertyName("sitePriority")]
    public string SitePriority { get; set; } = "balanced";
}

public sealed class GalleryDetailResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("url")]
    public string Url { get; set; } = string.Empty;

    [JsonPropertyName("totalPics")]
    public int TotalPics { get; set; }

    [JsonPropertyName("pics")]
    public List<PicResult> Pics { get; set; } = new();

    [JsonPropertyName("tags")]
    public List<string>? Tags { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

public sealed class UrlValidationItemRequest
{
    [JsonPropertyName("url")]
    public string Url { get; set; } = string.Empty;

    [JsonPropertyName("index")]
    public int Index { get; set; }

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;
}

public sealed class UrlValidationResult
{
    [JsonPropertyName("url")]
    public string Url { get; set; } = string.Empty;

    [JsonPropertyName("originalIndex")]
    public int? OriginalIndex { get; set; }

    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("status")]
    public int Status { get; set; }

    [JsonPropertyName("statusText")]
    public string StatusText { get; set; } = string.Empty;

    [JsonPropertyName("responseTimeMs")]
    public int ResponseTimeMs { get; set; }

    [JsonPropertyName("isValidImage")]
    public bool IsValidImage { get; set; }

    [JsonPropertyName("isAgeGated")]
    public bool IsAgeGated { get; set; }

    [JsonPropertyName("isBroken")]
    public bool IsBroken { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

public sealed class BulkUrlValidationSummary
{
    [JsonPropertyName("total")]
    public int Total { get; set; }

    [JsonPropertyName("valid")]
    public int Valid { get; set; }

    [JsonPropertyName("ageGated")]
    public int AgeGated { get; set; }

    [JsonPropertyName("broken")]
    public int Broken { get; set; }

    [JsonPropertyName("avgLatencyMs")]
    public int AvgLatencyMs { get; set; }
}

public sealed class BulkUrlValidationResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("summary")]
    public BulkUrlValidationSummary Summary { get; set; } = new();

    [JsonPropertyName("results")]
    public List<UrlValidationResult> Results { get; set; } = new();
}

public sealed class CacheConfigDto
{
    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    [JsonPropertyName("ttlSeconds")]
    public int TtlSeconds { get; set; } = 86400;

    [JsonPropertyName("maxDiskSizeMb")]
    public int MaxDiskSizeMb { get; set; } = 1024;

    [JsonPropertyName("cacheImagesOnDisk")]
    public bool CacheImagesOnDisk { get; set; } = true;

    [JsonPropertyName("keepAlivePooling")]
    public bool KeepAlivePooling { get; set; } = true;
}

public sealed class PrewarmHostStatusDto
{
    [JsonPropertyName("host")]
    public string Host { get; set; } = string.Empty;

    [JsonPropertyName("label")]
    public string Label { get; set; } = string.Empty;

    [JsonPropertyName("reachable")]
    public bool Reachable { get; set; }

    [JsonPropertyName("latencyMs")]
    public int LatencyMs { get; set; }
}

public sealed class CacheStatsResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("config")]
    public CacheConfigDto Config { get; set; } = new();

    [JsonPropertyName("cacheDir")]
    public string CacheDir { get; set; } = string.Empty;

    [JsonPropertyName("jsonEntries")]
    public int JsonEntries { get; set; }

    [JsonPropertyName("jsonSizeBytes")]
    public long JsonSizeBytes { get; set; }

    [JsonPropertyName("imageEntries")]
    public int ImageEntries { get; set; }

    [JsonPropertyName("imageSizeBytes")]
    public long ImageSizeBytes { get; set; }

    [JsonPropertyName("totalSizeBytes")]
    public long TotalSizeBytes { get; set; }

    [JsonPropertyName("memoryEntries")]
    public int MemoryEntries { get; set; }

    [JsonPropertyName("hits")]
    public int Hits { get; set; }

    [JsonPropertyName("misses")]
    public int Misses { get; set; }

    [JsonPropertyName("imageHits")]
    public int ImageHits { get; set; }

    [JsonPropertyName("imageMisses")]
    public int ImageMisses { get; set; }

    [JsonPropertyName("prewarmedHosts")]
    public List<PrewarmHostStatusDto> PrewarmedHosts { get; set; } = new();
}

public sealed class PopularSearchesResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("popular")]
    public List<string> Popular { get; set; } = new();
}
