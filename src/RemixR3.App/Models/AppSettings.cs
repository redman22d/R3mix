using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace RemixR3.App.Models;

public sealed class AppSettings
{
    [JsonPropertyName("theme")]
    public string Theme { get; set; } = "Dark";

    [JsonPropertyName("nsfwMode")]
    public string NsfwMode { get; set; } = "revealed";

    [JsonPropertyName("viewLayout")]
    public string ViewLayout { get; set; } = "grid-mini";

    [JsonPropertyName("imageFitMode")]
    public string ImageFitMode { get; set; } = "smart";

    [JsonPropertyName("gridTileWidth")]
    public int GridTileWidth { get; set; } = 172;

    [JsonPropertyName("gridTileHeight")]
    public int GridTileHeight { get; set; } = 224;

    [JsonPropertyName("imageColumns")]
    public int ImageColumns { get; set; } = 0;

    [JsonPropertyName("gridCleanMode")]
    public bool GridCleanMode { get; set; } = false;

    [JsonPropertyName("showTileBadges")]
    public bool ShowTileBadges { get; set; } = true;

    [JsonPropertyName("showTileTitles")]
    public bool ShowTileTitles { get; set; } = true;

    [JsonPropertyName("pageSize")]
    public int PageSize { get; set; } = 100;

    [JsonPropertyName("thumbQuality")]
    public string ThumbQuality { get; set; } = "300";

    [JsonPropertyName("orderMode")]
    public string OrderMode { get; set; } = "sequential";

    [JsonPropertyName("batchSize")]
    public int BatchSize { get; set; } = 15;

    [JsonPropertyName("batchTimeoutMs")]
    public int BatchTimeoutMs { get; set; } = 1200;

    [JsonPropertyName("enablePreload")]
    public bool EnablePreload { get; set; } = true;

    [JsonPropertyName("showShimmerNumbers")]
    public bool ShowShimmerNumbers { get; set; } = true;

    [JsonPropertyName("diskCacheAllThumbnails")]
    public bool DiskCacheAllThumbnails { get; set; } = true;

    [JsonPropertyName("defaultGalleriesCount")]
    public int DefaultGalleriesCount { get; set; } = 10;

    [JsonPropertyName("defaultPicsPerGallery")]
    public int DefaultPicsPerGallery { get; set; } = 12;

    [JsonPropertyName("defaultDownloadFolder")]
    public string DefaultDownloadFolder { get; set; } = string.Empty;

    [JsonPropertyName("recentSearches")]
    public List<string> RecentSearches { get; set; } = new();

    [JsonPropertyName("customQuickTags")]
    public List<string> CustomQuickTags { get; set; } = new()
    {
        "blonde", "brunette", "redhead", "lingerie", "glamour", "outdoor", "bikini", "studio"
    };

    [JsonPropertyName("cacheConfig")]
    public CacheConfigDto CacheConfig { get; set; } = new();
}
