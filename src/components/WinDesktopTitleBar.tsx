import React, { useState, useEffect, useRef } from 'react';
import {
  Minus,
  Square,
  Copy as RestoreIcon,
  X,
  ShieldAlert,
  PanelLeft,
  FolderDown,
  FileSpreadsheet,
  RefreshCw,
  HardDrive,
  Monitor,
  Eye,
  EyeOff,
  Check,
  Search,
  FileSignature,
  Tag,
  CheckCircle2,
  Link2,
  SplitSquareVertical,
  LayoutGrid,
  Trash2,
  Zap,
  Keyboard,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react';
import {
  AppWorkflowMode,
  NsfwMode,
  ViewLayout,
  ImageFitMode,
  PageSizeOption,
  GridSettings,
} from '../types';
import { PerformanceModalTab } from './ImageLoadingSettingsModal';

interface WinDesktopTitleBarProps {
  query: string;
  workflowMode: AppWorkflowMode;
  onWorkflowModeChange: (mode: AppWorkflowMode) => void;
  nsfwMode: NsfwMode;
  onNsfwModeChange: (mode: NsfwMode) => void;
  viewLayout: ViewLayout;
  onViewLayoutChange: (layout: ViewLayout) => void;
  fitMode: ImageFitMode;
  onFitModeChange: (mode: ImageFitMode) => void;
  pageSize: PageSizeOption;
  onPageSizeChange: (size: PageSizeOption) => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  isTopDrawerOpen?: boolean;
  onToggleTopDrawer?: () => void;
  isFiltersDrawerOpen?: boolean;
  onToggleFiltersDrawer?: () => void;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  onToggleMaximizeGrid?: () => void;
  gridSettings?: GridSettings;
  onResetSearch?: () => void;
  selectedCount: number;
  totalPics: number;
  compareCount: number;
  onFocusSearch: () => void;
  onForceRefresh: () => void;
  onOpenLocalDownload: () => void;
  onExportSheets: () => void;
  onDownloadCsv: () => void;
  onDownloadTxt: () => void;
  onCopyUrls: () => void;
  onCopyJson: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onInvertSelection: () => void;
  onSelectTopN: (n: number) => void;
  onOpenBatchRename: () => void;
  onOpenBulkTag: () => void;
  onOpenValidator: () => void;
  onOpenImportCdn: () => void;
  onOpenCompare: () => void;
  onOpenAiSuggestions: () => void;
  onOpenGridSettings?: () => void;
  onOpenPerformanceModal: (tab: PerformanceModalTab) => void;
  onTriggerBossKey: () => void;
  onOpenShortcutsHelp: () => void;
}

type MenuId = 'file' | 'edit' | 'view' | 'tools' | 'cache' | 'help' | null;

export const WinDesktopTitleBar: React.FC<WinDesktopTitleBarProps> = ({
  query: _query,
  workflowMode,
  onWorkflowModeChange,
  nsfwMode,
  onNsfwModeChange,
  viewLayout,
  onViewLayoutChange,
  fitMode,
  onFitModeChange,
  pageSize,
  onPageSizeChange,
  isSidebarOpen,
  onToggleSidebar,
  isTopDrawerOpen = true,
  onToggleTopDrawer,
  isFiltersDrawerOpen = true,
  onToggleFiltersDrawer,
  isFocusMode,
  onToggleFocusMode,
  onToggleMaximizeGrid,
  gridSettings,
  onResetSearch,
  selectedCount,
  totalPics,
  compareCount,
  onFocusSearch,
  onForceRefresh,
  onOpenLocalDownload,
  onExportSheets,
  onDownloadCsv,
  onDownloadTxt,
  onCopyUrls,
  onCopyJson,
  onSelectAll,
  onDeselectAll,
  onInvertSelection,
  onSelectTopN,
  onOpenBatchRename,
  onOpenBulkTag,
  onOpenValidator,
  onOpenImportCdn,
  onOpenCompare,
  onOpenAiSuggestions: _onOpenAiSuggestions,
  onOpenGridSettings,
  onOpenPerformanceModal,
  onTriggerBossKey,
  onOpenShortcutsHelp,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const menuBarRef = useRef<HTMLDivElement | null>(null);
  const focusActive = isFocusMode ?? (!isSidebarOpen && !isTopDrawerOpen && !isFiltersDrawerOpen);
  const handleFocusToggle = onToggleFocusMode ?? onToggleMaximizeGrid;

  const isElectron =
    typeof window !== 'undefined' && Boolean((window as any).electronDesktop?.isElectron);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMinimize = () => {
    if (isElectron) {
      (window as any).electronDesktop?.minimizeWindow?.();
    } else {
      onTriggerBossKey();
    }
  };

  const handleMaximize = async () => {
    if (isElectron) {
      const res = await (window as any).electronDesktop?.maximizeWindow?.();
      if (res && typeof res.isMaximized === 'boolean') {
        setIsMaximized(res.isMaximized);
      }
    } else {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          setIsMaximized(true);
        } else {
          await document.exitFullscreen();
          setIsMaximized(false);
        }
      } catch {}
    }
  };

  const handleClose = () => {
    if (isElectron) {
      (window as any).electronDesktop?.closeWindow?.();
    } else {
      onTriggerBossKey();
    }
  };

  const runMenuAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const isMaxGrid = !isTopDrawerOpen && !isFiltersDrawerOpen;

  return (
    <header className="h-9 bg-[#121521]/95 backdrop-blur-xl border-b border-[#262C42] flex items-center justify-between select-none shrink-0 z-50 win-app-drag">
      {/* Left: Brand Identity + Sidebar Toggle + Compact Native Menus + Unified Mode Switcher */}
      <div className="flex items-center h-full min-w-0 win-app-no-drag" ref={menuBarRef}>
        {/* App Icon + Brand + Sidebar Toggle */}
        <div className="h-full pl-2.5 pr-1.5 flex items-center gap-2 border-r border-[#262C42]/90 shrink-0">
          <div className="w-5 h-5 rounded-md bg-[#7C3AED] flex items-center justify-center text-[10px] font-extrabold text-white tracking-tight shadow-sm shadow-violet-950/60">
            R3
          </div>
          <span className="text-[12px] font-bold text-[#F3F4F8] tracking-tight hidden sm:inline whitespace-nowrap">
            Remix R3
          </span>
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`p-1 rounded transition-colors ${
              isSidebarOpen
                ? 'bg-[#171B2B] text-violet-300 border border-[#2E3552]'
                : 'text-[#8C93A8] hover:text-white hover:bg-[#171B2B]'
            }`}
            title="Toggle Navigation Sidebar (Ctrl+B)"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Native Menu Items: File | Edit | View | Tools | Cache | Help */}
        <div className="flex items-center h-full text-xs text-[#C7CCDC] border-r border-[#262C42]/70 pr-1">
          {/* FILE MENU */}
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
              onMouseEnter={() => openMenu && setOpenMenu('file')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'file' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              File
            </button>
            {openMenu === 'file' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(onFocusSearch)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Search className="w-3.5 h-3.5" />
                    <span>New Search Query...</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-70">Ctrl+F</span>
                </button>
                {onResetSearch && (
                  <button
                    type="button"
                    onClick={() => runMenuAction(onResetSearch)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <RotateCcw className="w-3.5 h-3.5 text-violet-300" />
                      <span>Reset Search &amp; Filters</span>
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => runMenuAction(onForceRefresh)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Force Fresh Scrape (Bypass Cache)</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-70">F5</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenLocalDownload)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-emerald-300 hover:text-white font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <FolderDown className="w-3.5 h-3.5" />
                    <span>Save Selected Images to PC Folder...</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-80">Ctrl+D</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onDownloadCsv)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Export Selected as CSV File (.csv)</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-70">Ctrl+E</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onExportSheets)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-violet-300 hover:text-white font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5 text-violet-400" />
                    <span>WinUI 3 Native Solution &amp; Export Hub...</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-70">C# XAML</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onDownloadTxt)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Export Selected URLs as TXT</span>
                  <span className="font-mono text-[10px] opacity-70">.TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onCopyJson)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Copy Selected Metadata as JSON</span>
                  <span className="font-mono text-[10px] opacity-70">JSON</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenImportCdn)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Import Direct CDN Picture Links...</span>
                  </span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onTriggerBossKey)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-600 text-amber-300 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Boss-Key Stealth Hide</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-80">Ctrl+Shift+X</span>
                </button>
              </div>
            )}
          </div>

          {/* EDIT MENU */}
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
              onMouseEnter={() => openMenu && setOpenMenu('edit')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'edit' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(onSelectAll)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Select All Visible ({totalPics})</span>
                  <span className="font-mono text-[10px] opacity-70">Ctrl+A</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onDeselectAll)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Deselect All ({selectedCount})</span>
                  <span className="font-mono text-[10px] opacity-70">Esc</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onInvertSelection)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Invert Selection</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onSelectTopN(25))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Select Top 25 Photos</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onSelectTopN(100))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Select Top 100 Photos</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onCopyUrls)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Copy Selected High-Res URLs</span>
                  <span className="font-mono text-[10px] opacity-70">Ctrl+C</span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenBatchRename)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <FileSignature className="w-3.5 h-3.5" />
                    <span>Batch Rename Titles...</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenBulkTag)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Bulk Tag Manager...</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* VIEW MENU */}
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
              onMouseEnter={() => openMenu && setOpenMenu('view')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'view' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              View
            </button>
            {openMenu === 'view' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(onToggleSidebar)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>{isSidebarOpen ? 'Hide Left Sidebar' : 'Show Left Sidebar'}</span>
                  <span className="font-mono text-[10px] opacity-70">Ctrl+B</span>
                </button>
                {onToggleTopDrawer && (
                  <button
                    type="button"
                    onClick={() => runMenuAction(onToggleTopDrawer)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span>{isTopDrawerOpen ? 'Hide Search Header' : 'Show Search Header'}</span>
                  </button>
                )}
                {onToggleFiltersDrawer && (
                  <button
                    type="button"
                    onClick={() => runMenuAction(onToggleFiltersDrawer)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span>{isFiltersDrawerOpen ? 'Hide Filter Ribbon' : 'Show Filter Ribbon'}</span>
                  </button>
                )}
                {handleFocusToggle && (
                  <button
                    type="button"
                    onClick={() => runMenuAction(handleFocusToggle)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-violet-300 hover:text-white font-semibold"
                  >
                    <span>
                      {focusActive ? 'Standard Workspace Mode' : 'Focus Mode (Hide Sidebars & Drawers)'}
                    </span>
                    <span className="font-mono text-[10px] opacity-70">F4</span>
                  </button>
                )}
                {onOpenGridSettings && (
                  <button
                    type="button"
                    onClick={() => runMenuAction(onOpenGridSettings)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-violet-300 hover:text-white font-semibold"
                  >
                    <span className="flex items-center gap-2">
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Grid &amp; Visibility Settings...</span>
                    </span>
                  </button>
                )}
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onWorkflowModeChange('direct-images'))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Direct Photos Workspace</span>
                  {workflowMode === 'direct-images' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onWorkflowModeChange('gallery-explorer'))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Search Galleries First</span>
                  {workflowMode === 'gallery-explorer' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                {(
                  [
                    { id: 'grid-mini', label: '10-Column Mini Grid' },
                    { id: 'grid-compact', label: '6-Column Compact Grid' },
                    { id: 'grid-normal', label: '5-Column Standard Grid' },
                    { id: 'grid-large', label: '3-Column Large Grid' },
                    { id: 'list', label: 'Detailed Table List View' },
                  ] as { id: ViewLayout; label: string }[]
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => runMenuAction(() => onViewLayoutChange(l.id))}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span>{l.label}</span>
                    {viewLayout === l.id && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                ))}
                <div className="my-1 border-t border-[#262C42]" />
                {(
                  [
                    { id: 'smart', label: 'Aspect Fit: Smart Auto' },
                    { id: 'cover', label: 'Aspect Fit: Fill Box (Cover)' },
                    { id: 'contain', label: 'Aspect Fit: Whole Photo (Contain)' },
                  ] as { id: ImageFitMode; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => runMenuAction(() => onFitModeChange(f.id))}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span>{f.label}</span>
                    {fitMode === f.id && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                ))}
                <div className="my-1 border-t border-[#262C42]" />
                {([100, 500, 1000] as PageSizeOption[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => runMenuAction(() => onPageSizeChange(sz))}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                  >
                    <span>Page Density: {sz} Items / Page</span>
                    {pageSize === sz && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                ))}
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() =>
                    runMenuAction(() =>
                      onNsfwModeChange(nsfwMode === 'blurred' ? 'revealed' : 'blurred')
                    )
                  }
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Toggle Safe Blur Filter</span>
                  <span className="font-mono text-[10px] opacity-70">B</span>
                </button>
              </div>
            )}
          </div>

          {/* TOOLS MENU */}
          <div className="relative h-full hidden sm:block">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
              onMouseEnter={() => openMenu && setOpenMenu('tools')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'tools' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              Tools
            </button>
            {openMenu === 'tools' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenLocalDownload)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-emerald-300 hover:text-white font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <FolderDown className="w-3.5 h-3.5" />
                    <span>Local PC Folder Batch Downloader</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-80">Ctrl+D</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenCompare)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <SplitSquareVertical className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Side-by-Side Compare Studio ({compareCount})</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenValidator)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Bulk URL &amp; Image Health Validator</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onExportSheets)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-violet-300 hover:text-white font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5 text-violet-400" />
                    <span>WinUI 3 Native Solution (RemixR3.Native.sln)</span>
                  </span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onOpenPerformanceModal('loader'))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span>Thumbnail &amp; Blur-Up Loader Settings...</span>
                </button>
              </div>
            )}
          </div>

          {/* CACHE MENU */}
          <div className="relative h-full hidden md:block">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'cache' ? null : 'cache')}
              onMouseEnter={() => openMenu && setOpenMenu('cache')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'cache' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              Cache
            </button>
            {openMenu === 'cache' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onOpenPerformanceModal('cache'))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-emerald-300 hover:text-white font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Open Disk &amp; IndexedDB Cache Center</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runMenuAction(() => {
                      fetch('/api/cache/prewarm', { method: 'POST' }).catch(() => {});
                    })
                  }
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>Pre-Warm 64 Keep-Alive Sockets</span>
                  </span>
                </button>
                <div className="my-1 border-t border-[#262C42]" />
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onOpenPerformanceModal('cache'))}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Purge IndexedDB &amp; LocalStorage...</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* HELP MENU */}
          <div className="relative h-full hidden md:block">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
              onMouseEnter={() => openMenu && setOpenMenu('help')}
              className={`h-full px-2 flex items-center transition-colors ${
                openMenu === 'help' ? 'bg-[#1D2235] text-white' : 'hover:bg-[#171B2B] hover:text-white'
              }`}
            >
              Help
            </button>
            {openMenu === 'help' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#121521]/98 border border-[#262C42] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-xl text-xs">
                <button
                  type="button"
                  onClick={() => runMenuAction(onOpenShortcutsHelp)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Keyboard className="w-3.5 h-3.5 text-violet-400" />
                    <span>Desktop Keyboard Shortcuts</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-70">?</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMenuAction(onExportSheets)}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-violet-600 text-[#E6E8F0] hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5 text-indigo-400" />
                    <span>WinUI 3 Native Solution &amp; .EXE Guide</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Unified Titlebar Workspace Controls: Mode Switcher + Drawer Toggles + Grid + Reset */}
        <div className="flex items-center gap-1 pl-2">
          <div className="inline-flex items-center rounded-md border border-[#262C42] bg-[#171B2B] p-0.5">
            <button
              type="button"
              onClick={() => onWorkflowModeChange('direct-images')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                workflowMode === 'direct-images'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'text-[#8C93A8] hover:text-white'
              }`}
              title="Direct Photos Search Mode"
            >
              Photos
            </button>
            <button
              type="button"
              onClick={() => onWorkflowModeChange('gallery-explorer')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                workflowMode === 'gallery-explorer'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'text-[#8C93A8] hover:text-white'
              }`}
              title="Search Galleries First Mode"
            >
              Galleries
            </button>
          </div>

          {onToggleTopDrawer && (
            <button
              type="button"
              onClick={onToggleTopDrawer}
              className={`hidden md:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                isTopDrawerOpen
                  ? 'bg-[#171B2B] border-[#262C42] text-[#C7CCDC] hover:text-white'
                  : 'bg-violet-950/70 border-violet-600/60 text-violet-200'
              }`}
              title={isTopDrawerOpen ? 'Hide Search Drawer' : 'Show Search Drawer'}
            >
              {isTopDrawerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>Search</span>
            </button>
          )}

          {onToggleFiltersDrawer && (
            <button
              type="button"
              onClick={onToggleFiltersDrawer}
              className={`hidden lg:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                isFiltersDrawerOpen
                  ? 'bg-[#171B2B] border-[#262C42] text-[#C7CCDC] hover:text-white'
                  : 'bg-violet-950/70 border-violet-600/60 text-violet-200'
              }`}
              title={isFiltersDrawerOpen ? 'Hide Filter Ribbon' : 'Show Filter Ribbon'}
            >
              {isFiltersDrawerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>Filters</span>
            </button>
          )}

          {handleFocusToggle && (
            <button
              type="button"
              onClick={handleFocusToggle}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                focusActive
                  ? 'bg-[#7C3AED] border-violet-400 text-white shadow-sm shadow-violet-600/30 hover:bg-violet-500'
                  : 'bg-[#171B2B] border-[#262C42] text-[#C7CCDC] hover:text-white hover:border-violet-500/60'
              }`}
              title={
                focusActive
                  ? 'Switch to Standard Workspace — restore sidebars & drawers (F4)'
                  : 'Switch to Focus Mode — hide all sidebars & drawers (F4)'
              }
              aria-pressed={focusActive}
            >
              {focusActive ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3 text-violet-400" />}
              <span className="hidden lg:inline">
                {focusActive ? 'Standard Workspace' : 'Focus Mode'}
              </span>
              <span className="lg:hidden">{focusActive ? 'Standard' : 'Focus'}</span>
            </button>
          )}

          {onOpenGridSettings && (
            <button
              type="button"
              onClick={onOpenGridSettings}
              className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                gridSettings?.cleanMode || (gridSettings && gridSettings.columns !== 'auto')
                  ? 'bg-violet-950/70 border-violet-600/60 text-violet-200'
                  : 'bg-[#171B2B] border-[#262C42] text-[#C7CCDC] hover:text-white'
              }`}
              title="Grid Columns, Aspect Ratio, Fit & Clean Mode (G)"
            >
              <LayoutGrid className="w-3 h-3 text-violet-400" />
              <span>
                Grid{gridSettings && gridSettings.columns !== 'auto' ? ` (${gridSettings.columns})` : ''}
              </span>
            </button>
          )}

          {onResetSearch && (
            <button
              type="button"
              onClick={onResetSearch}
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border border-[#262C42] bg-[#171B2B] hover:bg-[#1E2438] text-[#C7CCDC] hover:text-white text-[11px] font-medium transition-colors whitespace-nowrap"
              title="Reset Search Query, Results & Filters"
            >
              <RotateCcw className="w-3 h-3 text-violet-400" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Right: Quick Actions & Windows 11 Caption Buttons (Minimize, Maximize, Close) */}
      <div className="flex items-center h-full win-app-no-drag shrink-0">
        {/* WinUI 3 Native Solution & Export Hub button */}
        <button
          type="button"
          onClick={onExportSheets}
          className="h-6 px-2 mr-1 rounded-md bg-violet-950/70 hover:bg-violet-900/80 border border-violet-700/50 text-violet-200 text-[11px] font-semibold hidden md:flex items-center gap-1 transition-colors whitespace-nowrap"
          title="Open Native C# / WinUI 3 Solution (RemixR3.Native.sln) & Local Export Hub"
        >
          <Monitor className="w-3 h-3 text-violet-400" />
          <span>WinUI 3</span>
        </button>

        {/* Quick Save to PC Folder button */}
        <button
          type="button"
          onClick={onOpenLocalDownload}
          className="h-6 px-2 mr-1 rounded-md bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/60 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
          title="Save Selected High-Res Photos Directly to Local PC Folder (Ctrl+D)"
        >
          <FolderDown className="w-3 h-3 text-emerald-400" />
          <span className="hidden sm:inline">Save</span>
          {selectedCount > 0 && (
            <span className="font-mono text-[10px] text-emerald-300 tabular-nums">({selectedCount})</span>
          )}
        </button>

        {/* Quick Safe Blur Toggle */}
        <button
          type="button"
          onClick={() => onNsfwModeChange(nsfwMode === 'blurred' ? 'revealed' : 'blurred')}
          className={`h-6 px-1.5 mr-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
            nsfwMode === 'blurred'
              ? 'bg-amber-950/80 border-amber-700/60 text-amber-300'
              : 'bg-[#171B2B] border-[#262C42] text-[#C7CCDC] hover:text-white'
          }`}
          title="Toggle Safe Blur Filter (Shortcut: B)"
        >
          {nsfwMode === 'blurred' ? (
            <EyeOff className="w-3 h-3 text-amber-400" />
          ) : (
            <Eye className="w-3 h-3 text-violet-400" />
          )}
        </button>

        {/* Boss-Key Instant Panic Shield */}
        <button
          type="button"
          onClick={onTriggerBossKey}
          className="h-6 px-1.5 mr-1.5 rounded-md bg-[#171B2B] hover:bg-amber-600 border border-[#262C42] hover:border-amber-500 text-[#C7CCDC] hover:text-white text-[11px] font-semibold flex items-center gap-1 transition-colors"
          title="Boss-Key Stealth Mode — Instant Hide / Camouflage Workspace (Ctrl+Shift+X)"
        >
          <ShieldAlert className="w-3 h-3 text-amber-400" />
        </button>

        {/* Windows 11 Minimize / Maximize / Close Caption Buttons */}
        <div className="flex items-center h-full border-l border-[#262C42]">
          <button
            type="button"
            onClick={handleMinimize}
            className="h-full w-10 flex items-center justify-center text-[#8C93A8] hover:bg-[#1C2136] hover:text-white transition-colors"
            title="Minimize Window"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleMaximize}
            className="h-full w-10 flex items-center justify-center text-[#8C93A8] hover:bg-[#1C2136] hover:text-white transition-colors"
            title={isMaximized ? 'Restore Window' : 'Maximize / Fullscreen Window'}
          >
            {isMaximized ? (
              <RestoreIcon className="w-3 h-3" />
            ) : (
              <Square className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="h-full w-10 flex items-center justify-center text-[#8C93A8] hover:bg-red-600 hover:text-white transition-colors"
            title="Close / Hide Application"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
