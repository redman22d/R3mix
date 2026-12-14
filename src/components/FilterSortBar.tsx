import React from 'react';
import {
  ArrowUpDown,
  Filter,
  Eye,
  EyeOff,
  Shield,
  LayoutGrid,
  Grid,
  Grid3x3,
  List,
  Search,
  CheckSquare,
  Square,
  Sparkles,
  Shuffle,
  Calendar,
  FileType,
  Compass,
  FileSignature,
  SplitSquareVertical,
  CheckCircle2,
  Link2,
  Globe,
  Tag,
  SlidersHorizontal,
  ChevronDown,
  Wrench,
  Layers,
  Wand2,
} from 'lucide-react';
import {
  SortOption,
  OrientationFilter,
  ImageTypeFilter,
  SelectionFilter,
  SourceFilter,
  SourceSite,
  NsfwMode,
  ViewLayout,
  ImageFitMode,
  ImageLoadingSettings,
  GridSettings,
  GridColumnsOption,
} from '../types';

interface FilterSortBarProps {
  // Stats
  totalCount: number;
  filteredCount: number;
  portraitCount: number;
  landscapeCount: number;
  squareCount: number;
  selectedCount: number;
  customNamesCount: number;
  compareCount: number;
  pornpicsCount?: number;
  babesourceCount?: number;
  eromeCount?: number;
  sexhdCount?: number;

  // Filter state
  filterText: string;
  onFilterTextChange: (val: string) => void;
  sourceFilter: SourceFilter;
  onSourceFilterChange: (val: SourceFilter) => void;
  selectedSites?: SourceSite[];
  onSitesChange?: (sites: SourceSite[]) => void;
  orientationFilter: OrientationFilter;
  onOrientationFilterChange: (val: OrientationFilter) => void;
  imageTypeFilter: ImageTypeFilter;
  onImageTypeFilterChange: (val: ImageTypeFilter) => void;
  selectionFilter: SelectionFilter;
  onSelectionFilterChange: (val: SelectionFilter) => void;

  // Sort state
  sortOption: SortOption;
  onSortOptionChange: (val: SortOption) => void;

  // NSFW state
  nsfwMode: NsfwMode;
  onNsfwModeChange: (val: NsfwMode) => void;

  // Layout state
  viewLayout: ViewLayout;
  onViewLayoutChange: (val: ViewLayout) => void;
  fitMode?: ImageFitMode;
  onFitModeChange?: (val: ImageFitMode) => void;

  // Infinite scroll
  infiniteScroll: boolean;
  onToggleInfiniteScroll: () => void;

  // Modals
  onOpenBatchRename: () => void;
  onOpenBulkTag?: () => void;
  customTagsCount?: number;
  onOpenCompare: () => void;
  onOpenValidator?: () => void;
  onOpenImportCdn?: () => void;
  loadingSettings?: ImageLoadingSettings;
  onOpenLoadingSettings?: () => void;
  gridSettings?: GridSettings;
  onChangeColumns?: (cols: GridColumnsOption) => void;
  onOpenGridSettings?: () => void;

  // Tag Filter
  tagFilter?: string;
  onTagFilterChange?: (tag: string) => void;
  availableTags?: string[];

  // Batch actions & Curation tools
  onSelectAllVisible: () => void;
  onDeselectAll: () => void;
  onInvertSelection: () => void;
  onSelectTopN: (count: number) => void;
  onDeduplicatePics?: () => void;
  onAutoHealPics?: () => void;
  isAutoHealing?: boolean;
}

