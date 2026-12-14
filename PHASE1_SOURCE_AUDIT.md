# PHASE 1 — REMIX R3 SOURCE AUDIT & NATIVE WINUI 3 MIGRATION MAP

## 1. Architectural Scope & User Directive
- **Target Architecture**: 100% Native Windows 11 Desktop Application written in **C# (.NET 10 LTS)** and **WinUI 3 XAML (Windows App SDK)** using MVVM (`CommunityToolkit.Mvvm` + `Microsoft.Extensions.DependencyInjection`).
- **Strict UI Rule**: Zero Electron, zero Chromium, zero WebView2, and zero HTML/CSS/React in the user-facing application. All windows, title bars, navigation views, virtualized grids, dialogs, clipboard operations, and file/folder pickers use genuine WinUI 3 and WinRT APIs.
- **Backend Strategy**: The battle-tested provider scraping and disk-caching engine (`server.ts`, bundled into `backend/server.mjs` and executed by a privately bundled `backend/node.exe`) runs as a headless loopback helper process bound strictly to `127.0.0.1:<dynamic-port>` (`NATIVE_BACKEND_ONLY=1`).
- **Scope Exclusions (Confirmed by User)**:
  - **Excluded**: Gemini AI features (`/api/ai/suggestions`, `/api/ai/batch-rename`, `/api/ai/compare`, `GeminiSettingsService`, `AiSuggestionsModal`).
  - **Excluded**: Google OAuth & Google Sheets cloud export (`src/services/auth.ts`, `src/services/sheets.ts`, `GoogleOAuthService`, `GoogleSheetsService`).
  - **Included & Emphasized**: Full Local Export suite (`ExportService` & `ClipboardService`) supporting **CSV file export**, **Plain-Text URL list (`.txt`)**, **Structured JSON (`.json`)**, **Native Windows Clipboard export (Raw URLs, Markdown `![title](url)`, HTML `<img>`, JSON)**, and **Direct Local PC Folder High-Res Batch Image Downloader**.

---

## 2. Source File Inventory & Native WinUI 3 Mapping

