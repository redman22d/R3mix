import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  FolderOpen,
  Folder,
  CheckSquare,
  Square,
  Sparkles,
  ExternalLink,
  Layers,
  ArrowRight,
  Search,
  Eye,
  Lock,
  LayoutGrid,
  Grid3X3,
  List,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Zap,
  SlidersHorizontal,
  FolderTree,
} from 'lucide-react';
import {
  GalleryItem,
  SourceSite,
  SourceFilter,
  SitePriority,
  NsfwMode,
  GalleryViewLayout,
  ImageFitMode,
  PicResult,
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
  GridSettings,
  GridColumnsOption,
  DEFAULT_GRID_SETTINGS,
  ThumbnailQualityTier,
  PageSizeOption,
} from '../types';
import { useOrderedImageBatchLoader } from '../hooks/useOrderedImageBatchLoader';
import { IndexedShimmerSkeleton, OrderedLoadingProgressBar } from './IndexedShimmerSkeleton';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';
import { getGalleryBlurUpDataUri } from '../utils/blurUpPlaceholder';
import {
  GalleryFolderGroupMode,
  GalleryExpandedPanelsState,
  getGallerySessionSnapshot,
  saveGallerySessionSnapshot,
  clearGallerySessionSnapshot,
  normalizeGalleryQueryKey,
} from '../utils/gallerySessionState';
import { PaginationControlBar } from './PaginationControlBar';

const GAL_COL_CLASSES: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-5',
  6: 'grid-cols-2 sm:grid-cols-6',
  8: 'grid-cols-3 sm:grid-cols-8',
  10: 'grid-cols-4 sm:grid-cols-10',
  12: 'grid-cols-4 sm:grid-cols-12',
};

const GAL_GAP_CLASSES: Record<GridSettings['gap'], string> = {
  none: 'gap-0.5',
  tight: 'gap-1',
  normal: 'gap-2',
  airy: 'gap-3.5',
};

const GAL_RADIUS_CLASSES: Record<GridSettings['cornerRadius'], string> = {
  none: 'rounded-none',
  sm: 'rounded-md',
  lg: 'rounded-xl',
};

interface GalleryExplorerProps {
  galleries: GalleryItem[];
  query: string;
  selectedGalleryUrls: Set<string>;
  selectedSites?: SourceSite[];
  onSitesChange?: (sites: SourceSite[]) => void;
  sourceFilter?: SourceFilter;
  onSourceFilterChange?: (filter: SourceFilter) => void;
  sitePriority?: SitePriority;
  onSitePriorityChange?: (priority: SitePriority) => void;
  onToggleGallerySelect: (url: string) => void;
  onSelectAllGalleries: (selectAll: boolean) => void;
  onSelectTopNGalleries?: (count: number) => void;
  onInspectGallery: (galleryUrl: string, title?: string) => void;
  onLoadSelectedGalleriesPhotos: (picsPerGallery: number) => void;
  isLoadingPhotos: boolean;
  nsfwMode: NsfwMode;
  fitMode?: ImageFitMode;
  gridSettings?: GridSettings;
  onChangeColumns?: (cols: GridColumnsOption) => void;
  onOpenGridSettings?: () => void;
  galleryLoadMode?: 'replace' | 'append';
  onGalleryLoadModeChange?: (mode: 'replace' | 'append') => void;
  onReset?: () => void;
  loadingSettings?: ImageLoadingSettings;
  onOpenLoadingSettings?: () => void;
  hasLoadedPics?: boolean;
  loadedPicsCount?: number;
  onViewLoadedImages?: () => void;
  onSearchGalleries?: (query: string) => void;
  onAddSinglePic?: (pic: PicResult) => void;
  // Numbered Pagination & Site Load More Galleries props
  pageSize?: PageSizeOption;
  onPageSizeChange?: (size: PageSizeOption) => void;
  hasMoreGalleries?: boolean;
  isLoadingMoreGalleries?: boolean;
  loadMoreBatchSize?: number;
  onChangeLoadMoreBatchSize?: (size: number) => void;
  onLoadMoreGalleries?: () => void;
  onContextMenuGallery?: (e: React.MouseEvent, gal: GalleryItem) => void;
}

const POPULAR_GALLERY_TAGS = [
  'Naked',
  'Blonde',
  'Bikini',
  'Latina',
  'MILF',
  'Tits',
  'Hardcore',
  'Asian',
  'Brunette',
  'Ass',
];

const CATEGORY_KEYWORD_FOLDERS: { id: string; label: string; keywords: string[] }[] = [
  { id: 'blonde', label: 'Blonde & Fair', keywords: ['blonde', 'blond'] },
  { id: 'brunette', label: 'Brunette & Dark Hair', keywords: ['brunette', 'dark hair', 'raven'] },
  { id: 'latina', label: 'Latina & Exotic', keywords: ['latina', 'brazilian', 'spanish', 'colombian'] },
  { id: 'milf', label: 'MILF & Mature', keywords: ['milf', 'mature', 'mom', 'cougar', 'wife'] },
  { id: 'asian', label: 'Asian & Japanese', keywords: ['asian', 'japanese', 'korean', 'chinese', 'thai'] },
  { id: 'bikini', label: 'Bikini, Lingerie & Pool', keywords: ['bikini', 'lingerie', 'pool', 'beach', 'swimsuit', 'thong'] },
  { id: 'amateur', label: 'Amateur & Self-Shot', keywords: ['amateur', 'selfie', 'homemade', 'gf', 'girlfriend', 'college'] },
  { id: 'curvy', label: 'Curvy, Busty & Ass', keywords: ['busty', 'tits', 'boobs', 'ass', 'booty', 'curvy', 'pawg', 'thick'] },
  { id: 'hardcore', label: 'Hardcore & Action', keywords: ['hardcore', 'fuck', 'sex', 'blowjob', 'anal', 'pov', 'cum'] },
];

type GallerySortType =
  | 'priority'
  | 'default'
  | 'pics-desc'
  | 'pics-asc'
  | 'title-asc'
  | 'title-desc'
  | 'site';

export interface GalleryFolderGroup {
  folderId: string;
  title: string;
  subtitle: string;
  badgeColorClass: string;
  items: { gal: GalleryItem; flatIdx: number; globalOrderIndex: number }[];
}

// In-memory cache for real scraped gallery photos
const galleryPhotosMemoryCache = new Map<string, string[]>();

function dedupePreviewUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    const key = trimmed.split('?')[0].toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

function classifyGalleryCategoryFolder(gal: GalleryItem): {
  folderId: string;
  title: string;
  subtitle: string;
  badgeColorClass: string;
} {
  if (gal.modelName && gal.modelName.trim().length > 1) {
    const cleanModel = gal.modelName.trim();
    const slug = cleanModel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      folderId: `category:model:${slug}`,
      title: `Model: ${cleanModel}`,
      subtitle: 'Dedicated Model Folder',
      badgeColorClass: 'bg-fuchsia-950/90 text-fuchsia-300 border-fuchsia-800/50',
    };
  }

  const lowerTitle = (gal.title || '').toLowerCase();
  for (const cat of CATEGORY_KEYWORD_FOLDERS) {
    if (cat.keywords.some((kw) => lowerTitle.includes(kw))) {
      return {
        folderId: `category:topic:${cat.id}`,
        title: cat.label,
        subtitle: 'Category Folder',
        badgeColorClass: 'bg-violet-950/90 text-violet-300 border-violet-800/50',
      };
    }
  }

  return {
    folderId: 'category:topic:featured-general',
    title: 'Featured & General Galleries',
    subtitle: 'Uncategorized / General Sets',
    badgeColorClass: 'bg-zinc-900 text-zinc-300 border-zinc-700',
  };
}

