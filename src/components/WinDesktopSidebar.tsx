import React from 'react';
import { User } from 'firebase/auth';
import {
  Images,
  FolderOpen,
  FolderDown,
  FileSpreadsheet,
  FileSignature,
  Tag,
  CheckCircle2,
  Link2,
  SplitSquareVertical,
  LayoutGrid,
  HardDrive,
  Monitor,
  SlidersHorizontal,
  Globe,
  CheckSquare,
  Square,
  Layers,
} from 'lucide-react';
import {
  AppWorkflowMode,
  SourceSite,
  SitePriority,
  SourceFilter,
  ImageLoadingSettings,
} from '../types';
import { PerformanceModalTab } from './ImageLoadingSettingsModal';

interface WinDesktopSidebarProps {
  isOpen: boolean;
  workflowMode: AppWorkflowMode;
  onWorkflowModeChange: (mode: AppWorkflowMode) => void;
  galleryViewMode: 'galleries-list' | 'loaded-images';
  onGalleryViewModeChange: (mode: 'galleries-list' | 'loaded-images') => void;
  selectedSites: SourceSite[];
  onSitesChange: (sites: SourceSite[]) => void;
  sitePriority: SitePriority;
  onSitePriorityChange: (priority: SitePriority) => void;
  sourceFilter: SourceFilter;
  onSourceFilterChange: (filter: SourceFilter) => void;
  totalPics: number;
  discoveredGalleriesCount: number;
  selectedPicsCount: number;
  selectedGalleriesCount: number;
  compareCount: number;
  pornpicsCount: number;
  babesourceCount: number;
  eromeCount: number;
  sexhdCount: number;
  loadingSettings: ImageLoadingSettings;
  currentUser: User | null;
  isAuthLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenLocalDownload: () => void;
  onExportSheets: () => void;
  onOpenBatchRename: () => void;
  onOpenBulkTag: () => void;
  onOpenValidator: () => void;
  onOpenImportCdn: () => void;
  onOpenCompare: () => void;
  onOpenAiSuggestions: () => void;
  onOpenGridSettings?: () => void;
  onOpenPerformanceModal: (tab: PerformanceModalTab) => void;
}

const PROVIDERS: {
  id: SourceSite;
  label: string;
  badgeColor: string;
}[] = [
  {
    id: 'pornpics',
    label: 'PornPics.com',
    badgeColor: 'text-rose-300 bg-rose-950/70 border-rose-800/50',
  },
  {
    id: 'babesource',
    label: 'BabeSource.com',
    badgeColor: 'text-purple-300 bg-purple-950/70 border-purple-800/50',
  },
  {
    id: 'erome',
    label: 'EroMe.com',
    badgeColor: 'text-emerald-300 bg-emerald-950/70 border-emerald-800/50',
  },
  {
    id: 'sexhd',
    label: 'SexHD.pics',
    badgeColor: 'text-amber-300 bg-amber-950/70 border-amber-800/50',
  },
];

