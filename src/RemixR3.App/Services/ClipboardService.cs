using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Text.Json;
using RemixR3.App.Models;
using Windows.ApplicationModel.DataTransfer;

namespace RemixR3.App.Services;

public sealed class ClipboardService
{
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true
    };

    public int CopyRawUrls(IEnumerable<PicResult> items)
    {
        var list = items.ToList();
        var text = string.Join(Environment.NewLine, list.Select(p => p.PictureUrl));
        SetClipboardText(text);
        return list.Count;
    }

    public int CopyMarkdownTags(IEnumerable<PicResult> items)
    {
        var list = items.ToList();
        var text = string.Join(
            Environment.NewLine,
            list.Select(p => $"![{EscapeMarkdown(p.DisplayName)}]({p.PictureUrl})"));
        SetClipboardText(text);
        return list.Count;
    }

    public int CopyHtmlImageTags(IEnumerable<PicResult> items)
    {
        var list = items.ToList();
        var text = string.Join(
            Environment.NewLine,
            list.Select(p => $"<img src=\"{WebUtility.HtmlEncode(p.PictureUrl)}\" alt=\"{WebUtility.HtmlEncode(p.DisplayName)}\" loading=\"lazy\" />"));
        SetClipboardText(text);
        return list.Count;
    }

    public int CopyJsonArray(IEnumerable<PicResult> items)
    {
        var list = items.ToList();
        var exportRows = list.Select(p => new
        {
            p.Index,
            Title = p.DisplayName,
            OriginalTitle = p.Title,
            p.PictureUrl,
            p.ThumbnailUrl,
            p.GalleryUrl,
            Provider = p.SourceSiteName ?? p.SourceSite ?? "pornpics",
            p.Orientation,
            p.Ratio,
            p.ImageType,
            p.Tags
        });

        var json = JsonSerializer.Serialize(exportRows, _jsonOptions);
        SetClipboardText(json);
        return list.Count;
    }

    public void CopySingleText(string text) => SetClipboardText(text);

    private static void SetClipboardText(string text)
    {
        var package = new DataPackage
        {
            RequestedOperation = DataPackageOperation.Copy
        };
        package.SetText(text ?? string.Empty);
        Clipboard.SetContent(package);
        Clipboard.Flush();
    }

    private static string EscapeMarkdown(string input)
    {
        return (input ?? string.Empty).Replace("[", "\\[").Replace("]", "\\]");
    }
}
