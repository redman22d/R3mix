/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  Flame,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Check,
  Eye,
  EyeOff,
  SlidersHorizontal,
  SplitSquareVertical,
  FileSignature,
  ArrowUp,
  ArrowLeft,
  FolderOpen,
  CheckCircle2,
  Link2,
  HardDrive,
  Monitor,
  Search,
} from 'lucide-react';
import { initAuth, googleSignIn, logout, getAccessToken } from './services/auth';
import { exportToGoogleSheets } from './services/sheets';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { SearchBar } from './components/SearchBar';
import { FilterSortBar } from './components/FilterSortBar';
import { StatsBanner } from './components/StatsBanner';
import { ImageGrid } from './components/ImageGrid';
import { GalleryExplorer } from './components/GalleryExplorer';
import { LightboxModal } from './components/LightboxModal';
import { GalleryModal } from './components/GalleryModal';
import { ExportConfirmModal } from './components/ExportConfirmModal';
import { ExportSuccessModal } from './components/ExportSuccessModal';
import { AiSuggestionsModal } from './components/AiSuggestionsModal';
import { BatchRenameModal } from './components/BatchRenameModal';
import { BulkTagModal } from './components/BulkTagModal';
import { CompareModal } from './components/CompareModal';
import { CompareDock } from './components/CompareDock';
import { BulkUrlValidatorModal } from './components/BulkUrlValidatorModal';
import { ImportCdnModal } from './components/ImportCdnModal';
import { ImageLoadingSettingsModal, PerformanceModalTab } from './components/ImageLoadingSettingsModal';
import { WinDesktopTitleBar } from './components/WinDesktopTitleBar';
import { WinDesktopSidebar } from './components/WinDesktopSidebar';
import { WinDesktopStatusBar } from './components/WinDesktopStatusBar';
import { WinContextMenu, DesktopContextMenuState } from './components/WinContextMenu';
import { LocalFolderDownloadModal } from './components/LocalFolderDownloadModal';
import { NativeWinUiSolutionModal } from './components/NativeWinUiSolutionModal';
import { GridSettingsPanel } from './components/GridSettingsPanel';
import { usePicPreloader, useGalleryPreloader } from './hooks/useImagePreloader';
import {
  getIdbCachedResponse,
  setIdbCachedResponse,
} from './utils/idbCache';
import { setGlobalDiskCacheAllThumbnails } from './utils/thumbnailUrl';
import { deduplicatePics } from './utils/curationTools';
import {
  PicResult,
  SearchApiResponse,
  GalleryItem,
  GallerySearchResponse,
  AppWorkflowMode,
  SortOption,
  OrientationFilter,
  ImageTypeFilter,
  SelectionFilter,
  SourceFilter,
  SourceSite,
  SitePriority,
  NsfwMode,
  ViewLayout,
  ImageFitMode,
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
  GridSettings,
  DEFAULT_GRID_SETTINGS,
  PageSizeOption,
} from './types';