export const WinDesktopSidebar: React.FC<WinDesktopSidebarProps> = ({
  isOpen,
  workflowMode,
  onWorkflowModeChange,
  galleryViewMode,
  onGalleryViewModeChange,
  selectedSites,
  onSitesChange,
  sitePriority,
  onSitePriorityChange,
  sourceFilter,
  onSourceFilterChange,
  totalPics,
  discoveredGalleriesCount,
  selectedPicsCount,
  selectedGalleriesCount,
  compareCount,
  pornpicsCount,
  babesourceCount,
  eromeCount,
  sexhdCount,
  loadingSettings,
  currentUser,
  isAuthLoading,
  onSignIn,
  onSignOut,
  onOpenLocalDownload,
  onExportSheets,
  onOpenBatchRename,
  onOpenBulkTag,
  onOpenValidator,
  onOpenImportCdn,
  onOpenCompare,
  onOpenAiSuggestions: _onOpenAiSuggestions,
  onOpenGridSettings,
  onOpenPerformanceModal,
}) => {
  if (!isOpen) return null;

  const getProviderCount = (site: SourceSite) => {
    if (site === 'pornpics') return pornpicsCount;
    if (site === 'babesource') return babesourceCount;
    if (site === 'erome') return eromeCount;
    if (site === 'sexhd') return sexhdCount;
    return 0;
  };

  const toggleProviderScrape = (site: SourceSite) => {
    if (selectedSites.includes(site)) {
      if (selectedSites.length > 1) {
        onSitesChange(selectedSites.filter((s) => s !== site));
      }
    } else {
      onSitesChange([...selectedSites, site]);
    }
  };

  return (
    <aside className="w-56 bg-[#121521]/95 backdrop-blur-xl border-r border-[#262C42] flex flex-col justify-between shrink-0 select-none overflow-y-auto text-xs">
      <div className="p-2 space-y-3">
        {/* SECTION 1: WORKSPACE MODES */}
        <div className="space-y-1">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8C93A8] flex items-center justify-between">
            <span>Workspaces</span>
            <span className="font-mono text-[#C7CCDC] tabular-nums">{totalPics} pics</span>
          </div>

          <button
            type="button"
            onClick={() => onWorkflowModeChange('direct-images')}
            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors ${
              workflowMode === 'direct-images'
                ? 'bg-[#7C3AED]/20 border border-violet-500/60 text-white font-semibold'
                : 'text-[#8C93A8] hover:bg-[#171B2B] hover:text-[#E6E8F0] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2">
              <Images className="w-4 h-4 text-violet-400" />
              <span>Direct Images Grid</span>
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#0A0C12] border border-[#262C42] text-[#C7CCDC] tabular-nums">
              {totalPics}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onWorkflowModeChange('gallery-explorer');
              onGalleryViewModeChange('galleries-list');
            }}
            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors ${
              workflowMode === 'gallery-explorer' && galleryViewMode === 'galleries-list'
                ? 'bg-[#7C3AED]/20 border border-violet-500/60 text-white font-semibold'
                : 'text-[#8C93A8] hover:bg-[#171B2B] hover:text-[#E6E8F0] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-violet-400" />
              <span>Galleries First</span>
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#0A0C12] border border-[#262C42] text-[#C7CCDC] tabular-nums">
              {discoveredGalleriesCount}
            </span>
          </button>

          {workflowMode === 'gallery-explorer' && totalPics > 0 && (
            <button
              type="button"
              onClick={() => onGalleryViewModeChange('loaded-images')}
              className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors ${
                galleryViewMode === 'loaded-images'
                  ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-200 font-semibold'
                  : 'text-[#8C93A8] hover:bg-[#171B2B] hover:text-[#E6E8F0] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2 pl-2">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span>Extracted Photos</span>
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 tabular-nums">
                {totalPics}
              </span>
            </button>
          )}
        </div>

        {/* SECTION 2: PROVIDERS & LIVE FILTER */}
        <div className="space-y-1.5 pt-2 border-t border-[#262C42]">
          <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8C93A8] flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3" />
              <span>Providers &amp; Filter</span>
            </span>
            <button
              type="button"
              onClick={() => onSourceFilterChange('all')}
              className={`text-[10px] font-mono ${
                sourceFilter === 'all' ? 'text-violet-400 font-bold' : 'text-[#8C93A8] hover:text-white'
              }`}
            >
              Show All
            </button>
          </div>

          <div className="space-y-1">
            {PROVIDERS.map((p) => {
              const isEnabledForScrape = selectedSites.includes(p.id);
              const isFiltered = sourceFilter === p.id;
              const count = getProviderCount(p.id);

              return (
                <div
                  key={p.id}
                  className={`px-2 py-1.5 rounded-lg border flex items-center justify-between transition-colors ${
                    isFiltered
                      ? 'bg-[#171B2B] border-violet-500/70 text-white'
                      : 'bg-[#171B2B]/55 border-[#262C42] text-[#C7CCDC] hover:bg-[#171B2B]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleProviderScrape(p.id)}
                    className="flex items-center gap-2 text-left flex-1 min-w-0"
                    title={`Include/Exclude ${p.label} in multi-site scrape`}
                  >
                    {isEnabledForScrape ? (
                      <CheckSquare className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-[#5D657A] shrink-0" />
                    )}
                    <span className={`truncate ${isEnabledForScrape ? 'text-[#E6E8F0] font-medium' : 'text-[#6A7185] line-through'}`}>
                      {p.label}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSourceFilterChange(isFiltered ? 'all' : (p.id as SourceFilter))}
                    className={`px-1.5 py-0.2 rounded text-[10px] font-mono border tabular-nums transition-colors ${
                      isFiltered
                        ? 'bg-[#7C3AED] border-violet-400 text-white font-bold'
                        : p.badgeColor
                    }`}
                    title={`Click to isolate ${p.label} results in current workspace`}
                  >
                    {count}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Priority Order Selector */}
          <div className="pt-1">
            <div className="px-2 pb-1 text-[10px] text-[#8C93A8] flex items-center justify-between">
              <span>Interleave Priority:</span>
              <span className="font-mono text-violet-300 uppercase">{sitePriority}</span>
            </div>
            <div className="grid grid-cols-3 gap-1 px-1">
              {(
                [
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'pornpics', label: 'PornPics' },
                  { id: 'babesource', label: 'BabeSrc' },
                  { id: 'erome', label: 'EroMe' },
                  { id: 'sexhd', label: 'SexHD' },
                ] as { id: SitePriority; label: string }[]
              ).map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => onSitePriorityChange(pr.id)}
                  className={`py-1 px-1.5 rounded text-[10px] font-semibold border transition-colors truncate ${
                    sitePriority === pr.id
                      ? 'bg-[#7C3AED] border-violet-400 text-white'
                      : 'bg-[#171B2B] border-[#262C42] text-[#8C93A8] hover:text-[#E6E8F0]'
                  }`}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* SECTION 3: DESKTOP EXPORT & BATCH TOOLS */}
        <div className="space-y-1 pt-2 border-t border-[#262C42]">
          <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8C93A8]">
            Desktop Export &amp; Batch Tools
          </div>

          <button
            type="button"
            onClick={onOpenLocalDownload}
            className="w-full px-2.5 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/60 text-emerald-200 font-semibold flex items-center justify-between transition-colors shadow-sm"
          >
            <span className="flex items-center gap-2">
              <FolderDown className="w-4 h-4 text-emerald-400" />
              <span>Save Images to PC Folder</span>
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-emerald-900/90 text-emerald-200 tabular-nums">
              {selectedPicsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onExportSheets}
            className="w-full px-2.5 py-2 rounded-lg bg-violet-950/60 hover:bg-violet-900/70 border border-violet-700/60 text-violet-200 font-semibold flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-violet-400" />
              <span>Local Export Hub (CSV/JSON)</span>
            </span>
            <span className="font-mono text-[10px] text-violet-300">Ctrl+E</span>
          </button>

          <button
            type="button"
            onClick={onOpenBatchRename}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <FileSignature className="w-3.5 h-3.5 text-violet-400" />
              <span>Batch Rename Titles</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenBulkTag}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-violet-400" />
              <span>Bulk Tag Manager</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCompare}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <SplitSquareVertical className="w-3.5 h-3.5 text-indigo-400" />
              <span>Side-by-Side Compare</span>
            </span>
            {compareCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-indigo-950 border border-indigo-700 text-indigo-300 font-mono text-[10px]">
                {compareCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenValidator}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Bulk URL Validator</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenImportCdn}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Import Direct CDN Links</span>
            </span>
          </button>
        </div>

        {/* SECTION 4: DISPLAY, CACHE & DESKTOP SOLUTION */}
        <div className="space-y-1 pt-2 border-t border-[#262C42]">
          <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8C93A8]">
            Display &amp; Engine
          </div>

          {onOpenGridSettings && (
            <button
              type="button"
              onClick={onOpenGridSettings}
              className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#E6E8F0] hover:text-white flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <LayoutGrid className="w-3.5 h-3.5 text-violet-400" />
                <span>Grid &amp; Visibility</span>
              </span>
              <span className="font-mono text-[10px] text-[#8C93A8]">Layout</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenPerformanceModal('loader')}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
              <span>Thumb Loader</span>
            </span>
            <span className="font-mono text-[10px] text-violet-300 tabular-nums">
              {loadingSettings.thumbQuality}px
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPerformanceModal('cache')}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              <span>Disk &amp; IDB Cache</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onExportSheets}
            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#171B2B] text-[#C7CCDC] hover:text-white flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Monitor className="w-3.5 h-3.5 text-violet-400" />
              <span>WinUI 3 Solution</span>
            </span>
            <span className="font-mono text-[10px] text-emerald-400">.SLN</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock: Compact WinUI 3 Native Solution Shortcut */}
      <div className="p-2 border-t border-[#262C42] bg-[#0A0C12]/70">
        <button
          type="button"
          onClick={onExportSheets}
          className="w-full px-2.5 py-2 rounded-lg bg-[#171B2B] hover:bg-[#1F253B] border border-[#262C42] text-left flex items-center justify-between transition-colors"
        >
          <span className="font-semibold text-[#E6E8F0] text-[11px] flex items-center gap-1.5 truncate">
            <Monitor className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">RemixR3.Native.sln</span>
          </span>
          <span className="text-[10px] font-mono text-[#8C93A8] shrink-0">Export</span>
        </button>
      </div>
    </aside>
  );
};