export const FilterSortBar: React.FC<FilterSortBarProps> = ({
  totalCount,
  filteredCount,
  portraitCount,
  landscapeCount,
  squareCount,
  selectedCount,
  customNamesCount,
  compareCount,
  pornpicsCount = 0,
  babesourceCount = 0,
  eromeCount = 0,
  sexhdCount = 0,
  filterText,
  onFilterTextChange,
  sourceFilter,
  onSourceFilterChange,
  selectedSites = ['pornpics', 'babesource', 'erome', 'sexhd'],
  onSitesChange,
  orientationFilter,
  onOrientationFilterChange,
  imageTypeFilter,
  onImageTypeFilterChange,
  selectionFilter,
  onSelectionFilterChange,
  sortOption,
  onSortOptionChange,
  nsfwMode,
  onNsfwModeChange,
  viewLayout,
  onViewLayoutChange,
  fitMode = 'smart',
  onFitModeChange,
  infiniteScroll,
  onToggleInfiniteScroll,
  onOpenBatchRename,
  onOpenBulkTag,
  customTagsCount = 0,
  tagFilter = 'all',
  onTagFilterChange,
  availableTags = [],
  onOpenCompare,
  onOpenValidator,
  onOpenImportCdn,
  loadingSettings,
  onOpenLoadingSettings,
  gridSettings,
  onChangeColumns,
  onOpenGridSettings,
  onSelectAllVisible,
  onDeselectAll,
  onInvertSelection,
  onSelectTopN,
  onDeduplicatePics,
  onAutoHealPics,
  isAutoHealing = false,
}) => {
  const [topNDraft, setTopNDraft] = React.useState('50');
  const [showToolsMenu, setShowToolsMenu] = React.useState(false);

  const toolsBadgeCount = customNamesCount + customTagsCount + compareCount;

  const handleSelectSourceTab = (target: SourceFilter) => {
    onSourceFilterChange(target);
    if (target !== 'all' && onSitesChange && !selectedSites.includes(target as SourceSite)) {
      onSitesChange([...selectedSites, target as SourceSite]);
    }
  };

  const handleToggleSiteActive = (site: SourceSite, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onSitesChange) return;
    if (selectedSites.includes(site)) {
      if (selectedSites.length <= 1) return;
      const next = selectedSites.filter((s) => s !== site);
      onSitesChange(next);
      if (sourceFilter === site) {
        onSourceFilterChange('all');
      }
    } else {
      onSitesChange([...selectedSites, site]);
    }
  };

  const handleCustomTopNSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(topNDraft.trim(), 10);
    if (!isNaN(parsed) && parsed >= 1) {
      onSelectTopN(parsed);
    }
  };

  return (
    <div className="w-full bg-[#121521]/90 border border-[#262C42] rounded-xl p-2.5 space-y-2">
      {/* Top Row: Search In Results + Sort Dropdown + NSFW + Layout + Grid Settings + Tools */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2">
        {/* In-memory quick filter search input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#8C93A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => onFilterTextChange(e.target.value)}
            placeholder={`Filter ${totalCount} results...`}
            className="w-full bg-[#0A0C12] border border-[#262C42] focus:border-violet-500 rounded-lg pl-8 pr-7 py-1.5 text-xs text-[#E6E8F0] placeholder-[#6E768D] outline-none transition-colors"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => onFilterTextChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C93A8] hover:text-white text-xs px-1"
            >
              &times;
            </button>
          )}
        </div>

        {/* Right Controls: Sort + NSFW + Layout */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Sort Selector Dropdown */}
          <div className="flex items-center gap-1.5 bg-[#0A0C12] border border-[#262C42] rounded-xl px-2.5 py-1.5 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="text-zinc-400 hidden sm:inline">Sort:</span>
            <select
              value={sortOption}
              onChange={(e) => onSortOptionChange(e.target.value as SortOption)}
              className="bg-transparent text-white text-xs font-semibold outline-none cursor-pointer pr-1"
            >
              <option value="relevance" className="bg-zinc-900 text-zinc-200">
                Default / Relevance
              </option>
              <option value="site-priority" className="bg-zinc-900 text-zinc-200">
                Site Priority (Interleaved Order)
              </option>
              <option value="source-site" className="bg-zinc-900 text-zinc-200">
                Group by Website Source
              </option>
              <option value="date-desc" className="bg-zinc-900 text-zinc-200">
                Date: Newest First (High ID)
              </option>
              <option value="date-asc" className="bg-zinc-900 text-zinc-200">
                Date: Oldest First (Low ID)
              </option>
              <option value="title-asc" className="bg-zinc-900 text-zinc-200">
                Title: A to Z
              </option>
              <option value="title-desc" className="bg-zinc-900 text-zinc-200">
                Title: Z to A
              </option>
              <option value="portrait" className="bg-zinc-900 text-zinc-200">
                Orientation: Portrait First
              </option>
              <option value="landscape" className="bg-zinc-900 text-zinc-200">
                Orientation: Landscape First
              </option>
              <option value="ratio" className="bg-zinc-900 text-zinc-200">
                Aspect Ratio (Tallest first)
              </option>
              <option value="gallery" className="bg-zinc-900 text-zinc-200">
                Group by Gallery
              </option>
              <option value="random" className="bg-zinc-900 text-zinc-200">
                Random Shuffle
              </option>
            </select>
          </div>

          {/* Explicit / NSFW Mode Segmented Buttons */}
          <div className="flex items-center bg-[#0A0C12] border border-[#262C42] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onNsfwModeChange('revealed')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                nsfwMode === 'revealed'
                  ? 'bg-[#7C3AED] text-white shadow-md'
                  : 'text-[#8C93A8] hover:text-[#E6E8F0]'
              }`}
              title="Show direct uncensored explicit pictures (Full unblurred view)"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Explicit (Unblurred)</span>
            </button>

            <button
              type="button"
              onClick={() => onNsfwModeChange('blurred')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                nsfwMode === 'blurred'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Blur pictures for discreet browsing (hover or click to view)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Discreet Blur</span>
            </button>

            <button
              type="button"
              onClick={() => onNsfwModeChange('hidden')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                nsfwMode === 'hidden'
                  ? 'bg-zinc-700 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Conceal all images behind discrete place cards"
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Concealed</span>
            </button>
          </div>

          {/* View Layout Switcher */}
          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onViewLayoutChange('grid-mini')}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-all ${
                viewLayout === 'grid-mini'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Mini Grid (10 in a row - Ultra compact)"
            >
              <Grid3x3 className="w-3.5 h-3.5 text-fuchsia-400" />
              <span className="text-[10px] font-mono font-bold leading-none">10</span>
            </button>

            <button
              type="button"
              onClick={() => onViewLayoutChange('grid-compact')}
              className={`p-1.5 rounded-lg transition-all ${
                viewLayout === 'grid-compact'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Compact Grid (5-6 columns)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onViewLayoutChange('grid-normal')}
              className={`p-1.5 rounded-lg transition-all ${
                viewLayout === 'grid-normal'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Standard Grid (3-4 columns)"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onViewLayoutChange('list')}
              className={`p-1.5 rounded-lg transition-all ${
                viewLayout === 'list'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="List & Spreadsheet Table View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Inline Image Grid Columns Selector */}
          {onChangeColumns && gridSettings && (
            <div className="flex items-center gap-1.5 bg-[#0A0C12] border border-[#262C42] rounded-xl px-2.5 py-1.5 text-xs">
              <span className="text-zinc-500 text-[11px]">Cols:</span>
              <select
                value={String(gridSettings.columns)}
                onChange={(e) => {
                  const val = e.target.value;
                  const nextCols = val === 'auto' ? 'auto' : (Number(val) as GridColumnsOption);
                  onChangeColumns(nextCols);
                  if (viewLayout === 'list' && nextCols !== 'auto') {
                    onViewLayoutChange('grid-mini');
                  }
                }}
                className="bg-transparent text-xs font-mono font-semibold text-violet-300 focus:outline-none cursor-pointer tabular-nums"
                title="Set exact column count in Photo Grid"
              >
                <option value="auto" className="bg-[#121521] text-white">Auto</option>
                {[2, 3, 4, 5, 6, 8, 10, 12].map((col) => (
                  <option key={col} value={col} className="bg-[#121521] text-white">
                    {col} Cols
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Image Box Fit Mode (Smart Fit for Landscape / Contain / Cover) */}
          {onFitModeChange && viewLayout !== 'list' && (
            <div className="flex items-center bg-[#0A0C12] border border-[#262C42] rounded-xl p-0.5" title="Image Display Box Fit: Smart Fit prevents landscape photo cropping!">
              <button
                type="button"
                onClick={() => onFitModeChange('smart')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  fitMode === 'smart'
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#8C93A8] hover:text-[#E6E8F0]'
                }`}
                title="Smart Fit: Landscape photos fit 100% with ambient color backdrop, portrait fills box"
              >
                <Sparkles className="w-3 h-3 text-violet-200" />
                <span className="text-[10px]">Smart Fit</span>
              </button>
              <button
                type="button"
                onClick={() => onFitModeChange('contain')}
                className={`px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                  fitMode === 'contain'
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Fit (Contain): Shows 100% of entire image inside box without cropping"
              >
                <span className="text-[10px]">Fit</span>
              </button>
              <button
                type="button"
                onClick={() => onFitModeChange('cover')}
                className={`px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                  fitMode === 'cover'
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Fill (Cover): Fills whole rectangular box"
              >
                <span className="text-[10px]">Fill</span>
              </button>
            </div>
          )}

          {/* Infinite Scroll Toggle */}
          <button
            type="button"
            onClick={onToggleInfiniteScroll}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              infiniteScroll
                ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Auto-load more pictures when scrolling down to bottom"
          >
            Auto-Fetch: {infiniteScroll ? 'ON' : 'OFF'}
          </button>

          {/* Grid Settings Button */}
          {onOpenGridSettings && (
            <button
              type="button"
              onClick={onOpenGridSettings}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                gridSettings?.cleanMode
                  ? 'bg-emerald-950/70 border-emerald-600/70 text-emerald-300'
                  : 'bg-[#171B2B] border-violet-600/50 text-violet-300 hover:bg-violet-950/60'
              }`}
              title="Configure Grid Columns, Aspect Ratio, Spacing, Clean Photo-Only Mode & Visibility"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
              <span>Grid Settings</span>
              {gridSettings && (
                <span className="font-mono text-[10px] opacity-80 tabular-nums">
                  {gridSettings.columns === 'auto' ? 'Auto' : `${gridSettings.columns}c`}
                  {gridSettings.cleanMode ? ' · Clean' : ''}
                </span>
              )}
            </button>
          )}

          {/* One-Click Dedupe Button */}
          {onDeduplicatePics && (
            <button
              type="button"
              onClick={onDeduplicatePics}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-violet-600/40 bg-[#171B2B] hover:bg-violet-950/70 text-xs font-semibold text-violet-200 transition-colors whitespace-nowrap shrink-0"
              title="One-Click Duplicate Detector & Remover: Scan and remove duplicate CDN images across shards and size tiers"
            >
              <Layers className="w-3.5 h-3.5 text-violet-400" />
              <span>Dedupe</span>
            </button>
          )}

          {/* Smart Auto-Heal & Pre-Export Filter Button */}
          {onAutoHealPics && (
            <button
              type="button"
              onClick={onAutoHealPics}
              disabled={isAutoHealing}
              className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isAutoHealing
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200 cursor-wait'
                  : 'bg-emerald-950/50 hover:bg-emerald-900/70 border-emerald-700/50 text-emerald-300'
              }`}
              title="Smart Auto-Healer: Validate loaded/selected links, replace age-gated or broken URLs from parent gallery, and filter dead links"
            >
              <Wand2 className={`w-3.5 h-3.5 text-emerald-400 ${isAutoHealing ? 'animate-spin' : ''}`} />
              <span>{isAutoHealing ? 'Healing...' : 'Auto-Heal'}</span>
            </button>
          )}

          {/* Compact Tools Dropdown (Batch Names, Bulk Tags, Compare, Validator, Import CDN, Loader) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowToolsMenu((prev) => !prev)}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0"
              title="Open batch rename, bulk tagging, comparison, validator, CDN import, and loader settings"
            >
              <Wrench className="w-3.5 h-3.5 text-zinc-400" />
              <span>Tools</span>
              {toolsBadgeCount > 0 && (
                <span className="px-1 rounded bg-fuchsia-600 text-white font-mono text-[10px] tabular-nums">
                  {toolsBadgeCount}
                </span>
              )}
              <ChevronDown className="w-3 h-3 text-zinc-500" />
            </button>

            {showToolsMenu && (
              <div
                className="absolute right-0 top-full mt-1 w-56 bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl p-1 z-30 space-y-0.5 text-xs"
                onClick={() => setShowToolsMenu(false)}
              >
                {onDeduplicatePics && (
                  <button
                    type="button"
                    onClick={onDeduplicatePics}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                  >
                    <Layers className="w-3.5 h-3.5 text-violet-400" />
                    <span>One-Click Dedupe</span>
                  </button>
                )}
                {onAutoHealPics && (
                  <button
                    type="button"
                    onClick={onAutoHealPics}
                    disabled={isAutoHealing}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isAutoHealing ? 'Auto-Healing URLs...' : 'Smart Auto-Heal URLs'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenBatchRename}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2">
                    <FileSignature className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Batch Rename</span>
                  </span>
                  {customNamesCount > 0 && (
                    <span className="font-mono text-[10px] text-fuchsia-300">{customNamesCount}</span>
                  )}
                </button>
                {onOpenBulkTag && (
                  <button
                    type="button"
                    onClick={onOpenBulkTag}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-pink-400" />
                      <span>Bulk Tags</span>
                    </span>
                    {customTagsCount > 0 && (
                      <span className="font-mono text-[10px] text-fuchsia-300">{customTagsCount}</span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2">
                    <SplitSquareVertical className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Compare Side-by-Side</span>
                  </span>
                  {compareCount > 0 && (
                    <span className="font-mono text-[10px] text-indigo-300">{compareCount}</span>
                  )}
                </button>
                {onOpenValidator && (
                  <button
                    type="button"
                    onClick={onOpenValidator}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>URL Validator</span>
                  </button>
                )}
                {onOpenImportCdn && (
                  <button
                    type="button"
                    onClick={onOpenImportCdn}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                  >
                    <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Import Direct CDN</span>
                  </button>
                )}
                {onOpenLoadingSettings && (
                  <button
                    type="button"
                    onClick={onOpenLoadingSettings}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800 border-t border-zinc-800 mt-1 pt-1.5"
                  >
                    <span className="flex items-center gap-2">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Loader &amp; Cache</span>
                    </span>
                    {loadingSettings && (
                      <span className="font-mono text-[10px] text-zinc-400">
                        {loadingSettings.thumbQuality}px
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Source Filters + Orientation Filters + Selection Status + Batch Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-xs">
        {/* Left Filter Tabs: Source & Orientation */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Source Site Filter (Always visible so users can filter active grid immediately) */}
          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-0.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleSelectSourceTab('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                sourceFilter === 'all'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Show photos from all enabled sites"
            >
              All Sites ({filteredCount}/{totalCount})
            </button>

            {(
              [
                {
                  id: 'pornpics' as SourceSite,
                  label: 'PornPics',
                  count: pornpicsCount,
                  activeClass: 'bg-rose-950 text-rose-300 border border-rose-700/50',
                  hoverClass: 'hover:text-rose-300',
                },
                {
                  id: 'babesource' as SourceSite,
                  label: 'BabeSource',
                  count: babesourceCount,
                  activeClass: 'bg-purple-950 text-purple-300 border border-purple-700/50',
                  hoverClass: 'hover:text-purple-300',
                },
                {
                  id: 'erome' as SourceSite,
                  label: 'EroMe',
                  count: eromeCount,
                  activeClass: 'bg-emerald-950 text-emerald-300 border border-emerald-700/50',
                  hoverClass: 'hover:text-emerald-300',
                },
                {
                  id: 'sexhd' as SourceSite,
                  label: 'SexHD',
                  count: sexhdCount,
                  activeClass: 'bg-amber-950 text-amber-300 border border-amber-700/50',
                  hoverClass: 'hover:text-amber-300',
                },
              ] as const
            ).map((site) => {
              const isFocused = sourceFilter === site.id;
              const isSiteEnabled = selectedSites.includes(site.id);
              return (
                <div key={site.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectSourceTab(isFocused ? 'all' : site.id)
                    }
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                      isFocused
                        ? site.activeClass
                        : isSiteEnabled
                        ? `text-zinc-300 ${site.hoverClass}`
                        : 'text-zinc-600 line-through hover:text-zinc-400'
                    }`}
                    title={`Click to filter grid to ${site.label} (${site.count} loaded)`}
                  >
                    {onSitesChange && (
                      <span
                        onClick={(e) => handleToggleSiteActive(site.id, e)}
                        className={`w-3 h-3 rounded-sm border flex items-center justify-center text-[8px] ${
                          isSiteEnabled
                            ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                            : 'bg-zinc-900 border-zinc-700 text-transparent'
                        }`}
                        title={`Toggle ${site.label} on/off in active grid & next search`}
                      >
                        ✓
                      </span>
                    )}
                    <span>
                      {site.label} ({site.count})
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Orientation Filter */}
          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onOrientationFilterChange('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                orientationFilter === 'all'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Orientations ({totalCount})
            </button>

            <button
              type="button"
              onClick={() => onOrientationFilterChange('portrait')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                orientationFilter === 'portrait'
                  ? 'bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Portrait ({portraitCount})
            </button>

            <button
              type="button"
              onClick={() => onOrientationFilterChange('landscape')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                orientationFilter === 'landscape'
                  ? 'bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Landscape ({landscapeCount})
            </button>

            {squareCount > 0 && (
              <button
                type="button"
                onClick={() => onOrientationFilterChange('square')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  orientationFilter === 'square'
                    ? 'bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-700/50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Square ({squareCount})
              </button>
            )}
          </div>

          {/* Selection Filter */}
          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onSelectionFilterChange('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                selectionFilter === 'all'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => onSelectionFilterChange('selected')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                selectionFilter === 'selected'
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Selected ({selectedCount})
            </button>
            <button
              type="button"
              onClick={() => onSelectionFilterChange('unselected')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                selectionFilter === 'unselected'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Unselected
            </button>
          </div>

          {/* Tag Filter Dropdown */}
          {onTagFilterChange && availableTags && availableTags.length > 0 && (
            <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1 text-xs">
              <Tag className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
              <select
                value={tagFilter}
                onChange={(e) => onTagFilterChange(e.target.value)}
                className="bg-transparent text-xs text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-zinc-900 text-white">All Tags ({availableTags.length})</option>
                <option value="tagged" className="bg-zinc-900 text-fuchsia-300">Any Tagged Photos</option>
                <option value="untagged" className="bg-zinc-900 text-zinc-400">Untagged Only</option>
                <option disabled className="bg-zinc-950 text-zinc-600">── Specific Tags ──</option>
                {availableTags.map((tag) => (
                  <option key={tag} value={tag} className="bg-zinc-900 text-white">
                    #{tag}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Right: Quick Batch Selection Helpers */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-zinc-500 font-medium">Batch Select:</span>

          <button
            type="button"
            onClick={onSelectAllVisible}
            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-lg text-[11px] font-medium border border-zinc-750 transition-colors"
            title="Select all visible filtered items"
          >
            Select Filtered ({filteredCount})
          </button>

          <button
            type="button"
            onClick={onInvertSelection}
            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-lg text-[11px] font-medium border border-zinc-750 transition-colors"
            title="Invert current selection"
          >
            Invert
          </button>

          <button
            type="button"
            onClick={() => onSelectTopN(50)}
            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-lg text-[11px] font-medium border border-zinc-750 transition-colors"
            title="Select top 50 images"
          >
            Top 50
          </button>

          {totalCount >= 100 && (
            <button
              type="button"
              onClick={() => onSelectTopN(100)}
              className="px-2 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-lg text-[11px] font-medium border border-zinc-750 transition-colors"
              title="Select top 100 images"
            >
              Top 100
            </button>
          )}

          {/* Custom Top-N Numeric Input */}
          <form onSubmit={handleCustomTopNSubmit} className="inline-flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-0.5">
            <span className="text-[10px] text-zinc-400">Top:</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={topNDraft}
              onChange={(e) => setTopNDraft(e.target.value.replace(/[^0-9]/g, ''))}
              onFocus={(e) => e.currentTarget.select()}
              className="w-14 h-5 px-1 rounded bg-zinc-900 border border-zinc-700 text-center font-mono text-[11px] font-bold text-white tabular-nums focus:outline-none focus:border-fuchsia-500"
              title="Enter custom number of top photos to select"
            />
            <button
              type="submit"
              className="px-1.5 py-0.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] font-semibold"
              title="Select Top N photos"
            >
              Go
            </button>
          </form>

          <button
            type="button"
            onClick={onDeselectAll}
            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-zinc-200 rounded-lg text-[11px] font-medium border border-zinc-750 transition-colors"
            title="Deselect all items"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};
