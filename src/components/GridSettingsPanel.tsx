import React from 'react';
import {
  X,
  LayoutGrid,
  RotateCcw,
  Eye,
  EyeOff,
  Shield,
  SlidersHorizontal,
  Check,
  List,
} from 'lucide-react';
import {
  GridSettings,
  DEFAULT_GRID_SETTINGS,
  GridColumnsOption,
  GridAspectRatio,
  GridGapSize,
  GridCornerRadius,
  ViewLayout,
  ImageFitMode,
  NsfwMode,
  PageSizeOption,
  PAGE_SIZE_OPTIONS,
  ImageLoadingSettings,
} from '../types';

interface GridSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  gridSettings: GridSettings;
  onUpdateGridSettings: (next: GridSettings) => void;
  viewLayout: ViewLayout;
  onViewLayoutChange: (layout: ViewLayout) => void;
  fitMode: ImageFitMode;
  onFitModeChange: (fit: ImageFitMode) => void;
  nsfwMode: NsfwMode;
  onNsfwModeChange: (mode: NsfwMode) => void;
  pageSize: PageSizeOption;
  onPageSizeChange: (size: PageSizeOption) => void;
  loadingSettings: ImageLoadingSettings;
  onUpdateLoadingSettings: (next: ImageLoadingSettings) => void;
  onOpenLoaderAndCache: () => void;
}

const COLUMN_OPTIONS: { value: GridColumnsOption; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
  { value: 8, label: '8' },
  { value: 10, label: '10' },
  { value: 12, label: '12' },
];

const ASPECT_OPTIONS: { value: GridAspectRatio; label: string; hint: string }[] = [
  { value: 'auto', label: 'Auto', hint: 'Natural' },
  { value: '2/3', label: '2:3', hint: 'Tall' },
  { value: '3/4', label: '3:4', hint: 'Portrait' },
  { value: '1/1', label: '1:1', hint: 'Square' },
  { value: '4/3', label: '4:3', hint: 'Classic' },
  { value: '16/10', label: '16:10', hint: 'Wide' },
];

const GAP_OPTIONS: { value: GridGapSize; label: string }[] = [
  { value: 'none', label: 'Flush (2px)' },
  { value: 'tight', label: 'Tight (6px)' },
  { value: 'normal', label: 'Normal (12px)' },
  { value: 'airy', label: 'Airy (20px)' },
];

const RADIUS_OPTIONS: { value: GridCornerRadius; label: string }[] = [
  { value: 'none', label: 'Sharp' },
  { value: 'sm', label: 'Subtle' },
  { value: 'lg', label: 'Rounded' },
];

