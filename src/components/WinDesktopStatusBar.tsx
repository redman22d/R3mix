import React from 'react';
import {
  HardDrive,
  Database,
  CheckSquare,
  Layers,
  LayoutGrid,
  List,
  ShieldAlert,
  FolderDown,
  Loader2,
} from 'lucide-react';
import {
  AppWorkflowMode,
  ViewLayout,
  PageSizeOption,
  ThumbnailQualityTier,
  GridSettings,
} from '../types';
import { PerformanceModalTab } from './ImageLoadingSettingsModal';

interface WinDesktopStatusBarProps {
  workflowMode: AppWorkflowMode;
  isBusy: boolean;
  busyText?: string;
  totalPics: number;
  filteredPics: number;
  selectedPicsCount: number;
  discoveredGalleriesCount: number;
  selectedGalleriesCount: number;
  cacheSource?: 'idb' | 'memory' | 'disk' | 'live';
  cacheLatencyMs?: number;
  thumbQuality: ThumbnailQualityTier;
  blurUpEnabled: boolean;
  viewLayout: ViewLayout;
  onViewLayoutChange: (layout: ViewLayout) => void;
  pageSize: PageSizeOption;
  onPageSizeChange: (size: PageSizeOption) => void;
  gridSettings?: GridSettings;
  onOpenGridSettings?: () => void;
  onOpenPerformanceModal: (tab: PerformanceModalTab) => void;
  onOpenLocalDownload: () => void;
  onTriggerBossKey: () => void;
}