| Existing R4 Source File | Purpose in Source Project | Native WinUI 3 Target File(s) | Migration Action |
| :--- | :--- | :--- | :--- |
| `server.ts` | Multi-provider scraping (PornPics, BabeSource, EroMe, SexHD), 3-tier cache, image proxy, URL validator, local batch download | `backend/server.mjs` + `Services/BackendProcessService.cs` + `Services/BackendApiClient.cs` | Preserved on `127.0.0.1` loopback with `GET /api/health` and `NATIVE_BACKEND_ONLY=1` |
| `src/types.ts` | TypeScript DTOs, filter/sort enums, loading & cache settings | `Models/PicResult.cs`, `Models/GalleryItem.cs`, `Models/ApiModels.cs`, `Models/AppSettings.cs` | Ported 1:1 to strongly-typed C# classes/enums with `System.Text.Json` serialization |
| `src/App.tsx` | Workspace orchestration, selection state, filtering, sorting, pagination | `MainWindow.xaml`, `ViewModels/MainViewModel.cs`, `ViewModels/SearchViewModel.cs`, `ViewModels/ImageGridViewModel.cs` | Ported to MVVM with `NavigationView`, `CommandBar`, and `ObservableCollection` |
| `src/components/SearchBar.tsx` | Search input, provider toggles, site priority, deep/gallery mode, count sliders, recent searches, quick tags | `Views/SearchPage.xaml`, `ViewModels/SearchViewModel.cs` | Native WinUI 3 `AutoSuggestBox`, `CheckBox`, `ComboBox`, `NumberBox`, `AppBarButton` |
| `src/components/FilterSortBar.tsx` | Text filter, source filter, orientation filter, image type filter, 12 sort modes, fit mode, layout density, NSFW mode | `Controls/FilterPanel.xaml`, `ViewModels/ImageGridViewModel.cs` | Native WinUI 3 filter ribbon with instant collection view filtering |
| `src/components/ImageGrid.tsx` | High-density photo grid (10-col mini, compact, normal, large, list) | `Views/SearchPage.xaml` (`GridView` / `ListView`), `Controls/ImageTile.xaml` | Native virtualized `ItemsWrapGrid` / `GridView` with `DecodePixelWidth` thumbnail decoding |
| `src/components/GalleryExplorer.tsx` | Browse & select galleries across providers, bulk-load selected gallery photos | `Views/GalleryExplorerPage.xaml`, `ViewModels/GalleryExplorerViewModel.cs` | Native WinUI 3 page with multi-select gallery grid & batch photo loader |
| `src/components/LightboxModal.tsx` | High-res image preview, metadata, prev/next keyboard navigation | `Controls/ImageLightbox.xaml` (`ContentDialog`) | Native WinUI 3 `ContentDialog` with keyboard Left/Right/Escape accelerator handlers |
| `src/components/GalleryModal.tsx` | Single gallery detail inspection & add-to-results | `Views/SearchPage.xaml.cs` (Gallery Detail `ContentDialog`) | Native `ContentDialog` displaying gallery metadata and photo tiles |
| `src/components/BatchRenameModal.tsx` | Pattern (`{title}`, `{index}`, `{site}`), prefix, suffix, case style, padding, find/replace, numeric ID removal | `ViewModels/ImageGridViewModel.cs` (`ApplyBatchRename`) + Native Dialog | Pure deterministic C# batch rename engine (no AI dependency) |
| `src/components/BulkTagModal.tsx` | Assign/remove custom tags across selected photos | `ViewModels/ImageGridViewModel.cs` (`ApplyBulkTag`, `RemoveTag`) | Native WinUI 3 tag editor dialog & persistent custom tags in `settings.json` |
| `src/components/CompareModal.tsx` & `CompareDock.tsx` | Side-by-side comparison of up to 4 selected images | `Controls/ComparePanel.xaml` | Native 4-column XAML comparison grid with deterministic aspect/dimension summary |
| `src/components/BulkUrlValidatorModal.tsx` | Parallel HTTP HEAD/GET check for broken or age-gated image URLs | `ViewModels/SearchViewModel.cs` (`ValidateSelectedUrlsCommand`) | Calls `POST /api/validate-urls` with `CancellationToken` & displays results in `ContentDialog` |
| `src/components/ImportCdnModal.tsx` | Direct CDN URL paste & duplicate-safe import | `ViewModels/SearchViewModel.cs` (`ImportCdnUrlsCommand`) | Native multi-line `TextBox` dialog with URL normalization & deduplication |
| `src/components/ExportConfirmModal.tsx` & `LocalFolderDownloadModal.tsx` | Export selected items to CSV, TXT, JSON, Clipboard, or Local PC Folder | `Services/ExportService.cs`, `Services/ClipboardService.cs` | Native `FileSavePicker`, `FolderPicker`, and `Windows.ApplicationModel.DataTransfer.Clipboard` |
| `src/components/ImageLoadingSettingsModal.tsx` & `src/utils/idbCache.ts` | Thumbnail quality (300/460), batch size, disk cache TTL/quota, prewarm hosts | `Views/SettingsPage.xaml`, `ViewModels/SettingsViewModel.cs`, `Services/ImageCacheService.cs`, `Services/SettingsService.cs` | Native `%LOCALAPPDATA%\RemixR3\` file storage & cache management |
| `src/services/auth.ts`, `src/services/sheets.ts`, `src/components/AiSuggestionsModal.tsx` | Google OAuth, Google Sheets export, Gemini AI suggestions | *Excluded by user request* | Replaced by streamlined native Local Export & deterministic local batch tools |

---

## 3. Frontend Action -> Native ViewModel Command -> Backend Route Map

| User Action | Native ViewModel & Command | Backend Route / Native Service |
| :--- | :--- | :--- |
| Startup Health Check | `BackendProcessService.StartAsync()` | `GET http://127.0.0.1:<port>/api/health` |
| Load Popular Tags | `SearchViewModel.LoadPopularTagsCommand` | `GET /api/popular` |
| Search Direct Photos | `SearchViewModel.ExecuteSearchCommand` (+ `ExecuteSearchCancelCommand`) | `GET /api/search?q=...&mode=...&galleries=...&picsPerGallery=...&sources=...&sitePriority=...` |
| Load More Photos | `SearchViewModel.LoadMoreCommand` | `GET /api/search?...&offset=...&galleryOffset=...` |
| Search Galleries | `GalleryExplorerViewModel.SearchGalleriesCommand` | `GET /api/search-galleries?q=...&limit=...&sources=...&sitePriority=...` |
| Bulk Load Selected Galleries | `GalleryExplorerViewModel.LoadSelectedGalleriesCommand` | `POST /api/multi-gallery-photos` |
| Inspect Single Gallery | `SearchViewModel.OpenGalleryDetailCommand` | `GET /api/gallery?url=...` |
| Fetch & Cache Grid Thumbnail | `ImageDownloadService.GetThumbnailBitmapAsync()` | `%LOCALAPPDATA%\RemixR3\Cache\Thumbnails\` or `GET /api/proxy-image?url=...` |
| Validate Selected URLs | `SearchViewModel.ValidateSelectedUrlsCommand` | `POST /api/validate-urls` |
| Export Selected to CSV / TXT / JSON | `SearchViewModel.ExportToFileCommand` | `ExportService.ExportToCsvAsync()` / `ExportToTxtAsync()` / `ExportToJsonAsync()` (`FileSavePicker`) |
| Copy Selected to Clipboard | `SearchViewModel.CopySelectedCommand` | `ClipboardService.CopyUrls()` / `CopyMarkdown()` / `CopyHtml()` / `CopyJson()` |
| Save High-Res Photos to PC Folder | `SearchViewModel.DownloadSelectedToFolderCommand` | `FolderPicker` + `POST /api/local/download-batch` (or `ImageDownloadService.DownloadBatchToFolderAsync`) |
| Get / Update Cache Config & Stats | `SettingsViewModel.RefreshStatsCommand` / `SaveCacheConfigCommand` | `GET /api/cache/stats` & `POST /api/cache/config` |
| Clear Thumbnail / API Cache | `SettingsViewModel.ClearImageCacheCommand` / `ClearApiCacheCommand` | `ImageCacheService.ClearLocalThumbnailsAsync()` & `POST /api/cache/clear` |
| Prewarm Provider Sockets | `SettingsViewModel.PrewarmHostsCommand` | `POST /api/cache/prewarm` |