export default function App() {
  // Auth state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  // Multi-Site and Priority state
  const [selectedSites, setSelectedSites] = useState<SourceSite[]>(() => {
    try {
      const saved = localStorage.getItem('pornpics_selected_sites');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return ['pornpics', 'babesource', 'erome', 'sexhd'];
  });

  const [sitePriority, setSitePriority] = useState<SitePriority>(() => {
    try {
      const saved = localStorage.getItem('pornpics_site_priority');
      if (saved === 'balanced' || saved === 'pornpics' || saved === 'babesource' || saved === 'erome' || saved === 'sexhd') {
        return saved;
      }
    } catch {}
    return 'balanced';
  });

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [sourcesSearched, setSourcesSearched] = useState<string[]>(['pornpics', 'babesource', 'erome', 'sexhd']);
  const [sourceCounts, setSourceCounts] = useState<Record<string, number>>({});

  // Collapsible Top Search Header & Filter/Stats Drawers state
  const [isTopDrawerOpen, setIsTopDrawerOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pornpics_top_drawer_open') !== 'false';
    } catch {
      return true;
    }
  });
  const [isFiltersDrawerOpen, setIsFiltersDrawerOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pornpics_filters_drawer_open') !== 'false';
    } catch {
      return true;
    }
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pornpics_desktop_sidebar') !== 'closed';
    } catch {
      return true;
    }
  });

  const preFocusSnapshotRef = useRef<{
    sidebar: boolean;
    top: boolean;
    filters: boolean;
  } | null>(null);

  const isFocusMode = !isSidebarOpen && !isTopDrawerOpen && !isFiltersDrawerOpen;

  const handleToggleTopDrawer = useCallback(() => {
    setIsTopDrawerOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pornpics_top_drawer_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleFiltersDrawer = useCallback(() => {
    setIsFiltersDrawerOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pornpics_filters_drawer_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleFocusMode = useCallback(() => {
    if (isFocusMode) {
      const prev = preFocusSnapshotRef.current;
      const restore =
        prev && (prev.sidebar || prev.top || prev.filters)
          ? prev
          : { sidebar: true, top: true, filters: true };

      setIsSidebarOpen(restore.sidebar);
      setIsTopDrawerOpen(restore.top);
      setIsFiltersDrawerOpen(restore.filters);
      try {
        localStorage.setItem('pornpics_desktop_sidebar', restore.sidebar ? 'open' : 'closed');
        localStorage.setItem('pornpics_top_drawer_open', String(restore.top));
        localStorage.setItem('pornpics_filters_drawer_open', String(restore.filters));
      } catch {}
      showToast('Standard Workspace restored');
    } else {
      preFocusSnapshotRef.current = {
        sidebar: isSidebarOpen,
        top: isTopDrawerOpen,
        filters: isFiltersDrawerOpen,
      };
      setIsSidebarOpen(false);
      setIsTopDrawerOpen(false);
      setIsFiltersDrawerOpen(false);
      try {
        localStorage.setItem('pornpics_desktop_sidebar', 'closed');
        localStorage.setItem('pornpics_top_drawer_open', 'false');
        localStorage.setItem('pornpics_filters_drawer_open', 'false');
      } catch {}
      showToast('Focus Mode active — sidebars & drawers hidden');
    }
  }, [isFocusMode, isSidebarOpen, isTopDrawerOpen, isFiltersDrawerOpen]);

  const handleSitesChange = (sites: SourceSite[]) => {
    const validSites: SourceSite[] = sites.length > 0 ? sites : ['pornpics'];
    setSelectedSites(validSites);
    setSourceFilter((prev) => {
      if (prev !== 'all' && prev !== 'imported' && !validSites.includes(prev as SourceSite)) {
        return 'all';
      }
      return prev;
    });
    try {
      localStorage.setItem('pornpics_selected_sites', JSON.stringify(validSites));
    } catch {}
  };

  const handleSitePriorityChange = (priority: SitePriority) => {
    setSitePriority(priority);
    try {
      localStorage.setItem('pornpics_site_priority', priority);
    } catch {}
    showToast(`Priority: ${priority === 'balanced' ? 'Balanced (Interleaved)' : `${priority.toUpperCase()} first`}`);
  };

  // Search parameters (restored from localStorage / sessionStorage so refreshing preserves search context)
  const [query, setQuery] = useState<string>(() => {
    try {
      return (
        sessionStorage.getItem('pornpics_last_query') ||
        localStorage.getItem('pornpics_last_query') ||
        'naked'
      );
    } catch {
      return 'naked';
    }
  });
  const [galleriesCount, setGalleriesCount] = useState<number>(() => {
    try {
      const saved = Number(
        sessionStorage.getItem('pornpics_last_galleries_count') ||
          localStorage.getItem('pornpics_last_galleries_count')
      );
      if (Number.isFinite(saved) && saved >= 1 && saved <= 5000) return saved;
    } catch {}
    return 100;
  });
  const [picsPerGallery, setPicsPerGallery] = useState<number>(() => {
    try {
      const saved = Number(
        sessionStorage.getItem('pornpics_last_pics_per_gallery') ||
          localStorage.getItem('pornpics_last_pics_per_gallery')
      );
      if (Number.isFinite(saved) && saved >= 1 && saved <= 999) return saved;
    } catch {}
    return 1;
  });
  const [mode, setMode] = useState<'galleries' | 'deep'>(() => {
    try {
      const saved =
        sessionStorage.getItem('pornpics_last_mode') ||
        localStorage.getItem('pornpics_last_mode');
      if (saved === 'galleries' || saved === 'deep') return saved;
    } catch {}
    return 'galleries';
  });
  const [pics, setPics] = useState<PicResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [siteAmount, setSiteAmount] = useState(0);

  // Workflow Mode state ('direct-images' | 'gallery-explorer')
  const [workflowMode, setWorkflowMode] = useState<AppWorkflowMode>(() => {
    try {
      const saved =
        sessionStorage.getItem('pornpics_workflow_mode') ||
        localStorage.getItem('pornpics_workflow_mode');
      if (saved === 'direct-images' || saved === 'gallery-explorer') return saved;
    } catch {}
    return 'direct-images';
  });
  const [galleryViewMode, setGalleryViewMode] = useState<'galleries-list' | 'loaded-images'>('galleries-list');
  const [discoveredGalleries, setDiscoveredGalleries] = useState<GalleryItem[]>([]);
  const [selectedGalleryUrls, setSelectedGalleryUrls] = useState<Set<string>>(new Set());
  const [isSearchingGalleries, setIsSearchingGalleries] = useState(false);
  const [isLoadingGalleryPhotos, setIsLoadingGalleryPhotos] = useState(false);
  const [galleryLoadMode, setGalleryLoadMode] = useState<'replace' | 'append'>(() => {
    try {
      return localStorage.getItem('pornpics_gallery_load_mode') === 'append' ? 'append' : 'replace';
    } catch {
      return 'replace';
    }
  });
  const handleGalleryLoadModeChange = (nextMode: 'replace' | 'append') => {
    setGalleryLoadMode(nextMode);
    try {
      localStorage.setItem('pornpics_gallery_load_mode', nextMode);
    } catch {}
    showToast(
      nextMode === 'replace'
        ? 'Gallery load mode: Replace Grid (Selected Only)'
        : 'Gallery load mode: Append to Grid'
    );
  };

  // Selection state
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  // In-memory Filter state
  const [filterText, setFilterText] = useState('');
  const [orientationFilter, setOrientationFilter] = useState<OrientationFilter>('all');
  const [imageTypeFilter, setImageTypeFilter] = useState<ImageTypeFilter>('all');
  const [selectionFilter, setSelectionFilter] = useState<SelectionFilter>('all');

  // Sorting state
  const [sortOption, setSortOption] = useState<SortOption>('relevance');

  // NSFW Mode state ('revealed' | 'blurred' | 'hidden') - Default to revealed for explicit PornPics viewing
  const [nsfwMode, setNsfwMode] = useState<NsfwMode>(() => {
    try {
      const saved = localStorage.getItem('pornpics_nsfw_mode');
      if (saved === 'revealed' || saved === 'blurred' || saved === 'hidden') {
        return saved;
      }
    } catch {}
    return 'revealed';
  });

  const handleNsfwModeChange = (mode: NsfwMode) => {
    setNsfwMode(mode);
    try {
      localStorage.setItem('pornpics_nsfw_mode', mode);
    } catch {}
    if (mode === 'revealed') {
      showToast('Explicit mode active — pictures unblurred');
    } else if (mode === 'blurred') {
      showToast('Discreet mode active — pictures blurred');
    } else {
      showToast('Concealed mode active — pictures hidden');
    }
  };

  // View Layout state (default to 'grid-mini' - 10 images in a row)
  const [viewLayout, setViewLayout] = useState<ViewLayout>(() => {
    try {
      const saved = localStorage.getItem('pornpics_image_view_layout');
      if (
        saved === 'grid-mini' ||
        saved === 'grid-compact' ||
        saved === 'grid-normal' ||
        saved === 'grid-large' ||
        saved === 'list'
      ) {
        return saved as ViewLayout;
      }
    } catch {}
    return 'grid-mini'; // 10 columns default!
  });

  const handleViewLayoutChange = (layout: ViewLayout) => {
    setViewLayout(layout);
    try {
      localStorage.setItem('pornpics_image_view_layout', layout);
    } catch {}
  };

  // Image Box Fit Mode state ('smart' | 'contain' | 'cover') - Smart fit fits landscape perfectly
  const [fitMode, setFitMode] = useState<ImageFitMode>(() => {
    try {
      const saved = localStorage.getItem('pornpics_fit_mode');
      if (saved === 'smart' || saved === 'contain' || saved === 'cover') {
        return saved as ImageFitMode;
      }
    } catch {}
    return 'smart';
  });

  const handleFitModeChange = (mode: ImageFitMode) => {
    setFitMode(mode);
    try {
      localStorage.setItem('pornpics_fit_mode', mode);
    } catch {}
    showToast(
      mode === 'smart'
        ? '✨ Smart Fit: Landscape photos fit 100% with ambient color backdrop'
        : mode === 'contain'
        ? '📐 Fit (Contain): 100% of entire image shown inside box'
        : '🖼️ Fill (Cover): Photos fill entire rectangular frame'
    );
  };

  // Image Loading Settings state (persisted in localStorage, strict thumbnail-only loading)
  const [loadingSettings, setLoadingSettings] = useState<ImageLoadingSettings>(() => {
    try {
      const saved = localStorage.getItem('pornpics_image_loading_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_IMAGE_LOADING_SETTINGS,
          ...parsed,
        };
      }
    } catch {}
    return DEFAULT_IMAGE_LOADING_SETTINGS;
  });
  const [isLoadingSettingsOpen, setIsLoadingSettingsOpen] = useState(false);
  const [settingsModalInitialTab, setSettingsModalInitialTab] = useState<PerformanceModalTab>('loader');
  const [lastCacheSource, setLastCacheSource] = useState<'idb' | 'memory' | 'disk' | 'live' | null>(null);
  const [lastCacheLatencyMs, setLastCacheLatencyMs] = useState<number | null>(null);

  useEffect(() => {
    setGlobalDiskCacheAllThumbnails(Boolean(loadingSettings.diskCacheAllThumbnails));
  }, [loadingSettings.diskCacheAllThumbnails]);

  const openPerformanceSettingsModal = (tab: PerformanceModalTab = 'loader') => {
    setSettingsModalInitialTab(tab);
    setIsLoadingSettingsOpen(true);
  };

  const handleLoadingSettingsChange = (nextSettings: ImageLoadingSettings) => {
    setLoadingSettings(nextSettings);
    setGlobalDiskCacheAllThumbnails(Boolean(nextSettings.diskCacheAllThumbnails));
    try {
      localStorage.setItem('pornpics_image_loading_settings', JSON.stringify(nextSettings));
    } catch {}
  };

  // Grid & Visibility Settings state (persisted in localStorage)
  const [gridSettings, setGridSettings] = useState<GridSettings>(() => {
    try {
      const saved = localStorage.getItem('pornpics_grid_settings');
      if (saved) {
        return {
          ...DEFAULT_GRID_SETTINGS,
          ...JSON.parse(saved),
        };
      }
    } catch {}
    return DEFAULT_GRID_SETTINGS;
  });
  const [isGridSettingsOpen, setIsGridSettingsOpen] = useState(false);

  const handleUpdateGridSettings = (next: GridSettings) => {
    setGridSettings(next);
    try {
      localStorage.setItem('pornpics_grid_settings', JSON.stringify(next));
    } catch {}
  };

  // Lightbox & Gallery inspection modals
  const [lightboxPic, setLightboxPic] = useState<PicResult | null>(null);
  const [inspectGalleryData, setInspectGalleryData] = useState<{
    url: string;
    title?: string;
  } | null>(null);

  // AI & Batch Rename & Bulk Tag & Compare & Desktop Shell state
  const [isAiSuggestionsOpen, setIsAiSuggestionsOpen] = useState(false);
  const [isBatchRenameOpen, setIsBatchRenameOpen] = useState(false);
  const [isBulkTagOpen, setIsBulkTagOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isValidatorOpen, setIsValidatorOpen] = useState(false);
  const [isImportCdnOpen, setIsImportCdnOpen] = useState(false);
  const [isLocalDownloadOpen, setIsLocalDownloadOpen] = useState(false);
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);
  const [isBossKeyCamouflaged, setIsBossKeyCamouflaged] = useState(false);
  const [contextMenu, setContextMenu] = useState<DesktopContextMenuState | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const desktopCanvasRef = useRef<HTMLElement | null>(null);
  const [compareIndices, setCompareIndices] = useState<Set<number>>(new Set());
  const [customNamesMap, setCustomNamesMap] = useState<Record<number, string>>({});
  const [customTagsMap, setCustomTagsMap] = useState<Record<number, string[]>>(() => {
    try {
      const saved = localStorage.getItem('pornpics_custom_tags_map');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [customTags, setCustomTags] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('pornpics_custom_tags');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [tagFilter, setTagFilter] = useState<string>('all');

  const handleImportCdnPics = (importedPics: PicResult[], importMode: 'append' | 'replace') => {
    if (importMode === 'replace') {
      const reindexed = importedPics.map((p, idx) => ({ ...p, index: idx + 1 }));
      setPics(reindexed);
      setSiteAmount(reindexed.length);
      setCurrentPage(1);
      // Default unselected as requested
      setSelectedIndices(new Set<number>());
      setHasMore(false);
      setCustomNamesMap({});
      setCompareIndices(new Set());
      showToast(`Replaced grid with ${reindexed.length} imported direct CDN photos`);
    } else {
      const existingUrls = new Set(pics.map((p) => p.pictureUrl));
      const filtered = importedPics.filter((p) => !existingUrls.has(p.pictureUrl));
      if (filtered.length === 0) {
        showToast('All imported URLs are already present in your grid');
        return;
      }
      const startIdx = pics.length + 1;
      const reindexed = filtered.map((p, idx) => ({ ...p, index: startIdx + idx }));
      setPics((prev) => [...prev, ...reindexed]);
      setSiteAmount((prev) => prev + reindexed.length);
      showToast(`Appended +${reindexed.length} direct CDN photos to your grid (${pics.length + reindexed.length} total)`);
    }
  };

  const handleAddSuggestions = (newSuggestions: string[]) => {
    setCustomTags((prev) => {
      const merged = Array.from(new Set([...newSuggestions, ...prev])).slice(0, 40);
      try {
        localStorage.setItem('pornpics_custom_tags', JSON.stringify(merged));
      } catch {}
      return merged;
    });
    showToast(`Added ${newSuggestions.length} suggestions to quick search tags!`);
  };

  const handleClearCustomTags = () => {
    setCustomTags([]);
    try {
      localStorage.removeItem('pornpics_custom_tags');
    } catch {}
    showToast('Cleared custom AI tags');
  };

  // Pagination & Infinite Scroll state
  const [pageSize, setPageSize] = useState<PageSizeOption>(() => {
    try {
      const saved = Number(localStorage.getItem('pornpics_page_size'));
      if (saved === 100 || saved === 500 || saved === 1000) {
        return saved as PageSizeOption;
      }
    } catch {}
    return 100;
  });
  const [currentPage, setCurrentPage] = useState<number>(() => {
    try {
      const saved = Number(
        sessionStorage.getItem('pornpics_current_page') ||
          localStorage.getItem('pornpics_current_page')
      );
      if (Number.isFinite(saved) && saved >= 1) {
        return Math.floor(saved);
      }
    } catch {}
    return 1;
  });
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreGalleries, setHasMoreGalleries] = useState(true);
  const [isLoadingMoreGalleries, setIsLoadingMoreGalleries] = useState(false);
  const [infiniteScroll, setInfiniteScroll] = useState(false);
  const [loadMoreBatchSize, setLoadMoreBatchSize] = useState(100);
  const [nextGalleryOffset, setNextGalleryOffset] = useState<number | undefined>(undefined);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isInitialFilterMountRef = useRef(true);
  const prevPageScrollRef = useRef<number>(currentPage);

  const scrollMainViewportToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (desktopCanvasRef.current) {
      desktopCanvasRef.current.scrollTo({ top: 0, behavior });
    }
    window.scrollTo({ top: 0, behavior });
  }, []);

  // Sync currentPage to storage and auto-scroll main viewport to top only when currentPage genuinely changes
  useEffect(() => {
    try {
      localStorage.setItem('pornpics_current_page', String(currentPage));
      sessionStorage.setItem('pornpics_current_page', String(currentPage));
    } catch {}
    if (prevPageScrollRef.current !== currentPage) {
      prevPageScrollRef.current = currentPage;
      scrollMainViewportToTop('smooth');
    }
  }, [currentPage, scrollMainViewportToTop]);

  // Sync search session state to localStorage & sessionStorage
  useEffect(() => {
    try {
      localStorage.setItem('pornpics_last_query', query);
      sessionStorage.setItem('pornpics_last_query', query);
      localStorage.setItem('pornpics_last_galleries_count', String(galleriesCount));
      sessionStorage.setItem('pornpics_last_galleries_count', String(galleriesCount));
      localStorage.setItem('pornpics_last_pics_per_gallery', String(picsPerGallery));
      sessionStorage.setItem('pornpics_last_pics_per_gallery', String(picsPerGallery));
      localStorage.setItem('pornpics_last_mode', mode);
      sessionStorage.setItem('pornpics_last_mode', mode);
      localStorage.setItem('pornpics_workflow_mode', workflowMode);
      sessionStorage.setItem('pornpics_workflow_mode', workflowMode);
    } catch {}
  }, [query, galleriesCount, picsPerGallery, mode, workflowMode]);

  const handlePageSizeChange = useCallback((nextSize: PageSizeOption) => {
    setPageSize(nextSize);
    setCurrentPage(1);
    try {
      localStorage.setItem('pornpics_page_size', String(nextSize));
    } catch {}
    showToast(`Pagination set to ${nextSize} items per page`);
  }, []);

  // Reset to page 1 whenever active filters or sort order changes (skipping initial mount so saved currentPage is preserved)
  useEffect(() => {
    if (isInitialFilterMountRef.current) {
      isInitialFilterMountRef.current = false;
      return;
    }
    setCurrentPage(1);
  }, [
    filterText,
    sourceFilter,
    selectedSites,
    orientationFilter,
    imageTypeFilter,
    tagFilter,
    selectionFilter,
    sortOption,
  ]);

  // Export state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccessData, setExportSuccessData] = useState<{
    url: string;
    title: string;
    rowCount: number;
  } | null>(null);
  const [lastSheetUrl, setLastSheetUrl] = useState<string | null>(null);
  const [toastFeedback, setToastFeedback] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastFeedback(message);
    setTimeout(() => setToastFeedback(null), 3200);
  };

  // Keyboard shortcut: Press 'B' to toggle NSFW blur on/off anytime
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'b' || e.key === 'B') {
        const next = nsfwMode === 'revealed' ? 'blurred' : 'revealed';
        handleNsfwModeChange(next);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nsfwMode]);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, _token) => {
        setCurrentUser(user);
        setIsAuthLoading(false);
      },
      () => {
        setCurrentUser(null);
        setIsAuthLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Search function with extended galleries limits, multi-site targets, sorting priorities, and 3-tier cache
  const handleSearch = useCallback(
    async (
      searchQuery: string,
      searchGalleries: number,
      searchPicsPerGallery: number,
      searchMode: 'galleries' | 'deep',
      searchSites?: SourceSite[],
      searchPriority?: SitePriority,
      options?: { preservePage?: boolean; forceRefresh?: boolean }
    ) => {
      const startTs = performance.now();
      setIsSearching(true);
      setSearchError(null);
      setQuery(searchQuery);
      setGalleriesCount(searchGalleries);
      setPicsPerGallery(searchPicsPerGallery);
      setMode(searchMode);
      setHasMore(true);
      setNextGalleryOffset(undefined);

      const activeSitesToUse = searchSites && searchSites.length > 0 ? searchSites : selectedSites;
      const priorityToUse = searchPriority || sitePriority;
      const forceRefresh = Boolean(options?.forceRefresh);
      const idbKey = `search:${searchQuery.toLowerCase()}:${searchGalleries}:${searchPicsPerGallery}:0:${searchMode}:${activeSitesToUse.join(',')}:${priorityToUse}`;

      try {
        // 1. Check L1 Browser IndexedDB Persistent Cache first (unless forceRefresh is true)
        if (!forceRefresh && loadingSettings.enableIndexedDbCache !== false) {
          const cachedIdb = await getIdbCachedResponse<SearchApiResponse>(idbKey);
          if (cachedIdb && Array.isArray(cachedIdb.pics) && cachedIdb.pics.length > 0) {
            const elapsedMs = Math.max(1, Math.round(performance.now() - startTs));
            const results = cachedIdb.pics;
            setPics(results);
            setSiteAmount(results.length);
            setHasMore(cachedIdb.hasMore !== false && results.length > 0);
            if (cachedIdb.nextGalleryOffset !== undefined) {
              setNextGalleryOffset(cachedIdb.nextGalleryOffset);
            }
            if (cachedIdb.sourcesSearched) {
              setSourcesSearched(cachedIdb.sourcesSearched);
            }
            if (cachedIdb.sourceCounts) {
              setSourceCounts(cachedIdb.sourceCounts);
            }
            if (cachedIdb.sitePriority) {
              setSitePriority(cachedIdb.sitePriority);
            }
            setLastCacheSource('idb');
            setLastCacheLatencyMs(elapsedMs);
            setSelectedIndices(new Set<number>());
            if (!options?.preservePage) {
              setCurrentPage(1);
            }
            setFilterText('');
            setCompareIndices(new Set());
            setCustomNamesMap({});
            setIsSearching(false);
            return;
          }
        }

        // 2. Fetch from Server (which checks L2 RAM + L3 Local Disk JSON Cache unless nocache=1)
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(
            searchQuery
          )}&galleries=${searchGalleries}&picsPerGallery=${searchPicsPerGallery}&offset=0&mode=${searchMode}&sites=${activeSitesToUse.join(
            ','
          )}&sitePriority=${priorityToUse}${forceRefresh ? '&nocache=1' : ''}`
        );
        const data: SearchApiResponse = await res.json();

        if (!res.ok || data.error) {
          throw new Error(data.error || 'Failed to search picture sites');
        }

        const elapsedMs = Math.max(1, Math.round(performance.now() - startTs));
        const results = data.pics || [];
        setPics(results);
        setSiteAmount(results.length);
        setHasMore(data.hasMore !== false && results.length > 0);
        if (data.nextGalleryOffset !== undefined) {
          setNextGalleryOffset(data.nextGalleryOffset);
        }
        if (data.sourcesSearched) {
          setSourcesSearched(data.sourcesSearched);
        }
        if (data.sourceCounts) {
          setSourceCounts(data.sourceCounts);
        }
        if (data.sitePriority) {
          setSitePriority(data.sitePriority);
        }

        setLastCacheSource(data.cached ? (data.cacheSource || 'disk') : 'live');
        setLastCacheLatencyMs(data.cacheLatencyMs ?? elapsedMs);

        // Save to L1 Browser IndexedDB for instant <30ms repeat loads
        if (results.length > 0 && loadingSettings.enableIndexedDbCache !== false) {
          setIdbCachedResponse(idbKey, data).catch(() => {});
        }

        if (forceRefresh) {
          showToast(`Fresh live scrape complete (${results.length} photos in ${elapsedMs}ms)`);
        }

        // Default unselected as requested
        setSelectedIndices(new Set<number>());
        if (!options?.preservePage) {
          setCurrentPage(1);
        }

        // Reset live filter text, compare list, and custom names
        setFilterText('');
        setCompareIndices(new Set());
        setCustomNamesMap({});
      } catch (err: any) {
        console.error('Search error:', err);
        setSearchError(err.message || 'Unable to retrieve pictures from search engines');
      } finally {
        setIsSearching(false);
      }
    },
    [selectedSites, sitePriority, loadingSettings.enableIndexedDbCache]
  );

  // Search Galleries only (for Browse & Select Galleries mode) with 3-tier cache
  const handleSearchGalleries = useCallback(
    async (
      searchQuery: string,
      searchGalleries: number = 100,
      searchSites?: SourceSite[],
      searchPriority?: SitePriority,
      options?: { preservePage?: boolean; forceRefresh?: boolean }
    ) => {
      const startTs = performance.now();
      setIsSearchingGalleries(true);
      setSearchError(null);
      setQuery(searchQuery);
      setGalleriesCount(searchGalleries);
      setHasMoreGalleries(true);

      if (!options?.preservePage) {
        try {
          localStorage.setItem('pornpics_gallery_current_page', '1');
          sessionStorage.setItem('pornpics_gallery_current_page', '1');
        } catch {}
      }

      const activeSitesToUse = searchSites && searchSites.length > 0 ? searchSites : selectedSites;
      const activePriorityToUse = searchPriority || sitePriority;
      const forceRefresh = Boolean(options?.forceRefresh);
      const idbKey = `galleries:${searchQuery.toLowerCase()}:${searchGalleries}:0:${activeSitesToUse.join(',')}:${activePriorityToUse}`;

      try {
        if (!forceRefresh && loadingSettings.enableIndexedDbCache !== false) {
          const cachedIdb = await getIdbCachedResponse<GallerySearchResponse>(idbKey);
          if (cachedIdb && Array.isArray(cachedIdb.galleries) && cachedIdb.galleries.length > 0) {
            const elapsedMs = Math.max(1, Math.round(performance.now() - startTs));
            setDiscoveredGalleries(cachedIdb.galleries);
            setHasMoreGalleries(cachedIdb.galleries.length > 0);
            if (cachedIdb.sourcesSearched) {
              setSourcesSearched(cachedIdb.sourcesSearched);
            }
            if (cachedIdb.sourceCounts) {
              setSourceCounts(cachedIdb.sourceCounts);
            }
            setLastCacheSource('idb');
            setLastCacheLatencyMs(elapsedMs);
            setGalleryViewMode('galleries-list');
            setIsSearchingGalleries(false);
            return;
          }
        }

        const res = await fetch(
          `/api/search-galleries?q=${encodeURIComponent(
            searchQuery
          )}&galleries=${searchGalleries}&sites=${activeSitesToUse.join(',')}&priority=${activePriorityToUse}${
            forceRefresh ? '&nocache=1' : ''
          }`
        );
        const data: GallerySearchResponse = await res.json();

        if (!res.ok || data.error) {
          throw new Error(data.error || 'Failed to search galleries');
        }

        const elapsedMs = Math.max(1, Math.round(performance.now() - startTs));
        const results = data.galleries || [];
        setDiscoveredGalleries(results);
        setHasMoreGalleries(results.length > 0);
        if (data.sourcesSearched) {
          setSourcesSearched(data.sourcesSearched);
        }
        if (data.sourceCounts) {
          setSourceCounts(data.sourceCounts);
        }

        setLastCacheSource(data.cached ? (data.cacheSource || 'disk') : 'live');
        setLastCacheLatencyMs(data.cacheLatencyMs ?? elapsedMs);

        if (results.length > 0 && loadingSettings.enableIndexedDbCache !== false) {
          setIdbCachedResponse(idbKey, data).catch(() => {});
        }

        // Switch to gallery list view
        setGalleryViewMode('galleries-list');
        showToast(
          data.cached
            ? `Loaded ${results.length} cached galleries (${data.cacheSource || 'disk'} · ${data.cacheLatencyMs ?? elapsedMs}ms)`
            : `Discovered ${results.length} matching galleries!`
        );
      } catch (err: any) {
        console.error('Search galleries error:', err);
        setSearchError(err.message || 'Unable to retrieve galleries');
      } finally {
        setIsSearchingGalleries(false);
      }
    },
    [selectedSites, sitePriority, loadingSettings.enableIndexedDbCache]
  );

  // Load More Galleries from sites
  const handleLoadMoreGalleries = useCallback(async () => {
    if (isLoadingMoreGalleries || isSearchingGalleries || !hasMoreGalleries) return;

    setIsLoadingMoreGalleries(true);
    try {
      const targetGalleriesCount = Math.min(5000, discoveredGalleries.length + loadMoreBatchSize);
      const res = await fetch(
        `/api/search-galleries?q=${encodeURIComponent(
          query
        )}&galleries=${targetGalleriesCount}&sites=${selectedSites.join(',')}&priority=${sitePriority}`
      );
      const data: GallerySearchResponse = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to load more galleries');
      }

      const fetched = data.galleries || [];
      const existingUrls = new Set(discoveredGalleries.map((g) => g.url));
      const newGalleries = fetched.filter((g) => !existingUrls.has(g.url));

      if (newGalleries.length === 0) {
        setHasMoreGalleries(false);
        showToast('All available galleries for this search have been loaded');
        return;
      }

      setDiscoveredGalleries((prev) => [...prev, ...newGalleries]);
      setGalleriesCount((prev) => Math.max(prev, discoveredGalleries.length + newGalleries.length));
      if (data.sourceCounts) {
        setSourceCounts(data.sourceCounts);
      }
      if (discoveredGalleries.length + newGalleries.length >= 5000) {
        setHasMoreGalleries(false);
      }
      showToast(
        `Loaded +${newGalleries.length} more galleries! (${
          discoveredGalleries.length + newGalleries.length
        } total)`
      );
    } catch (err: any) {
      console.error('Load more galleries error:', err);
      showToast(`Failed to load more galleries: ${err.message || 'Network error'}`);
    } finally {
      setIsLoadingMoreGalleries(false);
    }
  }, [
    isLoadingMoreGalleries,
    isSearchingGalleries,
    hasMoreGalleries,
    discoveredGalleries,
    loadMoreBatchSize,
    query,
    selectedSites,
    sitePriority,
  ]);

  // Scrape full images from chosen galleries (chunked in batches of 50 with gallery metadata fallback so every selected gallery appears)
  const handleLoadSelectedGalleriesPhotos = useCallback(
    async (perGalleryLimit: number = 999) => {
      if (selectedGalleryUrls.size === 0) {
        showToast('Please select at least one gallery to load photos from');
        return;
      }

      setIsLoadingGalleryPhotos(true);
      setSearchError(null);

      try {
        const galleryMetaByUrl = new Map(discoveredGalleries.map((g) => [g.url, g]));
        // Preserve gallery discovery order for selected URLs
        const orderedSelectedUrls: string[] = [];
        const seenSelected = new Set<string>();
        for (const g of discoveredGalleries) {
          if (selectedGalleryUrls.has(g.url) && !seenSelected.has(g.url)) {
            orderedSelectedUrls.push(g.url);
            seenSelected.add(g.url);
          }
        }
        for (const u of selectedGalleryUrls) {
          if (!seenSelected.has(u)) {
            orderedSelectedUrls.push(u);
            seenSelected.add(u);
          }
        }

        const CHUNK_SIZE = 50;
        const aggregatedPics: PicResult[] = [];

        for (let i = 0; i < orderedSelectedUrls.length; i += CHUNK_SIZE) {
          const urlChunk = orderedSelectedUrls.slice(i, i + CHUNK_SIZE);
          const metaChunk = urlChunk
            .map((u) => galleryMetaByUrl.get(u))
            .filter(Boolean);

          const res = await fetch('/api/multi-gallery-photos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              galleryUrls: urlChunk,
              galleriesMetadata: metaChunk,
              picsPerGallery: perGalleryLimit,
            }),
          });

          const data = await res.json();
          if (!res.ok || data.error) {
            throw new Error(data.error || 'Failed to scrape photos from selected galleries');
          }

          const chunkPics: PicResult[] = data.pics || [];
          for (const pic of chunkPics) {
            aggregatedPics.push({
              ...pic,
              index: aggregatedPics.length + 1,
            });
          }
        }

        if (aggregatedPics.length === 0) {
          throw new Error('No photos could be retrieved from the chosen galleries');
        }

        if (galleryLoadMode === 'append' && pics.length > 0) {
          const existingUrls = new Set(pics.map((p) => p.pictureUrl));
          const additions = aggregatedPics
            .filter((p) => !existingUrls.has(p.pictureUrl))
            .map((p, idx) => ({ ...p, index: pics.length + idx + 1 }));

          const combined = [...pics, ...additions];
          setPics(combined);
          setSiteAmount(combined.length);
          setGalleryViewMode('loaded-images');
          showToast(
            additions.length > 0
              ? `Appended ${additions.length} photos from ${orderedSelectedUrls.length} galleries (${combined.length} total)`
              : 'All photos from the chosen galleries are already in your grid'
          );
        } else {
          setPics(aggregatedPics);
          setSiteAmount(aggregatedPics.length);
          setCurrentPage(1);
          setSelectedIndices(new Set<number>()); // default unselected
          setFilterText('');
          setCompareIndices(new Set());
          setCustomNamesMap({});
          setHasMore(false); // all photos from chosen galleries loaded
          setGalleryViewMode('loaded-images');
          showToast(
            `Loaded ${aggregatedPics.length} photos from ${orderedSelectedUrls.length} selected galleries (replaced grid)`
          );
        }
      } catch (err: any) {
        console.error('Multi-gallery load error:', err);
        setSearchError(err.message || 'Failed to load photos');
        showToast(`Error: ${err.message || 'Failed to load photos'}`);
      } finally {
        setIsLoadingGalleryPhotos(false);
      }
    },
    [selectedGalleryUrls, discoveredGalleries, galleryLoadMode, pics]
  );

  // Toggle single gallery in selection
  const handleToggleGallerySelect = (url: string) => {
    setSelectedGalleryUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        next.add(url);
      }
      return next;
    });
  };

  // Select all / Deselect all galleries
  const handleSelectAllGalleries = (selectAll: boolean) => {
    if (selectAll) {
      const allUrls = new Set<string>();
      discoveredGalleries.forEach((g) => allUrls.add(g.url));
      setSelectedGalleryUrls(allUrls);
      showToast(`Selected all ${allUrls.size} galleries`);
    } else {
      setSelectedGalleryUrls(new Set());
      showToast('Deselected all galleries');
    }
  };

  // Select top N galleries
  const handleSelectTopNGalleries = (count: number) => {
    const subset = new Set<string>();
    discoveredGalleries.slice(0, count).forEach((g) => subset.add(g.url));
    setSelectedGalleryUrls(subset);
    showToast(`Selected top ${Math.min(count, discoveredGalleries.length)} galleries`);
  };

  // Unified Search trigger based on active workflowMode
  const handleUnifiedSearch = (
    searchQuery: string,
    searchGalleries: number,
    searchPicsPerGallery: number,
    searchMode: 'galleries' | 'deep',
    searchSites?: SourceSite[],
    searchPriority?: SitePriority,
    forceRefresh?: boolean
  ) => {
    if (workflowMode === 'gallery-explorer') {
      handleSearchGalleries(searchQuery, searchGalleries, searchSites, searchPriority, {
        forceRefresh,
      });
    } else {
      handleSearch(
        searchQuery,
        searchGalleries,
        searchPicsPerGallery,
        searchMode,
        searchSites,
        searchPriority,
        { forceRefresh }
      );
    }
  };

  // One-click Search & Filter Reset
  const handleResetSearch = useCallback(() => {
    const defaultSites: SourceSite[] = ['pornpics', 'babesource', 'erome', 'sexhd'];
    setQuery('');
    setPics([]);
    setDiscoveredGalleries([]);
    setSelectedIndices(new Set());
    setSelectedGalleryUrls(new Set());
    setCompareIndices(new Set());
    setCustomNamesMap({});
    setSiteAmount(0);
    setFilterText('');
    setSourceFilter('all');
    setOrientationFilter('all');
    setImageTypeFilter('all');
    setSelectionFilter('all');
    setTagFilter('all');
    setSortOption('relevance');
    setSitePriority('balanced');
    setSelectedSites(defaultSites);
    setGalleryViewMode('galleries-list');
    setCurrentPage(1);
    setHasMore(false);
    setHasMoreGalleries(false);
    setSearchError(null);
    try {
      localStorage.setItem('pornpics_selected_sites', JSON.stringify(defaultSites));
      localStorage.setItem('pornpics_site_priority', 'balanced');
      localStorage.removeItem('pornpics_last_query');
      sessionStorage.removeItem('pornpics_last_query');
    } catch {}
    setTimeout(() => searchInputRef.current?.focus(), 20);
    showToast('Search, results & filters reset');
  }, []);

  // Workflow Mode switcher handler
  const handleWorkflowModeChange = (newMode: AppWorkflowMode) => {
    setWorkflowMode(newMode);
    if (newMode === 'gallery-explorer') {
      if (discoveredGalleries.length === 0) {
        handleSearchGalleries(query || 'naked', galleriesCount, selectedSites, sitePriority);
      } else {
        setGalleryViewMode('galleries-list');
      }
      showToast('Switched to Search Galleries First Mode');
    } else {
      showToast('Switched to Direct Photos Search Mode');
    }
  };

  // Load More function (Site loads more when scrolled down)
  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || isSearching || !hasMore || pics.length === 0) return;

    setIsLoadingMore(true);

    try {
      const offset = pics.length;
      let url = `/api/search?q=${encodeURIComponent(
        query
      )}&galleries=${loadMoreBatchSize}&picsPerGallery=${picsPerGallery}&offset=${offset}&mode=${mode}&sites=${selectedSites.join(
        ','
      )}&sitePriority=${sitePriority}`;
      if (nextGalleryOffset !== undefined) {
        url += `&galleryOffset=${nextGalleryOffset}`;
      }

      const res = await fetch(url);
      const data: SearchApiResponse = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to load more pictures');
      }

      const newResults = data.pics || [];
      if (newResults.length === 0) {
        setHasMore(false);
        showToast('Reached end of results');
        return;
      }

      // Avoid any duplicates by pictureUrl
      const existingUrls = new Set(pics.map((p) => p.pictureUrl));
      const filteredNew = newResults.filter((p) => !existingUrls.has(p.pictureUrl));

      if (filteredNew.length === 0) {
        setHasMore(false);
        showToast('No more unique pictures found');
        return;
      }

      // Re-index new items to be strictly sequential
      const startIdx = pics.length + 1;
      const reindexed = filteredNew.map((p, i) => ({
        ...p,
        index: startIdx + i,
      }));

      setPics((prev) => [...prev, ...reindexed]);
      setSiteAmount((prev) => prev + reindexed.length);
      setHasMore(data.hasMore !== false && reindexed.length > 0);
      if (data.nextGalleryOffset !== undefined) {
        setNextGalleryOffset(data.nextGalleryOffset);
      }
      if (data.sourceCounts) {
        setSourceCounts((prev) => {
          const next = { ...prev };
          Object.entries(data.sourceCounts || {}).forEach(([k, v]) => {
            next[k] = (next[k] || 0) + v;
          });
          return next;
        });
      }

      showToast(`Loaded +${reindexed.length} more pictures! (${pics.length + reindexed.length} total)`);
    } catch (err: any) {
      console.error('Load more error:', err);
      showToast(`Failed to load more: ${err.message || 'Network error'}`);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    isLoadingMore,
    isSearching,
    hasMore,
    pics,
    query,
    loadMoreBatchSize,
    picsPerGallery,
    mode,
    nextGalleryOffset,
    selectedSites,
    sitePriority,
  ]);

  // Infinite Scroll: Intersection Observer trigger when sentinel comes into viewport (only on last page)
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(pics.length / pageSize));
    if (
      !infiniteScroll ||
      !hasMore ||
      isSearching ||
      isLoadingMore ||
      pics.length === 0 ||
      currentPage < lastPage
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: '700px 0px' }
    );

    const target = sentinelRef.current;
    if (target) {
      observer.observe(target);
    }

    return () => {
      if (target) observer.unobserve(target);
      observer.disconnect();
    };
  }, [infiniteScroll, hasMore, isSearching, isLoadingMore, pics.length, currentPage, pageSize, handleLoadMore]);

  // Window scroll listener: scroll-to-top button + fallback infinite scroll check (only on last page)
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setShowScrollTop(window.scrollY > 400);

          const lastPage = Math.max(1, Math.ceil(pics.length / pageSize));
          if (
            infiniteScroll &&
            hasMore &&
            !isSearching &&
            !isLoadingMore &&
            pics.length > 0 &&
            currentPage >= lastPage
          ) {
            const scrollBottom = window.innerHeight + window.scrollY;
            const threshold = document.documentElement.scrollHeight - 750;
            if (scrollBottom >= threshold) {
              handleLoadMore();
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [infiniteScroll, hasMore, isSearching, isLoadingMore, pics.length, currentPage, pageSize, handleLoadMore]);

  // Initial search on mount — restores saved search parameters and ensures enough items are fetched for saved currentPage
  useEffect(() => {
    const minItemsForSavedPage = currentPage * pageSize;
    const initialGalleriesCount = Math.min(
      5000,
      Math.max(galleriesCount, Math.ceil(minItemsForSavedPage / Math.max(1, picsPerGallery)))
    );

    if (workflowMode === 'gallery-explorer') {
      let savedGalleryPage = 1;
      try {
        savedGalleryPage =
          Number(
            sessionStorage.getItem('pornpics_gallery_current_page') ||
              localStorage.getItem('pornpics_gallery_current_page')
          ) || 1;
      } catch {}
      const targetGalleryCount = Math.min(
        5000,
        Math.max(galleriesCount, savedGalleryPage * pageSize)
      );
      handleSearchGalleries(query, targetGalleryCount, selectedSites, sitePriority, {
        preservePage: true,
      });
    } else {
      handleSearch(
        query,
        initialGalleriesCount,
        picsPerGallery,
        mode,
        selectedSites,
        sitePriority,
        { preservePage: true }
      );
    }
  }, []);

  // Auth actions
  const handleSignIn = async () => {
    setIsAuthLoading(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setCurrentUser(result.user);
      }
    } catch (err: any) {
      console.error('Google sign-in error:', err);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setCurrentUser(null);
  };

  // Selection actions (stabilized with useCallback so memoized ImageGridCard instances don't re-render)
  const handleToggleSelect = useCallback((index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }, []);

  const isAllSelected = pics.length > 0 && selectedIndices.size === pics.length;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIndices(new Set());
    } else {
      const all = new Set<number>();
      pics.forEach((p) => all.add(p.index));
      setSelectedIndices(all);
    }
  };

  // Compare Actions (stabilized with useCallback)
  const handleToggleCompare = useCallback((pic: PicResult) => {
    setCompareIndices((prev) => {
      const next = new Set(prev);
      if (next.has(pic.index)) {
        next.delete(pic.index);
        showToast(`Removed #${pic.index} from comparison`);
      } else {
        if (next.size >= 4) {
          showToast('Comparison limit: up to 4 pictures at a time');
          return prev;
        }
        next.add(pic.index);
        showToast(`Added #${pic.index} to comparison (${next.size}/4)`);
      }
      return next;
    });
  }, []);

  const handleOpenLightbox = useCallback((pic: PicResult) => {
    setLightboxPic(pic);
  }, []);

  const handleInspectGallery = useCallback((url: string, title?: string) => {
    setInspectGalleryData({ url, title });
  }, []);

  const handleContextMenuPic = useCallback((e: React.MouseEvent, pic: PicResult) => {
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: 'pic',
      pic,
    });
  }, []);

  const handleOpenLoadingSettings = useCallback(() => {
    setIsLoadingSettingsOpen(true);
  }, []);

  const handleToggleInfiniteScroll = useCallback(() => {
    setInfiniteScroll((prev) => !prev);
  }, []);

  const handleRemoveFromCompare = (index: number) => {
    setCompareIndices((prev) => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    });
  };

  const handleClearCompare = () => {
    setCompareIndices(new Set());
    showToast('Cleared comparison queue');
  };

  const handleKeepOnlyInCompare = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      compareIndices.forEach((idx) => {
        if (idx === index) next.add(idx);
        else next.delete(idx);
      });
      return next;
    });
    showToast(`Marked #${index} as selected and deselected other compared items`);
  };

  const handleReplaceComparePic = (oldIndex: number, newPic: PicResult) => {
    setCompareIndices((prev) => {
      const next = new Set(prev);
      next.delete(oldIndex);
      next.add(newPic.index);
      return next;
    });
  };

  const comparePicsList = useMemo(() => {
    return pics.filter((p) => compareIndices.has(p.index));
  }, [pics, compareIndices]);

  // Batch Name actions
  const handleApplyBatchNames = (updatedNames: Record<number, string>) => {
    setCustomNamesMap((prev) => ({ ...prev, ...updatedNames }));
    setPics((prev) =>
      prev.map((p) => ({
        ...p,
        customName: updatedNames[p.index] || p.customName,
      }))
    );
    showToast(`Applied custom batch names to ${Object.keys(updatedNames).length} items!`);
  };

  const handleResetBatchNames = () => {
    setCustomNamesMap({});
    setPics((prev) =>
      prev.map((p) => {
        const copy = { ...p };
        delete copy.customName;
        return copy;
      })
    );
    showToast('Reset picture names to originals');
  };

  // Bulk Tag actions
  const handleApplyTags = (updatedTagsMap: Record<number, string[]>) => {
    setCustomTagsMap((prev) => {
      const next = { ...prev, ...updatedTagsMap };
      try {
        localStorage.setItem('pornpics_custom_tags_map', JSON.stringify(next));
      } catch {}
      return next;
    });
    setPics((prev) =>
      prev.map((p) => ({
        ...p,
        tags: updatedTagsMap[p.index] !== undefined ? updatedTagsMap[p.index] : p.tags,
      }))
    );
    showToast(`Updated tags across ${Object.keys(updatedTagsMap).length} photos!`);
  };

  const handleClearAllTags = () => {
    setCustomTagsMap({});
    try {
      localStorage.removeItem('pornpics_custom_tags_map');
    } catch {}
    setPics((prev) =>
      prev.map((p) => {
        const copy = { ...p };
        delete copy.tags;
        return copy;
      })
    );
    showToast('Cleared all custom image tags');
  };

  const handleUpdateSinglePicTags = (picIndex: number, newTags: string[]) => {
    setCustomTagsMap((prev) => {
      const next = { ...prev, [picIndex]: newTags };
      try {
        localStorage.setItem('pornpics_custom_tags_map', JSON.stringify(next));
      } catch {}
      return next;
    });
    setPics((prev) =>
      prev.map((p) => (p.index === picIndex ? { ...p, tags: newTags } : p))
    );
  };

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    pics.forEach((p) => {
      const t = customTagsMap[p.index] || p.tags || [];
      t.forEach((tag) => set.add(tag));
    });
    return Array.from(set).sort();
  }, [pics, customTagsMap]);

  const customTagsCount = useMemo(() => {
    let count = 0;
    pics.forEach((p) => {
      const t = customTagsMap[p.index] || p.tags;
      if (t && t.length > 0) count++;
    });
    return count;
  }, [pics, customTagsMap]);

  // Replace or Append pics from gallery inspection modal into main grid
  const handleAppendGalleryPics = (newPics: PicResult[]) => {
    if (newPics.length === 0) return;

    if (galleryLoadMode === 'replace' || pics.length === 0) {
      const reindexed = newPics.map((p, idx) => ({ ...p, index: idx + 1 }));
      setPics(reindexed);
      setSiteAmount(reindexed.length);
      setCurrentPage(1);
      setSelectedIndices(new Set<number>());
      setFilterText('');
      setCompareIndices(new Set());
      setCustomNamesMap({});
      setHasMore(false);
      if (workflowMode === 'gallery-explorer') {
        setGalleryViewMode('loaded-images');
      }
      showToast(`Loaded ${reindexed.length} selected gallery photos (replaced grid)`);
      return;
    }

    const existingUrls = new Set(pics.map((p) => p.pictureUrl));
    const additions: PicResult[] = [];
    let nextIndex = pics.length + 1;

    newPics.forEach((p) => {
      if (!existingUrls.has(p.pictureUrl)) {
        additions.push({ ...p, index: nextIndex++ });
        existingUrls.add(p.pictureUrl);
      }
    });

    if (additions.length > 0) {
      setPics((prev) => [...prev, ...additions]);
      setSiteAmount((prev) => prev + additions.length);
      if (workflowMode === 'gallery-explorer') {
        setGalleryViewMode('loaded-images');
      }
      showToast(`Appended ${additions.length} new pictures to your grid!`);
    } else {
      showToast('All pictures from this gallery are already in your grid.');
    }
  };

  // Batch Selection helpers
  const handleSelectAllVisible = (visibleIndices: number[]) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      visibleIndices.forEach((id) => next.add(id));
      return next;
    });
    showToast(`Selected ${visibleIndices.length} filtered pictures`);
  };

  const handleToggleSelectPage = useCallback((pagePics: PicResult[]) => {
    if (pagePics.length === 0) return;
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      const allPageSelected = pagePics.every((p) => next.has(p.index));
      if (allPageSelected) {
        pagePics.forEach((p) => next.delete(p.index));
      } else {
        pagePics.forEach((p) => next.add(p.index));
      }
      return next;
    });
  }, []);

  const handleDeselectAll = () => {
    setSelectedIndices(new Set());
    showToast('Cleared all selections');
  };

  const handleInvertSelection = () => {
    setSelectedIndices((prev) => {
      const next = new Set<number>();
      pics.forEach((p) => {
        if (!prev.has(p.index)) next.add(p.index);
      });
      return next;
    });
    showToast('Inverted picture selection');
  };

  const handleSelectTopN = (count: number) => {
    const next = new Set<number>();
    pics.slice(0, count).forEach((p) => next.add(p.index));
    setSelectedIndices(next);
    showToast(`Selected top ${Math.min(count, pics.length)} pictures`);
  };

  // URL Validator Handlers
  const handlePurgeUrls = (urlsToRemove: Set<string>) => {
    setPics((prev) => {
      const remaining = prev.filter((p) => !urlsToRemove.has(p.pictureUrl));
      return remaining.map((p, i) => ({ ...p, index: i + 1 }));
    });
  };

  const handleReplaceUrl = (originalUrl: string, replacementUrl: string) => {
    setPics((prev) =>
      prev.map((p) =>
        p.pictureUrl === originalUrl
          ? {
              ...p,
              pictureUrl: replacementUrl,
              thumbnailUrl: replacementUrl.includes('/1280/')
                ? replacementUrl.replace('/1280/', '/460/')
                : replacementUrl,
            }
          : p
      )
    );
  };

  const handleSelectOnlyValid = (validIndices: number[]) => {
    setSelectedIndices(new Set(validIndices));
  };

  // One-Click Duplicate Image Detector & Remover
  const handleDeduplicatePics = useCallback(() => {
    if (pics.length === 0) return;
    const { uniquePics, removedCount } = deduplicatePics(pics);
    if (removedCount === 0) {
      showToast(`No duplicate images found — all ${pics.length} photos are unique!`);
      return;
    }

    // Preserve selection & compare state by mapping pictureUrl to new index
    const selectedUrls = new Set<string>();
    const compareUrls = new Set<string>();
    pics.forEach((p) => {
      if (selectedIndices.has(p.index)) selectedUrls.add(p.pictureUrl);
      if (compareIndices.has(p.index)) compareUrls.add(p.pictureUrl);
    });

    const nextSelected = new Set<number>();
    const nextCompare = new Set<number>();
    uniquePics.forEach((p) => {
      if (selectedUrls.has(p.pictureUrl)) nextSelected.add(p.index);
      if (compareUrls.has(p.pictureUrl)) nextCompare.add(p.index);
    });

    setPics(uniquePics);
    setSiteAmount(uniquePics.length);
    setSelectedIndices(nextSelected);
    setCompareIndices(nextCompare);
    showToast(`Removed ${removedCount} duplicate photo${removedCount === 1 ? '' : 's'} (${uniquePics.length} unique remaining)`);
  }, [pics, selectedIndices, compareIndices]);

  // Smart Broken / Low-Res Auto-Healer & Pre-Export Filter
  const [isAutoHealing, setIsAutoHealing] = useState(false);

  const handleAutoHealPics = useCallback(async () => {
    if (pics.length === 0 || isAutoHealing) return;
    setIsAutoHealing(true);
    try {
      const targetList =
        selectedIndices.size > 0
          ? pics.filter((p) => selectedIndices.has(p.index))
          : pics;
      const batchToCheck = targetList.slice(0, 200);
      showToast(`Auto-healing ${batchToCheck.length} photo URLs...`);

      const res = await fetch('/api/validate-urls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkAgeGate: true,
          items: batchToCheck.map((p) => ({
            url: p.pictureUrl,
            originalIndex: p.index,
            title: p.title,
            galleryUrl: p.galleryUrl,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.results)) {
        throw new Error(data.error || 'Auto-heal request failed');
      }

      const replacementMap = new Map<string, string>();
      const unrecoverableBrokenUrls = new Set<string>();
      let healthyCount = 0;
      let healedCount = 0;

      for (const item of data.results) {
        if (item.replacementUrl) {
          replacementMap.set(item.url, item.replacementUrl);
          healedCount++;
        } else if (item.isValidImage) {
          healthyCount++;
        } else if (item.isBroken || item.isAgeGated) {
          unrecoverableBrokenUrls.add(item.url);
        }
      }

      if (replacementMap.size > 0 || unrecoverableBrokenUrls.size > 0) {
        setPics((prev) => {
          const updated = prev
            .filter((p) => !unrecoverableBrokenUrls.has(p.pictureUrl))
            .map((p, idx) => {
              const healedUrl = replacementMap.get(p.pictureUrl);
              if (healedUrl) {
                return {
                  ...p,
                  index: idx + 1,
                  pictureUrl: healedUrl,
                  thumbnailUrl: healedUrl.includes('/1280/')
                    ? healedUrl.replace('/1280/', '/460/')
                    : healedUrl,
                };
              }
              return { ...p, index: idx + 1 };
            });
          return updated;
        });

        if (unrecoverableBrokenUrls.size > 0) {
          setSelectedIndices((prev) => {
            const next = new Set<number>();
            prev.forEach((idx) => {
              const p = pics.find((item) => item.index === idx);
              if (p && !unrecoverableBrokenUrls.has(p.pictureUrl)) {
                next.add(idx);
              }
            });
            return next;
          });
        }
      }

      showToast(
        `Auto-Heal complete: ${healthyCount} healthy, ${healedCount} healed from gallery, ${unrecoverableBrokenUrls.size} broken removed`
      );
    } catch (err: any) {
      showToast(err.message || 'Auto-Heal encountered an error');
    } finally {
      setIsAutoHealing(false);
    }
  }, [pics, selectedIndices, isAutoHealing]);

  // Single-item Smart Auto-Healer triggered from the 'Broken Image' retry badge on a grid thumbnail
  const handleAutoHealSinglePic = useCallback(
    async (targetPic: PicResult): Promise<string | null> => {
      try {
        showToast(`Auto-healing #${targetPic.index} from parent gallery...`);
        const res = await fetch('/api/validate-urls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            checkAgeGate: true,
            items: [
              {
                url: targetPic.pictureUrl,
                originalIndex: targetPic.index,
                title: targetPic.title,
                galleryUrl: targetPic.galleryUrl,
              },
            ],
          }),
        });
        const data = await res.json();
        const item = Array.isArray(data?.results) ? data.results[0] : null;
        if (item?.replacementUrl) {
          const healedUrl = item.replacementUrl as string;
          setPics((prev) =>
            prev.map((p) =>
              p.index === targetPic.index || p.pictureUrl === targetPic.pictureUrl
                ? {
                    ...p,
                    pictureUrl: healedUrl,
                    thumbnailUrl: healedUrl.includes('/1280/')
                      ? healedUrl.replace('/1280/', '/460/')
                      : healedUrl,
                  }
                : p
            )
          );
          showToast(`Auto-healed #${targetPic.index} with fresh gallery image URL`);
          return healedUrl;
        }
        if (item?.isValidImage) {
          showToast(`Verified #${targetPic.index} source URL — reloading via proxy`);
          return targetPic.pictureUrl;
        }
        showToast(`Retrying #${targetPic.index} through resilient proxy...`);
        return null;
      } catch {
        showToast(`Retrying #${targetPic.index} through resilient proxy...`);
        return null;
      }
    },
    []
  );

  // Filter & Sort calculation (decoupled from selectedIndices so selecting items doesn't recreate PicResult references or re-run sort when selectionFilter === 'all')
  const {
    baseFilteredAndSortedPics,
    portraitCount,
    landscapeCount,
    squareCount,
    pornpicsCount,
    babesourceCount,
    eromeCount,
    sexhdCount,
    uniqueGalleriesCount,
  } = useMemo(() => {
    let pCount = 0;
    let lCount = 0;
    let sCount = 0;
    let pornCount = 0;
    let babeCount = 0;
    let eromeC = 0;
    let sexhdC = 0;
    const gallerySet = new Set<string>();

    pics.forEach((pic) => {
      if (pic.orientation === 'portrait') pCount++;
      else if (pic.orientation === 'landscape') lCount++;
      else if (pic.orientation === 'square') sCount++;

      const s = pic.sourceSite || 'pornpics';
      if (s === 'babesource') babeCount++;
      else if (s === 'erome') eromeC++;
      else if (s === 'sexhd') sexhdC++;
      else pornCount++;

      if (pic.galleryUrl) gallerySet.add(pic.galleryUrl);
    });

    // 1. Text filter (preserve original PicResult object reference unless customTagsMap overrides tags)
    let filtered = pics.map((p) => {
      const customTagsForPic = customTagsMap[p.index];
      return customTagsForPic !== undefined ? { ...p, tags: customTagsForPic } : p;
    });

    if (filterText.trim()) {
      const lower = filterText.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(lower) ||
          (p.customName && p.customName.toLowerCase().includes(lower)) ||
          (p.sourceGalleryTitle && p.sourceGalleryTitle.toLowerCase().includes(lower)) ||
          (p.gid && p.gid.includes(lower)) ||
          (p.sourceSiteName && p.sourceSiteName.toLowerCase().includes(lower)) ||
          (p.tags && p.tags.some((t) => t.toLowerCase().includes(lower)))
      );
    }

    // 2. Source site filter (always respect active selectedSites + focused sourceFilter tab)
    filtered = filtered.filter((p) => {
      const site = p.sourceSite || 'pornpics';
      if (site !== 'imported' && !selectedSites.includes(site as SourceSite)) {
        return false;
      }
      if (sourceFilter !== 'all' && site !== sourceFilter) {
        return false;
      }
      return true;
    });

    // 3. Orientation filter
    if (orientationFilter !== 'all') {
      filtered = filtered.filter((p) => p.orientation === orientationFilter);
    }

    // 4. Image Type filter
    if (imageTypeFilter !== 'all') {
      filtered = filtered.filter((p) => p.imageType === imageTypeFilter);
    }

    // 5. Tag Filter
    if (tagFilter !== 'all') {
      if (tagFilter === 'tagged') {
        filtered = filtered.filter((p) => p.tags && p.tags.length > 0);
      } else if (tagFilter === 'untagged') {
        filtered = filtered.filter((p) => !p.tags || p.tags.length === 0);
      } else {
        const targetTag = tagFilter.toLowerCase();
        filtered = filtered.filter(
          (p) => p.tags && p.tags.map((t) => t.toLowerCase()).includes(targetTag)
        );
      }
    }

    // 6. Sorting
    const sorted = [...filtered];
    switch (sortOption) {
      case 'site-priority': {
        const orderMap: Record<string, number> =
          sitePriority === 'babesource'
            ? { babesource: 1, pornpics: 2, erome: 3, sexhd: 4, imported: 5 }
            : sitePriority === 'erome'
            ? { erome: 1, pornpics: 2, babesource: 3, sexhd: 4, imported: 5 }
            : sitePriority === 'sexhd'
            ? { sexhd: 1, pornpics: 2, babesource: 3, erome: 4, imported: 5 }
            : sitePriority === 'pornpics'
            ? { pornpics: 1, babesource: 2, erome: 3, sexhd: 4, imported: 5 }
            : { pornpics: 1, babesource: 1, erome: 1, sexhd: 1, imported: 1 };
        sorted.sort((a, b) => {
          const rankA = orderMap[a.sourceSite || 'pornpics'] || 6;
          const rankB = orderMap[b.sourceSite || 'pornpics'] || 6;
          if (rankA !== rankB) return rankA - rankB;
          return a.index - b.index;
        });
        break;
      }
      case 'source-site':
        sorted.sort((a, b) =>
          (a.sourceSiteName || a.sourceSite || 'PornPics').localeCompare(
            b.sourceSiteName || b.sourceSite || 'PornPics'
          )
        );
        break;
      case 'date-desc':
        sorted.sort((a, b) => parseInt(b.gid || '0', 10) - parseInt(a.gid || '0', 10));
        break;
      case 'date-asc':
        sorted.sort((a, b) => parseInt(a.gid || '0', 10) - parseInt(b.gid || '0', 10));
        break;
      case 'title-asc':
        sorted.sort((a, b) => (a.customName || a.title).localeCompare(b.customName || b.title));
        break;
      case 'title-desc':
        sorted.sort((a, b) => (b.customName || b.title).localeCompare(a.customName || a.title));
        break;
      case 'portrait':
        sorted.sort((a, b) => (a.orientation === 'portrait' ? -1 : 1));
        break;
      case 'landscape':
        sorted.sort((a, b) => (a.orientation === 'landscape' ? -1 : 1));
        break;
      case 'ratio':
        sorted.sort((a, b) => parseFloat(a.ratio || '0.67') - parseFloat(b.ratio || '0.67'));
        break;
      case 'gallery':
        sorted.sort((a, b) => (a.galleryUrl || '').localeCompare(b.galleryUrl || ''));
        break;
      case 'random':
        sorted.sort((a, b) => (Math.sin(a.index) > Math.sin(b.index) ? 1 : -1));
        break;
      case 'relevance':
      default:
        sorted.sort((a, b) => a.index - b.index);
        break;
    }

    return {
      baseFilteredAndSortedPics: sorted,
      portraitCount: pCount,
      landscapeCount: lCount,
      squareCount: sCount,
      pornpicsCount: pornCount,
      babesourceCount: babeCount,
      eromeCount: eromeC,
      sexhdCount: sexhdC,
      uniqueGalleriesCount: gallerySet.size,
    };
  }, [
    pics,
    filterText,
    sourceFilter,
    selectedSites,
    orientationFilter,
    imageTypeFilter,
    tagFilter,
    customTagsMap,
    sortOption,
    sitePriority,
  ]);

  // Only re-filter when selectionFilter is actively 'selected' or 'unselected'; otherwise preserve reference identity
  const processedPics = useMemo(() => {
    if (selectionFilter === 'selected') {
      return baseFilteredAndSortedPics.filter((p) => selectedIndices.has(p.index));
    }
    if (selectionFilter === 'unselected') {
      return baseFilteredAndSortedPics.filter((p) => !selectedIndices.has(p.index));
    }
    return baseFilteredAndSortedPics;
  }, [baseFilteredAndSortedPics, selectionFilter, selectedIndices]);

  // High-performance background thumbnail preloader (strictly preloads thumbnails for the current active page)
  const totalPages = Math.max(1, Math.ceil(processedPics.length / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const activePagePics = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return processedPics.slice(start, start + pageSize);
  }, [processedPics, safeCurrentPage, pageSize]);

  const autoGridBatchSize =
    gridSettings.columns !== 'auto'
      ? Math.max(8, gridSettings.columns * 2)
      : viewLayout === 'grid-mini'
      ? 20
      : viewLayout === 'grid-compact' || viewLayout === 'grid-large'
      ? 12
      : 15;
  usePicPreloader(activePagePics, loadingSettings, autoGridBatchSize);
  useGalleryPreloader(discoveredGalleries.slice(0, pageSize), loadingSettings, 12);

  // Export / Copy Actions
  const selectedPics = useMemo(
    () => pics.filter((p) => selectedIndices.has(p.index)),
    [pics, selectedIndices]
  );

  const handleCopyUrls = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const urlsText = selectedPics.map((p) => p.pictureUrl).join('\n');
    navigator.clipboard.writeText(urlsText);
    showToast(`Copied ${selectedPics.length} URLs to clipboard!`);
  };

  const handleCopyMarkdown = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const text = selectedPics
      .map((p) => `![${p.customName || p.title}](${p.pictureUrl})`)
      .join('\n\n');
    navigator.clipboard.writeText(text);
    showToast(`Copied ${selectedPics.length} Markdown image tags!`);
  };

  const handleCopyHtml = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const text = selectedPics
      .map(
        (p) =>
          `<img src="${p.pictureUrl}" alt="${p.customName || p.title}" loading="lazy" decoding="async" />`
      )
      .join('\n');
    navigator.clipboard.writeText(text);
    showToast(`Copied ${selectedPics.length} HTML <img> tags!`);
  };

  const handleCopyJson = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const jsonText = JSON.stringify(selectedPics, null, 2);
    navigator.clipboard.writeText(jsonText);
    showToast(`Copied ${selectedPics.length} items as JSON!`);
  };

  const handleDownloadCsv = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const headers = [
      'Index',
      'Image Formula',
      'Direct Picture URL (High-Res)',
      'Thumbnail URL',
      'Title / Batch Name',
      'Tags',
      'Orientation',
      'Image Type',
      'Gallery URL',
      'Site Amount Info',
    ];
    const rows = selectedPics.map((p, i) => [
      i + 1,
      `=IMAGE("${p.thumbnailUrl || p.pictureUrl}", 1)`,
      `"${p.pictureUrl.replace(/"/g, '""')}"`,
      `"${(p.thumbnailUrl || '').replace(/"/g, '""')}"`,
      `"${(p.customName || p.title || '').replace(/"/g, '""')}"`,
      `"${(customTagsMap[p.index] || p.tags || []).join('; ').replace(/"/g, '""')}"`,
      `"${p.orientation || 'Standard'}"`,
      `"${(p.imageType || 'jpg').toUpperCase()}"`,
      `"${(p.galleryUrl || '').replace(/"/g, '""')}"`,
      `"${selectedPics.length} / ${galleriesCount} galleries"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `PornPics_${query || 'search'}_${selectedPics.length}pics.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloaded CSV with ${selectedPics.length} rows`);
  };

  const handleDownloadTxt = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const textContent = selectedPics.map((p) => p.pictureUrl).join('\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `PornPics_${query || 'search'}_urls.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloaded ${selectedPics.length} URLs text file`);
  };

  const [isNativeSolutionModalOpen, setIsNativeSolutionModalOpen] = useState(false);

  const handleDownloadJson = () => {
    if (selectedPics.length === 0) {
      showToast('No pictures selected. Click "Select All" or choose images first.');
      return;
    }
    const jsonContent = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        query,
        totalExported: selectedPics.length,
        items: selectedPics,
      },
      null,
      2
    );
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `RemixR3_${query || 'search'}_${selectedPics.length}pics.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloaded JSON with ${selectedPics.length} items`);
  };

  // Open Native WinUI 3 Solution & Local Export Hub
  const handleExportClick = async () => {
    setIsNativeSolutionModalOpen(true);
  };

  // Confirmed export execution
  const handleConfirmExport = async (customTitle: string, existingId?: string) => {
    if (selectedPics.length === 0) return;

    setIsExporting(true);
    try {
      const result = await exportToGoogleSheets({
        query,
        pics: selectedPics,
        siteAmountOfPics: siteAmount,
        maxAmount: galleriesCount,
        customTitle,
        existingSpreadsheetId: existingId,
      });

      setIsConfirmOpen(false);
      setLastSheetUrl(result.spreadsheetUrl);
      setExportSuccessData({
        url: result.spreadsheetUrl,
        title: result.title,
        rowCount: result.rowCount,
      });
    } catch (err: any) {
      console.error('Failed to export to Google Sheets:', err);
      showToast(`Google Sheets Export Error: ${err.message || 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const customNamesCount = Object.keys(customNamesMap).length;

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pornpics_desktop_sidebar', next ? 'open' : 'closed');
      } catch {}
      return next;
    });
  }, []);

  const handleTriggerBossKey = useCallback(() => {
    const isElectron =
      typeof window !== 'undefined' && Boolean((window as any).electronDesktop?.isElectron);
    if (isElectron && (window as any).electronDesktop?.bossHideWindow) {
      (window as any).electronDesktop.bossHideWindow();
    } else {
      setIsBossKeyCamouflaged((prev) => !prev);
    }
  }, []);

  // Global Windows Desktop Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      // Ctrl+Shift+X or F12: Boss-Key Stealth Mode
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'x') || e.key === 'F12') {
        e.preventDefault();
        handleTriggerBossKey();
        return;
      }

      // Ctrl+F: Focus Search Input
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      // Ctrl+B: Toggle Left Navigation Sidebar
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleSidebar();
        return;
      }

      // F4: Toggle Focus Mode / Standard Workspace
      if (e.key === 'F4') {
        e.preventDefault();
        handleToggleFocusMode();
        return;
      }

      // Ctrl+D: Open Local PC Folder Batch Image Downloader
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setIsLocalDownloadOpen(true);
        return;
      }

      // Ctrl+E: Export Selected to Google Sheets
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        handleExportClick();
        return;
      }

      if (isTyping) return;

      // Ctrl+A: Select All Visible Photos
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleSelectAllVisible(processedPics.map((p) => p.index));
        return;
      }

      // B: Toggle Safe Blur
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleNsfwModeChange(nsfwMode === 'blurred' ? 'revealed' : 'blurred');
        return;
      }

      // G: Open Grid & Visibility Settings
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'g' && !lightboxPic) {
        e.preventDefault();
        setIsGridSettingsOpen((prev) => !prev);
        return;
      }

      // F: Cycle Image Fit Mode (Smart -> Fit Whole -> Fill Box) when lightbox is closed
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'f' && !lightboxPic) {
        e.preventDefault();
        const nextFit: ImageFitMode =
          fitMode === 'smart' ? 'contain' : fitMode === 'contain' ? 'cover' : 'smart';
        handleFitModeChange(nextFit);
        return;
      }

      // C: Toggle Clean Photo-Only Grid Mode
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'c' && !lightboxPic) {
        e.preventDefault();
        const nextClean = !gridSettings.cleanMode;
        handleUpdateGridSettings({ ...gridSettings, cleanMode: nextClean });
        showToast(nextClean ? 'Clean Photo-Only Mode enabled' : 'Standard card badges & titles restored');
        return;
      }

      // Left / Right Arrow: Previous / Next Grid Page when lightbox/modals are closed
      if (
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !lightboxPic &&
        !inspectGalleryData &&
        !isGridSettingsOpen &&
        !isCompareModalOpen &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        const maxPages = Math.max(1, Math.ceil(processedPics.length / pageSize));
        if (maxPages > 1) {
          e.preventDefault();
          if (e.key === 'ArrowLeft' && currentPage > 1) {
            setCurrentPage((p) => Math.max(1, p - 1));
          } else if (e.key === 'ArrowRight' && currentPage < maxPages) {
            setCurrentPage((p) => Math.min(maxPages, p + 1));
          }
          return;
        }
      }

      // ?: Open Keyboard Shortcuts Modal
      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsHelpOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    handleTriggerBossKey,
    handleToggleSidebar,
    handleToggleFocusMode,
    processedPics,
    nsfwMode,
    fitMode,
    gridSettings,
    lightboxPic,
    inspectGalleryData,
    isGridSettingsOpen,
    isCompareModalOpen,
    pageSize,
    currentPage,
  ]);

  // Boss-Key Camouflage Screen (Windows System Resource Monitor disguise)
  if (isBossKeyCamouflaged) {
    return (
      <div className="h-screen w-screen bg-[#0A0C12] text-zinc-300 font-mono text-xs flex flex-col justify-between p-6 select-none overflow-hidden">
        <div className="space-y-4 max-w-4xl">
          <div className="flex items-center justify-between border-b border-[#262C42] pb-3">
            <span className="font-bold text-emerald-400">
              WINDOWS SYSTEM RESOURCE DIAGNOSTICS — MONITOR v10.0.22631
            </span>
            <button
              type="button"
              onClick={() => setIsBossKeyCamouflaged(false)}
              className="px-3 py-1 rounded bg-[#121521] hover:bg-[#171B2B] border border-[#262C42] text-zinc-300"
            >
              Resume Session (Ctrl+Shift+X)
            </button>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div className="p-3 rounded bg-[#121521] border border-[#262C42]">
              <div className="text-zinc-500 text-[10px]">CPU UTILIZATION</div>
              <div className="text-lg font-bold text-white mt-1 tabular-nums">12.4%</div>
            </div>
            <div className="p-3 rounded bg-[#121521] border border-[#262C42]">
              <div className="text-zinc-500 text-[10px]">MEMORY ALLOCATION</div>
              <div className="text-lg font-bold text-white mt-1 tabular-nums">4.18 GB / 32.0 GB</div>
            </div>
            <div className="p-3 rounded bg-[#121521] border border-[#262C42]">
              <div className="text-zinc-500 text-[10px]">TCP KEEP-ALIVE SOCKETS</div>
              <div className="text-lg font-bold text-emerald-400 mt-1 tabular-nums">64 ACTIVE</div>
            </div>
            <div className="p-3 rounded bg-[#121521] border border-[#262C42]">
              <div className="text-zinc-500 text-[10px]">LOCAL I/O CACHE</div>
              <div className="text-lg font-bold text-white mt-1">HEALTHY</div>
            </div>
          </div>
        </div>
        <div className="text-zinc-600 text-[11px]">
          Press Ctrl+Shift+X or click Resume Session to return to Remix R3.
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0A0C12] text-[#F3F4F8] flex flex-col selection:bg-violet-500/30 selection:text-violet-200">
      {/* 1. Unified Single-Row Windows Titlebar, App Brand, Menus & Workspace Controls */}
      <WinDesktopTitleBar
        query={query}
        workflowMode={workflowMode}
        onWorkflowModeChange={handleWorkflowModeChange}
        nsfwMode={nsfwMode}
        onNsfwModeChange={handleNsfwModeChange}
        viewLayout={viewLayout}
        onViewLayoutChange={handleViewLayoutChange}
        fitMode={fitMode}
        onFitModeChange={handleFitModeChange}
        pageSize={pageSize}
        onPageSizeChange={handlePageSizeChange}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        isTopDrawerOpen={isTopDrawerOpen}
        onToggleTopDrawer={handleToggleTopDrawer}
        isFiltersDrawerOpen={isFiltersDrawerOpen}
        onToggleFiltersDrawer={handleToggleFiltersDrawer}
        isFocusMode={isFocusMode}
        onToggleFocusMode={handleToggleFocusMode}
        gridSettings={gridSettings}
        onResetSearch={handleResetSearch}
        selectedCount={selectedPics.length}
        totalPics={pics.length}
        compareCount={compareIndices.size}
        onFocusSearch={() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }}
        onForceRefresh={() =>
          handleUnifiedSearch(
            query || 'naked',
            galleriesCount,
            picsPerGallery,
            mode,
            selectedSites,
            sitePriority,
            true
          )
        }
        onOpenLocalDownload={() => setIsLocalDownloadOpen(true)}
        onExportSheets={handleExportClick}
        onDownloadCsv={handleDownloadCsv}
        onDownloadTxt={handleDownloadTxt}
        onCopyUrls={handleCopyUrls}
        onCopyJson={handleCopyJson}
        onSelectAll={() => handleSelectAllVisible(processedPics.map((p) => p.index))}
        onDeselectAll={handleDeselectAll}
        onInvertSelection={handleInvertSelection}
        onSelectTopN={handleSelectTopN}
        onOpenBatchRename={() => setIsBatchRenameOpen(true)}
        onOpenBulkTag={() => setIsBulkTagOpen(true)}
        onOpenValidator={() => setIsValidatorOpen(true)}
        onOpenImportCdn={() => setIsImportCdnOpen(true)}
        onOpenCompare={() => {
          if (compareIndices.size >= 2) {
            setIsCompareModalOpen(true);
          } else {
            const autoSet = new Set<number>();
            processedPics.slice(0, 2).forEach((p) => autoSet.add(p.index));
            setCompareIndices(autoSet);
            setIsCompareModalOpen(true);
          }
        }}
        onOpenAiSuggestions={() => setIsAiSuggestionsOpen(true)}
        onOpenGridSettings={() => setIsGridSettingsOpen(true)}
        onOpenPerformanceModal={openPerformanceSettingsModal}
        onTriggerBossKey={handleTriggerBossKey}
        onOpenShortcutsHelp={() => setIsShortcutsHelpOpen(true)}
      />

      {/* 2. Desktop Split Workspace: Left Navigation Sidebar + Right Main Canvas */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <WinDesktopSidebar
          isOpen={isSidebarOpen}
          workflowMode={workflowMode}
          onWorkflowModeChange={handleWorkflowModeChange}
          galleryViewMode={galleryViewMode}
          onGalleryViewModeChange={setGalleryViewMode}
          selectedSites={selectedSites}
          onSitesChange={handleSitesChange}
          sitePriority={sitePriority}
          onSitePriorityChange={handleSitePriorityChange}
          sourceFilter={sourceFilter}
          onSourceFilterChange={setSourceFilter}
          totalPics={pics.length}
          discoveredGalleriesCount={discoveredGalleries.length}
          selectedPicsCount={selectedPics.length}
          selectedGalleriesCount={selectedGalleryUrls.size}
          compareCount={compareIndices.size}
          pornpicsCount={pornpicsCount}
          babesourceCount={babesourceCount}
          eromeCount={eromeCount}
          sexhdCount={sexhdCount}
          loadingSettings={loadingSettings}
          currentUser={currentUser}
          isAuthLoading={isAuthLoading}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onOpenLocalDownload={() => setIsLocalDownloadOpen(true)}
          onExportSheets={handleExportClick}
          onOpenBatchRename={() => setIsBatchRenameOpen(true)}
          onOpenBulkTag={() => setIsBulkTagOpen(true)}
          onOpenValidator={() => setIsValidatorOpen(true)}
          onOpenImportCdn={() => setIsImportCdnOpen(true)}
          onOpenCompare={() => {
            if (compareIndices.size >= 2) {
              setIsCompareModalOpen(true);
            } else {
              const autoSet = new Set<number>();
              processedPics.slice(0, 2).forEach((p) => autoSet.add(p.index));
              setCompareIndices(autoSet);
              setIsCompareModalOpen(true);
            }
          }}
          onOpenAiSuggestions={() => setIsAiSuggestionsOpen(true)}
          onOpenGridSettings={() => setIsGridSettingsOpen(true)}
          onOpenPerformanceModal={openPerformanceSettingsModal}
        />

        {/* Right Pane: Collapsible Command Ribbon + Independent Scrollable Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0A0C12]">
          {/* Compact Single-Row Quick Strip shown ONLY when Search Drawer is collapsed and NOT in Focus Mode */}
          {!isTopDrawerOpen && !isFocusMode && (
            <div className="h-8 px-3 bg-[#121521]/95 border-b border-[#262C42] flex items-center justify-between gap-2 shrink-0 text-xs">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUnifiedSearch(
                    query.trim() || 'naked',
                    galleriesCount,
                    picsPerGallery,
                    mode,
                    selectedSites,
                    sitePriority
                  );
                }}
                className="flex items-center gap-1.5"
              >
                <div className="relative">
                  <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Quick search..."
                    className="w-48 h-6 pl-6 pr-2 rounded bg-[#0A0C12] border border-[#262C42] text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
                <button
                  type="submit"
                  className="h-6 px-2.5 rounded bg-[#7C3AED] hover:bg-violet-500 text-white text-[11px] font-semibold"
                >
                  Go
                </button>
              </form>

              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'pornpics' as SourceSite, short: 'PP', label: 'PornPics', count: pornpicsCount },
                    { id: 'babesource' as SourceSite, short: 'BS', label: 'BabeSource', count: babesourceCount },
                    { id: 'erome' as SourceSite, short: 'EM', label: 'EroMe', count: eromeCount },
                    { id: 'sexhd' as SourceSite, short: 'SH', label: 'SexHD', count: sexhdCount },
                  ] as const
                ).map((s) => {
                  const enabled = selectedSites.includes(s.id);
                  const focused = sourceFilter === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        if (focused) {
                          setSourceFilter('all');
                        } else {
                          if (!enabled) handleSitesChange([...selectedSites, s.id]);
                          setSourceFilter(s.id);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (enabled && selectedSites.length > 1) {
                          handleSitesChange(selectedSites.filter((x) => x !== s.id));
                        } else if (!enabled) {
                          handleSitesChange([...selectedSites, s.id]);
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors whitespace-nowrap ${
                        focused
                          ? 'bg-[#7C3AED] border-violet-400 text-white'
                          : enabled
                          ? 'bg-[#171B2B] border-[#262C42] text-zinc-300 hover:border-violet-500/60'
                          : 'bg-[#0A0C12] border-[#262C42] text-zinc-600 line-through'
                      }`}
                      title={`Click to filter ${s.label} (${s.count}) · Right-click to toggle site on/off`}
                    >
                      {s.short} ({s.count})
                    </button>
                  );
                })}
                {sourceFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSourceFilter('all')}
                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#171B2B] text-zinc-200 hover:bg-[#262C42]"
                  >
                    All
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Collapsible Top Desktop Command Ribbon (Directly under unified titlebar) */}
          {isTopDrawerOpen && (
            <div className="px-3 sm:px-4 py-2 bg-[#121521]/95 border-b border-[#262C42] shrink-0">
              <SearchBar
                currentQuery={query}
                galleriesCount={galleriesCount}
                onGalleriesCountChange={setGalleriesCount}
                picsPerGallery={picsPerGallery}
                onPicsPerGalleryChange={(val) => {
                  setPicsPerGallery(val);
                  setMode(val > 1 ? 'deep' : 'galleries');
                }}
                mode={mode}
                workflowMode={workflowMode}
                onWorkflowModeChange={handleWorkflowModeChange}
                isLoading={isSearching || isSearchingGalleries || isLoadingGalleryPhotos}
                selectedSites={selectedSites}
                onSitesChange={handleSitesChange}
                sitePriority={sitePriority}
                onSitePriorityChange={handleSitePriorityChange}
                customTags={customTags}
                onClearCustomTags={handleClearCustomTags}
                onOpenAiSuggestions={() => setIsAiSuggestionsOpen(true)}
                searchInputRef={searchInputRef}
                compactDesktop
                onReset={handleResetSearch}
                onSearch={handleUnifiedSearch}
              />
            </div>
          )}

          {/* Dedicated Scrollable Workspace Canvas */}
          <main
            ref={desktopCanvasRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              setShowScrollTop(el.scrollTop > 400);
            }}
            className="flex-1 overflow-y-auto px-2.5 sm:px-3.5 py-2 space-y-2"
          >

        {/* Floating Toast Notification */}
        {toastFeedback && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 bg-emerald-950 border border-emerald-600 text-emerald-200 text-xs font-medium rounded-xl shadow-2xl animate-in fade-in slide-in-from-bottom-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{toastFeedback}</span>
          </div>
        )}

        {/* Error Notification */}
        {searchError && (
          <div className="w-full max-w-4xl mx-auto p-4 rounded-2xl bg-red-950/40 border border-red-800/60 text-red-200 flex items-start gap-3 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-red-300">Unable to load results</p>
              <p className="text-zinc-400 mt-1">{searchError}</p>
              <button
                onClick={() => {
                  if (workflowMode === 'gallery-explorer') {
                    handleSearchGalleries(query || 'bikini', galleriesCount, selectedSites);
                  } else {
                    handleSearch(query || 'bikini', galleriesCount, picsPerGallery, mode, selectedSites, sitePriority);
                  }
                }}
                className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-900/60 hover:bg-red-800/60 text-white font-medium text-xs transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          </div>
        )}

        {/* Loading Spinner for Direct Images Search */}
        {isSearching && (
          <div className="w-full py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-10 h-10 border-3 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
            <p className="text-sm font-medium text-zinc-300">
              Searching {selectedSites.map((s) => (s === 'babesource' ? 'BabeSource' : s === 'erome' ? 'EroMe' : s === 'sexhd' ? 'SexHD' : 'PornPics')).join(' + ')} for "{query}"...
            </p>
            <p className="text-xs text-zinc-500">
              {picsPerGallery > 1
                ? `Scraping top ${picsPerGallery === 999 ? 'all' : picsPerGallery} images across ${galleriesCount} galleries`
                : `Collecting top photo across up to ${galleriesCount} galleries with ${sitePriority} priority`}
            </p>
          </div>
        )}

        {/* Loading Spinner for Galleries Search */}
        {isSearchingGalleries && (
          <div className="w-full py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-10 h-10 border-3 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
            <p className="text-sm font-medium text-zinc-300">
              Discovering albums &amp; galleries across {selectedSites.map((s) => (s === 'babesource' ? 'BabeSource' : s === 'erome' ? 'EroMe' : s === 'sexhd' ? 'SexHD' : 'PornPics')).join(' + ')} for "{query}"...
            </p>
            <p className="text-xs text-zinc-500">
              Finding full sets for you to browse and select from
            </p>
          </div>
        )}

        {/* Loading Spinner for Multi-Gallery Photos Fetching */}
        {isLoadingGalleryPhotos && (
          <div className="w-full py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-10 h-10 border-3 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
            <p className="text-sm font-medium text-zinc-300">
              Scraping all genuine high-res photos from {selectedGalleryUrls.size} selected galleries...
            </p>
            <p className="text-xs text-zinc-500">
              Retrieving full image streams and preparing interactive workspace
            </p>
          </div>
        )}

        {/* WORKFLOW 1: GALLERY EXPLORER & SELECTION MODE */}
        {workflowMode === 'gallery-explorer' && !isSearchingGalleries && !isLoadingGalleryPhotos && (
          <>
            {galleryViewMode === 'galleries-list' ? (
              <GalleryExplorer
                galleries={discoveredGalleries}
                query={query}
                selectedGalleryUrls={selectedGalleryUrls}
                selectedSites={selectedSites}
                onSitesChange={handleSitesChange}
                sourceFilter={sourceFilter}
                onSourceFilterChange={setSourceFilter}
                sitePriority={sitePriority}
                onSitePriorityChange={handleSitePriorityChange}
                onToggleGallerySelect={handleToggleGallerySelect}
                onSelectAllGalleries={handleSelectAllGalleries}
                onSelectTopNGalleries={handleSelectTopNGalleries}
                onInspectGallery={(url, title) => setInspectGalleryData({ url, title })}
                onLoadSelectedGalleriesPhotos={handleLoadSelectedGalleriesPhotos}
                isLoadingPhotos={isLoadingGalleryPhotos}
                nsfwMode={nsfwMode}
                fitMode={fitMode}
                gridSettings={gridSettings}
                onChangeColumns={(cols) => handleUpdateGridSettings({ ...gridSettings, columns: cols })}
                onOpenGridSettings={() => setIsGridSettingsOpen(true)}
                galleryLoadMode={galleryLoadMode}
                onGalleryLoadModeChange={handleGalleryLoadModeChange}
                onReset={handleResetSearch}
                loadingSettings={loadingSettings}
                onOpenLoadingSettings={() => setIsLoadingSettingsOpen(true)}
                hasLoadedPics={pics.length > 0}
                loadedPicsCount={pics.length}
                onViewLoadedImages={() => setGalleryViewMode('loaded-images')}
                onSearchGalleries={(searchTag) => {
                  setQuery(searchTag);
                  handleSearchGalleries(searchTag, galleriesCount, selectedSites, sitePriority);
                }}
                pageSize={pageSize}
                onPageSizeChange={handlePageSizeChange}
                hasMoreGalleries={hasMoreGalleries}
                isLoadingMoreGalleries={isLoadingMoreGalleries}
                loadMoreBatchSize={loadMoreBatchSize}
                onChangeLoadMoreBatchSize={(size) => setLoadMoreBatchSize(size)}
                onLoadMoreGalleries={handleLoadMoreGalleries}
                onContextMenuGallery={(e, gal) =>
                  setContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    type: 'gallery',
                    gallery: gal,
                  })
                }
              />
            ) : (
              /* Loaded Images View from Selected Galleries */
              <div className="space-y-2">
                {/* Back to Galleries Compact Navigation Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#121521]/95 border border-[#262C42]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <FolderOpen className="w-4 h-4 text-violet-400" />
                    <span className="font-semibold text-white">Curated Galleries View</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono text-emerald-300 tabular-nums">
                      {selectedGalleryUrls.size} galleries
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="font-mono text-violet-300 tabular-nums">
                      {pics.length} photos loaded
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setGalleryViewMode('galleries-list')}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#171B2B] hover:bg-[#1E2336] border border-[#262C42] text-zinc-200 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-violet-400" />
                    <span>Back to Galleries Selector</span>
                  </button>
                </div>

                {/* Collapsible StatsBanner & FilterSortBar */}
                {isFiltersDrawerOpen && (
                  <>
                    {/* Stats & Google Sheet Export Header */}
                    <StatsBanner
                      query={query}
                      totalPics={pics.length}
                      maxTarget={galleriesCount}
                      selectedCount={selectedPics.length}
                      uniqueGalleriesCount={uniqueGalleriesCount}
                      activeSources={sourcesSearched}
                      sourceCounts={sourceCounts}
                      sitePriority={sitePriority}
                      isAllSelected={isAllSelected}
                      onToggleSelectAll={handleToggleSelectAll}
                      onExportSheets={handleExportClick}
                      onCopyUrls={handleCopyUrls}
                      onCopyMarkdown={handleCopyMarkdown}
                      onCopyHtml={handleCopyHtml}
                      onCopyJson={handleCopyJson}
                      onDownloadCsv={handleDownloadCsv}
                      onDownloadTxt={handleDownloadTxt}
                      isExportingSheets={isExporting}
                      userSignedIn={!!currentUser}
                      lastSpreadsheetUrl={lastSheetUrl}
                      cacheSource={lastCacheSource}
                      cacheLatencyMs={lastCacheLatencyMs}
                      onOpenCacheSettings={() => openPerformanceSettingsModal('cache')}
                    />

                    {/* Filter, Sort, Batch Renamer & Compare Toolbar */}
                    <FilterSortBar
                      totalCount={pics.length}
                      filteredCount={processedPics.length}
                      portraitCount={portraitCount}
                      landscapeCount={landscapeCount}
                      squareCount={squareCount}
                      selectedCount={selectedPics.length}
                      customNamesCount={customNamesCount}
                      customTagsCount={customTagsCount}
                      tagFilter={tagFilter}
                      onTagFilterChange={setTagFilter}
                      availableTags={availableTags}
                      compareCount={compareIndices.size}
                      pornpicsCount={pornpicsCount}
                      babesourceCount={babesourceCount}
                      eromeCount={eromeCount}
                      sexhdCount={sexhdCount}
                      filterText={filterText}
                      onFilterTextChange={setFilterText}
                      sourceFilter={sourceFilter}
                      onSourceFilterChange={setSourceFilter}
                      selectedSites={selectedSites}
                      onSitesChange={handleSitesChange}
                      orientationFilter={orientationFilter}
                      onOrientationFilterChange={setOrientationFilter}
                      imageTypeFilter={imageTypeFilter}
                      onImageTypeFilterChange={setImageTypeFilter}
                      selectionFilter={selectionFilter}
                      onSelectionFilterChange={setSelectionFilter}
                      sortOption={sortOption}
                      onSortOptionChange={setSortOption}
                      nsfwMode={nsfwMode}
                      onNsfwModeChange={handleNsfwModeChange}
                      viewLayout={viewLayout}
                      onViewLayoutChange={handleViewLayoutChange}
                      fitMode={fitMode}
                      onFitModeChange={handleFitModeChange}
                      infiniteScroll={infiniteScroll}
                      onToggleInfiniteScroll={() => setInfiniteScroll((prev) => !prev)}
                      onOpenBatchRename={() => setIsBatchRenameOpen(true)}
                      onOpenBulkTag={() => setIsBulkTagOpen(true)}
                      onOpenValidator={() => setIsValidatorOpen(true)}
                      onOpenImportCdn={() => setIsImportCdnOpen(true)}
                      loadingSettings={loadingSettings}
                      onOpenLoadingSettings={() => setIsLoadingSettingsOpen(true)}
                      gridSettings={gridSettings}
                      onChangeColumns={(cols) =>
                        handleUpdateGridSettings({ ...gridSettings, columns: cols })
                      }
                      onOpenGridSettings={() => setIsGridSettingsOpen(true)}
                      onOpenCompare={() => {
                        if (compareIndices.size >= 2) {
                          setIsCompareModalOpen(true);
                        } else {
                          const autoSet = new Set<number>();
                          processedPics.slice(0, 2).forEach((p) => autoSet.add(p.index));
                          setCompareIndices(autoSet);
                          setIsCompareModalOpen(true);
                        }
                      }}
                      onSelectAllVisible={() =>
                        handleSelectAllVisible(processedPics.map((p) => p.index))
                      }
                      onDeselectAll={handleDeselectAll}
                      onInvertSelection={handleInvertSelection}
                      onSelectTopN={handleSelectTopN}
                      onDeduplicatePics={handleDeduplicatePics}
                      onAutoHealPics={handleAutoHealPics}
                      isAutoHealing={isAutoHealing}
                    />
                  </>
                )}

                {/* Interactive Image Grid */}
                <ImageGrid
                  pics={processedPics}
                  selectedIndices={selectedIndices}
                  compareIndices={compareIndices}
                  nsfwMode={nsfwMode}
                  viewLayout={viewLayout}
                  fitMode={fitMode}
                  gridSettings={gridSettings}
                  loadingSettings={loadingSettings}
                  onOpenLoadingSettings={handleOpenLoadingSettings}
                  onToggleSelect={handleToggleSelect}
                  onToggleCompare={handleToggleCompare}
                  onOpenLightbox={handleOpenLightbox}
                  onInspectGallery={handleInspectGallery}
                  onContextMenuPic={handleContextMenuPic}
                  onAutoHealPic={handleAutoHealSinglePic}
                  currentPage={safeCurrentPage}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={handlePageSizeChange}
                  onToggleSelectPage={handleToggleSelectPage}
                  hasMore={false}
                  isLoadingMore={false}
                  infiniteScroll={false}
                  loadMoreBatchSize={loadMoreBatchSize}
                  onToggleInfiniteScroll={handleToggleInfiniteScroll}
                  onChangeBatchSize={setLoadMoreBatchSize}
                  sentinelRef={sentinelRef}
                />
              </div>
            )}
          </>
        )}

        {/* WORKFLOW 2: DIRECT IMAGES SEARCH RESULTS */}
        {workflowMode === 'direct-images' && !isSearching && pics.length > 0 && (
          <section className="space-y-2">
            {/* Collapsible Stats & Filter/Sort Drawers */}
            {isFiltersDrawerOpen && (
              <>
                {/* Stats & Google Sheet Export Header */}
                <StatsBanner
                  query={query}
                  totalPics={pics.length}
                  maxTarget={galleriesCount}
                  selectedCount={selectedPics.length}
                  uniqueGalleriesCount={uniqueGalleriesCount}
                  activeSources={sourcesSearched}
                  sourceCounts={sourceCounts}
                  sitePriority={sitePriority}
                  isAllSelected={isAllSelected}
                  onToggleSelectAll={handleToggleSelectAll}
                  onExportSheets={handleExportClick}
                  onCopyUrls={handleCopyUrls}
                  onCopyMarkdown={handleCopyMarkdown}
                  onCopyHtml={handleCopyHtml}
                  onCopyJson={handleCopyJson}
                  onDownloadCsv={handleDownloadCsv}
                  onDownloadTxt={handleDownloadTxt}
                  isExportingSheets={isExporting}
                  userSignedIn={!!currentUser}
                  lastSpreadsheetUrl={lastSheetUrl}
                  cacheSource={lastCacheSource}
                  cacheLatencyMs={lastCacheLatencyMs}
                  onOpenCacheSettings={() => openPerformanceSettingsModal('cache')}
                />

                {/* Filter, Sort, Batch Renamer & Compare Toolbar */}
                <FilterSortBar
                  totalCount={pics.length}
                  filteredCount={processedPics.length}
                  portraitCount={portraitCount}
                  landscapeCount={landscapeCount}
                  squareCount={squareCount}
                  selectedCount={selectedPics.length}
                  customNamesCount={customNamesCount}
                  customTagsCount={customTagsCount}
                  tagFilter={tagFilter}
                  onTagFilterChange={setTagFilter}
                  availableTags={availableTags}
                  compareCount={compareIndices.size}
                  pornpicsCount={pornpicsCount}
                  babesourceCount={babesourceCount}
                  eromeCount={eromeCount}
                  sexhdCount={sexhdCount}
                  filterText={filterText}
                  onFilterTextChange={setFilterText}
                  sourceFilter={sourceFilter}
                  onSourceFilterChange={setSourceFilter}
                  selectedSites={selectedSites}
                  onSitesChange={handleSitesChange}
                  orientationFilter={orientationFilter}
                  onOrientationFilterChange={setOrientationFilter}
                  imageTypeFilter={imageTypeFilter}
                  onImageTypeFilterChange={setImageTypeFilter}
                  selectionFilter={selectionFilter}
                  onSelectionFilterChange={setSelectionFilter}
                  sortOption={sortOption}
                  onSortOptionChange={setSortOption}
                  nsfwMode={nsfwMode}
                  onNsfwModeChange={handleNsfwModeChange}
                  viewLayout={viewLayout}
                  onViewLayoutChange={handleViewLayoutChange}
                  fitMode={fitMode}
                  onFitModeChange={handleFitModeChange}
                  infiniteScroll={infiniteScroll}
                  onToggleInfiniteScroll={() => setInfiniteScroll((prev) => !prev)}
                  onOpenBatchRename={() => setIsBatchRenameOpen(true)}
                  onOpenBulkTag={() => setIsBulkTagOpen(true)}
                  onOpenValidator={() => setIsValidatorOpen(true)}
                  onOpenImportCdn={() => setIsImportCdnOpen(true)}
                  loadingSettings={loadingSettings}
                  onOpenLoadingSettings={() => setIsLoadingSettingsOpen(true)}
                  gridSettings={gridSettings}
                  onChangeColumns={(cols) =>
                    handleUpdateGridSettings({ ...gridSettings, columns: cols })
                  }
                  onOpenGridSettings={() => setIsGridSettingsOpen(true)}
                  onOpenCompare={() => {
                    if (compareIndices.size >= 2) {
                      setIsCompareModalOpen(true);
                    } else {
                      // If less than 2, auto-select first two processed pics to compare!
                      const autoSet = new Set<number>();
                      processedPics.slice(0, 2).forEach((p) => autoSet.add(p.index));
                      setCompareIndices(autoSet);
                      setIsCompareModalOpen(true);
                    }
                  }}
                  onSelectAllVisible={() =>
                    handleSelectAllVisible(processedPics.map((p) => p.index))
                  }
                  onDeselectAll={handleDeselectAll}
                  onInvertSelection={handleInvertSelection}
                  onSelectTopN={handleSelectTopN}
                  onDeduplicatePics={handleDeduplicatePics}
                  onAutoHealPics={handleAutoHealPics}
                  isAutoHealing={isAutoHealing}
                />
              </>
            )}

            {/* Interactive Image Grid / Table View with Numbered Pagination & Site Load More */}
            <ImageGrid
              pics={processedPics}
              selectedIndices={selectedIndices}
              compareIndices={compareIndices}
              nsfwMode={nsfwMode}
              viewLayout={viewLayout}
              fitMode={fitMode}
              gridSettings={gridSettings}
              loadingSettings={loadingSettings}
              onOpenLoadingSettings={handleOpenLoadingSettings}
              onToggleSelect={handleToggleSelect}
              onToggleCompare={handleToggleCompare}
              onOpenLightbox={handleOpenLightbox}
              onInspectGallery={handleInspectGallery}
              onContextMenuPic={handleContextMenuPic}
              onAutoHealPic={handleAutoHealSinglePic}
              currentPage={safeCurrentPage}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={handlePageSizeChange}
              onToggleSelectPage={handleToggleSelectPage}
              hasMore={hasMore}
              isLoadingMore={isLoadingMore}
              infiniteScroll={infiniteScroll}
              loadMoreBatchSize={loadMoreBatchSize}
              onToggleInfiniteScroll={handleToggleInfiniteScroll}
              onChangeBatchSize={setLoadMoreBatchSize}
              onLoadMore={handleLoadMore}
              sentinelRef={sentinelRef}
            />
          </section>
        )}

        {/* Empty State */}
        {workflowMode === 'direct-images' && !isSearching && !searchError && pics.length === 0 && (
          <div className="w-full py-16 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#121521] border border-[#262C42] flex items-center justify-center text-violet-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-zinc-200">
              {query ? 'No picture results found' : 'Ready to search'}
            </h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              {query
                ? `No matching galleries were found for "${query}". Try checking another keyword like "naked", "nude", "milf", or "blonde".`
                : 'Enter a keyword above or switch to Galleries First to discover and pick full sets.'}
            </p>
          </div>
        )}
          </main>
        </div>
      </div>

      {/* 3. Native Windows 11 Bottom Status Bar */}
      <WinDesktopStatusBar
        workflowMode={workflowMode}
        isBusy={isSearching || isSearchingGalleries || isLoadingGalleryPhotos || isLoadingMore}
        busyText={
          isSearching
            ? `Scraping ${query}...`
            : isSearchingGalleries
            ? `Discovering ${query} albums...`
            : isLoadingGalleryPhotos
            ? `Extracting photos from ${selectedGalleryUrls.size} albums...`
            : 'Loading more...'
        }
        totalPics={pics.length}
        filteredPics={processedPics.length}
        selectedPicsCount={selectedPics.length}
        discoveredGalleriesCount={discoveredGalleries.length}
        selectedGalleriesCount={selectedGalleryUrls.size}
        cacheSource={lastCacheSource || undefined}
        cacheLatencyMs={lastCacheLatencyMs || undefined}
        thumbQuality={loadingSettings.thumbQuality}
        blurUpEnabled={loadingSettings.enableBlurUpPlaceholder !== false}
        viewLayout={viewLayout}
        onViewLayoutChange={handleViewLayoutChange}
        pageSize={pageSize}
        onPageSizeChange={handlePageSizeChange}
        gridSettings={gridSettings}
        onOpenGridSettings={() => setIsGridSettingsOpen(true)}
        onOpenPerformanceModal={openPerformanceSettingsModal}
        onOpenLocalDownload={() => setIsLocalDownloadOpen(true)}
        onTriggerBossKey={handleTriggerBossKey}
      />

      {/* Native Windows 11 Right-Click Context Menu */}
      <WinContextMenu
        menu={contextMenu}
        isSelected={
          contextMenu?.type === 'pic' && contextMenu.pic
            ? selectedIndices.has(contextMenu.pic.index)
            : contextMenu?.type === 'gallery' && contextMenu.gallery
            ? selectedGalleryUrls.has(contextMenu.gallery.url)
            : false
        }
        isInCompare={
          contextMenu?.type === 'pic' && contextMenu.pic
            ? compareIndices.has(contextMenu.pic.index)
            : false
        }
        onClose={() => setContextMenu(null)}
        onOpenLightbox={(pic) => setLightboxPic(pic)}
        onToggleSelect={() => {
          if (contextMenu?.type === 'pic' && contextMenu.pic) {
            handleToggleSelect(contextMenu.pic.index);
          } else if (contextMenu?.type === 'gallery' && contextMenu.gallery) {
            handleToggleGallerySelect(contextMenu.gallery.url);
          }
        }}
        onInspectGallery={(url, title) => setInspectGalleryData({ url, title })}
        onDownloadSingleToPc={(pic) => {
          setSelectedIndices((prev) => {
            const next = new Set(prev);
            next.add(pic.index);
            return next;
          });
          setIsLocalDownloadOpen(true);
        }}
        onToggleCompare={(pic) => handleToggleCompare(pic)}
        onCopyUrl={(url, msg) => {
          navigator.clipboard.writeText(url);
          showToast(msg);
        }}
        onSearchSimilar={(kw) => {
          setQuery(kw);
          handleUnifiedSearch(kw, galleriesCount, picsPerGallery, mode, selectedSites, sitePriority);
        }}
      />

      {/* Local PC Folder High-Res Batch Image Downloader Modal */}
      <LocalFolderDownloadModal
        isOpen={isLocalDownloadOpen}
        query={query}
        selectedPics={selectedPics}
        allPics={processedPics}
        onClose={() => setIsLocalDownloadOpen(false)}
        onShowToast={showToast}
      />

      {/* Desktop Keyboard Shortcuts Reference Modal */}
      {isShortcutsHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
          <div className="absolute inset-0" onClick={() => setIsShortcutsHelpOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-[#121521] border border-[#262C42] rounded-xl shadow-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#262C42] pb-2.5">
              <span className="font-bold text-white text-sm">
                Windows Desktop Keyboard Shortcuts
              </span>
              <button
                type="button"
                onClick={() => setIsShortcutsHelpOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2">
              {[
                ['Space (Hold on Tile)', 'Instant High-Res Quick-Peek Loupe Preview'],
                ['Ctrl + F', 'Focus Search Command Bar'],
                ['G', 'Open Grid & Image Fit Settings'],
                ['F', 'Cycle Image Fit Mode (Smart / Fit Whole / Fill)'],
                ['C', 'Toggle Clean Photo-Only Grid Mode'],
                ['← / →', 'Previous / Next Grid Page (or Photo in Lightbox)'],
                ['F4', 'Toggle Focus Mode / Standard Workspace'],
                ['Ctrl + D', 'Save Selected Photos to Local PC Folder'],
                ['Ctrl + B', 'Toggle Left Navigation Sidebar'],
                ['Ctrl + Shift + X', 'Boss-Key Instant Stealth Hide / Camouflage'],
                ['B', 'Toggle Safe Blur / Explicit Mode'],
                ['Right-Click Card', 'Open Native Windows Context Menu'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between py-1 border-b border-[#262C42]/60">
                  <span className="text-zinc-300">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#0A0C12] border border-[#262C42] font-mono text-[11px] text-violet-300">
                    {k}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Compare Dock (when 1 or more items queued) */}
      <CompareDock
        comparePics={comparePicsList}
        thumbQuality={loadingSettings.thumbQuality}
        onOpenCompareModal={() => setIsCompareModalOpen(true)}
        onRemoveFromCompare={handleRemoveFromCompare}
        onClearCompare={handleClearCompare}
      />

      {/* Floating Scroll to Top Button inside Desktop Canvas */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => desktopCanvasRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-10 right-6 z-40 p-2.5 bg-[#121521]/95 hover:bg-[#171B2B] text-white rounded-full border border-[#262C42] shadow-2xl backdrop-blur-md transition-all active:scale-90 flex items-center justify-center group"
          title="Scroll canvas back to top"
        >
          <ArrowUp className="w-4 h-4 text-violet-400 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}

      {/* Lightbox Modal */}
      <LightboxModal
        pic={lightboxPic}
        pics={processedPics}
        nsfwMode={nsfwMode}
        onClose={() => setLightboxPic(null)}
        onNavigate={(pic) => setLightboxPic(pic)}
        onInspectGallery={(url, title) => setInspectGalleryData({ url, title })}
        onUpdateTags={handleUpdateSinglePicTags}
      />

      {/* Gallery Inspection Modal */}
      <GalleryModal
        galleryUrl={inspectGalleryData?.url || null}
        galleryTitle={inspectGalleryData?.title}
        nsfwMode={nsfwMode}
        fitMode={fitMode}
        onFitModeChange={handleFitModeChange}
        galleryLoadMode={galleryLoadMode}
        onGalleryLoadModeChange={handleGalleryLoadModeChange}
        loadingSettings={loadingSettings}
        onOpenLoadingSettings={() => setIsLoadingSettingsOpen(true)}
        onClose={() => setInspectGalleryData(null)}
        onSelectPics={handleAppendGalleryPics}
        onOpenLightbox={(pic) => setLightboxPic(pic)}
        onSearchTag={(tag) => handleSearch(tag, galleriesCount, picsPerGallery, mode, selectedSites, sitePriority)}
      />

      {/* Image Loading, Disk Cache & Windows .EXE Settings Modal */}
      <ImageLoadingSettingsModal
        isOpen={isLoadingSettingsOpen}
        settings={loadingSettings}
        initialTab={settingsModalInitialTab}
        onClose={() => setIsLoadingSettingsOpen(false)}
        onChange={handleLoadingSettingsChange}
        onReset={() => {
          handleLoadingSettingsChange(DEFAULT_IMAGE_LOADING_SETTINGS);
          showToast('Reset image loading settings to defaults');
        }}
        onShowToast={showToast}
      />

      {/* Grid & Visibility Settings Modal */}
      <GridSettingsPanel
        isOpen={isGridSettingsOpen}
        onClose={() => setIsGridSettingsOpen(false)}
        gridSettings={gridSettings}
        onUpdateGridSettings={handleUpdateGridSettings}
        viewLayout={viewLayout}
        onViewLayoutChange={handleViewLayoutChange}
        fitMode={fitMode}
        onFitModeChange={handleFitModeChange}
        nsfwMode={nsfwMode}
        onNsfwModeChange={handleNsfwModeChange}
        pageSize={pageSize}
        onPageSizeChange={handlePageSizeChange}
        loadingSettings={loadingSettings}
        onUpdateLoadingSettings={handleLoadingSettingsChange}
        onOpenLoaderAndCache={() => openPerformanceSettingsModal('loader')}
      />

      {/* AI Suggestions Modal */}
      <AiSuggestionsModal
        isOpen={isAiSuggestionsOpen}
        currentQuery={query}
        onClose={() => setIsAiSuggestionsOpen(false)}
        onSelectQuery={(newQuery) => {
          handleSearch(newQuery, galleriesCount, picsPerGallery, mode, selectedSites, sitePriority);
        }}
        onAddSuggestions={handleAddSuggestions}
      />

      {/* Batch Renamer Modal */}
      <BatchRenameModal
        isOpen={isBatchRenameOpen}
        query={query}
        pics={pics}
        selectedIndices={selectedIndices}
        onClose={() => setIsBatchRenameOpen(false)}
        onApplyNames={handleApplyBatchNames}
        onResetNames={handleResetBatchNames}
      />

      {/* Bulk Tagging Modal */}
      <BulkTagModal
        isOpen={isBulkTagOpen}
        pics={pics}
        selectedIndices={selectedIndices}
        query={query}
        onClose={() => setIsBulkTagOpen(false)}
        onApplyTags={handleApplyTags}
        onClearAllTags={handleClearAllTags}
        existingTagsMap={customTagsMap}
      />

      {/* Compare Modal */}
      <CompareModal
        isOpen={isCompareModalOpen}
        comparePics={comparePicsList}
        allPics={pics}
        selectedIndices={selectedIndices}
        nsfwMode={nsfwMode}
        thumbQuality={loadingSettings.thumbQuality}
        onClose={() => setIsCompareModalOpen(false)}
        onToggleSelect={handleToggleSelect}
        onKeepOnly={handleKeepOnlyInCompare}
        onRemoveFromCompare={handleRemoveFromCompare}
        onReplaceComparePic={handleReplaceComparePic}
        onOpenLightbox={(pic) => setLightboxPic(pic)}
      />

      {/* Export to Google Sheets Confirmation Modal */}
      <ExportConfirmModal
        isOpen={isConfirmOpen}
        query={query}
        selectedPics={selectedPics}
        siteAmountOfPics={siteAmount}
        maxAmount={galleriesCount}
        onConfirm={handleConfirmExport}
        onCancel={() => setIsConfirmOpen(false)}
        isLoading={isExporting}
      />

      {/* Export Success Modal */}
      <ExportSuccessModal
        isOpen={!!exportSuccessData}
        spreadsheetUrl={exportSuccessData?.url || ''}
        sheetTitle={exportSuccessData?.title || ''}
        rowCount={exportSuccessData?.rowCount || 0}
        onClose={() => setExportSuccessData(null)}
      />

      {/* Bulk URL & Image Validator Modal */}
      <BulkUrlValidatorModal
        isOpen={isValidatorOpen}
        onClose={() => setIsValidatorOpen(false)}
        pics={pics}
        selectedIndices={selectedIndices}
        onPurgeUrls={handlePurgeUrls}
        onReplaceUrl={handleReplaceUrl}
        onSelectOnlyValid={handleSelectOnlyValid}
        showToast={showToast}
      />

      {/* Import Direct CDN Links Modal */}
      <ImportCdnModal
        isOpen={isImportCdnOpen}
        onClose={() => setIsImportCdnOpen(false)}
        onImport={handleImportCdnPics}
        showToast={showToast}
      />

      {/* Native WinUI 3 Solution & Local Export Hub Modal */}
      <NativeWinUiSolutionModal
        isOpen={isNativeSolutionModalOpen}
        onClose={() => setIsNativeSolutionModalOpen(false)}
        selectedCount={selectedPics.length}
        onExportCsv={handleDownloadCsv}
        onExportTxt={handleDownloadTxt}
        onExportJson={handleDownloadJson}
        onOpenLocalDownload={() => setIsLocalDownloadOpen(true)}
      />
    </div>
  );
}
