using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;
using CommunityToolkit.Mvvm.ComponentModel;

namespace RemixR3.App.Models;

public partial class PicResult : ObservableObject
{
    [JsonPropertyName("index")]
    public int Index { get; set; }

    [JsonPropertyName("pictureUrl")]
    public string PictureUrl { get; set; } = string.Empty;

    [JsonPropertyName("thumbnailUrl")]
    public string ThumbnailUrl { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("galleryUrl")]
    public string GalleryUrl { get; set; } = string.Empty;

    [JsonPropertyName("gid")]
    public string? Gid { get; set; }

    [JsonPropertyName("ratio")]
    public string? Ratio { get; set; }

    [JsonPropertyName("orientation")]
    public string? Orientation { get; set; }

    [JsonPropertyName("imageType")]
    public string? ImageType { get; set; }

    [JsonPropertyName("sourceGalleryTitle")]
    public string? SourceGalleryTitle { get; set; }

    [JsonPropertyName("width")]
    public int? Width { get; set; }

    [JsonPropertyName("height")]
    public int? Height { get; set; }

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(DisplayName))]
    [property: JsonPropertyName("customName")]
    private string? _customName;

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(TagsSummary))]
    [property: JsonPropertyName("tags")]
    private List<string> _tags = new();

    [JsonPropertyName("sourceSite")]
    public string? SourceSite { get; set; }

    [JsonPropertyName("sourceSiteName")]
    public string? SourceSiteName { get; set; }

    [JsonPropertyName("sourceSiteUrl")]
    public string? SourceSiteUrl { get; set; }

    [JsonPropertyName("blurDataUri")]
    public string? BlurDataUri { get; set; }

    // Observable UI Selection & Comparison State
    [ObservableProperty]
    [property: JsonIgnore]
    private bool _isSelected = false;

    [ObservableProperty]
    [property: JsonIgnore]
    private bool _isInCompareQueue;

    [ObservableProperty]
    [property: JsonIgnore]
    private string? _localCachedThumbnailPath;

    [JsonIgnore]
    public string DisplayName => !string.IsNullOrWhiteSpace(CustomName) ? CustomName! : Title;

    [JsonIgnore]
    public string TagsSummary => Tags is { Count: > 0 } ? string.Join(", ", Tags) : string.Empty;

    [JsonIgnore]
    public string ResolutionBadge => Width.HasValue && Height.HasValue
        ? $"{Width}×{Height} ({Ratio ?? "std"})"
        : $"{Orientation ?? "photo"} • {(ImageType ?? "jpg").ToUpperInvariant()}";
}
