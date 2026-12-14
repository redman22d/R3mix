# Remix R3 — True Native Windows 11 Desktop App (C# / WinUI 3)

## Overview
`RemixR3.Native.sln` is a genuine **C# / WinUI 3 (Windows App SDK)** native Windows 11 desktop application (`RemixR3.exe`).

- **100% Native WinUI 3 XAML UI**: Uses real WinUI 3 controls (`NavigationView`, `CommandBar`, `AutoSuggestBox`, `GridView` with `ItemsWrapGrid` virtualization, `ContentDialog`, `MenuFlyout`, `InfoBar`, `ProgressBar`, `ProgressRing`, `NumberBox`, `ToggleSwitch`) and genuine Windows 11 window chrome.
- **Zero Embedded Browser**: Does **not** use Electron, Chromium, WebView2, CEF, or HTML/CSS/React in the native application binary.
- **Loopback Scraper Helper (`BackendProcessService`)**: Spawns a privately bundled `backend\node.exe` running `backend\server.mjs` strictly on `127.0.0.1:<free-port>` (`NATIVE_BACKEND_ONLY=1`), polling `GET /api/health` before enabling search and terminating the child process tree cleanly when the native window closes.
- **Streamlined Local Export Suite (No Cloud OAuth or AI Keys Needed)**:
  - **CSV Spreadsheet Export (`.csv`)** via native `Windows.Storage.Pickers.FileSavePicker` (`Ctrl+E`)
  - **Plain-Text URL List (`.txt`)** via native `FileSavePicker`
  - **Structured JSON Metadata (`.json`)** via native `FileSavePicker`
  - **Direct High-Res Batch Photo Downloader to Local PC Folder** via native `Windows.Storage.Pickers.FolderPicker` (`Ctrl+D`)
  - **Native Windows Clipboard** (`Windows.ApplicationModel.DataTransfer.Clipboard`) for copying Raw URLs, Markdown `![title](url)`, HTML `<img src="..." />`, and JSON arrays

---

## Solution Structure

```text
RemixR3.Native.sln
PHASE1_SOURCE_AUDIT.md
README-NATIVE.md
scripts/
  Bundle-Backend.mjs
  Build-Native.ps1
  Publish-Native.ps1
src/
  RemixR3.App/
    RemixR3.App.csproj
    app.manifest
    App.xaml
    App.xaml.cs
    MainWindow.xaml
    MainWindow.xaml.cs
    Themes/
      Colors.xaml
      Styles.xaml
    Models/
      PicResult.cs
      GalleryItem.cs
      ApiModels.cs
      AppSettings.cs
    Services/
      LoggingService.cs
      SettingsService.cs
      BackendProcessService.cs
      BackendApiClient.cs
      ImageCacheService.cs
      ImageDownloadService.cs
      ClipboardService.cs
      ExportService.cs
    ViewModels/
      MainViewModel.cs
      SearchViewModel.cs
      GalleryExplorerViewModel.cs
      ImageGridViewModel.cs
      SettingsViewModel.cs
    Views/
      SearchPage.xaml / .cs
      GalleryExplorerPage.xaml / .cs
      SettingsPage.xaml / .cs
      AboutPage.xaml / .cs
    Controls/
      ImageTile.xaml / .cs
      ImageLightbox.xaml / .cs
      FilterPanel.xaml / .cs
      ComparePanel.xaml / .cs
```

---

## Prerequisites (Windows Build Machine)
1. **Windows 10 (19041+) or Windows 11 (22621+)** x64.
2. **Visual Studio 2022 (17.12+) or Visual Studio 2026** with the **WinUI Application Development / .NET Desktop Development** workload installed.
3. **.NET 10.0 SDK** (or .NET 8/9 SDK if you adjust `<TargetFramework>` in `src/RemixR3.App/RemixR3.App.csproj` to match your installed SDK).
4. **Node.js (v20+)** on the build machine only (used by `scripts/Bundle-Backend.mjs` to bundle `server.ts` into `backend/server.mjs` and copy `node.exe` into `backend/node.exe` so target PCs do **not** need Node.js installed).

---

## Building & Publishing `RemixR3.exe` on Windows

### Option 1: One-Click PowerShell Build & Self-Contained Publish
Open PowerShell in the project root on your Windows PC and run:

```powershell
# 1. Bundle backend/server.mjs and build Release x64
powershell -ExecutionPolicy Bypass -File .\scripts\Build-Native.ps1 -Configuration Release -Platform x64

# 2. Publish self-contained win-x64 portable folder (includes RemixR3.exe + backend\node.exe + backend\server.mjs)
powershell -ExecutionPolicy Bypass -File .\scripts\Publish-Native.ps1 -Platform x64
```

The standalone native executable will be generated at:
`publish\RemixR3-win-x64\RemixR3.exe`

### Option 2: Open in Visual Studio
1. Run `node scripts/Bundle-Backend.mjs` once to generate `backend/server.mjs`.
2. Double-click `RemixR3.Native.sln` to open in Visual Studio.
3. Select **Release | x64** and press **F5** (or **Build -> Publish Selection**).

---

## AppData & Cache Locations on Windows
All user data is stored under `%LOCALAPPDATA%\RemixR3\` so settings and caches survive application updates:
- **Preferences & Recent Searches**: `%LOCALAPPDATA%\RemixR3\settings.json`
- **Decoded Thumbnail Disk Cache**: `%LOCALAPPDATA%\RemixR3\Cache\Thumbnails\`
- **Rotating Logs (`app.log`, `backend.log`)**: `%LOCALAPPDATA%\RemixR3\Logs\`

---

## Phase 1–7 Acceptance Checklist

| Phase | Milestone | Implementation Status |
| :--- | :--- | :--- |
| **Phase 1** | Source Audit & Frontend-to-MVVM Migration Map (`PHASE1_SOURCE_AUDIT.md`) | **COMPLETE** |
| **Phase 2** | Native WinUI 3 Shell (`MainWindow.xaml`, `NavigationView`, `BackendProcessService`, `GET /api/health` on `127.0.0.1`) | **COMPLETE** |
| **Phase 3** | Multi-Provider Search (`SearchPage.xaml`) & Gallery Explorer (`GalleryExplorerPage.xaml`) | **COMPLETE** |
| **Phase 4** | Virtualized High-Density Grid (`ItemsWrapGrid`), `DecodePixelWidth` Thumbnail Pipeline, 12 Sort Modes & Lightbox | **COMPLETE** |
| **Phase 5** | Local Export Suite (`ExportService.cs`: CSV, TXT, JSON, Local Folder Batch Downloader; `ClipboardService.cs`; Batch Rename, Bulk Tag, Compare, URL Validator, CDN Import) | **COMPLETE** |
| **Phase 6** | Native Storage & Cache Settings (`SettingsPage.xaml`, `%LOCALAPPDATA%\RemixR3\settings.json`, scoped cache purge) | **COMPLETE** |
| **Phase 7** | Standalone Backend Bundler (`Bundle-Backend.mjs`) + Self-Contained x64 Build Scripts (`Build-Native.ps1`, `Publish-Native.ps1`) | **COMPLETE** |