// Single Gallery Card with Real Multi-Image Previews, Strict 3:4 Container & Persistent Left/Right Arrows
const GalleryCard: React.FC<{
  gal: GalleryItem;
  orderIndex: number;
  isUnlocked: boolean;
  isLoaded: boolean;
  isTopBatch: boolean;
  thumbQuality: ThumbnailQualityTier;
  showShimmerNumbers?: boolean;
  enableBlurUpPlaceholder?: boolean;
  onMarkLoaded: () => void;
  onMarkErrored: () => void;
  onPromote: () => void;
  isSelected: boolean;
  nsfwMode: NsfwMode;
  viewLayout: GalleryViewLayout;
  gridSettings: GridSettings;
  onToggleSelect: () => void;
  onInspect: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}> = React.memo(
  ({
    gal,
    orderIndex,
    isUnlocked,
    isLoaded,
    isTopBatch,
    thumbQuality,
    showShimmerNumbers = true,
    enableBlurUpPlaceholder = true,
    onMarkLoaded,
    onMarkErrored,
    onPromote,
    isSelected,
    nsfwMode,
    viewLayout,
    gridSettings,
    onToggleSelect,
    onInspect,
    onContextMenu,
  }) => {
    const [activePhotoIdx, setActivePhotoIdx] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    const [isFetchingPreviews, setIsFetchingPreviews] = useState(false);
    const hasAutoFetchedRef = useRef(false);
    const [loadedPreviews, setLoadedPreviews] = useState<string[]>(() => {
      if (galleryPhotosMemoryCache.has(gal.url)) {
        return dedupePreviewUrls(galleryPhotosMemoryCache.get(gal.url)!);
      }
      return dedupePreviewUrls(
        gal.previewThumbnails && gal.previewThumbnails.length > 0
          ? gal.previewThumbnails
          : [gal.coverThumbnail || gal.coverHighRes]
      );
    });
    const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());
    const [hasCoverFailed, setHasCoverFailed] = useState(false);
    const [coverRetryNonce, setCoverRetryNonce] = useState(0);
    const coverImgRef = useRef<HTMLImageElement | null>(null);

    const fetchGalleryPreviews = useCallback(async (): Promise<string[]> => {
      if (galleryPhotosMemoryCache.has(gal.url)) {
        const cached = dedupePreviewUrls(galleryPhotosMemoryCache.get(gal.url)!);
        setLoadedPreviews(cached);
        return cached;
      }
      if (isFetchingPreviews) return loadedPreviews;
      hasAutoFetchedRef.current = true;
      setIsFetchingPreviews(true);
      try {
        const res = await fetch(`/api/gallery?url=${encodeURIComponent(gal.url)}`);
        const data = await res.json();
        if (data.pics && Array.isArray(data.pics) && data.pics.length > 0) {
          const urls = dedupePreviewUrls(
            data.pics.map((p: PicResult) =>
              resolveStrictThumbnailUrl(p.thumbnailUrl, p.pictureUrl, thumbQuality)
            )
          );
          if (urls.length > 0) {
            galleryPhotosMemoryCache.set(gal.url, urls);
            setLoadedPreviews(urls);
            setFailedUrls(new Set());
            return urls;
          }
        }
      } catch {
        // Ignore network hiccup during preview browse
      } finally {
        setIsFetchingPreviews(false);
      }
      return loadedPreviews;
    }, [gal.url, thumbQuality, isFetchingPreviews, loadedPreviews]);

    // Fetch genuine previews on intentional hover
    useEffect(() => {
      const needsAutoFetch =
        !hasAutoFetchedRef.current &&
        loadedPreviews.length <= 1 &&
        !galleryPhotosMemoryCache.has(gal.url) &&
        isHovered;

      if (needsAutoFetch) {
        let isSubscribed = true;
        const timer = setTimeout(() => {
          if (!isSubscribed) return;
          fetchGalleryPreviews();
        }, 200);
        return () => {
          isSubscribed = false;
          clearTimeout(timer);
        };
      }
    }, [isHovered, gal.url, loadedPreviews.length, fetchGalleryPreviews]);

    const validPreviews = useMemo(() => {
      const resolved = loadedPreviews
        .map((raw) => {
          const thumb = resolveStrictThumbnailUrl(raw, gal.coverHighRes, thumbQuality);
          return { raw, thumb };
        })
        .filter(({ raw, thumb }) => {
          const rawKey = raw.split('?')[0].toLowerCase();
          const thumbKey = thumb.split('?')[0].toLowerCase();
          return !failedUrls.has(rawKey) && !failedUrls.has(thumbKey);
        })
        .map(({ thumb }) => thumb);

      if (resolved.length === 0) {
        const cover = resolveStrictThumbnailUrl(gal.coverThumbnail, gal.coverHighRes, thumbQuality);
        return cover ? [cover] : [];
      }
      return resolved;
    }, [loadedPreviews, failedUrls, gal.coverThumbnail, gal.coverHighRes, thumbQuality]);

    useEffect(() => {
      if (activePhotoIdx >= validPreviews.length && validPreviews.length > 0) {
        setActivePhotoIdx(0);
      }
    }, [activePhotoIdx, validPreviews.length]);

    const baseThumb = resolveStrictThumbnailUrl(
      validPreviews[activePhotoIdx] || gal.coverThumbnail,
      gal.coverHighRes,
      thumbQuality
    );

    const currentThumb = useMemo(() => {
      if (coverRetryNonce === 0) return baseThumb;
      const target = gal.coverHighRes || baseThumb;
      if (target.startsWith('/api/proxy-image')) {
        return `${target}&retry=${coverRetryNonce}`;
      }
      return `/api/proxy-image?url=${encodeURIComponent(target)}&retry=${coverRetryNonce}`;
    }, [baseThumb, gal.coverHighRes, coverRetryNonce]);

    useEffect(() => {
      setHasCoverFailed(false);
      setCoverRetryNonce(0);
    }, [baseThumb]);

    // Skip cached-image shimmer flash when the browser already has the cover image decoded in cache
    useEffect(() => {
      const img = coverImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        onMarkLoaded();
      }
    }, [currentThumb, isUnlocked, onMarkLoaded]);

    const handleRetryCover = useCallback((e: React.MouseEvent) => {
      e.stopPropagation();
      setHasCoverFailed(false);
      setCoverRetryNonce((n) => n + 1);
    }, []);

    const isBlurred = nsfwMode === 'blurred';
    const isHidden = nsfwMode === 'hidden';
    const blurDataUri = enableBlurUpPlaceholder
      ? getGalleryBlurUpDataUri(gal, orderIndex)
      : undefined;

    const handleNextPhoto = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (validPreviews.length > 1) {
        setActivePhotoIdx((prev) => (prev + 1) % validPreviews.length);
        return;
      }
      const fetched = await fetchGalleryPreviews();
      if (fetched.length > 1) {
        setActivePhotoIdx(1);
      }
    };

    const handlePrevPhoto = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (validPreviews.length > 1) {
        setActivePhotoIdx((prev) => (prev - 1 + validPreviews.length) % validPreviews.length);
        return;
      }
      const fetched = await fetchGalleryPreviews();
      if (fetched.length > 1) {
        setActivePhotoIdx(fetched.length - 1);
      }
    };

    const getSiteBadgeStyle = (site: SourceSite) => {
      switch (site) {
        case 'babesource':
          return 'bg-purple-950/90 text-purple-300 border-purple-800/60';
        case 'erome':
          return 'bg-emerald-950/90 text-emerald-300 border-emerald-800/60';
        case 'sexhd':
          return 'bg-amber-950/90 text-amber-300 border-amber-800/60';
        default:
          return 'bg-rose-950/90 text-rose-300 border-rose-800/60';
      }
    };

    const radiusClass = GAL_RADIUS_CLASSES[gridSettings.cornerRadius] || 'rounded-md';
    const effectiveShowBadges = !gridSettings.cleanMode && gridSettings.showTopBadges;
    const effectiveShowFooter = !gridSettings.cleanMode && gridSettings.showCardFooter;

    if (viewLayout === 'grid-9') {
      return (
        <div
          onClick={onToggleSelect}
          onContextMenu={onContextMenu}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`perf-grid-card-mini min-w-0 group relative flex flex-col bg-[#121521] ${radiusClass} overflow-hidden border transition-colors cursor-pointer ${
            isSelected
              ? 'border-violet-500 ring-1 ring-violet-500/45'
              : 'border-[#262C42] hover:border-violet-500/50'
          }`}
        >
          {/* Strict 3:4 Cover Image with CSS object-contain */}
          <div className="relative aspect-[3/4] w-full bg-[#161822] overflow-hidden select-none flex items-center justify-center">
            {isHidden ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#0A0C12] text-zinc-500">
                <Lock className="w-3.5 h-3.5 mb-0.5 text-zinc-600" />
                <span className="text-[9px]">Hidden</span>
              </div>
            ) : (
              <>
                <IndexedShimmerSkeleton
                  indexNumber={orderIndex}
                  isUnlocked={isUnlocked}
                  isLoaded={isLoaded}
                  compact
                  showIndexNumber={showShimmerNumbers}
                  blurDataUri={blurDataUri}
                  onPromote={onPromote}
                />
                {isUnlocked && (
                  hasCoverFailed ? (
                    <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#121521]/95 text-zinc-400">
                      <button
                        type="button"
                        onClick={handleRetryCover}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#171B2B] hover:bg-violet-600 text-zinc-200 hover:text-white border border-[#262C42] text-[9px] font-semibold transition-colors shadow"
                        title="Retry loading gallery cover"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Retry</span>
                      </button>
                    </div>
                  ) : (
                    <img
                      ref={coverImgRef}
                      key={`${currentThumb}_${coverRetryNonce}`}
                      src={currentThumb}
                      alt={gal.title}
                      loading="lazy"
                      decoding="async"
                      fetchPriority={isTopBatch ? 'high' : 'auto'}
                      onLoad={() => {
                        setHasCoverFailed(false);
                        onMarkLoaded();
                      }}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-contain transition-opacity duration-300 ease-out ${
                        isLoaded
                          ? isBlurred
                            ? 'opacity-100 blur-md hover:blur-none'
                            : 'opacity-100 blur-0'
                          : 'opacity-0'
                      }`}
                      onError={(e) => {
                        if (coverRetryNonce > 0) {
                          setHasCoverFailed(true);
                          onMarkErrored();
                          return;
                        }
                        handleStrictThumbnailError(e, baseThumb, gal.coverHighRes, () => {
                          setHasCoverFailed(true);
                          onMarkErrored();
                        });
                      }}
                    />
                  )
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-1.5" />
              </>
            )}

            {/* Top Left: Index # & Mini Source Badge */}
            {effectiveShowBadges && (
              <div className="absolute top-1 left-1 z-20 flex items-center gap-0.5">
                <span className="px-1 py-0.2 rounded text-[8px] font-mono font-bold tabular-nums bg-black/80 text-zinc-200 border border-white/10">
                  #{orderIndex}
                </span>
                <span
                  className={`px-1 py-0.2 rounded text-[8px] font-bold backdrop-blur-md border ${getSiteBadgeStyle(
                    gal.sourceSite
                  )}`}
                >
                  {gal.sourceSiteName.slice(0, 4)}
                </span>
              </div>
            )}

            {/* Top Right: Selection Checkbox */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect();
              }}
              className={`absolute top-1 right-1 z-20 p-1 rounded-md backdrop-blur-md transition-all cursor-pointer border ${
                gridSettings.cleanMode && !isSelected ? 'opacity-0 group-hover:opacity-100' : ''
              } ${
                isSelected
                  ? 'bg-[#7C3AED] border-violet-400 text-white shadow-sm'
                  : 'bg-black/60 border-white/15 text-zinc-400 hover:text-white'
              }`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => {}}
                className="w-3 h-3 accent-violet-500 rounded cursor-pointer pointer-events-none block"
              />
            </div>

            {/* Bottom overlay: Photo count & Multi-indicator */}
            <div className="absolute bottom-1 left-1 z-20 flex items-center gap-0.5">
              <span className="px-1 py-0.2 rounded text-[9px] font-mono font-bold tabular-nums bg-black/85 text-zinc-300 border border-white/10">
                {validPreviews.length > 1
                  ? `${activePhotoIdx + 1}/${validPreviews.length}`
                  : `${gal.estimatedPicsCount || 16}p`}
              </span>
            </div>

            {/* Left/Right Navigation Arrows on Cover */}
            {!isHidden && (
              <div className="absolute inset-y-0 inset-x-0 flex items-center justify-between px-1 opacity-85 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                <button
                  type="button"
                  onClick={handlePrevPhoto}
                  className="p-1 rounded-full bg-black/80 hover:bg-[#7C3AED] border border-white/15 text-white pointer-events-auto shadow"
                  title="Previous gallery shot"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={handleNextPhoto}
                  className="p-1 rounded-full bg-black/80 hover:bg-[#7C3AED] border border-white/15 text-white pointer-events-auto shadow"
                  title="Next gallery shot"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Hover Quick Preview Action Button */}
            <div className="absolute bottom-1 right-1 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect();
                }}
                className="p-1 rounded bg-[#7C3AED] text-white hover:bg-violet-500 shadow"
                title="Preview All Images in Gallery"
              >
                <Eye className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Compact Footer */}
          {effectiveShowFooter && (
            <div className="p-1.5 bg-[#171B2B] border-t border-[#262C42]">
              <h3
                className="text-[10px] font-medium text-zinc-200 line-clamp-1 group-hover:text-violet-300 transition-colors"
                title={gal.title}
              >
                {gal.title}
              </h3>
            </div>
          )}
        </div>
      );
    }

    // STANDARD GALLERY CARD (UNIFORM 3:4 BOX WITH PERSISTENT LEFT/RIGHT ARROWS, NO CAROUSEL STRIP)
    return (
      <div
        onClick={onToggleSelect}
        onContextMenu={onContextMenu}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`perf-grid-card min-w-0 group relative flex flex-col bg-[#121521] ${radiusClass} overflow-hidden border transition-colors cursor-pointer ${
          isSelected
            ? 'border-violet-500 ring-1 ring-violet-500/45'
            : 'border-[#262C42] hover:border-violet-500/50'
        }`}
      >
        {/* Strict 3:4 Cover Image with Arrow Navigation */}
        <div className="relative aspect-[3/4] w-full bg-[#161822] overflow-hidden select-none flex items-center justify-center">
          {isHidden ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#0A0C12] text-zinc-500">
              <Lock className="w-4 h-4 mb-1 text-zinc-600" />
              <span className="text-[10px] font-semibold">Gallery Concealed</span>
            </div>
          ) : (
            <>
              <IndexedShimmerSkeleton
                indexNumber={orderIndex}
                isUnlocked={isUnlocked}
                isLoaded={isLoaded}
                showIndexNumber={showShimmerNumbers}
                blurDataUri={blurDataUri}
                onPromote={onPromote}
              />
              {isUnlocked && (
                hasCoverFailed ? (
                  <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#121521]/95 text-zinc-400">
                    <span className="text-[10px] font-medium text-zinc-400 mb-1.5">Cover unavailable</span>
                    <button
                      type="button"
                      onClick={handleRetryCover}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#171B2B] hover:bg-violet-600 text-zinc-200 hover:text-white border border-[#262C42] hover:border-violet-400 text-[10px] font-semibold transition-colors shadow"
                      title="Retry loading gallery cover"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : (
                  <img
                    ref={coverImgRef}
                    key={`${currentThumb}_${coverRetryNonce}`}
                    src={currentThumb}
                    alt={gal.title}
                    loading="lazy"
                    decoding="async"
                    fetchPriority={isTopBatch ? 'high' : 'auto'}
                    onLoad={() => {
                      setHasCoverFailed(false);
                      onMarkLoaded();
                    }}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain transition-opacity duration-300 ease-out ${
                      isLoaded
                        ? isBlurred
                          ? 'opacity-100 blur-lg hover:blur-none'
                          : 'opacity-100 blur-0'
                        : 'opacity-0'
                    }`}
                    onError={(e) => {
                      if (coverRetryNonce > 0) {
                        setHasCoverFailed(true);
                        onMarkErrored();
                        return;
                      }
                      handleStrictThumbnailError(e, baseThumb, gal.coverHighRes, () => {
                        setHasCoverFailed(true);
                        onMarkErrored();
                      });
                    }}
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </>
          )}

          {/* Top Left: Index #, Source Website Badge & Model Info */}
          {effectiveShowBadges && (
            <div className="absolute top-2 left-2 z-20 flex flex-col gap-1 items-start">
              <div className="flex items-center gap-1">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums bg-black/85 text-zinc-200 border border-white/10 shadow-sm">
                  #{orderIndex}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold backdrop-blur-md border ${getSiteBadgeStyle(
                    gal.sourceSite
                  )}`}
                >
                  {gal.sourceSiteName}
                </span>
              </div>
              {gal.modelName && (
                <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-black/80 text-violet-300 backdrop-blur-md border border-violet-900/40">
                  {gal.modelName}
                </span>
              )}
            </div>
          )}

          {/* Top Right: Selection Checkbox */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect();
            }}
            className={`absolute top-2 right-2 z-20 p-1.5 rounded-lg backdrop-blur-md transition-all cursor-pointer border ${
              isSelected
                ? 'bg-[#7C3AED] border-violet-400 text-white shadow-md'
                : 'bg-black/60 border-white/15 text-zinc-400 hover:text-white hover:bg-black/80'
            }`}
            title={isSelected ? 'Deselect gallery' : 'Select gallery for bulk photo extraction'}
          >
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => {}}
              className="w-3.5 h-3.5 accent-violet-500 rounded cursor-pointer pointer-events-none block"
            />
          </div>

          {/* Left/Right Navigation Arrows */}
          {!isHidden && (
            <div className="absolute inset-y-0 inset-x-0 flex items-center justify-between px-1.5 opacity-85 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
              <button
                type="button"
                onClick={handlePrevPhoto}
                className="p-1.5 rounded-full bg-[#121521]/90 hover:bg-[#7C3AED] border border-white/15 text-white pointer-events-auto shadow-md transition-all hover:scale-105 active:scale-95"
                title="Previous photo from this gallery"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextPhoto}
                className="p-1.5 rounded-full bg-[#121521]/90 hover:bg-[#7C3AED] border border-white/15 text-white pointer-events-auto shadow-md transition-all hover:scale-105 active:scale-95"
                title="Next photo from this gallery"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Bottom overlay: Photo Index Counter & Total Count */}
          <div className="absolute bottom-1.5 left-1.5 z-20 flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums bg-black/85 backdrop-blur-md text-zinc-200 border border-white/10 shadow-sm">
              {isFetchingPreviews
                ? 'Loading...'
                : validPreviews.length > 1
                ? `${activePhotoIdx + 1} / ${validPreviews.length}`
                : `~${gal.estimatedPicsCount || 16} photos`}
            </span>
          </div>

          {/* Hover Action: Preview Full Gallery */}
          <div className="absolute bottom-1.5 right-1.5 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect();
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#7C3AED] hover:bg-violet-500 text-white text-[10px] font-semibold shadow-md transition-all"
              title="Inspect and choose individual photos"
            >
              <Eye className="w-3 h-3" />
              <span>Show All</span>
            </button>
          </div>
        </div>

        {/* Compact Card Footer: Single-Line Title & Direct Action Buttons */}
        {effectiveShowFooter && (
          <div className="px-2 py-1.5 bg-[#121521] flex flex-col justify-between border-t border-[#262C42] gap-1">
            <h3
              className="text-[11px] font-semibold text-zinc-200 line-clamp-1 group-hover:text-violet-300 transition-colors"
              title={gal.title}
            >
              {gal.title}
            </h3>

            <div className="flex items-center justify-between text-[10px] text-zinc-400">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect();
                }}
                className="inline-flex items-center gap-1 text-violet-400 hover:text-violet-300 hover:underline font-medium"
              >
                <FolderOpen className="w-3 h-3" />
                <span>Pick Photos</span>
              </button>

              <a
                href={gal.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-zinc-500 hover:text-zinc-300"
                title="Open on provider site"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    );
  }
);

export const GalleryExplorer: React.FC<GalleryExplorerProps> = ({
  galleries,
  query,
  selectedGalleryUrls,
  selectedSites = ['pornpics', 'babesource', 'erome', 'sexhd'],
  onSitesChange,
  sourceFilter: externalSourceFilter,
  onSourceFilterChange,
  sitePriority = 'balanced',
  onSitePriorityChange,
  onToggleGallerySelect,
  onSelectAllGalleries,
  onSelectTopNGalleries,
  onInspectGallery,
  onLoadSelectedGalleriesPhotos,
  isLoadingPhotos,
  nsfwMode,
  fitMode = 'smart',
  gridSettings = DEFAULT_GRID_SETTINGS,
  onChangeColumns,
  onOpenGridSettings,
  galleryLoadMode = 'replace',
  onGalleryLoadModeChange,
  onReset,
  loadingSettings = DEFAULT_IMAGE_LOADING_SETTINGS,
  onOpenLoadingSettings,
  hasLoadedPics,
  loadedPicsCount = 0,
  onViewLoadedImages,
  onSearchGalleries,
  pageSize: externalPageSize,
  onPageSizeChange: externalOnPageSizeChange,
  hasMoreGalleries = true,
  isLoadingMoreGalleries = false,
  loadMoreBatchSize = 100,
  onChangeLoadMoreBatchSize,
  onLoadMoreGalleries,
  onContextMenuGallery,
}) => {
  const normalizedQueryKey = useMemo(() => normalizeGalleryQueryKey(query), [query]);

  // Initialize state from the saved search session snapshot for the active query
  const initialSessionSnapshot = useMemo(
    () => getGallerySessionSnapshot(query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [filterText, setFilterText] = useState<string>(() => initialSessionSnapshot.filterText || '');
  const [internalSiteFilter, setInternalSiteFilter] = useState<'all' | SourceSite>('all');
  const [picsPerGallery, setPicsPerGallery] = useState<number>(999);
  const [picsPerGalleryDraft, setPicsPerGalleryDraft] = useState<string>('999');
  const [topNGalleriesDraft, setTopNGalleriesDraft] = useState<string>('25');
  const [sortBy, setSortBy] = useState<GallerySortType>(
    () => (initialSessionSnapshot.sortBy as GallerySortType) || 'priority'
  );
  const [folderGroupMode, setFolderGroupMode] = useState<GalleryFolderGroupMode>(
    () => initialSessionSnapshot.folderGroupMode || 'provider'
  );
  const [collapsedFolderIds, setCollapsedFolderIds] = useState<Record<string, boolean>>(
    () => initialSessionSnapshot.collapsedFolderIds || {}
  );
  const [expandedPanels, setExpandedPanels] = useState<GalleryExpandedPanelsState>(
    () =>
      initialSessionSnapshot.expandedPanels || {
        toolbarFilters: true,
        categoryDirectory: true,
        bulkSelectionBar: true,
      }
  );
  const [currentPage, setCurrentPage] = useState<number>(() => {
    if (
      Number.isFinite(initialSessionSnapshot.currentPage) &&
      initialSessionSnapshot.currentPage >= 1
    ) {
      return Math.floor(initialSessionSnapshot.currentPage);
    }
    try {
      const saved = Number(
        sessionStorage.getItem('pornpics_gallery_current_page') ||
          localStorage.getItem('pornpics_gallery_current_page')
      );
      if (Number.isFinite(saved) && saved >= 1) {
        return Math.floor(saved);
      }
    } catch {}
    return 1;
  });
  const [internalPageSize, setInternalPageSize] = useState<PageSizeOption>(100);
  const explorerContainerRef = useRef<HTMLDivElement | null>(null);
  const prevQueryKeyRef = useRef<string>(normalizedQueryKey);
  const prevPageRef = useRef<number>(currentPage);
  const isRestoringSessionRef = useRef<boolean>(false);

  // Restore saved expanded/collapsed folders & category state when switching between search sessions
  useEffect(() => {
    if (prevQueryKeyRef.current !== normalizedQueryKey) {
      prevQueryKeyRef.current = normalizedQueryKey;
      isRestoringSessionRef.current = true;
      const restored = getGallerySessionSnapshot(query);
      setCollapsedFolderIds(restored.collapsedFolderIds || {});
      setExpandedPanels(
        restored.expandedPanels || {
          toolbarFilters: true,
          categoryDirectory: true,
          bulkSelectionBar: true,
        }
      );
      setFolderGroupMode(restored.folderGroupMode || 'provider');
      setFilterText(restored.filterText || '');
      setSortBy((restored.sortBy as GallerySortType) || 'priority');
      setCurrentPage(Math.max(1, restored.currentPage || 1));
      setTimeout(() => {
        isRestoringSessionRef.current = false;
      }, 0);
    }
  }, [normalizedQueryKey, query]);

  // Persist current session snapshot whenever folder/category expanded state, grouping, filter, sort, or page changes
  useEffect(() => {
    saveGallerySessionSnapshot(query, {
      collapsedFolderIds,
      expandedPanels,
      folderGroupMode,
      filterText,
      sortBy,
      currentPage,
    });
  }, [
    query,
    collapsedFolderIds,
    expandedPanels,
    folderGroupMode,
    filterText,
    sortBy,
    currentPage,
  ]);

  const handleToggleFolderCollapsed = useCallback((folderId: string) => {
    setCollapsedFolderIds((prev) => {
      const next = { ...prev };
      if (next[folderId]) {
        delete next[folderId];
      } else {
        next[folderId] = true;
      }
      return next;
    });
  }, []);

  const handleTogglePanelExpanded = useCallback((panelKey: keyof GalleryExpandedPanelsState) => {
    setExpandedPanels((prev) => ({
      ...prev,
      [panelKey]: !prev[panelKey],
    }));
  }, []);

  const scrollMainViewportToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const mainEl = explorerContainerRef.current?.closest('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior });
    }
    window.scrollTo({ top: 0, behavior });
  }, []);

  const siteFilter: 'all' | SourceSite =
    externalSourceFilter && externalSourceFilter !== 'imported'
      ? (externalSourceFilter as 'all' | SourceSite)
      : internalSiteFilter;

  const handleSiteFilterSelect = (nextFilter: 'all' | SourceSite) => {
    setInternalSiteFilter(nextFilter);
    if (onSourceFilterChange) {
      onSourceFilterChange(nextFilter);
    }
    if (nextFilter !== 'all' && onSitesChange && !selectedSites.includes(nextFilter)) {
      onSitesChange([...selectedSites, nextFilter]);
    }
  };

  const handleToggleSiteActive = (site: SourceSite, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onSitesChange) return;
    if (selectedSites.includes(site)) {
      if (selectedSites.length <= 1) return;
      const next = selectedSites.filter((s) => s !== site);
      onSitesChange(next);
      if (siteFilter === site) {
        handleSiteFilterSelect('all');
      }
    } else {
      onSitesChange([...selectedSites, site]);
    }
  };

  const activePageSize = externalPageSize ?? internalPageSize;

  // Persist currentPage and auto-scroll main viewport to top only when currentPage genuinely changes
  useEffect(() => {
    try {
      localStorage.setItem('pornpics_gallery_current_page', String(currentPage));
      sessionStorage.setItem('pornpics_gallery_current_page', String(currentPage));
    } catch {}
    if (prevPageRef.current !== currentPage) {
      prevPageRef.current = currentPage;
      scrollMainViewportToTop('smooth');
    }
  }, [currentPage, scrollMainViewportToTop]);

  // View layout state: 'grid-6' (standard grid), 'grid-9' (compact grid), or 'list'
  const [viewLayout, setViewLayout] = useState<GalleryViewLayout>(() => {
    try {
      const saved = localStorage.getItem('pornpics_gallery_layout');
      if (saved === 'grid-6' || saved === 'grid-9' || saved === 'list') {
        return saved as GalleryViewLayout;
      }
    } catch {}
    return 'grid-6';
  });

  const handleViewLayoutChange = (layout: GalleryViewLayout) => {
    setViewLayout(layout);
    try {
      localStorage.setItem('pornpics_gallery_layout', layout);
    } catch {}
  };

  const siteGalleryCounts = useMemo(() => {
    const counts: Record<SourceSite, number> = {
      pornpics: 0,
      babesource: 0,
      erome: 0,
      sexhd: 0,
      imported: 0,
    };
    galleries.forEach((g) => {
      const s = (g.sourceSite || 'pornpics') as SourceSite;
      if (counts[s] !== undefined) counts[s]++;
    });
    return counts;
  }, [galleries]);

  // Filter and sort galleries with priority and active selectedSites support
  const filteredGalleries = useMemo(() => {
    const list = galleries.filter((gal) => {
      const galSite = (gal.sourceSite || 'pornpics') as SourceSite;
      if (!selectedSites.includes(galSite)) return false;
      if (siteFilter !== 'all' && galSite !== siteFilter) return false;
      if (filterText.trim()) {
        const text = filterText.toLowerCase();
        return (
          gal.title.toLowerCase().includes(text) ||
          gal.sourceSiteName.toLowerCase().includes(text) ||
          (gal.modelName && gal.modelName.toLowerCase().includes(text))
        );
      }
      return true;
    });

    if (sortBy === 'priority' && sitePriority !== 'balanced') {
      return [...list].sort((a, b) => {
        const aMatch = a.sourceSite === sitePriority ? 1 : 0;
        const bMatch = b.sourceSite === sitePriority ? 1 : 0;
        return bMatch - aMatch;
      });
    }

    if (sortBy === 'default' || sortBy === 'priority') return list;

    return [...list].sort((a, b) => {
      if (sortBy === 'pics-desc') {
        return (b.estimatedPicsCount || 16) - (a.estimatedPicsCount || 16);
      }
      if (sortBy === 'pics-asc') {
        return (a.estimatedPicsCount || 16) - (b.estimatedPicsCount || 16);
      }
      if (sortBy === 'title-asc') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'title-desc') {
        return b.title.localeCompare(a.title);
      }
      if (sortBy === 'site') {
        return a.sourceSiteName.localeCompare(b.sourceSiteName);
      }
      return 0;
    });
  }, [galleries, selectedSites, siteFilter, filterText, sortBy, sitePriority]);

  const totalItems = filteredGalleries.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / activePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startOffset = (safePage - 1) * activePageSize;
  const endOffset = Math.min(startOffset + activePageSize, totalItems);

  const paginatedGalleries = useMemo(
    () => filteredGalleries.slice(startOffset, endOffset),
    [filteredGalleries, startOffset, endOffset]
  );

  // Organize current page galleries into collapsible Provider or Category Folders
  const folderGroups = useMemo<GalleryFolderGroup[]>(() => {
    if (folderGroupMode === 'none') {
      return [
        {
          folderId: 'all-flat',
          title: 'All Discovered Galleries',
          subtitle: `${paginatedGalleries.length} albums on page ${safePage}`,
          badgeColorClass: 'bg-violet-950/90 text-violet-300 border-violet-800/50',
          items: paginatedGalleries.map((gal, idx) => ({
            gal,
            flatIdx: idx,
            globalOrderIndex: startOffset + idx + 1,
          })),
        },
      ];
    }

    if (folderGroupMode === 'provider') {
      const providerMeta: Record<
        SourceSite,
        { title: string; subtitle: string; badgeColorClass: string }
      > = {
        pornpics: {
          title: 'PornPics Galleries Folder',
          subtitle: 'High-Res Studio & Model Sets',
          badgeColorClass: 'bg-rose-950/90 text-rose-300 border-rose-800/60',
        },
        babesource: {
          title: 'BabeSource Galleries Folder',
          subtitle: 'Curated Glamour & Babes Sets',
          badgeColorClass: 'bg-purple-950/90 text-purple-300 border-purple-800/60',
        },
        erome: {
          title: 'EroMe Galleries Folder',
          subtitle: 'Creator & Amateur Photo Albums',
          badgeColorClass: 'bg-emerald-950/90 text-emerald-300 border-emerald-800/60',
        },
        sexhd: {
          title: 'SexHD Galleries Folder',
          subtitle: 'Ultra-HD Hardcore & Studio Sets',
          badgeColorClass: 'bg-amber-950/90 text-amber-300 border-amber-800/60',
        },
        imported: {
          title: 'Imported CDN Galleries',
          subtitle: 'Custom Direct Sets',
          badgeColorClass: 'bg-cyan-950/90 text-cyan-300 border-cyan-800/60',
        },
      };

      const buckets = new Map<string, GalleryFolderGroup>();
      paginatedGalleries.forEach((gal, idx) => {
        const site = (gal.sourceSite || 'pornpics') as SourceSite;
        const folderId = `provider:${site}`;
        const meta = providerMeta[site] || providerMeta.pornpics;
        if (!buckets.has(folderId)) {
          buckets.set(folderId, {
            folderId,
            title: meta.title,
            subtitle: meta.subtitle,
            badgeColorClass: meta.badgeColorClass,
            items: [],
          });
        }
        buckets.get(folderId)!.items.push({
          gal,
          flatIdx: idx,
          globalOrderIndex: startOffset + idx + 1,
        });
      });

      return Array.from(buckets.values());
    }

    // folderGroupMode === 'category'
    const buckets = new Map<string, GalleryFolderGroup>();
    paginatedGalleries.forEach((gal, idx) => {
      const catMeta = classifyGalleryCategoryFolder(gal);
      if (!buckets.has(catMeta.folderId)) {
        buckets.set(catMeta.folderId, {
          folderId: catMeta.folderId,
          title: catMeta.title,
          subtitle: catMeta.subtitle,
          badgeColorClass: catMeta.badgeColorClass,
          items: [],
        });
      }
      buckets.get(catMeta.folderId)!.items.push({
        gal,
        flatIdx: idx,
        globalOrderIndex: startOffset + idx + 1,
      });
    });

    return Array.from(buckets.values()).sort((a, b) => b.items.length - a.items.length);
  }, [folderGroupMode, paginatedGalleries, safePage, startOffset]);

  const handleExpandAllFolders = useCallback(() => {
    setCollapsedFolderIds({});
  }, []);

  const handleCollapseAllFolders = useCallback(() => {
    const next: Record<string, boolean> = {};
    folderGroups.forEach((g) => {
      next[g.folderId] = true;
    });
    setCollapsedFolderIds(next);
  }, [folderGroups]);

  const handleToggleSelectFolderGroup = useCallback(
    (group: GalleryFolderGroup, e: React.MouseEvent) => {
      e.stopPropagation();
      const allGroupSelected =
        group.items.length > 0 &&
        group.items.every(({ gal }) => selectedGalleryUrls.has(gal.url));

      group.items.forEach(({ gal }) => {
        const currentlySelected = selectedGalleryUrls.has(gal.url);
        if (allGroupSelected && currentlySelected) {
          onToggleGallerySelect(gal.url);
        } else if (!allGroupSelected && !currentlySelected) {
          onToggleGallerySelect(gal.url);
        }
      });
    },
    [selectedGalleryUrls, onToggleGallerySelect]
  );

  const pageSelectedCount = useMemo(
    () => paginatedGalleries.filter((g) => selectedGalleryUrls.has(g.url)).length,
    [paginatedGalleries, selectedGalleryUrls]
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setCurrentPage(Math.min(Math.max(1, nextPage), totalPages));
    },
    [totalPages]
  );

  const handlePageSizeChange = useCallback(
    (nextSize: PageSizeOption) => {
      if (externalOnPageSizeChange) {
        externalOnPageSizeChange(nextSize);
      } else {
        setInternalPageSize(nextSize);
      }
      setCurrentPage(1);
    },
    [externalOnPageSizeChange]
  );

  const handleToggleSelectPage = useCallback(() => {
    paginatedGalleries.forEach((gal) => {
      const isSelected = selectedGalleryUrls.has(gal.url);
      const allPageSelected = pageSelectedCount === paginatedGalleries.length;
      if (allPageSelected && isSelected) {
        onToggleGallerySelect(gal.url);
      } else if (!allPageSelected && !isSelected) {
        onToggleGallerySelect(gal.url);
      }
    });
  }, [paginatedGalleries, selectedGalleryUrls, pageSelectedCount, onToggleGallerySelect]);

  const isAllSelected =
    filteredGalleries.length > 0 &&
    filteredGalleries.every((g) => selectedGalleryUrls.has(g.url));

  const selectedCount = selectedGalleryUrls.size;

  // Row-aligned batch size (10-20 galleries per sequential batch)
  const autoGalleryBatchSize =
    viewLayout === 'grid-9' ? 18 : viewLayout === 'grid-6' ? 12 : 15;
  const galleryRowBatchSize =
    loadingSettings.batchSize === 'auto'
      ? autoGalleryBatchSize
      : loadingSettings.batchSize;

  const getGalleryKey = useCallback(
    (gal: GalleryItem, idx: number) => `${gal.id || gal.url}_${idx}`,
    []
  );

  const {
    isUnlocked,
    isLoaded,
    isTopBatch,
    markLoaded,
    markErrored,
    promoteIndex,
    loadedCount,
    totalCount,
    activeBatchNumber,
    totalBatches,
    isAllLoaded,
  } = useOrderedImageBatchLoader({
    items: paginatedGalleries,
    batchSize: galleryRowBatchSize,
    orderMode: loadingSettings.orderMode,
    failsafeTimeoutMs: loadingSettings.batchTimeoutMs,
    getItemKey: getGalleryKey,
  });

  // Estimated total pictures yield across all selected galleries
  const estimatedTotalYield = useMemo(() => {
    let total = 0;
    galleries.forEach((gal) => {
      if (selectedGalleryUrls.has(gal.url)) {
        const count = gal.estimatedPicsCount || 16;
        total += Math.min(count, picsPerGallery);
      }
    });
    return total;
  }, [galleries, selectedGalleryUrls, picsPerGallery]);

  const commitPicsPerGalleryDraft = (raw: string) => {
    const parsed = parseInt(raw.trim(), 10);
    if (isNaN(parsed) || parsed < 1) {
      setPicsPerGalleryDraft(String(picsPerGallery));
      return;
    }
    const clamped = Math.min(999, Math.max(1, parsed));
    setPicsPerGallery(clamped);
    setPicsPerGalleryDraft(String(clamped));
  };

  const collapsedFoldersCount = useMemo(
    () => folderGroups.filter((g) => Boolean(collapsedFolderIds[g.folderId])).length,
    [folderGroups, collapsedFolderIds]
  );

  const renderGalleryGridOrList = (
    items: { gal: GalleryItem; flatIdx: number; globalOrderIndex: number }[]
  ) => {
    if (viewLayout === 'list') {
      return (
        <div className="space-y-1.5">
          {items.map(({ gal, flatIdx, globalOrderIndex }) => {
            const isSelected = selectedGalleryUrls.has(gal.url);
            const isBlurred = nsfwMode === 'blurred';
            const isHidden = nsfwMode === 'hidden';
            const previews = gal.previewThumbnails || [gal.coverThumbnail || gal.coverHighRes];
            const unlocked = isUnlocked(flatIdx);
            const loaded = isLoaded(flatIdx);
            const topPriority = isTopBatch(flatIdx);

            return (
              <div
                key={gal.id || gal.url}
                onClick={() => onToggleGallerySelect(gal.url)}
                onContextMenu={(e) => {
                  if (onContextMenuGallery) {
                    e.preventDefault();
                    onContextMenuGallery(e, gal);
                  }
                }}
                className={`group flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-violet-950/25 border-violet-500 ring-1 ring-violet-500/40'
                    : 'bg-[#121521] border-[#262C42] hover:border-violet-500/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleGallerySelect(gal.url);
                    }}
                    className={`p-1.5 rounded-lg border transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#7C3AED] border-violet-400 text-white shadow-sm'
                        : 'bg-[#0A0C12] border-[#262C42] text-zinc-400 hover:text-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 accent-violet-500 rounded cursor-pointer pointer-events-none block"
                    />
                  </div>

                  <span className="text-xs font-mono text-zinc-500 tabular-nums w-8 text-right hidden sm:inline-block">
                    #{globalOrderIndex}
                  </span>

                  <div className="relative w-14 aspect-[3/4] bg-[#161822] rounded-lg overflow-hidden shrink-0 border border-[#262C42] flex items-center justify-center">
                    {isHidden ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center text-zinc-600 bg-[#0A0C12]">
                        <Lock className="w-3.5 h-3.5 mb-0.5" />
                        <span className="text-[8px]">Hidden</span>
                      </div>
                    ) : (
                      <>
                        <IndexedShimmerSkeleton
                          indexNumber={globalOrderIndex}
                          isUnlocked={unlocked}
                          isLoaded={loaded}
                          tiny
                          showIndexNumber={loadingSettings.showShimmerNumbers !== false}
                          blurDataUri={
                            loadingSettings.enableBlurUpPlaceholder !== false
                              ? getGalleryBlurUpDataUri(gal, globalOrderIndex)
                              : undefined
                          }
                          onPromote={() => promoteIndex(flatIdx)}
                        />
                        {unlocked && (
                          <img
                            src={resolveStrictThumbnailUrl(
                              gal.coverThumbnail,
                              gal.coverHighRes,
                              loadingSettings.thumbQuality
                            )}
                            alt={gal.title}
                            loading="lazy"
                            decoding="async"
                            fetchPriority={topPriority ? 'high' : 'auto'}
                            onLoad={() => markLoaded(flatIdx)}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-contain transition-opacity duration-300 ease-out ${
                              loaded
                                ? isBlurred
                                  ? 'opacity-100 blur-md hover:blur-none'
                                  : 'opacity-100 blur-0'
                                : 'opacity-0'
                            }`}
                            onError={(e) =>
                              handleStrictThumbnailError(
                                e,
                                resolveStrictThumbnailUrl(
                                  gal.coverThumbnail,
                                  gal.coverHighRes,
                                  loadingSettings.thumbQuality
                                ),
                                gal.coverHighRes,
                                () => markErrored(flatIdx)
                              )
                            }
                          />
                        )}
                      </>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-semibold text-zinc-200 group-hover:text-violet-300 transition-colors truncate">
                        {gal.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-zinc-400">
                      {gal.modelName && (
                        <span className="text-violet-400 font-medium">Model: {gal.modelName}</span>
                      )}
                      <span className="font-mono text-zinc-400">
                        ~{gal.estimatedPicsCount || 16} photos
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-500 truncate max-w-[200px] hidden md:inline">
                        {gal.url.replace(/^https?:\/\/(www\.)?/, '')}
                      </span>
                    </div>

                    {previews.length > 1 && !isHidden && unlocked && (
                      <div className="flex items-center gap-1 mt-1.5 overflow-x-auto">
                        {previews.slice(0, 5).map((thumb, pIdx) => {
                          const resolvedThumb = resolveStrictThumbnailUrl(
                            thumb,
                            gal.coverHighRes,
                            loadingSettings.thumbQuality
                          );
                          return (
                            <div
                              key={`${pIdx}_${resolvedThumb}`}
                              className="w-6 aspect-[3/4] rounded bg-[#0A0C12] border border-[#262C42] overflow-hidden shrink-0"
                            >
                              <img
                                src={resolvedThumb}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                                onError={(e) =>
                                  handleStrictThumbnailError(
                                    e,
                                    resolvedThumb,
                                    pIdx === 0 ? gal.coverHighRes : undefined
                                  )
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0 mt-2 sm:mt-0 justify-end">
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold border bg-[#0A0C12] border-[#262C42] text-zinc-300">
                    {gal.sourceSiteName}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectGallery(gal.url, gal.title);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#171B2B] hover:bg-[#7C3AED] text-violet-300 hover:text-white transition-colors border border-[#262C42]"
                    title="Preview album images before loading"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pick Photos</span>
                  </button>

                  <a
                    href={gal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-[#171B2B] transition-colors border border-transparent hover:border-[#262C42]"
                    title="Open on provider site"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    const colClass =
      gridSettings.columns !== 'auto' && GAL_COL_CLASSES[gridSettings.columns]
        ? GAL_COL_CLASSES[gridSettings.columns]
        : viewLayout === 'grid-9'
        ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9'
        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6';

    return (
      <div className={`grid ${colClass} ${GAL_GAP_CLASSES[gridSettings.gap] || 'gap-1'}`}>
        {items.map(({ gal, flatIdx, globalOrderIndex }) => (
          <GalleryCard
            key={gal.id || gal.url}
            gal={gal}
            orderIndex={globalOrderIndex}
            isUnlocked={isUnlocked(flatIdx)}
            isLoaded={isLoaded(flatIdx)}
            isTopBatch={isTopBatch(flatIdx)}
            thumbQuality={loadingSettings.thumbQuality}
            showShimmerNumbers={loadingSettings.showShimmerNumbers !== false}
            enableBlurUpPlaceholder={loadingSettings.enableBlurUpPlaceholder !== false}
            onMarkLoaded={() => markLoaded(flatIdx)}
            onMarkErrored={() => markErrored(flatIdx)}
            onPromote={() => promoteIndex(flatIdx)}
            isSelected={selectedGalleryUrls.has(gal.url)}
            nsfwMode={nsfwMode}
            viewLayout={viewLayout}
            gridSettings={gridSettings}
            onToggleSelect={() => onToggleGallerySelect(gal.url)}
            onInspect={() => onInspectGallery(gal.url, gal.title)}
            onContextMenu={(e) => {
              if (onContextMenuGallery) {
                e.preventDefault();
                onContextMenuGallery(e, gal);
              }
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <div ref={explorerContainerRef} className="w-full space-y-2">
      {/* Compact Top Controls: Filter, Search, Site Switcher, Folder Grouping, Sorting, Columns, Layout & Reset */}
      <div className="p-2.5 sm:p-3 rounded-xl bg-[#121521]/95 border border-[#262C42] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <FolderOpen className="w-4 h-4 text-violet-400" />
            <span className="font-semibold text-white text-sm">Gallery Explorer</span>
            <span className="text-zinc-600">·</span>
            <span className="font-mono text-zinc-300 tabular-nums">
              {filteredGalleries.length} / {galleries.length} albums
            </span>
            <span className="text-zinc-600">·</span>
            {/* Folder Grouping Mode Switcher (Persisted per search session) */}
            <div className="inline-flex items-center gap-1 bg-[#0A0C12] p-0.5 rounded-lg border border-[#262C42] text-[11px]">
              <FolderTree className="w-3.5 h-3.5 text-violet-400 ml-1.5 mr-0.5" />
              {(
                [
                  { id: 'provider' as GalleryFolderGroupMode, label: 'Provider Folders' },
                  { id: 'category' as GalleryFolderGroupMode, label: 'Category / Model Folders' },
                  { id: 'none' as GalleryFolderGroupMode, label: 'Flat Grid' },
                ] as const
              ).map((modeOpt) => (
                <button
                  key={modeOpt.id}
                  type="button"
                  onClick={() => setFolderGroupMode(modeOpt.id)}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors whitespace-nowrap ${
                    folderGroupMode === modeOpt.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title={`Group galleries by ${modeOpt.label} (saved for "${query || 'default'}" session)`}
                >
                  {modeOpt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Collapsible Panel Toggles for Session Persistence */}
            <button
              type="button"
              onClick={() => handleTogglePanelExpanded('categoryDirectory')}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                expandedPanels.categoryDirectory
                  ? 'bg-[#171B2B] border-violet-500/50 text-violet-200'
                  : 'bg-[#0A0C12] border-[#262C42] text-zinc-400 hover:text-white'
              }`}
              title="Toggle Folders & Categories Directory drawer (state saved for this search session)"
            >
              <Folder className="w-3 h-3 text-violet-400" />
              <span>Folders ({folderGroups.length})</span>
              {expandedPanels.categoryDirectory ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTogglePanelExpanded('toolbarFilters')}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                expandedPanels.toolbarFilters
                  ? 'bg-[#171B2B] border-[#262C42] text-zinc-200'
                  : 'bg-[#0A0C12] border-[#262C42] text-zinc-400 hover:text-white'
              }`}
              title="Toggle Filter & Sort Controls drawer (state saved for this search session)"
            >
              <span>Filters</span>
              {expandedPanels.toolbarFilters ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            {/* Inline Load Mode Indicator */}
            {onGalleryLoadModeChange && (
              <div className="inline-flex items-center bg-[#0A0C12] p-0.5 rounded-lg border border-[#262C42] text-[11px]">
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('replace')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors whitespace-nowrap ${
                    galleryLoadMode === 'replace'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Show only photos from selected galleries (replaces current Photo Grid)"
                >
                  Replace Grid
                </button>
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('append')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors whitespace-nowrap ${
                    galleryLoadMode === 'append'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Append selected gallery photos to existing Photo Grid"
                >
                  Append
                </button>
              </div>
            )}

            {/* Quick Navigation to already Loaded Images */}
            {hasLoadedPics && onViewLoadedImages && (
              <button
                type="button"
                onClick={onViewLoadedImages}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#171B2B] hover:bg-[#1E2336] text-xs font-semibold text-white border border-[#262C42] transition-colors whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-violet-400" />
                <span>Loaded Photos ({loadedPicsCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Folders & Categories Directory Bar (Saves & restores expanded/collapsed folder states per search session) */}
        {expandedPanels.categoryDirectory && folderGroups.length > 0 && (
          <div className="pt-2 border-t border-[#262C42]/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mr-1">
                Session Folders:
              </span>
              {folderGroups.map((group) => {
                const isCollapsed = Boolean(collapsedFolderIds[group.folderId]);
                const groupSelectedCount = group.items.filter(({ gal }) =>
                  selectedGalleryUrls.has(gal.url)
                ).length;

                return (
                  <button
                    key={group.folderId}
                    type="button"
                    onClick={() => handleToggleFolderCollapsed(group.folderId)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                      isCollapsed
                        ? 'bg-[#0A0C12] border-[#262C42] text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
                        : 'bg-[#171B2B] border-violet-500/40 text-zinc-100 hover:border-violet-400'
                    }`}
                    title={
                      isCollapsed
                        ? `Click to expand "${group.title}" (${group.items.length} albums)`
                        : `Click to collapse "${group.title}" (${group.items.length} albums)`
                    }
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3 h-3 text-zinc-500" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-violet-400" />
                    )}
                    {isCollapsed ? (
                      <Folder className="w-3 h-3 text-zinc-500" />
                    ) : (
                      <FolderOpen className="w-3 h-3 text-violet-400" />
                    )}
                    <span className="truncate max-w-[160px]">{group.title.replace(/ Galleries Folder$/, '')}</span>
                    <span className="px-1.5 py-0.2 rounded bg-black/50 text-[10px] font-mono tabular-nums text-zinc-300">
                      {groupSelectedCount > 0
                        ? `${groupSelectedCount}/${group.items.length}`
                        : group.items.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {folderGroupMode !== 'none' && folderGroups.length > 1 && (
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={handleExpandAllFolders}
                  disabled={collapsedFoldersCount === 0}
                  className="px-2 py-0.5 rounded bg-[#0A0C12] hover:bg-[#171B2B] border border-[#262C42] text-zinc-300 disabled:opacity-40 transition-colors"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAllFolders}
                  disabled={collapsedFoldersCount === folderGroups.length}
                  className="px-2 py-0.5 rounded bg-[#0A0C12] hover:bg-[#171B2B] border border-[#262C42] text-zinc-300 disabled:opacity-40 transition-colors"
                >
                  Collapse All
                </button>
              </div>
            )}
          </div>
        )}

        {/* Filter and Selection Row (Collapsible per session) */}
        {expandedPanels.toolbarFilters && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#262C42]/80">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
                {/* Search within discovered galleries */}
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => {
                      setFilterText(e.target.value);
                      if (!isRestoringSessionRef.current) {
                        setCurrentPage(1);
                      }
                    }}
                    placeholder="Filter galleries by model, title..."
                    className="w-full pl-9 pr-7 py-1.5 rounded-xl bg-[#0A0C12] border border-[#262C42] text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  {filterText && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterText('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Provider Filter Tabs (Synced with selectedSites & sourceFilter) */}
                <div className="flex items-center bg-[#0A0C12] p-0.5 rounded-xl border border-[#262C42] text-xs flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSiteFilterSelect('all')}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      siteFilter === 'all'
                        ? 'bg-[#7C3AED] text-white shadow-sm'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    All ({filteredGalleries.length})
                  </button>
                  {(
                    [
                      {
                        id: 'pornpics' as SourceSite,
                        label: 'PornPics',
                        activeClass: 'bg-rose-600 text-white shadow-sm',
                      },
                      {
                        id: 'babesource' as SourceSite,
                        label: 'BabeSource',
                        activeClass: 'bg-purple-600 text-white shadow-sm',
                      },
                      {
                        id: 'erome' as SourceSite,
                        label: 'EroMe',
                        activeClass: 'bg-emerald-600 text-white shadow-sm',
                      },
                      {
                        id: 'sexhd' as SourceSite,
                        label: 'SexHD',
                        activeClass: 'bg-amber-600 text-white shadow-sm',
                      },
                    ] as const
                  ).map((s) => {
                    const isFocused = siteFilter === s.id;
                    const isSiteEnabled = selectedSites.includes(s.id);
                    const count = siteGalleryCounts[s.id] || 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSiteFilterSelect(isFocused ? 'all' : s.id)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
                          isFocused
                            ? s.activeClass
                            : isSiteEnabled
                            ? 'text-zinc-300 hover:text-white'
                            : 'text-zinc-600 line-through hover:text-zinc-400'
                        }`}
                      >
                        {onSitesChange && (
                          <span
                            onClick={(e) => handleToggleSiteActive(s.id, e)}
                            className={`w-3 h-3 rounded-sm border flex items-center justify-center text-[8px] ${
                              isSiteEnabled
                                ? 'bg-[#7C3AED] border-violet-400 text-white'
                                : 'bg-[#171B2B] border-[#262C42] text-transparent'
                            }`}
                            title={`Toggle ${s.label} on/off in active grid & next search`}
                          >
                            ✓
                          </span>
                        )}
                        <span>
                          {s.label} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Side: Priority, Sorting, Gallery Columns, Layout Toggles, Grid Settings & Reset */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Site Priority Selector */}
                {onSitePriorityChange && (
                  <div className="flex items-center gap-1 bg-[#0A0C12] border border-[#262C42] rounded-xl px-2 py-1 text-xs">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-zinc-500 text-[11px]">Priority:</span>
                    <select
                      value={sitePriority}
                      onChange={(e) => onSitePriorityChange(e.target.value as SitePriority)}
                      className="bg-transparent text-xs text-amber-300 font-semibold focus:outline-none cursor-pointer"
                      title="Choose which provider gets prioritized first in gallery search results"
                    >
                      <option value="balanced" className="bg-[#121521] text-white">
                        Equal Balance
                      </option>
                      <option value="pornpics" className="bg-[#121521] text-white">
                        PornPics First
                      </option>
                      <option value="babesource" className="bg-[#121521] text-white">
                        BabeSource First
                      </option>
                      <option value="erome" className="bg-[#121521] text-white">
                        EroMe First
                      </option>
                      <option value="sexhd" className="bg-[#121521] text-white">
                        SexHD First
                      </option>
                    </select>
                  </div>
                )}

                {/* Sort Dropdown */}
                <div className="flex items-center gap-1.5 bg-[#0A0C12] border border-[#262C42] rounded-xl px-2.5 py-1 text-xs">
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value as GallerySortType);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent text-xs text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="priority" className="bg-[#121521] text-white">
                      {sitePriority !== 'balanced'
                        ? `Site Priority (${sitePriority})`
                        : 'Relevance / Balanced'}
                    </option>
                    <option value="pics-desc" className="bg-[#121521] text-white">
                      Most Photos First
                    </option>
                    <option value="pics-asc" className="bg-[#121521] text-white">
                      Fewest Photos First
                    </option>
                    <option value="title-asc" className="bg-[#121521] text-white">
                      Title (A-Z)
                    </option>
                    <option value="site" className="bg-[#121521] text-white">
                      Group by Provider
                    </option>
                  </select>
                </div>

                {/* Inline Gallery Grid Columns Selector */}
                {onChangeColumns && (
                  <div className="flex items-center gap-1.5 bg-[#0A0C12] border border-[#262C42] rounded-xl px-2.5 py-1 text-xs">
                    <span className="text-zinc-500 text-[11px]">Cols:</span>
                    <select
                      value={String(gridSettings.columns)}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeColumns(val === 'auto' ? 'auto' : (Number(val) as GridColumnsOption));
                      }}
                      className="bg-transparent text-xs font-mono font-semibold text-violet-300 focus:outline-none cursor-pointer tabular-nums"
                      title="Set exact column count in Gallery Search Grid"
                    >
                      <option value="auto" className="bg-[#121521] text-white">
                        Auto
                      </option>
                      {[2, 3, 4, 5, 6, 8, 10, 12].map((col) => (
                        <option key={col} value={col} className="bg-[#121521] text-white">
                          {col} Cols
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Layout Mode Selector (Standard Grid, Compact High-Density Grid, List) */}
                <div className="flex items-center bg-[#0A0C12] border border-[#262C42] rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => handleViewLayoutChange('grid-6')}
                    className={`p-1.5 rounded-lg transition-all ${
                      viewLayout === 'grid-6' || viewLayout === 'carousel'
                        ? 'bg-[#7C3AED] text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Standard Gallery Grid (With Arrow Navigation)"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewLayoutChange('grid-9')}
                    className={`p-1.5 rounded-lg transition-all ${
                      viewLayout === 'grid-9'
                        ? 'bg-[#7C3AED] text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Compact High-Density Grid"
                  >
                    <Grid3X3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewLayoutChange('list')}
                    className={`p-1.5 rounded-lg transition-all ${
                      viewLayout === 'list'
                        ? 'bg-[#7C3AED] text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Detailed List Table"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                {onOpenGridSettings && (
                  <button
                    type="button"
                    onClick={onOpenGridSettings}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A0C12] border border-violet-600/50 hover:bg-violet-600/20 text-xs font-semibold text-violet-300 transition-colors whitespace-nowrap"
                    title="Configure Grid Columns, Aspect Ratio, Spacing & Clean Mode"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
                    <span>Grid Settings</span>
                  </button>
                )}

                {onReset && (
                  <button
                    type="button"
                    onClick={() => {
                      clearGallerySessionSnapshot(query);
                      setCollapsedFolderIds({});
                      setFolderGroupMode('provider');
                      setFilterText('');
                      setInternalSiteFilter('all');
                      setSortBy('priority');
                      setCurrentPage(1);
                      onReset();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A0C12] border border-[#262C42] hover:border-rose-600/60 hover:bg-rose-950/30 text-xs font-semibold text-zinc-300 hover:text-rose-200 transition-colors whitespace-nowrap"
                    title="Reset gallery search, saved folder states, active filters, and provider selections"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bulk Gallery Selection Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#262C42]/60 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {/* Select All Visible Galleries */}
                <button
                  type="button"
                  onClick={() => onSelectAllGalleries(!isAllSelected)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                    isAllSelected
                      ? 'bg-[#7C3AED] border-violet-500 text-white shadow-sm'
                      : 'bg-[#0A0C12] border-[#262C42] text-zinc-300 hover:text-white hover:border-zinc-600'
                  }`}
                >
                  {isAllSelected ? (
                    <>
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>Deselect All ({filteredGalleries.length})</span>
                    </>
                  ) : (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      <span>Select All Visible ({filteredGalleries.length})</span>
                    </>
                  )}
                </button>

                {/* Dedicated Clear Selection Button */}
                {selectedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectAllGalleries(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-700/60 text-rose-300 hover:text-white transition-all shadow-sm"
                    title="Clear all selected galleries"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear Selection ({selectedCount})</span>
                  </button>
                )}

                {/* Quick Top N selection + custom numeric input */}
                {onSelectTopNGalleries && filteredGalleries.length > 0 && (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-400 bg-[#0A0C12] px-2 py-1 rounded-xl border border-[#262C42]">
                    <span className="text-zinc-500">Pick:</span>
                    {[5, 10, 25, 50, 100].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          onSelectTopNGalleries(n);
                          setTopNGalleriesDraft(String(n));
                        }}
                        className="px-1.5 py-0.5 rounded hover:bg-[#171B2B] text-zinc-300 hover:text-white font-mono"
                      >
                        Top {n}
                      </button>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = parseInt(topNGalleriesDraft.trim(), 10);
                        if (!isNaN(parsed) && parsed >= 1) {
                          onSelectTopNGalleries(parsed);
                        }
                      }}
                      className="inline-flex items-center gap-1 ml-1"
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={topNGalleriesDraft}
                        onChange={(e) => setTopNGalleriesDraft(e.target.value.replace(/[^0-9]/g, ''))}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-14 h-5 px-1 rounded bg-[#171B2B] border border-[#262C42] text-center font-mono text-[11px] font-bold text-white tabular-nums focus:outline-none focus:border-violet-500"
                        title="Type custom number of top galleries to select"
                      />
                      <button
                        type="submit"
                        className="px-1.5 py-0.5 rounded bg-[#7C3AED] hover:bg-violet-500 text-white text-[10px] font-semibold"
                      >
                        Go
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Selected summary */}
              <div className="flex items-center gap-2 text-zinc-400">
                <span>
                  <strong className="text-white font-mono tabular-nums">{selectedCount}</strong> of{' '}
                  <span className="font-mono tabular-nums">{filteredGalleries.length}</span> visible
                  galleries chosen
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Gallery Cards View Container */}
      {filteredGalleries.length === 0 ? (
        <div className="p-12 text-center bg-[#121521]/60 border border-[#262C42] rounded-2xl space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-950/60 border border-violet-800/50 text-violet-400 mx-auto flex items-center justify-center shadow-lg">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base text-zinc-200 font-bold">
              {galleries.length === 0
                ? 'No galleries discovered yet'
                : 'No galleries match your active filter'}
            </p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              {galleries.length === 0
                ? 'Search for topics like blonde, bikini, or milf to discover full sets across PornPics, BabeSource, EroMe, and SexHD.'
                : 'Try clearing the text filter or enabling more providers above.'}
            </p>
          </div>

          {onSearchGalleries && (
            <div className="pt-2 space-y-2">
              <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                Discover Top Popular Categories:
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-xl mx-auto">
                {POPULAR_GALLERY_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSearchGalleries(tag)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-violet-300 hover:border-violet-700/60 transition-all shadow-sm active:scale-95"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <PaginationControlBar
            position="top"
            currentPage={safePage}
            totalPages={totalPages}
            pageSize={activePageSize}
            totalItems={totalItems}
            startIndex={totalItems > 0 ? startOffset + 1 : 0}
            endIndex={endOffset}
            itemLabel="galleries"
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            pageSelectedCount={pageSelectedCount}
            pageItemCount={paginatedGalleries.length}
            onToggleSelectPage={handleToggleSelectPage}
            hasMoreFromSites={hasMoreGalleries}
            isLoadingMore={isLoadingMoreGalleries}
            loadMoreBatchSize={loadMoreBatchSize}
            onChangeLoadMoreBatchSize={onChangeLoadMoreBatchSize}
            onLoadMoreFromSites={onLoadMoreGalleries}
          />

          <OrderedLoadingProgressBar
            loadedCount={loadedCount}
            totalCount={totalCount}
            activeBatchNumber={activeBatchNumber}
            totalBatches={totalBatches}
            batchSize={galleryRowBatchSize}
            isAllLoaded={isAllLoaded}
            thumbQuality={loadingSettings.thumbQuality}
            orderMode={loadingSettings.orderMode}
            onOpenSettings={onOpenLoadingSettings}
          />

          {/* Collapsible Folder Sections (Or Flat Grid when folderGroupMode === 'none') */}
          {folderGroupMode === 'none' ? (
            renderGalleryGridOrList(folderGroups[0]?.items || [])
          ) : (
            <div className="space-y-2.5">
              {folderGroups.map((group) => {
                const isCollapsed = Boolean(collapsedFolderIds[group.folderId]);
                const groupSelectedCount = group.items.filter(({ gal }) =>
                  selectedGalleryUrls.has(gal.url)
                ).length;
                const allGroupSelected =
                  group.items.length > 0 && groupSelectedCount === group.items.length;

                return (
                  <section
                    key={group.folderId}
                    className="rounded-xl bg-[#121521]/90 border border-[#262C42] overflow-hidden"
                  >
                    {/* Collapsible Folder Header */}
                    <div
                      onClick={() => handleToggleFolderCollapsed(group.folderId)}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#171B2B]/90 hover:bg-[#1C2135] cursor-pointer select-none transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="p-1 rounded-md bg-[#0A0C12] border border-[#262C42] text-violet-400">
                          {isCollapsed ? (
                            <ChevronRight className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                        {isCollapsed ? (
                          <Folder className="w-4 h-4 text-zinc-400 shrink-0" />
                        ) : (
                          <FolderOpen className="w-4 h-4 text-violet-400 shrink-0" />
                        )}
                        <span className="font-semibold text-xs sm:text-sm text-white truncate">
                          {group.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums border ${group.badgeColorClass}`}
                        >
                          {group.items.length} {group.items.length === 1 ? 'album' : 'albums'}
                        </span>
                        {groupSelectedCount > 0 && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-violet-600/30 border border-violet-500/50 text-violet-200 tabular-nums">
                            {groupSelectedCount} selected
                          </span>
                        )}
                        <span className="text-[11px] text-zinc-500 hidden md:inline truncate">
                          {group.subtitle}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleToggleSelectFolderGroup(group, e)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            allGroupSelected
                              ? 'bg-[#7C3AED] border-violet-400 text-white'
                              : 'bg-[#0A0C12] border-[#262C42] text-zinc-300 hover:text-white hover:border-violet-500/50'
                          }`}
                        >
                          {allGroupSelected
                            ? `Deselect Folder (${group.items.length})`
                            : `Select Folder (${group.items.length})`}
                        </button>
                        <span className="text-[11px] font-medium text-zinc-400">
                          {isCollapsed ? 'Collapsed' : 'Expanded'}
                        </span>
                      </div>
                    </div>

                    {/* Folder Body */}
                    {!isCollapsed && (
                      <div className="p-2 border-t border-[#262C42]">
                        {renderGalleryGridOrList(group.items)}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          <PaginationControlBar
            position="bottom"
            currentPage={safePage}
            totalPages={totalPages}
            pageSize={activePageSize}
            totalItems={totalItems}
            startIndex={totalItems > 0 ? startOffset + 1 : 0}
            endIndex={endOffset}
            itemLabel="galleries"
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            pageSelectedCount={pageSelectedCount}
            pageItemCount={paginatedGalleries.length}
            onToggleSelectPage={handleToggleSelectPage}
            hasMoreFromSites={hasMoreGalleries}
            isLoadingMore={isLoadingMoreGalleries}
            loadMoreBatchSize={loadMoreBatchSize}
            onChangeLoadMoreBatchSize={onChangeLoadMoreBatchSize}
            onLoadMoreFromSites={onLoadMoreGalleries}
          />
        </>
      )}

      {/* Sticky Floating Bottom Action Dock */}
      {selectedCount > 0 && (
        <div className="sticky bottom-4 z-40 max-w-4xl mx-auto p-3 sm:p-4 rounded-2xl bg-[#121521]/95 border border-violet-500/60 backdrop-blur-xl shadow-2xl shadow-black/80 flex flex-col lg:flex-row items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-violet-500 text-white flex items-center justify-center font-bold font-mono text-sm shadow-md shrink-0 tabular-nums">
              {selectedCount}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>{selectedCount} Galleries Selected</span>
                  <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                    (~{estimatedTotalYield} total photos)
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => onSelectAllGalleries(false)}
                  className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-rose-950/80 border border-[#262C42] hover:border-rose-700 text-[10px] text-zinc-300 hover:text-rose-200 transition-colors"
                  title="Clear gallery selection"
                >
                  Clear Selection
                </button>
              </div>
              <p className="text-[11px] text-zinc-400">
                {galleryLoadMode === 'append'
                  ? 'Append mode: selected gallery photos will be added onto your existing Photo Grid.'
                  : 'Replace mode: Photo Grid will show only photos from your selected galleries.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
            {/* Replace vs Append segmented toggle */}
            {onGalleryLoadModeChange && (
              <div className="inline-flex items-center bg-[#0A0C12] p-0.5 rounded-xl border border-[#262C42] text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('replace')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                    galleryLoadMode === 'replace'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Replace Photo Grid with only selected galleries"
                >
                  Replace Grid
                </button>
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('append')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                    galleryLoadMode === 'append'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Append selected galleries onto existing Photo Grid"
                >
                  Append
                </button>
              </div>
            )}

            {/* Editable Pics per gallery numeric input + All button */}
            <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#0A0C12] border border-[#262C42] text-xs">
              <span className="text-[11px] text-zinc-400 font-semibold whitespace-nowrap">
                Pics/Gal:
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={picsPerGalleryDraft}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setPicsPerGalleryDraft(raw);
                  const num = parseInt(raw, 10);
                  if (!isNaN(num) && num >= 1 && num <= 999) {
                    setPicsPerGallery(num);
                  }
                }}
                onBlur={() => commitPicsPerGalleryDraft(picsPerGalleryDraft)}
                onFocus={(e) => e.currentTarget.select()}
                className="w-12 h-6 px-1.5 rounded bg-[#171B2B] border border-[#262C42] text-center font-mono text-xs font-bold text-white tabular-nums focus:outline-none focus:border-violet-500"
                title="Enter photos per gallery (1–999)"
              />
              <button
                type="button"
                onClick={() => {
                  setPicsPerGallery(999);
                  setPicsPerGalleryDraft('999');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                  picsPerGallery >= 999
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#171B2B] text-zinc-300 hover:text-white'
                }`}
                title="Extract all photos from each selected gallery"
              >
                All
              </button>
            </div>

            {/* Load Button */}
            <button
              type="button"
              disabled={isLoadingPhotos}
              onClick={() => onLoadSelectedGalleriesPhotos(picsPerGallery)}
              className="flex-1 lg:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm text-white bg-gradient-to-r from-[#7C3AED] to-violet-500 hover:from-violet-600 hover:to-violet-400 shadow-lg shadow-violet-600/30 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {isLoadingPhotos ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Loading Photos...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>
                    {galleryLoadMode === 'append'
                      ? 'Append to Grid'
                      : 'Load Selected (Replace Grid)'}
                  </span>
                  <ArrowRight className="w-4 h-4 text-white" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