export const GridSettingsPanel: React.FC<GridSettingsPanelProps> = ({
  isOpen,
  onClose,
  gridSettings,
  onUpdateGridSettings,
  viewLayout,
  onViewLayoutChange,
  fitMode,
  onFitModeChange,
  nsfwMode,
  onNsfwModeChange,
  pageSize,
  onPageSizeChange,
  loadingSettings,
  onUpdateLoadingSettings,
  onOpenLoaderAndCache,
}) => {
  if (!isOpen) return null;

  const update = (patch: Partial<GridSettings>) => {
    onUpdateGridSettings({ ...gridSettings, ...patch });
  };

  const handleReset = () => {
    onUpdateGridSettings(DEFAULT_GRID_SETTINGS);
    onViewLayoutChange('grid-mini');
    onFitModeChange('smart');
    onPageSizeChange(100);
  };

  const applyQuickPreset = (preset: 'natural' | 'dense' | 'gallery' | 'minimal') => {
    if (preset === 'natural') {
      onViewLayoutChange('grid-compact');
      onFitModeChange('contain');
      update({
        columns: 5,
        aspectRatio: 'auto',
        gap: 'normal',
        cornerRadius: 'sm',
        cleanMode: false,
        showCardFooter: true,
        showTopBadges: true,
      });
    } else if (preset === 'dense') {
      onViewLayoutChange('grid-mini');
      onFitModeChange('smart');
      update({
        columns: 10,
        aspectRatio: '3/4',
        gap: 'tight',
        cornerRadius: 'sm',
        cleanMode: false,
        showCardFooter: false,
        showTopBadges: true,
      });
    } else if (preset === 'gallery') {
      onViewLayoutChange('grid-large');
      onFitModeChange('contain');
      update({
        columns: 4,
        aspectRatio: 'auto',
        gap: 'airy',
        cornerRadius: 'lg',
        cleanMode: false,
        showCardFooter: true,
        showTopBadges: true,
      });
    } else {
      onViewLayoutChange('grid-compact');
      onFitModeChange('contain');
      update({
        columns: 6,
        aspectRatio: 'auto',
        gap: 'tight',
        cornerRadius: 'sm',
        cleanMode: true,
        showCardFooter: false,
        showTopBadges: false,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06080D]/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#121521] border border-[#262C42] rounded-xl shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0A0C12] border-b border-[#262C42] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="w-4 h-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Grid &amp; Visibility Settings</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#171B2B] hover:bg-[#1E2438] border border-[#262C42] text-[#C7CCDC] hover:text-white transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#8C93A8] hover:text-white hover:bg-[#171B2B] transition-colors"
              aria-label="Close Grid Settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Quick 1-Click Presets */}
          <div className="space-y-1.5">
            <span className="font-semibold text-zinc-200 block">Quick Layout Presets</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => applyQuickPreset('natural')}
                className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-fuchsia-500/60 text-left transition-colors"
              >
                <div className="font-semibold text-zinc-100">Natural Uncropped</div>
                <div className="text-[10px] text-zinc-400">5 col · Auto aspect · Zero crop</div>
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('dense')}
                className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-fuchsia-500/60 text-left transition-colors"
              >
                <div className="font-semibold text-zinc-100">10x Compact Wall</div>
                <div className="text-[10px] text-zinc-400">10 col · Max throughput</div>
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('gallery')}
                className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-fuchsia-500/60 text-left transition-colors"
              >
                <div className="font-semibold text-zinc-100">Large Detail View</div>
                <div className="text-[10px] text-zinc-400">4 col · Airy · Full photo</div>
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('minimal')}
                className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-emerald-500/60 text-left transition-colors"
              >
                <div className="font-semibold text-emerald-300">Clean Photo-Only</div>
                <div className="text-[10px] text-zinc-400">6 col · Hover overlays only</div>
              </button>
            </div>
          </div>

          <div className="border-t border-zinc-800" />

          {/* 1. Columns per Row & View Preset */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200">Columns per Row</span>
              <span className="font-mono text-zinc-400 tabular-nums">
                {gridSettings.columns === 'auto'
                  ? `Auto (${viewLayout.replace('grid-', '')})`
                  : `${gridSettings.columns} columns`}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
              {COLUMN_OPTIONS.map((opt) => {
                const active = gridSettings.columns === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      update({ columns: opt.value });
                      if (viewLayout === 'list' && opt.value !== 'auto') {
                        onViewLayoutChange('grid-mini');
                      }
                    }}
                    className={`py-1.5 px-2 rounded-md border font-mono font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#7C3AED] border-violet-400 text-white'
                        : 'bg-[#0A0C12] border-[#262C42] text-[#C7CCDC] hover:border-violet-500/60 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                {(
                  [
                    { id: 'grid-mini', label: '10x Mini' },
                    { id: 'grid-compact', label: '6x Compact' },
                    { id: 'grid-normal', label: '5x Standard' },
                    { id: 'grid-large', label: '3x Large' },
                    { id: 'list', label: 'Table' },
                  ] as { id: ViewLayout; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onViewLayoutChange(preset.id);
                      update({ columns: 'auto' });
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1 ${
                      viewLayout === preset.id && gridSettings.columns === 'auto'
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {preset.id === 'list' && <List className="w-3 h-3" />}
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                <span className="px-2 text-zinc-500">Per page:</span>
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onPageSizeChange(sz)}
                    className={`px-2 py-1 rounded-md font-mono tabular-nums transition-colors ${
                      pageSize === sz
                        ? 'bg-[#7C3AED] text-white font-semibold'
                        : 'text-[#8C93A8] hover:text-white'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-[#262C42]" />

          {/* 2. Card Aspect Ratio & Fit Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="font-semibold text-[#E6E8F0] block">Card Aspect Ratio</span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {ASPECT_OPTIONS.map((opt) => {
                  const active = gridSettings.aspectRatio === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update({ aspectRatio: opt.value })}
                      className={`py-1.5 px-1 rounded-md border text-center transition-colors ${
                        active
                          ? 'bg-[#7C3AED] border-violet-400 text-white font-semibold'
                          : 'bg-[#0A0C12] border-[#262C42] text-[#C7CCDC] hover:border-violet-500/60'
                      }`}
                    >
                      <div className="font-mono text-[11px]">{opt.label}</div>
                      <div className="text-[9px] opacity-75">{opt.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-semibold text-[#E6E8F0] block">Image Crop &amp; Fit</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'smart', label: 'Smart Fit', desc: 'Auto landscape' },
                    { id: 'contain', label: 'Fit Whole', desc: 'Zero crop' },
                    { id: 'cover', label: 'Fill Card', desc: 'Edge to edge' },
                  ] as { id: ImageFitMode; label: string; desc: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onFitModeChange(opt.id)}
                    className={`py-1.5 px-2 rounded-md border text-left transition-colors ${
                      fitMode === opt.id
                        ? 'bg-[#7C3AED] border-violet-400 text-white'
                        : 'bg-[#0A0C12] border-[#262C42] text-[#C7CCDC] hover:border-violet-500/60'
                    }`}
                  >
                    <div className="font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Card Spacing & Corner Radius */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="font-semibold text-zinc-200 block">Grid Spacing (Gap)</span>
              <div className="grid grid-cols-4 gap-1">
                {GAP_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => update({ gap: opt.value })}
                    className={`py-1.5 px-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                      gridSettings.gap === opt.value
                        ? 'bg-zinc-800 border-fuchsia-500 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-semibold text-zinc-200 block">Card Corners</span>
              <div className="grid grid-cols-3 gap-1">
                {RADIUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => update({ cornerRadius: opt.value })}
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors ${
                      gridSettings.cornerRadius === opt.value
                        ? 'bg-zinc-800 border-fuchsia-500 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-800" />

          {/* 4. Clean Visibility & Card Metadata Toggles */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200">Card Visibility &amp; Overlays</span>
              <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                {(
                  [
                    { id: 'revealed', label: 'Visible', icon: Eye },
                    { id: 'blurred', label: 'Blur', icon: EyeOff },
                    { id: 'hidden', label: 'Conceal', icon: Shield },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onNsfwModeChange(m.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        nsfwMode === m.id
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update({ cleanMode: !gridSettings.cleanMode })}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  gridSettings.cleanMode
                    ? 'bg-emerald-950/50 border-emerald-600/70 text-emerald-100'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="font-semibold">Clean Photo-Only Mode</div>
                  <div className="text-[10px] text-zinc-400">
                    Hide badges &amp; footers until hover for max clarity
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    gridSettings.cleanMode
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'border-zinc-700'
                  }`}
                >
                  {gridSettings.cleanMode && <Check className="w-3 h-3" />}
                </span>
              </button>

              <button
                type="button"
                onClick={() => update({ showCardFooter: !gridSettings.showCardFooter })}
                disabled={gridSettings.cleanMode}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors disabled:opacity-40 ${
                  gridSettings.showCardFooter && !gridSettings.cleanMode
                    ? 'bg-zinc-800/80 border-fuchsia-500/60 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="font-semibold">Show Titles &amp; Footer</div>
                  <div className="text-[10px] text-zinc-400">
                    Display title, gallery link &amp; tags below cards
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    gridSettings.showCardFooter && !gridSettings.cleanMode
                      ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                      : 'border-zinc-700'
                  }`}
                >
                  {gridSettings.showCardFooter && !gridSettings.cleanMode && (
                    <Check className="w-3 h-3" />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => update({ showTopBadges: !gridSettings.showTopBadges })}
                disabled={gridSettings.cleanMode}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors disabled:opacity-40 ${
                  gridSettings.showTopBadges && !gridSettings.cleanMode
                    ? 'bg-zinc-800/80 border-fuchsia-500/60 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="font-semibold">Show Index &amp; Site Badges</div>
                  <div className="text-[10px] text-zinc-400">
                    Display #number, orientation &amp; site overlay
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    gridSettings.showTopBadges && !gridSettings.cleanMode
                      ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                      : 'border-zinc-700'
                  }`}
                >
                  {gridSettings.showTopBadges && !gridSettings.cleanMode && (
                    <Check className="w-3 h-3" />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateLoadingSettings({
                    ...loadingSettings,
                    showShimmerNumbers: loadingSettings.showShimmerNumbers === false,
                  })
                }
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  loadingSettings.showShimmerNumbers !== false
                    ? 'bg-zinc-800/80 border-fuchsia-500/60 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="font-semibold">Show Loading #Numbers</div>
                  <div className="text-[10px] text-zinc-400">
                    Display #1, #2 index numbers while loading
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    loadingSettings.showShimmerNumbers !== false
                      ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                      : 'border-zinc-700'
                  }`}
                >
                  {loadingSettings.showShimmerNumbers !== false && <Check className="w-3 h-3" />}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#0A0C12] border-t border-[#262C42] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLoaderAndCache();
            }}
            className="flex items-center gap-1.5 text-[#8C93A8] hover:text-violet-300 transition-colors font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Thumbnail Quality ({loadingSettings.thumbQuality}px) &amp; Cache...</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
