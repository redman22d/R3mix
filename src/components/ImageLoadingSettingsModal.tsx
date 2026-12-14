import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  SlidersHorizontal,
  Zap,
  Layers,
  Clock,
  Image as ImageIcon,
  RotateCcw,
  ShieldCheck,
  Check,
  Hash,
  HardDrive,
  Database,
  Trash2,
  RefreshCw,
  Monitor,
  Download,
  Copy,
  Wifi,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import {
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
  ThumbnailQualityTier,
  LoadingOrderMode,
  BatchSizeOption,
  BatchTimeoutOption,
  CacheConfig,
  DEFAULT_CACHE_CONFIG,
  CacheStatsResponse,
  CacheTtlOption,
  MaxDiskSizeMbOption,
} from '../types';
import {
  getIdbCacheStats,
  clearIdbCache,
  getBrowserLocalStorageStats,
  purgeBrowserIdbAndLocalStorage,
  BrowserLocalStorageStats,
} from '../utils/idbCache';

export type PerformanceModalTab = 'loader' | 'cache' | 'exe';

interface ImageLoadingSettingsModalProps {
  isOpen: boolean;
  initialTab?: PerformanceModalTab;
  settings: ImageLoadingSettings;
  onChange: (next: ImageLoadingSettings) => void;
  onReset: () => void;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

const TTL_OPTIONS: { value: CacheTtlOption; label: string; desc: string }[] = [
  { value: 3600, label: '1 Hour', desc: 'Short-lived cache for fresh trending feeds' },
  { value: 43200, label: '12 Hours', desc: 'Half-day persistence' },
  { value: 86400, label: '24 Hours', desc: 'Recommended daily cache window' },
  { value: 604800, label: '7 Days', desc: 'Long-term persistence across sessions' },
  { value: 0, label: 'Infinite', desc: 'Never expire until manually cleared' },
];

const DISK_QUOTA_OPTIONS: { value: MaxDiskSizeMbOption; label: string }[] = [
  { value: 250, label: '250 MB' },
  { value: 500, label: '500 MB' },
  { value: 1024, label: '1 GB' },
  { value: 2048, label: '2 GB' },
  { value: 5120, label: '5 GB' },
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) {
    const kb = bytes / 1024;
    return `${kb.toFixed(1)} KB`;
  }
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

export const ImageLoadingSettingsModal: React.FC<ImageLoadingSettingsModalProps> = ({
  isOpen,
  initialTab = 'loader',
  settings,
  onChange,
  onReset,
  onClose,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<PerformanceModalTab>(initialTab);
  const [cacheStats, setCacheStats] = useState<CacheStatsResponse | null>(null);
  const [idbStats, setIdbStats] = useState<{ entries: number; sizeBytes: number }>({
    entries: 0,
    sizeBytes: 0,
  });
  const [browserStorageStats, setBrowserStorageStats] = useState<BrowserLocalStorageStats>({
    localStorageKeys: 0,
    localStorageBytes: 0,
    sessionStorageKeys: 0,
    sessionStorageBytes: 0,
    totalKeys: 0,
    totalBytes: 0,
  });
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [isPrewarming, setIsPrewarming] = useState(false);
  const [isClearing, setIsClearing] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const fetchAllCacheStats = useCallback(async () => {
    setIsLoadingStats(true);
    try {
      const [serverRes, idbRes] = await Promise.all([
        fetch('/api/cache/stats').then((r) => r.json()).catch(() => null),
        getIdbCacheStats(),
      ]);
      if (serverRes && serverRes.success) {
        setCacheStats(serverRes);
      }
      setIdbStats(idbRes);
      setBrowserStorageStats(getBrowserLocalStorageStats());
    } catch {
      // ignore
    } finally {
      setIsLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchAllCacheStats();
    }
  }, [isOpen, fetchAllCacheStats]);

  if (!isOpen) return null;

  const updateField = <K extends keyof ImageLoadingSettings>(
    key: K,
    value: ImageLoadingSettings[K]
  ) => {
    onChange({
      ...settings,
      [key]: value,
    });
  };

  const handleUpdateServerCacheConfig = async (patch: Partial<CacheConfig>) => {
    try {
      const res = await fetch('/api/cache/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data && data.success) {
        setCacheStats(data);
        onShowToast?.('Updated disk cache configuration');
      }
    } catch {
      onShowToast?.('Failed to update disk cache config');
    }
  };

  const handleClearServerCache = async (target: 'all' | 'json' | 'images') => {
    setIsClearing(target);
    try {
      const res = await fetch('/api/cache/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (target === 'all') {
        await clearIdbCache();
      }
      await fetchAllCacheStats();
      if (data && data.success) {
        onShowToast?.(
          target === 'all'
            ? 'Cleared all Disk JSON, Image, and Browser IndexedDB caches'
            : target === 'json'
            ? 'Cleared scraped Search & Gallery JSON Disk Cache'
            : 'Cleared Thumbnail & Proxy Image Disk Cache'
        );
      }
    } catch {
      onShowToast?.('Failed to clear cache');
    } finally {
      setIsClearing(null);
    }
  };

  const handleClearIdbOnly = async () => {
    setIsClearing('idb');
    try {
      await clearIdbCache();
      await fetchAllCacheStats();
      onShowToast?.('Cleared Browser IndexedDB persistent cache');
    } finally {
      setIsClearing(null);
    }
  };

  const handlePurgeIdbAndLocalStorage = async () => {
    setIsClearing('idb_localstorage');
    try {
      const result = await purgeBrowserIdbAndLocalStorage();
      await fetchAllCacheStats();
      const freedMb = (result.freedBytes / (1024 * 1024)).toFixed(2);
      onShowToast?.(
        `Purged Browser IndexedDB (${result.purgedIdbEntries} entries) & LocalStorage (${result.purgedStorageKeys} keys) — Freed ${freedMb} MB`
      );
    } finally {
      setIsClearing(null);
    }
  };

  const handlePrewarmPool = async () => {
    setIsPrewarming(true);
    try {
      const res = await fetch('/api/cache/prewarm', { method: 'POST' });
      const data = await res.json();
      if (data && data.prewarmedHosts) {
        setCacheStats((prev) =>
          prev ? { ...prev, prewarmedHosts: data.prewarmedHosts } : prev
        );
        onShowToast?.('Pre-warmed HTTP Keep-Alive sockets across all 4 providers');
      }
    } catch {
      onShowToast?.('Failed to pre-warm connections');
    } finally {
      setIsPrewarming(false);
    }
  };

  const handleDownloadExeBuildScript = () => {
    const batScript = `@echo off
title Multi-Site PP Search & Google Sheets Exporter - Windows Desktop (.EXE) Builder
color 0D

echo ============================================================================
echo   MULTI-SITE PP SEARCH ^& GOOGLE SHEETS EXPORTER - WINDOWS .EXE BUILDER
echo   Includes: 3-Tier Persistent Disk Cache + IndexedDB + HTTP Keep-Alive Pool
echo ============================================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js 20+ from https://nodejs.org/
    pause
    exit /b 1
)

echo [1/3] Installing dependencies and Electron packaging tools...
call npm install
call npm install --save-dev electron electron-builder

echo.
echo [2/3] Building optimized production frontend bundle (Vite)...
call npm run build

echo.
echo [3/3] Packaging Windows Desktop Installer (.exe) and Portable executable...
call npx electron-builder --win --x64

echo.
echo ============================================================================
echo   SUCCESS! Your Windows .EXE Installer and Portable App are ready inside:
echo   .\\release\\
echo ============================================================================
pause
`;
    const blob = new Blob([batScript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'build-windows-exe.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast?.('Downloaded build-windows-exe.bat compiler script');
  };

  const serverConfig: CacheConfig = cacheStats?.config || DEFAULT_CACHE_CONFIG;
  const totalDiskBytes = cacheStats?.totalSizeBytes || 0;
  const totalBrowserBytes = idbStats.sizeBytes + browserStorageStats.totalBytes;
  const totalCachedBytesAllTiers = totalDiskBytes + totalBrowserBytes;
  const totalCachedMbFormatted = `${(totalCachedBytesAllTiers / (1024 * 1024)).toFixed(2)} MB`;
  const totalBrowserCachedMbFormatted = `${(totalBrowserBytes / (1024 * 1024)).toFixed(2)} MB`;
  const maxQuotaBytes = (serverConfig.maxDiskSizeMb || 1024) * 1024 * 1024;
  const quotaPercentage = Math.min(100, (totalDiskBytes / Math.max(1, maxQuotaBytes)) * 100);
  const totalLookups = (cacheStats?.hits || 0) + (cacheStats?.misses || 0);
  const hitRatePct = totalLookups > 0 ? Math.round(((cacheStats?.hits || 0) / totalLookups) * 100) : 0;

  const isElectronRuntime =
    typeof window !== 'undefined' && Boolean((window as any).electronDesktop?.isElectron);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-950/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-fuchsia-950/80 border border-fuchsia-800/50 text-fuchsia-400">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Performance, Disk Cache &amp; Windows .EXE Center</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Configure thumbnail batch loading, local disk &amp; IndexedDB caching, HTTP Keep-Alive pooling, and .EXE installer packaging.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 bg-zinc-950/40 border-b border-zinc-800 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('loader')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'loader'
                ? 'bg-fuchsia-600 text-white shadow-md shadow-fuchsia-950/50'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>1. Thumbnail &amp; Batch Loader</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cache')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'cache'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>2. Disk &amp; IndexedDB Cache</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-black/30 tabular-nums">
              {totalCachedMbFormatted}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('exe')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'exe'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/50'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>3. Windows .EXE Installer</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {/* ========================================== */}
          {/* TAB 1: THUMBNAIL & BATCH LOADER            */}
          {/* ========================================== */}
          {activeTab === 'loader' && (
            <>
              <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-800/50 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-emerald-200">
                    Strict Thumbnail-Only Loader Active
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    All grids, list tables, gallery cards, and gallery inspection modals strictly load lightweight thumbnails (never full 1280p+ images). Full HD images load only in the fullscreen Lightbox and remain intact for Google Sheets export.
                  </p>
                </div>
              </div>

              {/* 1. Thumbnail Resolution Tier */}
              <div className="space-y-2">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Thumbnail Resolution Tier (Grids &amp; Modals)</span>
                  </span>
                  <span className="font-mono text-[11px] text-fuchsia-300 tabular-nums">
                    {settings.thumbQuality}px Thumbnails
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        value: '300' as ThumbnailQualityTier,
                        label: '300px Ultra-Fast Thumb',
                        desc: 'Smallest payload (~18 KB). Fastest possible loading for 10-col & 9-col grids.',
                      },
                      {
                        value: '460' as ThumbnailQualityTier,
                        label: '460px Crisp Thumb',
                        desc: 'Sharp preview detail (~42 KB) while staying 85% lighter than full HD.',
                      },
                    ]
                  ).map((opt) => {
                    const active = settings.thumbQuality === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateField('thumbQuality', opt.value)}
                        className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 ${
                          active
                            ? 'bg-fuchsia-950/40 border-fuchsia-500 ring-1 ring-fuchsia-500/30 text-white'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs">{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                        </div>
                        <span className="text-[11px] text-zinc-400 leading-snug">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Loading Order Mode */}
              <div className="space-y-2">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Loading Order Mode</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {settings.orderMode === 'sequential' ? 'Sequential (#1 → #2...)' : 'Parallel Lazy'}
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        value: 'sequential' as LoadingOrderMode,
                        label: 'Row-by-Row Ordered Batches',
                        desc: 'Loads top visible rows first (#1, #2, #3...) in sequence with scroll-ahead priority.',
                      },
                      {
                        value: 'parallel' as LoadingOrderMode,
                        label: 'Parallel Viewport Loading',
                        desc: 'Unlocks all slots simultaneously using native browser lazy loading.',
                      },
                    ]
                  ).map((opt) => {
                    const active = settings.orderMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateField('orderMode', opt.value)}
                        className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 ${
                          active
                            ? 'bg-fuchsia-950/40 border-fuchsia-500 ring-1 ring-fuchsia-500/30 text-white'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs">{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                        </div>
                        <span className="text-[11px] text-zinc-400 leading-snug">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Sequential Batch Size */}
              <div className="space-y-2">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>Row Batch Size (Images per Sequential Wave)</span>
                  </span>
                  <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                    {settings.batchSize === 'auto' ? 'Auto (12–20 by grid)' : `${settings.batchSize} thumbs / batch`}
                  </span>
                </label>

                <div className="grid grid-cols-5 gap-2">
                  {(['auto', 10, 15, 20, 30] as BatchSizeOption[]).map((sizeOpt) => {
                    const active = settings.batchSize === sizeOpt;
                    return (
                      <button
                        key={String(sizeOpt)}
                        type="button"
                        onClick={() => updateField('batchSize', sizeOpt)}
                        className={`py-2 px-2.5 rounded-xl border font-mono text-xs font-semibold transition-all text-center tabular-nums ${
                          active
                            ? 'bg-fuchsia-600 border-fuchsia-400 text-white shadow-md'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {sizeOpt === 'auto' ? 'Auto' : `${sizeOpt}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Batch Timeout Speed & Background Preloading */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-zinc-200 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Batch Timeout Speed</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { value: 600 as BatchTimeoutOption, label: 'Fast (0.6s)' },
                        { value: 1200 as BatchTimeoutOption, label: 'Balanced (1.2s)' },
                        { value: 2500 as BatchTimeoutOption, label: 'Strict (2.5s)' },
                      ]
                    ).map((t) => {
                      const active = settings.batchTimeoutMs === t.value;
                      return (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => updateField('batchTimeoutMs', t.value)}
                          className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition-all text-center tabular-nums ${
                            active
                              ? 'bg-fuchsia-600 border-fuchsia-400 text-white shadow-sm'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-zinc-200 font-semibold">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Top-Row Thumbnail Preloader</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => updateField('enablePreload', !settings.enablePreload)}
                    className={`w-full py-2 px-3 rounded-xl border flex items-center justify-between transition-all ${
                      settings.enablePreload
                        ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <span className="font-semibold text-xs">
                      {settings.enablePreload ? 'Pre-Warming Enabled' : 'Pre-Warming Disabled'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        settings.enablePreload
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {settings.enablePreload ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 5. Shimmer Index Numbers Toggle */}
              <div className="space-y-2 pt-1 border-t border-zinc-800/80">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Shimmer Skeleton Index Numbers (#1, #2...)</span>
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateField('showShimmerNumbers', settings.showShimmerNumbers === false)
                  }
                  className={`w-full py-2.5 px-3.5 rounded-xl border flex items-center justify-between transition-all ${
                    settings.showShimmerNumbers !== false
                      ? 'bg-fuchsia-950/40 border-fuchsia-500/60 text-fuchsia-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-semibold text-xs text-white">
                      {settings.showShimmerNumbers !== false
                        ? 'Show Shimmer Index Numbers (#1, #2, #3...)'
                        : 'Clean Shimmer Skeleton (Hide Index Numbers)'}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Displays item order number inside each loading box while waiting for its batch.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ml-3 ${
                      settings.showShimmerNumbers !== false
                        ? 'bg-fuchsia-600 text-white'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {settings.showShimmerNumbers !== false ? 'SHOWN' : 'HIDDEN'}
                  </span>
                </button>
              </div>

              {/* 6. Lazy-Load Blur-Up Data URI Placeholder Toggle */}
              <div className="space-y-2 pt-1 border-t border-zinc-800/80">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Lazy-Load Blur-Up Data URI Placeholder</span>
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateField('enableBlurUpPlaceholder', settings.enableBlurUpPlaceholder === false)
                  }
                  className={`w-full py-2.5 px-3.5 rounded-xl border flex items-center justify-between transition-all ${
                    settings.enableBlurUpPlaceholder !== false
                      ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-semibold text-xs text-white">
                      {settings.enableBlurUpPlaceholder !== false
                        ? 'Blur-Up Low-Res Data URI Preview Active'
                        : 'Solid Dark Skeleton (No Blur-Up Data URI)'}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Renders an instant zero-network low-resolution data URI thumbnail that smoothly unblurs and cross-fades as the high-quality thumbnail arrives from cache or server.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ml-3 ${
                      settings.enableBlurUpPlaceholder !== false
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {settings.enableBlurUpPlaceholder !== false ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* ========================================== */}
          {/* TAB 2: DISK & INDEXEDDB CACHE CONTROLS     */}
          {/* ========================================== */}
          {activeTab === 'cache' && (
            <div className="space-y-5">
              {/* Total Cached Data Size (MB) Status Banner & 1-Click Browser IndexedDB + LocalStorage Purge */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-fuchsia-950/45 via-zinc-950 to-emerald-950/40 border border-fuchsia-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-inner">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-600/60 text-emerald-300 font-mono text-xs font-bold tabular-nums">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Total Cached Data: {totalCachedMbFormatted}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-fuchsia-950/80 border border-fuchsia-700/50 text-fuchsia-300 font-mono text-[11px] tabular-nums">
                      Browser: {totalBrowserCachedMbFormatted} ({idbStats.entries} IDB · {browserStorageStats.totalKeys} Keys)
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    Combined footprint across Browser IndexedDB, LocalStorage/SessionStorage keys, and Local Disk JSON/Image cache.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handlePurgeIdbAndLocalStorage}
                  disabled={isClearing !== null}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 active:scale-98 text-white text-xs font-bold shadow-lg shadow-fuchsia-950/60 border border-fuchsia-400/50 transition-all shrink-0 disabled:opacity-50"
                  title="One-click purge of Browser IndexedDB cache and all available localStorage / sessionStorage keys"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isClearing === 'idb_localstorage'
                      ? 'Purging Browser Storage...'
                      : 'Purge IndexedDB & LocalStorage'}
                  </span>
                </button>
              </div>

              {/* Storage Overview Meter */}
              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-white text-xs">
                      Multi-Tier Cache Telemetry &amp; Disk Storage Quota
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchAllCacheStats}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-[11px] transition-colors"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingStats ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-zinc-300">
                      Disk Used: <strong className="text-emerald-400">{(totalDiskBytes / (1024 * 1024)).toFixed(2)} MB</strong> / {serverConfig.maxDiskSizeMb >= 1024 ? `${serverConfig.maxDiskSizeMb / 1024} GB` : `${serverConfig.maxDiskSizeMb} MB`}
                    </span>
                    <span className="text-zinc-400">
                      Session Hit Ratio: <strong className="text-fuchsia-300">{hitRatePct}%</strong> ({cacheStats?.hits || 0} hits · {cacheStats?.imageHits || 0} img hits)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-fuchsia-500 transition-all duration-200"
                      style={{ width: `${Math.max(2, quotaPercentage)}%` }}
                    />
                  </div>
                </div>

                {/* 4-Tier Breakdown Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/90 flex flex-col justify-between">
                    <span className="text-[10px] text-zinc-400 font-medium">L1 Browser IndexedDB</span>
                    <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                      <span className="text-xs font-bold text-white">{(idbStats.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                      <span className="text-[10px] text-fuchsia-400">{idbStats.entries} queries</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/90 flex flex-col justify-between">
                    <span className="text-[10px] text-zinc-400 font-medium">Local &amp; Session Keys</span>
                    <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                      <span className="text-xs font-bold text-white">{(browserStorageStats.totalBytes / (1024 * 1024)).toFixed(2)} MB</span>
                      <span className="text-[10px] text-pink-400">{browserStorageStats.totalKeys} keys</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/90 flex flex-col justify-between">
                    <span className="text-[10px] text-zinc-400 font-medium">L2 Disk JSON Cache</span>
                    <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                      <span className="text-xs font-bold text-white">{((cacheStats?.jsonSizeBytes || 0) / (1024 * 1024)).toFixed(2)} MB</span>
                      <span className="text-[10px] text-emerald-400">{cacheStats?.jsonEntries || 0} files</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/90 flex flex-col justify-between">
                    <span className="text-[10px] text-zinc-400 font-medium">L3 Disk Image Cache</span>
                    <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                      <span className="text-xs font-bold text-white">{((cacheStats?.imageSizeBytes || 0) / (1024 * 1024)).toFixed(2)} MB</span>
                      <span className="text-[10px] text-amber-400">{cacheStats?.imageEntries || 0} thumbs</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cache Layer Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Toggle 1: Server Disk JSON Cache */}
                <button
                  type="button"
                  onClick={() => handleUpdateServerCacheConfig({ enabled: !serverConfig.enabled })}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                    serverConfig.enabled
                      ? 'bg-emerald-950/35 border-emerald-600/60 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs">Local Disk Search &amp; Gallery Cache</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Saves scraped JSON results to disk (.cache/json)
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      serverConfig.enabled ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {serverConfig.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Toggle 2: Browser IndexedDB Cache */}
                <button
                  type="button"
                  onClick={() => updateField('enableIndexedDbCache', !settings.enableIndexedDbCache)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                    settings.enableIndexedDbCache
                      ? 'bg-fuchsia-950/35 border-fuchsia-600/60 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs">Browser IndexedDB Instant Cache</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Instant &lt;30ms startup &amp; zero-network repeat queries
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      settings.enableIndexedDbCache ? 'bg-fuchsia-600 text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {settings.enableIndexedDbCache ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Toggle 3: Disk Proxy Image Cache */}
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateServerCacheConfig({ cacheImagesOnDisk: !serverConfig.cacheImagesOnDisk })
                  }
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                    serverConfig.cacheImagesOnDisk
                      ? 'bg-emerald-950/35 border-emerald-600/60 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs">Disk Cache for Proxy Images</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Stores proxied thumbnails on local disk (.cache/images)
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      serverConfig.cacheImagesOnDisk ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {serverConfig.cacheImagesOnDisk ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Toggle 4: Route All Grid Thumbnails Through Local Disk Cache */}
                <button
                  type="button"
                  onClick={() => updateField('diskCacheAllThumbnails', !settings.diskCacheAllThumbnails)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                    settings.diskCacheAllThumbnails
                      ? 'bg-amber-950/35 border-amber-500/60 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs">Offline Turbo: Disk-Cache All Thumbs</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Routes every browsed grid thumbnail through local disk cache
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      settings.diskCacheAllThumbnails ? 'bg-amber-600 text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {settings.diskCacheAllThumbnails ? 'TURBO' : 'AUTO'}
                  </span>
                </button>
              </div>

              {/* Cache TTL Selector */}
              <div className="space-y-2">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Cache Expiration Time (TTL)</span>
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    {TTL_OPTIONS.find((o) => o.value === serverConfig.ttlSeconds)?.label || '24 Hours'}
                  </span>
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {TTL_OPTIONS.map((opt) => {
                    const active = serverConfig.ttlSeconds === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleUpdateServerCacheConfig({ ttlSeconds: opt.value })}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all text-center ${
                          active
                            ? 'bg-emerald-600 border-emerald-400 text-white shadow-md'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                        title={opt.desc}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Max Disk Quota Selector */}
              <div className="space-y-2">
                <label className="flex items-center justify-between text-zinc-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Maximum Local Disk Cache Size (LRU Auto-Eviction)</span>
                  </span>
                  <span className="font-mono text-[11px] text-fuchsia-300 tabular-nums">
                    {serverConfig.maxDiskSizeMb >= 1024
                      ? `${serverConfig.maxDiskSizeMb / 1024} GB Max`
                      : `${serverConfig.maxDiskSizeMb} MB Max`}
                  </span>
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {DISK_QUOTA_OPTIONS.map((opt) => {
                    const active = serverConfig.maxDiskSizeMb === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleUpdateServerCacheConfig({ maxDiskSizeMb: opt.value })}
                        className={`py-2 px-2 rounded-xl border font-mono text-xs font-semibold transition-all text-center tabular-nums ${
                          active
                            ? 'bg-fuchsia-600 border-fuchsia-400 text-white shadow-md'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pre-Warmed HTTP Keep-Alive Connection Pool Status */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-white text-xs">
                      HTTP/HTTPS Keep-Alive Socket Pool (maxSockets: 64)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrewarmPool}
                    disabled={isPrewarming}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-700/60 text-emerald-200 text-[11px] font-semibold transition-colors disabled:opacity-50"
                  >
                    <Zap className={`w-3 h-3 text-emerald-400 ${isPrewarming ? 'animate-pulse' : ''}`} />
                    <span>{isPrewarming ? 'Warming Sockets...' : 'Pre-Warm Sockets Now'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {(cacheStats?.prewarmedHosts || []).map((h) => (
                    <div
                      key={h.host}
                      className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 flex flex-col justify-between"
                    >
                      <span className="text-[10px] font-semibold text-zinc-300 truncate">
                        {h.label}
                      </span>
                      <div className="flex items-center justify-between mt-1 font-mono text-[10px] tabular-nums">
                        <span className={h.reachable ? 'text-emerald-400' : 'text-amber-400'}>
                          {h.reachable ? 'READY' : 'STANDBY'}
                        </span>
                        <span className="text-zinc-400">
                          {h.latencyMs > 0 ? `${h.latencyMs}ms` : 'Pool'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 1-Click Granular Cache Purge Buttons */}
              <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleClearServerCache('json')}
                    disabled={isClearing !== null}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Clear JSON ({cacheStats?.jsonEntries || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleClearServerCache('images')}
                    disabled={isClearing !== null}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Clear Images ({cacheStats?.imageEntries || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearIdbOnly}
                    disabled={isClearing !== null}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Clear IndexedDB ({idbStats.entries})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleClearServerCache('all')}
                  disabled={isClearing !== null}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-950/70 hover:bg-red-900/70 border border-red-800/70 text-red-200 text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>Purge All Caches</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* TAB 3: WINDOWS .EXE DESKTOP BUILDER        */}
          {/* ========================================== */}
          {activeTab === 'exe' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-indigo-950/35 border border-indigo-700/50 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Monitor className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-white text-sm">
                        Electron Windows Desktop Application (.EXE) Ready
                      </p>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-600 text-white">
                        {isElectronRuntime ? 'RUNNING IN .EXE DESKTOP' : 'WEB / CLOUD PREVIEW'}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      This project is pre-configured with an embedded Electron desktop shell (<code className="text-indigo-300 font-mono">electron/main.cjs</code>) and <code className="text-indigo-300 font-mono">electron-builder</code> Windows NSIS Installer + Portable <code className="text-indigo-300 font-mono">.exe</code> targets. When launched as an <code className="text-indigo-300 font-mono">.exe</code> on your Windows PC, the local Express server and persistent disk cache run natively inside <code className="text-indigo-300 font-mono">%APPDATA%\Multi-Site PP Search\.cache</code>.
                    </p>
                  </div>
                </div>
              </div>

              {/* 1-Click Build Steps on Windows PC */}
              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>How to Compile Your Windows .EXE Installer on Your PC</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadExeBuildScript}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download 1-Click build-windows-exe.bat</span>
                  </button>
                </div>

                <ol className="space-y-2 text-[11px] text-zinc-300 list-decimal list-inside">
                  <li>
                    Export or clone this project folder to your Windows PC (requires Node.js 20+).
                  </li>
                  <li>
                    Double-click <strong className="text-white font-mono">build-windows-exe.bat</strong> in the project root (or download it above), or run the command below in your terminal:
                  </li>
                </ol>

                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2 font-mono text-xs text-emerald-300">
                  <code>npm install &amp;&amp; npm install -D electron electron-builder &amp;&amp; npm run dist:exe</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        'npm install && npm install -D electron electron-builder && npm run dist:exe'
                      );
                      onShowToast?.('Copied Windows .EXE build command to clipboard');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-sans font-medium flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
                    <p className="font-bold text-white text-xs">1. Full Windows Setup Installer (.exe)</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Generated in <code className="text-indigo-300 font-mono">release/Multi-Site PP Search Setup 1.0.0.exe</code> with Desktop &amp; Start Menu shortcuts.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
                    <p className="font-bold text-white text-xs">2. Standalone Portable Executable (.exe)</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Generated in <code className="text-indigo-300 font-mono">release/Multi-Site PP Search 1.0.0.exe</code> — run directly from any folder or USB drive without installation.
                    </p>
                  </div>
                </div>

                {cacheStats?.cacheDir && (
                  <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="flex items-center gap-1.5 truncate">
                      <FolderOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Active Server Disk Cache Path:</span>
                      <code className="text-zinc-200 font-mono truncate">{cacheStats.cacheDir}</code>
                    </span>
                    {isElectronRuntime && (
                      <button
                        type="button"
                        onClick={() => (window as any).electronDesktop?.openCacheFolder?.()}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-semibold shrink-0"
                      >
                        Open Folder
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/80 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Loader Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 text-white text-xs font-semibold shadow-lg shadow-fuchsia-600/25 transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