export const WinDesktopStatusBar: React.FC<WinDesktopStatusBarProps> = ({
  workflowMode,
  isBusy,
  busyText,
  totalPics,
  filteredPics,
  selectedPicsCount,
  discoveredGalleriesCount,
  selectedGalleriesCount,
  cacheSource,
  cacheLatencyMs,
  thumbQuality,
  blurUpEnabled,
  viewLayout,
  onViewLayoutChange,
  pageSize,
  onPageSizeChange,
  gridSettings,
  onOpenGridSettings,
  onOpenPerformanceModal,
  onOpenLocalDownload,
  onTriggerBossKey,
}) => {
  const getCacheLabel = () => {
    if (!cacheSource) return 'Engine Ready';
    if (cacheSource === 'idb') return `HIT: IndexedDB (${cacheLatencyMs ?? 2}ms)`;
    if (cacheSource === 'disk') return `HIT: Local Disk (${cacheLatencyMs ?? 12}ms)`;
    if (cacheSource === 'memory') return `HIT: RAM Cache (${cacheLatencyMs ?? 1}ms)`;
    return `LIVE SCRAPE (${cacheLatencyMs ? `${(cacheLatencyMs / 1000).toFixed(1)}s` : 'OK'})`;
  };

  const gridSummary = gridSettings
    ? `${gridSettings.columns === 'auto' ? 'Auto' : `${gridSettings.columns} col`}${gridSettings.cleanMode ? ' · Clean' : ''}`
    : 'Auto';

  return (
    <footer className="h-7 bg-[#121521]/95 backdrop-blur-xl border-t border-[#262C42] px-3 flex items-center justify-between text-[11px] text-[#8C93A8] select-none shrink-0 z-40">
      {/* Left: Activity, Cache Source, Grid Settings Summary & Loader */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5">
          {isBusy && <Loader2 className="w-3 h-3 text-violet-400 animate-spin shrink-0" />}
          <span className={`font-semibold truncate max-w-[220px] ${isBusy ? 'text-violet-300' : 'text-[#E6E8F0]'}`}>
            {isBusy ? busyText || 'Scraping providers...' : 'Ready'}
          </span>
        </div>

        <span className="text-[#262C42]">|</span>

        <button
          type="button"
          onClick={() => onOpenPerformanceModal('cache')}
          className="hidden sm:flex items-center gap-1 hover:text-emerald-300 transition-colors font-mono tabular-nums"
          title="Click to open Local Disk & IndexedDB Cache Manager"
        >
          <Database className="w-3 h-3 text-emerald-400" />
          <span>{getCacheLabel()}</span>
        </button>

        {onOpenGridSettings && (
          <>
            <span className="hidden md:inline text-[#262C42]">|</span>
            <button
              type="button"
              onClick={onOpenGridSettings}
              className="hidden md:flex items-center gap-1 hover:text-violet-300 transition-colors font-mono tabular-nums"
              title="Open Grid & Visibility Settings"
            >
              <LayoutGrid className="w-3 h-3 text-violet-400" />
              <span>Grid: {gridSummary}</span>
            </button>
          </>
        )}

        <span className="hidden lg:inline text-[#262C42]">|</span>

        <button
          type="button"
          onClick={() => onOpenPerformanceModal('loader')}
          className="hidden lg:flex items-center gap-1 hover:text-violet-300 transition-colors font-mono tabular-nums"
          title="Configure Thumbnail & Blur-Up Loader"
        >
          <HardDrive className="w-3 h-3 text-amber-400" />
          <span>
            {thumbQuality}px {blurUpEnabled ? '+ LQIP' : 'Direct'}
          </span>
        </button>
      </div>

      {/* Center / Right: Workspace Item Counts & Quick Density Controls */}
      <div className="flex items-center gap-3 shrink-0">
        {workflowMode === 'direct-images' ? (
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="flex items-center gap-1 text-[#C7CCDC]">
              <Layers className="w-3 h-3 text-violet-400" />
              <span>
                {filteredPics} / {totalPics} photos
              </span>
            </span>
            <span className="text-[#262C42]">·</span>
            <span className="flex items-center gap-1 text-emerald-300 font-semibold">
              <CheckSquare className="w-3 h-3 text-emerald-400" />
              <span>{selectedPicsCount} selected</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="text-[#C7CCDC]">{discoveredGalleriesCount} albums</span>
            <span className="text-[#262C42]">·</span>
            <span className="text-violet-300 font-semibold">
              {selectedGalleriesCount} albums selected
            </span>
          </div>
        )}

        <span className="hidden sm:inline text-[#262C42]">|</span>

        {/* Page Size Quick Switcher */}
        <div className="hidden sm:flex items-center gap-1 font-mono">
          {([100, 500, 1000] as PageSizeOption[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onPageSizeChange(sz)}
              className={`px-1.5 py-0.2 rounded text-[10px] transition-colors ${
                pageSize === sz
                  ? 'bg-[#7C3AED] text-white font-bold'
                  : 'text-[#8C93A8] hover:bg-[#171B2B] hover:text-[#E6E8F0]'
              }`}
              title={`Show ${sz} items per page`}
            >
              {sz}/p
            </button>
          ))}
        </div>

        <span className="hidden md:inline text-[#262C42]">|</span>

        {/* Grid Density Quick Switcher */}
        <div className="hidden md:flex items-center gap-1">
          <button
            type="button"
            onClick={() => onViewLayoutChange('grid-mini')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-0.5 ${
              viewLayout === 'grid-mini'
                ? 'bg-[#171B2B] text-violet-300 border border-violet-500/40'
                : 'text-[#8C93A8] hover:text-white'
            }`}
            title="10-Column Mini Grid"
          >
            <LayoutGrid className="w-3 h-3" />
            <span>10x</span>
          </button>
          <button
            type="button"
            onClick={() => onViewLayoutChange('grid-compact')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
              viewLayout === 'grid-compact'
                ? 'bg-[#171B2B] text-violet-300 border border-violet-500/40'
                : 'text-[#8C93A8] hover:text-white'
            }`}
            title="6-Column Compact Grid"
          >
            6x
          </button>
          <button
            type="button"
            onClick={() => onViewLayoutChange('list')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-0.5 ${
              viewLayout === 'list'
                ? 'bg-[#171B2B] text-violet-300 border border-violet-500/40'
                : 'text-[#8C93A8] hover:text-white'
            }`}
            title="Detailed Table List View"
          >
            <List className="w-3 h-3" />
          </button>
        </div>

        <span className="text-[#262C42]">|</span>

        {/* Quick Save to PC Folder Trigger */}
        <button
          type="button"
          onClick={onOpenLocalDownload}
          className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold"
          title="Save Selected Photos to Local PC Folder (Ctrl+D)"
        >
          <FolderDown className="w-3 h-3" />
          <span className="hidden sm:inline">PC Download</span>
        </button>

        {/* Boss Key Status Trigger */}
        <button
          type="button"
          onClick={onTriggerBossKey}
          className="flex items-center gap-1 text-amber-400 hover:text-amber-300 font-mono text-[10px]"
          title="Boss-Key Stealth Hide (Ctrl+Shift+X)"
        >
          <ShieldAlert className="w-3 h-3" />
          <span className="hidden lg:inline">Ctrl+Shift+X</span>
        </button>
      </div>
    </footer>
  );
};
