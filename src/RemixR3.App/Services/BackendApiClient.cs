using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using RemixR3.App.Models;

namespace RemixR3.App.Services;

public sealed class BackendApiClient
{
    private readonly HttpClient _http;
    private readonly BackendProcessService _backendProcess;
    private readonly LoggingService _logger;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public BackendApiClient(
        HttpClient http,
        BackendProcessService backendProcess,
        LoggingService logger)
    {
        _http = http;
        _backendProcess = backendProcess;
        _logger = logger;
    }

    private string BaseUrl => _backendProcess.BaseUrl;

    public string GetProxyImageUrl(string remoteUrl)
    {
        return $"{BaseUrl}/api/proxy-image?url={Uri.EscapeDataString(remoteUrl)}";
    }

    public async Task<SearchApiResponse> SearchPhotosAsync(
        string query,
        string mode,
        int galleries,
        int picsPerGallery,
        int limit,
        int offset,
        int galleryOffset,
        IEnumerable<string> sources,
        string sitePriority,
        bool forceRefresh,
        CancellationToken ct = default)
    {
        var sourcesParam = Uri.EscapeDataString(string.Join(",", sources));
        var url = $"{BaseUrl}/api/search?q={Uri.EscapeDataString(query)}" +
                  $"&mode={Uri.EscapeDataString(mode)}" +
                  $"&galleries={galleries}" +
                  $"&picsPerGallery={picsPerGallery}" +
                  $"&limit={limit}" +
                  $"&offset={offset}" +
                  $"&galleryOffset={galleryOffset}" +
                  $"&sites={sourcesParam}" +
                  $"&sources={sourcesParam}" +
                  $"&sitePriority={Uri.EscapeDataString(sitePriority)}" +
                  (forceRefresh ? "&nocache=1&refresh=1" : string.Empty);

        using var response = await _http.GetAsync(url, ct);
        var payload = await response.Content.ReadFromJsonAsync<SearchApiResponse>(_jsonOptions, ct);
        return payload ?? new SearchApiResponse { Success = false, Error = "Empty response from local backend." };
    }

    public async Task<GallerySearchResponse> SearchGalleriesAsync(
        string query,
        int limit,
        IEnumerable<string> sources,
        string sitePriority,
        bool forceRefresh,
        CancellationToken ct = default)
    {
        var sourcesParam = Uri.EscapeDataString(string.Join(",", sources));
        var url = $"{BaseUrl}/api/search-galleries?q={Uri.EscapeDataString(query)}" +
                  $"&galleries={limit}" +
                  $"&limit={limit}" +
                  $"&sites={sourcesParam}" +
                  $"&sources={sourcesParam}" +
                  $"&priority={Uri.EscapeDataString(sitePriority)}" +
                  $"&sitePriority={Uri.EscapeDataString(sitePriority)}" +
                  (forceRefresh ? "&nocache=1&refresh=1" : string.Empty);

        using var response = await _http.GetAsync(url, ct);
        var payload = await response.Content.ReadFromJsonAsync<GallerySearchResponse>(_jsonOptions, ct);
        return payload ?? new GallerySearchResponse { Success = false, Error = "Empty gallery search response." };
    }

    public async Task<SearchApiResponse> LoadMultiGalleryPhotosAsync(
        List<GalleryItem> selectedGalleries,
        int picsPerGallery,
        string sitePriority,
        CancellationToken ct = default)
    {
        var request = new MultiGalleryPhotosRequest
        {
            GalleryUrls = selectedGalleries.ConvertAll(g => g.Url),
            GalleriesMetadata = selectedGalleries,
            Galleries = selectedGalleries,
            PicsPerGallery = picsPerGallery,
            SitePriority = sitePriority
        };

        using var response = await _http.PostAsJsonAsync($"{BaseUrl}/api/multi-gallery-photos", request, _jsonOptions, ct);
        var payload = await response.Content.ReadFromJsonAsync<SearchApiResponse>(_jsonOptions, ct);
        return payload ?? new SearchApiResponse { Success = false, Error = "Failed to load selected gallery photos." };
    }

    public async Task<GalleryDetailResponse> GetGalleryDetailAsync(
        string galleryUrl,
        string? sourceSite = null,
        CancellationToken ct = default)
    {
        var url = $"{BaseUrl}/api/gallery?url={Uri.EscapeDataString(galleryUrl)}" +
                  (!string.IsNullOrWhiteSpace(sourceSite) ? $"&sourceSite={Uri.EscapeDataString(sourceSite)}" : string.Empty);

        using var response = await _http.GetAsync(url, ct);
        var payload = await response.Content.ReadFromJsonAsync<GalleryDetailResponse>(_jsonOptions, ct);
        return payload ?? new GalleryDetailResponse { Success = false, Error = "Empty gallery detail response." };
    }

    public async Task<BulkUrlValidationResponse> ValidateUrlsAsync(
        List<UrlValidationItemRequest> items,
        CancellationToken ct = default)
    {
        using var response = await _http.PostAsJsonAsync(
            $"{BaseUrl}/api/validate-urls",
            new { items },
            _jsonOptions,
            ct);

        var payload = await response.Content.ReadFromJsonAsync<BulkUrlValidationResponse>(_jsonOptions, ct);
        return payload ?? new BulkUrlValidationResponse { Success = false };
    }

    public async Task<List<string>> GetPopularSearchesAsync(CancellationToken ct = default)
    {
        try
        {
            using var response = await _http.GetAsync($"{BaseUrl}/api/popular", ct);
            var payload = await response.Content.ReadFromJsonAsync<PopularSearchesResponse>(_jsonOptions, ct);
            return payload?.Popular ?? new List<string>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning($"GetPopularSearchesAsync warning: {ex.Message}");
            return new List<string>();
        }
    }

    public async Task<CacheStatsResponse?> GetCacheStatsAsync(CancellationToken ct = default)
    {
        try
        {
            using var response = await _http.GetAsync($"{BaseUrl}/api/cache/stats", ct);
            return await response.Content.ReadFromJsonAsync<CacheStatsResponse>(_jsonOptions, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning($"GetCacheStatsAsync failed: {ex.Message}");
            return null;
        }
    }

    public async Task<CacheStatsResponse?> UpdateCacheConfigAsync(CacheConfigDto config, CancellationToken ct = default)
    {
        using var response = await _http.PostAsJsonAsync($"{BaseUrl}/api/cache/config", config, _jsonOptions, ct);
        return await response.Content.ReadFromJsonAsync<CacheStatsResponse>(_jsonOptions, ct);
    }

    public async Task<bool> ClearBackendCacheAsync(string target = "all", CancellationToken ct = default)
    {
        using var response = await _http.PostAsJsonAsync($"{BaseUrl}/api/cache/clear", new { target }, _jsonOptions, ct);
        return response.IsSuccessStatusCode;
    }

    public async Task<CacheStatsResponse?> PrewarmHostsAsync(CancellationToken ct = default)
    {
        using var response = await _http.PostAsJsonAsync($"{BaseUrl}/api/cache/prewarm", new { }, _jsonOptions, ct);
        return await response.Content.ReadFromJsonAsync<CacheStatsResponse>(_jsonOptions, ct);
    }
}
