using System.Collections.Generic;
using System.Text.Json.Serialization;
using CommunityToolkit.Mvvm.ComponentModel;

namespace RemixR3.App.Models;

public partial class GalleryItem : ObservableObject
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("url")]
    public string Url { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("coverThumbnail")]
    public string CoverThumbnail { get; set; } = string.Empty;

    [JsonPropertyName("coverHighRes")]
    public string CoverHighRes { get; set; } = string.Empty;

    [JsonPropertyName("previewThumbnails")]
    public List<string>? PreviewThumbnails { get; set; }

    [JsonPropertyName("sourceSite")]
    public string SourceSite { get; set; } = "pornpics";

    [JsonPropertyName("sourceSiteName")]
    public string SourceSiteName { get; set; } = "PornPics";

    [JsonPropertyName("sourceSiteUrl")]
    public string? SourceSiteUrl { get; set; }

    [JsonPropertyName("gid")]
    public string? Gid { get; set; }

    [JsonPropertyName("modelName")]
    public string? ModelName { get; set; }

    [JsonPropertyName("estimatedPicsCount")]
    public int? EstimatedPicsCount { get; set; }

    [ObservableProperty]
    [property: JsonIgnore]
    private bool _isSelected;
}
