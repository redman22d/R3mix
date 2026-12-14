import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  ExternalLink,
  Copy,
  Check,
  Maximize2,
  FolderOpen,
  Lock,
  Eye,
  SplitSquareVertical,
  RotateCcw,
  ImageOff,
  ZoomIn,
  Sparkles,
  Loader2,
} from 'lucide-react';
import {
  PicResult,
  NsfwMode,
  ViewLayout,
  ImageFitMode,
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
  GridSettings,
  DEFAULT_GRID_SETTINGS,
  ThumbnailQualityTier,
  PageSizeOption,
} from '../types';
import { useOrderedImageBatchLoader } from '../hooks/useOrderedImageBatchLoader';
import { IndexedShimmerSkeleton, OrderedLoadingProgressBar } from './IndexedShimmerSkeleton';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';
import { getPicBlurUpDataUri, getPicAmbientColor } from '../utils/blurUpPlaceholder';
import { PaginationControlBar } from './PaginationControlBar';

const CUSTOM_COL_CLASSES: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-5',
  6: 'grid-cols-3 sm:grid-cols-6',
  8: 'grid-cols-4 sm:grid-cols-8',
  10: 'grid-cols-4 sm:grid-cols-10',
  12: 'grid-cols-4 sm:grid-cols-12',
};

const GAP_CLASSES: Record<GridSettings['gap'], string> = {
  none: 'gap-0.5',
  tight: 'gap-1',
  normal: 'gap-2',
  airy: 'gap-3.5',
};

const RADIUS_CLASSES: Record<GridSettings['cornerRadius'], string> = {
  none: 'rounded-none',
  sm: 'rounded-md',
  lg: 'rounded-xl',
};

interface ImageGridProps {
  pics: PicResult[];
  selectedIndices: Set<number>;
  compareIndices: Set<number>;
  nsfwMode: NsfwMode;
  viewLayout: ViewLayout;
  fitMode?: ImageFitMode;
  gridSettings?: GridSettings;
  loadingSettings?: ImageLoadingSettings;
  onOpenLoadingSettings?: () => void;
  onToggleSelect: (index: number) => void;
  onToggleCompare: (pic: PicResult) => void;
  onOpenLightbox: (pic: PicResult) => void;
  onInspectGallery: (galleryUrl: string, title?: string) => void;
  onContextMenuPic?: (e: React.MouseEvent, pic: PicResult) => void;
  onAutoHealPic?: (pic: PicResult) => Promise<string | null>;
  // Numbered Pagination props
  currentPage?: number;
  pageSize?: PageSizeOption;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: PageSizeOption) => void;
  onToggleSelectPage?: (pagePics: PicResult[]) => void;
  // Infinite scroll & Load More props
  hasMore?: boolean;
  isLoadingMore?: boolean;
  infiniteScroll?: boolean;
  loadMoreBatchSize?: number;
  onToggleInfiniteScroll?: () => void;
  onChangeBatchSize?: (size: number) => void;
  onLoadMore?: () => void;
  sentinelRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Ensures grid and list views always load lightweight thumbnails (e.g. /300/ or /460/ instead of /1280/)
 * for fast rendering while preserving high-res pictureUrl for Lightbox and exports.
 */
export function getFastThumbnailUrl(
  pic: PicResult,
  tier: ThumbnailQualityTier = '300'
): string {
  return resolveStrictThumbnailUrl(pic.thumbnailUrl, pic.pictureUrl, tier);
}

/**
 * Returns a deterministic, stable React key for any PicResult item.
 */
export function getStablePicReactKey(pic: PicResult): string {
  return `${pic.index}_${pic.pictureUrl}`;
}

interface GridThumbnailImageProps {
  pic: PicResult;
  src: string;
  fallbackFullUrl?: string;
  alt: string;
  topPriority: boolean;
  className: string;
  compact?: boolean;
  arrIdx: number;
  onMarkLoaded: (arrIdx: number) => void;
  onMarkErrored: (arrIdx: number) => void;
  onAutoHealPic?: (pic: PicResult) => Promise<string | null>;
}

/**
 * Memoized Grid Thumbnail Image component that:
 * - Immediately marks already-cached browser images as loaded on mount (skipping shimmer flash)
 * - Enforces `decoding="async"`
 * - Renders a 'Broken Image' retry badge on the thumbnail itself when a resource fails to load,
 *   allowing users to trigger the smart auto-healer specifically for that item.
 */
const GridThumbnailImage: React.FC<GridThumbnailImageProps> = React.memo(
  ({
    pic,
    src,
    fallbackFullUrl,
    alt,
    topPriority,
    className,
    compact = false,
    arrIdx,
    onMarkLoaded,
    onMarkErrored,
    onAutoHealPic,
  }) => {
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [hasFailed, setHasFailed] = useState(false);
    const [retryNonce, setRetryNonce] = useState(0);
    const [isHealing, setIsHealing] = useState(false);
    const [healedUrl, setHealedUrl] = useState<string | null>(null);

    const activeSrc = useMemo(() => {
      const effectiveUrl = healedUrl || (retryNonce === 0 ? src : fallbackFullUrl || src);
      if (retryNonce === 0 && !healedUrl) return effectiveUrl;
      if (effectiveUrl.startsWith('/api/proxy-image')) {
        return `${effectiveUrl}&retry=${retryNonce}`;
      }
      return `/api/proxy-image?url=${encodeURIComponent(effectiveUrl)}&retry=${retryNonce}`;
    }, [src, fallbackFullUrl, retryNonce, healedUrl]);

    // Reset failure state if underlying src changes
    useEffect(() => {
      setHasFailed(false);
      setRetryNonce(0);
      setHealedUrl(null);
      setIsHealing(false);
    }, [src]);

    // Skip cached-image shimmer flash when the browser already has the image decoded in cache
    useEffect(() => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        onMarkLoaded(arrIdx);
      }
    }, [activeSrc, arrIdx, onMarkLoaded]);

    const handleLoad = useCallback(() => {
      setHasFailed(false);
      setIsHealing(false);
      onMarkLoaded(arrIdx);
    }, [onMarkLoaded, arrIdx]);

    const handleError = useCallback(
      (e: React.SyntheticEvent<HTMLImageElement>) => {
        if (retryNonce > 0) {
          setHasFailed(true);
          setIsHealing(false);
          onMarkErrored(arrIdx);
          return;
        }
        handleStrictThumbnailError(e, src, fallbackFullUrl, () => {
          setHasFailed(true);
          setIsHealing(false);
          onMarkErrored(arrIdx);
        });
      },
      [src, fallbackFullUrl, onMarkErrored, arrIdx, retryNonce]
    );

    const handleAutoHealRetryClick = useCallback(
      async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isHealing) return;
        setIsHealing(true);
        try {
          let resolvedUrl: string | null = null;
          if (onAutoHealPic) {
            resolvedUrl = await onAutoHealPic(pic);
          } else {
            // Standalone fallback call to /api/validate-urls for single-item smart auto-heal
            const res = await fetch('/api/validate-urls', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                checkAgeGate: true,
                items: [
                  {
                    url: pic.pictureUrl || fallbackFullUrl || src,
                    originalIndex: pic.index,
                    title: pic.title,
                    galleryUrl: pic.galleryUrl,
                  },
                ],
              }),
            });
            if (res.ok) {
              const data = await res.json();
              const itemResult = data?.results?.[0];
              if (itemResult?.replacementUrl) {
                resolvedUrl = itemResult.replacementUrl;
              } else if (itemResult?.isValidImage) {
                resolvedUrl = itemResult.url;
              }
            }
          }
          if (resolvedUrl) {
            setHealedUrl(resolvedUrl);
          }
        } catch {
          // Proceed with resilient proxy retry even if validation call encounters an error
        } finally {
          setIsHealing(false);
          setHasFailed(false);
          setRetryNonce((n) => n + 1);
        }
      },
      [isHealing, onAutoHealPic, pic, fallbackFullUrl, src]
    );

    if (hasFailed) {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative z-10 w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#121521]/95 text-zinc-300 select-none"
        >
          {/* Broken Image Badge on the Thumbnail */}
          <div
            className={`inline-flex items-center gap-1 rounded-md bg-rose-950/90 border border-rose-500/40 text-rose-200 font-semibold shadow-sm ${
              compact ? 'px-1.5 py-0.5 text-[8px] mb-1' : 'px-2 py-0.5 text-[10px] mb-2'
            }`}
          >
            <ImageOff className={compact ? 'w-2.5 h-2.5 text-rose-400 shrink-0' : 'w-3.5 h-3.5 text-rose-400 shrink-0'} />
            <span>Broken Image</span>
          </div>

          {!compact && (
            <span className="text-[10px] text-zinc-400 mb-2 max-w-[150px] leading-snug">
              Resource failed to load. Auto-heal from parent gallery or proxy:
            </span>
          )}

          {/* Smart Auto-Heal & Retry Trigger Badge Button */}
          <button
            type="button"
            onClick={handleAutoHealRetryClick}
            disabled={isHealing}
            className={`inline-flex items-center gap-1 rounded-md bg-amber-950/85 hover:bg-amber-600 text-amber-200 hover:text-white border border-amber-500/40 hover:border-amber-400 font-semibold transition-colors shadow cursor-pointer disabled:opacity-60 ${
              compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-1 text-[10px]'
            }`}
            title="Trigger smart auto-healer to repair this broken image from its parent gallery and reload"
          >
            {isHealing ? (
              <>
                <Loader2 className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} animate-spin text-amber-300`} />
                <span>{compact ? 'Healing...' : 'Auto-Healing...'}</span>
              </>
            ) : (
              <>
                <Sparkles className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} text-amber-300`} />
                <RotateCcw className={compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} />
                <span>{compact ? 'Heal' : 'Auto-Heal & Retry'}</span>
              </>
            )}
          </button>
        </div>
      );
    }

    return (
      <img
        ref={imgRef}
        key={`${activeSrc}_${retryNonce}`}
        src={activeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        fetchPriority={topPriority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={handleError}
        className={className}
      />
    );
  }
);

interface ImageGridCardProps {
  pic: PicResult;
  arrIdx: number;
  isSelected: boolean;
  isInCompare: boolean;
  isCopied: boolean;
  isItemBlurred: boolean;
  isItemHidden: boolean;
  unlocked: boolean;
  loaded: boolean;
  topPriority: boolean;
  isMini: boolean;
  radiusClass: string;
  effectiveShowBadges: boolean;
  effectiveShowFooter: boolean;
  cleanMode: boolean;
  thumbQuality: ThumbnailQualityTier;
  showShimmerNumbers: boolean;
  enableBlurUpPlaceholder: boolean;
  onToggleSelect: (index: number) => void;
  onToggleCompare: (pic: PicResult) => void;
  onOpenLightbox: (pic: PicResult) => void;
  onInspectGallery: (galleryUrl: string, title?: string) => void;
  onContextMenuPic?: (e: React.MouseEvent, pic: PicResult) => void;
  onCopyUrl: (e: React.MouseEvent, url: string, index: number) => void;
  onToggleReveal: (e: React.MouseEvent, index: number) => void;
  onMarkLoaded: (arrIdx: number) => void;
  onMarkErrored: (arrIdx: number) => void;
  onPromoteIndex: (arrIdx: number) => void;
  onHoverPic?: (pic: PicResult | null) => void;
  onAutoHealPic?: (pic: PicResult) => Promise<string | null>;
}

/**
 * Memoized 3:4 Image Box Card.
 * - Strictly enforces `aspect-[3/4]` container geometry.
 * - Uses pure CSS `object-contain` with an ambient background color derived from the image
 *   (or neutral dark studio gray fallback) so full landscape photos are letterboxed without cropping.
 * - Only re-renders when its own selection/compare/loaded state or `pic` data actually changes.
 */
const ImageGridCard: React.FC<ImageGridCardProps> = React.memo(
  ({
    pic,
    arrIdx,
    isSelected,
    isInCompare,
    isCopied,
    isItemBlurred,
    isItemHidden,
    unlocked,
    loaded,
    topPriority,
    isMini,
    radiusClass,
    effectiveShowBadges,
    effectiveShowFooter,
    cleanMode,
    thumbQuality,
    showShimmerNumbers,
    enableBlurUpPlaceholder,
    onToggleSelect,
    onToggleCompare,
    onOpenLightbox,
    onInspectGallery,
    onContextMenuPic,
    onCopyUrl,
    onToggleReveal,
    onMarkLoaded,
    onMarkErrored,
    onPromoteIndex,
    onHoverPic,
    onAutoHealPic,
  }) => {
    const thumbSrc = getFastThumbnailUrl(pic, thumbQuality);
    const ambientBgColor = useMemo(() => getPicAmbientColor(pic), [pic]);
    const blurDataUri = useMemo(
      () => (enableBlurUpPlaceholder ? getPicBlurUpDataUri(pic) : undefined),
      [enableBlurUpPlaceholder, pic]
    );

    const handlePromote = useCallback(() => {
      onPromoteIndex(arrIdx);
    }, [onPromoteIndex, arrIdx]);

    return (
      <div
        onClick={() => onOpenLightbox(pic)}
        onMouseEnter={() => onHoverPic?.(pic)}
        onMouseLeave={() => onHoverPic?.(null)}
        onContextMenu={(e) => {
          if (onContextMenuPic) {
            e.preventDefault();
            onContextMenuPic(e, pic);
          }
        }}
        className={`group relative flex flex-col min-w-0 bg-[#121521] ${radiusClass} overflow-hidden border transition-colors duration-200 group-hover:delay-300 cursor-pointer ${
          isMini ? 'perf-grid-card-mini' : 'perf-grid-card'
        } ${
          isSelected
            ? 'border-violet-500 ring-1 ring-violet-500/45'
            : 'border-[#262C42] hover:border-violet-500/50'
        }`}
      >
        {/* Strictly Enforced 3:4 Aspect Ratio Container with CSS-Only object-contain & Ambient Letterbox Backdrop */}
        <div
          style={{ backgroundColor: ambientBgColor }}
          className="relative aspect-[3/4] w-full overflow-hidden select-none flex items-center justify-center bg-zinc-900"
        >
          {isItemHidden ? (
            <div
              className={`w-full h-full flex flex-col items-center justify-center ${
                isMini ? 'p-1' : 'p-3'
              } text-center bg-zinc-950 text-zinc-400`}
            >
              <div
                className={`${
                  isMini ? 'w-7 h-7' : 'w-10 h-10'
                } rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-1.5`}
              >
                <Lock className={isMini ? 'w-3 h-3' : 'w-4 h-4'} />
              </div>
              <span className={`${isMini ? 'text-[10px]' : 'text-xs'} font-semibold text-zinc-300`}>
                {isMini ? 'Concealed' : 'NSFW Concealed'}
              </span>
              <button
                type="button"
                onClick={(e) => onToggleReveal(e, pic.index)}
                className={`mt-2 flex items-center gap-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 ${
                  isMini ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
                } font-medium transition-colors`}
              >
                <Eye className="w-3 h-3" />
                <span>Reveal</span>
              </button>
            </div>
          ) : (
            <>
              {/* Indexed Shimmer Skeleton (#1, #2...) with low-res data URI blur-up placeholder */}
              <IndexedShimmerSkeleton
                indexNumber={pic.index}
                isUnlocked={unlocked}
                isLoaded={loaded}
                compact={isMini}
                showIndexNumber={showShimmerNumbers}
                blurDataUri={blurDataUri}
                onPromote={handlePromote}
              />

              {/* Main Image: Pure CSS object-contain inside strict 3:4 container so landscape photos letterbox cleanly */}
              {unlocked && (
                <GridThumbnailImage
                  pic={pic}
                  src={thumbSrc}
                  fallbackFullUrl={pic.pictureUrl}
                  alt={pic.title}
                  topPriority={topPriority}
                  compact={isMini}
                  arrIdx={arrIdx}
                  onMarkLoaded={onMarkLoaded}
                  onMarkErrored={onMarkErrored}
                  onAutoHealPic={onAutoHealPic}
                  className={`relative z-0 w-full h-full object-contain transition-opacity duration-300 ease-out ${
                    loaded
                      ? isItemBlurred
                        ? 'opacity-100 blur-lg hover:blur-none'
                        : 'opacity-100 blur-0'
                      : 'opacity-0'
                  }`}
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 group-hover:delay-300 pointer-events-none z-10" />
            </>
          )}

          {/* Top Badge: Index # and Orientation */}
          {effectiveShowBadges && (
            <div
              className={`absolute ${
                isMini ? 'top-1 left-1' : 'top-2 left-2'
              } z-20 flex items-center gap-1`}
            >
              <span
                className={`rounded-md font-mono font-bold tabular-nums bg-black/85 text-zinc-200 border border-white/10 ${
                  isMini ? 'px-1 py-0.2 text-[9px]' : 'px-2 py-0.5 text-[11px]'
                }`}
              >
                #{pic.index}
              </span>
              {!isMini && pic.orientation && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                    pic.orientation === 'portrait'
                      ? 'bg-purple-950/90 text-purple-300 border-purple-800/40'
                      : pic.orientation === 'landscape'
                      ? 'bg-blue-950/90 text-blue-300 border-blue-800/40'
                      : 'bg-zinc-900/90 text-zinc-300 border-zinc-750'
                  }`}
                >
                  {pic.orientation === 'portrait'
                    ? 'P'
                    : pic.orientation === 'landscape'
                    ? 'Landscape'
                    : 'Sq'}
                </span>
              )}
              {!isMini && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                    pic.sourceSite === 'babesource'
                      ? 'bg-purple-950/90 text-purple-300 border-purple-800/40'
                      : pic.sourceSite === 'erome'
                      ? 'bg-emerald-950/90 text-emerald-300 border-emerald-800/40'
                      : pic.sourceSite === 'sexhd'
                      ? 'bg-amber-950/90 text-amber-300 border-amber-800/40'
                      : pic.sourceSite === 'imported'
                      ? 'bg-cyan-950/90 text-cyan-300 border-cyan-800/40'
                      : 'bg-rose-950/90 text-rose-300 border-rose-800/40'
                  }`}
                >
                  {pic.sourceSite === 'babesource'
                    ? 'BabeSource'
                    : pic.sourceSite === 'erome'
                    ? 'EroMe'
                    : pic.sourceSite === 'sexhd'
                    ? 'SexHD'
                    : pic.sourceSite === 'imported'
                    ? 'CDN'
                    : 'PornPics'}
                </span>
              )}
            </div>
          )}

          {/* Top Right: Compare & Selection Checkbox */}
          <div
            className={`absolute ${
              isMini ? 'top-1 right-1 gap-1' : 'top-2 right-2 gap-1.5'
            } z-20 flex items-center ${
              cleanMode && !isSelected && !isInCompare
                ? 'opacity-0 group-hover:opacity-100 transition-opacity duration-200 group-hover:delay-300'
                : ''
            }`}
          >
            {/* Compare Toggle button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(pic);
              }}
              className={`rounded-lg transition-colors border ${
                isMini ? 'p-1' : 'p-1.5'
              } ${
                isInCompare
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : isMini
                  ? 'bg-black/80 border-white/15 text-zinc-300 opacity-0 group-hover:opacity-100 group-hover:delay-300 hover:bg-black hover:text-white'
                  : 'bg-black/75 border-white/10 text-zinc-300 hover:bg-black hover:text-white'
              }`}
              title={isInCompare ? 'Remove from comparison' : 'Add to side-by-side compare'}
            >
              <SplitSquareVertical className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>

            {/* Selection Checkbox */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(pic.index);
              }}
              className={`rounded-lg transition-colors cursor-pointer border ${
                isMini ? 'p-1' : 'p-1.5'
              } ${
                isSelected
                  ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                  : 'bg-black/75 border-white/10 hover:bg-black'
              }`}
              title={isSelected ? 'Deselect for export' : 'Select for export'}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => {}}
                className={`${
                  isMini ? 'w-3 h-3' : 'w-4 h-4'
                } accent-fuchsia-500 rounded cursor-pointer pointer-events-none`}
              />
            </div>
          </div>

          {/* Center Hover Action: Preview */}
          {!isItemHidden && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 group-hover:delay-300 z-20">
              <span
                className={`flex items-center gap-1 rounded-full bg-black/90 text-white font-medium border border-white/20 ${
                  isMini ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs'
                }`}
              >
                <Maximize2
                  className={isMini ? 'w-3 h-3 text-fuchsia-400' : 'w-3.5 h-3.5 text-fuchsia-400'}
                />
                {!isMini && <span>Preview</span>}
              </span>
            </div>
          )}

          {/* Bottom Quick Controls on Hover */}
          <div
            className={`absolute ${
              isMini ? 'bottom-1 left-1 right-1' : 'bottom-2 left-2 right-2'
            } z-20 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200 group-hover:delay-300`}
          >
            <button
              type="button"
              onClick={(e) => onCopyUrl(e, pic.pictureUrl, pic.index)}
              className={`flex items-center gap-1 font-medium rounded-md bg-zinc-900/95 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 transition-colors ${
                isMini ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[11px]'
              }`}
              title="Copy direct picture URL"
            >
              {isCopied ? (
                <>
                  <Check
                    className={isMini ? 'w-2.5 h-2.5 text-emerald-400' : 'w-3 h-3 text-emerald-400'}
                  />
                  <span className="text-emerald-300">{isMini ? '✓' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy
                    className={isMini ? 'w-2.5 h-2.5 text-zinc-400' : 'w-3 h-3 text-zinc-400'}
                  />
                  <span>Copy</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1">
              {pic.galleryUrl && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectGallery(pic.galleryUrl, pic.sourceGalleryTitle || pic.title);
                  }}
                  className={`${
                    isMini ? 'p-1' : 'p-1.5'
                  } rounded-md bg-zinc-900/95 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors`}
                  title="Inspect all photos in this gallery"
                >
                  <FolderOpen
                    className={isMini ? 'w-2.5 h-2.5 text-fuchsia-400' : 'w-3 h-3 text-fuchsia-400'}
                  />
                </button>
              )}

              <a
                href={pic.pictureUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={`${
                  isMini ? 'p-1' : 'p-1.5'
                } rounded-md bg-zinc-900/95 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors`}
                title="Open full-size photo in new tab"
              >
                <ExternalLink className={isMini ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
              </a>
            </div>
          </div>
        </div>

        {/* Card Meta Footer (compact single-line height so all boxes stay uniform) */}
        {effectiveShowFooter && (
          <div
            className={`${
              isMini ? 'px-1.5 py-1' : 'px-2 py-1.5'
            } flex flex-col justify-between bg-[#121521] border-t border-[#262C42] gap-0.5`}
          >
            <div>
              <p
                className={`${
                  isMini ? 'text-[10px]' : 'text-[11px]'
                } line-clamp-1 leading-tight font-semibold text-zinc-200 group-hover:text-violet-300 transition-colors`}
                title={pic.customName || pic.title}
              >
                {pic.customName || pic.title}
              </p>
              {pic.customName && (
                <span
                  className={`inline-block mt-0.5 ${
                    isMini ? 'text-[8px]' : 'text-[9px]'
                  } font-mono text-fuchsia-400 bg-fuchsia-950/80 px-1 py-0.2 rounded border border-fuchsia-800/40`}
                >
                  Renamed
                </span>
              )}
              {pic.tags && pic.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-0.5 mt-1 overflow-hidden max-h-8">
                  {pic.tags.slice(0, isMini ? 2 : 4).map((t) => (
                    <span
                      key={t}
                      className={`inline-block ${
                        isMini ? 'text-[7.5px] px-1 py-0' : 'text-[9px] px-1.5 py-0.2'
                      } rounded font-medium bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-800/30 truncate max-w-[80px]`}
                    >
                      #{t}
                    </span>
                  ))}
                  {pic.tags.length > (isMini ? 2 : 4) && (
                    <span className={`text-zinc-500 font-mono ${isMini ? 'text-[7px]' : 'text-[8px]'}`}>
                      +{pic.tags.length - (isMini ? 2 : 4)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {!isMini ? (
              <div className="mt-1 pt-1 border-t border-zinc-800/50 flex items-center justify-between text-[11px] text-zinc-400">
                <span className="truncate max-w-[110px] font-mono text-[10px] text-zinc-500">
                  {pic.gid ? `ID: ${pic.gid}` : pic.imageType?.toUpperCase() || 'JPG'}
                </span>

                {pic.galleryUrl && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectGallery(pic.galleryUrl, pic.sourceGalleryTitle || pic.title);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-fuchsia-400 hover:text-fuchsia-300 hover:underline"
                  >
                    <FolderOpen className="w-3 h-3" />
                    <span>Gallery</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-0.5 pt-0.5 border-t border-zinc-800/40 flex items-center justify-between text-[9px] text-zinc-500 font-mono">
                <span className="truncate max-w-[70px]">
                  {pic.gid ? `#${pic.gid}` : pic.imageType?.toUpperCase() || 'JPG'}
                </span>
                {pic.orientation && (
                  <span className="text-[9px] text-zinc-400 uppercase font-semibold">
                    {pic.orientation[0]}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

interface ImageListRowProps {
  pic: PicResult;
  arrIdx: number;
  isSelected: boolean;
  isInCompare: boolean;
  isCopied: boolean;
  isItemBlurred: boolean;
  isItemHidden: boolean;
  unlocked: boolean;
  loaded: boolean;
  topPriority: boolean;
  thumbQuality: ThumbnailQualityTier;
  showShimmerNumbers: boolean;
  enableBlurUpPlaceholder: boolean;
  onToggleSelect: (index: number) => void;
  onToggleCompare: (pic: PicResult) => void;
  onOpenLightbox: (pic: PicResult) => void;
  onInspectGallery: (galleryUrl: string, title?: string) => void;
  onContextMenuPic?: (e: React.MouseEvent, pic: PicResult) => void;
  onCopyUrl: (e: React.MouseEvent, url: string, index: number) => void;
  onMarkLoaded: (arrIdx: number) => void;
  onMarkErrored: (arrIdx: number) => void;
  onPromoteIndex: (arrIdx: number) => void;
  onAutoHealPic?: (pic: PicResult) => Promise<string | null>;
}

const ImageListRow: React.FC<ImageListRowProps> = React.memo(
  ({
    pic,
    arrIdx,
    isSelected,
    isInCompare,
    isCopied,
    isItemBlurred,
    isItemHidden,
    unlocked,
    loaded,
    topPriority,
    thumbQuality,
    showShimmerNumbers,
    enableBlurUpPlaceholder,
    onToggleSelect,
    onToggleCompare,
    onOpenLightbox,
    onInspectGallery,
    onContextMenuPic,
    onCopyUrl,
    onMarkLoaded,
    onMarkErrored,
    onPromoteIndex,
    onAutoHealPic,
  }) => {
    const thumbSrc = getFastThumbnailUrl(pic, thumbQuality);
    const ambientBgColor = useMemo(() => getPicAmbientColor(pic), [pic]);
    const blurDataUri = useMemo(
      () => (enableBlurUpPlaceholder ? getPicBlurUpDataUri(pic) : undefined),
      [enableBlurUpPlaceholder, pic]
    );

    const handlePromote = useCallback(() => {
      onPromoteIndex(arrIdx);
    }, [onPromoteIndex, arrIdx]);

    return (
      <tr
        onClick={() => onOpenLightbox(pic)}
        onContextMenu={(e) => {
          if (onContextMenuPic) {
            e.preventDefault();
            onContextMenuPic(e, pic);
          }
        }}
        className={`hover:bg-zinc-800/50 transition-colors cursor-pointer ${
          isSelected ? 'bg-fuchsia-950/25 ring-1 ring-inset ring-fuchsia-500/30' : ''
        }`}
      >
        {/* Checkbox */}
        <td
          className="py-2.5 px-3 text-center"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(pic.index);
          }}
        >
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => {}}
            className="w-4 h-4 accent-fuchsia-500 rounded cursor-pointer pointer-events-none"
          />
        </td>

        {/* Index */}
        <td className="py-2.5 px-3 text-center font-mono text-zinc-400 font-bold tabular-nums">
          {pic.index}
        </td>

        {/* Preview Thumbnail with strict 3:4 aspect ratio & CSS object-contain */}
        <td className="py-2 px-3">
          <div
            style={{ backgroundColor: ambientBgColor }}
            className="w-12 aspect-[3/4] bg-zinc-900 rounded-lg overflow-hidden relative border border-zinc-800 shrink-0 flex items-center justify-center"
          >
            {isItemHidden ? (
              <div className="w-full h-full flex items-center justify-center bg-zinc-950 text-zinc-600">
                <Lock className="w-3.5 h-3.5" />
              </div>
            ) : (
              <>
                <IndexedShimmerSkeleton
                  indexNumber={pic.index}
                  isUnlocked={unlocked}
                  isLoaded={loaded}
                  tiny
                  showIndexNumber={showShimmerNumbers}
                  blurDataUri={blurDataUri}
                  onPromote={handlePromote}
                />
                {unlocked && (
                  <GridThumbnailImage
                    pic={pic}
                    src={thumbSrc}
                    fallbackFullUrl={pic.pictureUrl}
                    alt={pic.title}
                    topPriority={topPriority}
                    compact
                    arrIdx={arrIdx}
                    onMarkLoaded={onMarkLoaded}
                    onMarkErrored={onMarkErrored}
                    onAutoHealPic={onAutoHealPic}
                    className={`relative z-0 w-full h-full object-contain transition-opacity duration-300 ease-out ${
                      loaded
                        ? isItemBlurred
                          ? 'opacity-100 blur-md hover:blur-none'
                          : 'opacity-100 blur-0'
                        : 'opacity-0'
                    }`}
                  />
                )}
              </>
            )}
          </div>
        </td>

        {/* Title & Tags */}
        <td className="py-2.5 px-4">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-zinc-200 line-clamp-1 max-w-lg hover:text-fuchsia-300 transition-colors">
              {pic.customName || pic.title}
            </p>
            {pic.customName && (
              <span className="shrink-0 text-[9px] font-mono text-fuchsia-400 bg-fuchsia-950/80 px-1.5 py-0.2 rounded border border-fuchsia-800/40">
                Renamed
              </span>
            )}
          </div>
          {pic.tags && pic.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 mt-1">
              {pic.tags.map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-fuchsia-950/90 text-fuchsia-300 border border-fuchsia-800/40"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}
          <span className="text-[10px] text-zinc-500 font-mono truncate block mt-0.5 max-w-md">
            {pic.pictureUrl}
          </span>
        </td>

        {/* Source Site */}
        <td className="py-2.5 px-3">
          <span
            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${
              pic.sourceSite === 'babesource'
                ? 'bg-purple-950/80 text-purple-300 border-purple-800/50'
                : pic.sourceSite === 'erome'
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                : pic.sourceSite === 'sexhd'
                ? 'bg-amber-950/80 text-amber-300 border-amber-800/50'
                : pic.sourceSite === 'imported'
                ? 'bg-cyan-950/80 text-cyan-300 border-cyan-800/50'
                : 'bg-rose-950/80 text-rose-300 border-rose-800/50'
            }`}
          >
            {pic.sourceSiteName ||
              (pic.sourceSite === 'babesource'
                ? 'BabeSource'
                : pic.sourceSite === 'erome'
                ? 'EroMe'
                : pic.sourceSite === 'sexhd'
                ? 'SexHD'
                : 'PornPics')}
          </span>
        </td>

        {/* Orientation */}
        <td className="py-2.5 px-3 capitalize">
          <span
            className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${
              pic.orientation === 'portrait'
                ? 'bg-purple-950/70 text-purple-300 border border-purple-800/40'
                : pic.orientation === 'landscape'
                ? 'bg-blue-950/70 text-blue-300 border border-blue-800/40'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {pic.orientation || 'Standard'}
          </span>
        </td>

        {/* Image Type */}
        <td className="py-2.5 px-3 uppercase font-mono text-[10px] text-zinc-400">
          {pic.imageType || 'JPG'}
        </td>

        {/* Gallery ID */}
        <td className="py-2.5 px-3">
          {pic.galleryUrl ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspectGallery(pic.galleryUrl, pic.sourceGalleryTitle || pic.title);
              }}
              className="inline-flex items-center gap-1 text-fuchsia-400 hover:text-fuchsia-300 hover:underline text-[11px]"
            >
              <FolderOpen className="w-3 h-3" />
              <span className="truncate max-w-[80px]">{pic.gid ? `#${pic.gid}` : 'Gallery'}</span>
            </button>
          ) : (
            <span className="text-zinc-600">-</span>
          )}
        </td>

        {/* Actions */}
        <td className="py-2.5 px-4 text-right">
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(pic);
              }}
              className={`p-1.5 rounded-lg border transition-colors ${
                isInCompare
                  ? 'bg-indigo-950 border-indigo-500 text-indigo-200 shadow-sm'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-750'
              }`}
              title={isInCompare ? 'Remove from comparison' : 'Add to comparison (up to 4)'}
            >
              <SplitSquareVertical className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={(e) => onCopyUrl(e, pic.pictureUrl, pic.index)}
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors border border-zinc-700/60"
              title="Copy high-res picture URL"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <a
              href={pic.pictureUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors border border-zinc-700/60"
              title="Open original high-res picture in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </td>
      </tr>
    );
  }
);

export const ImageGrid: React.FC<ImageGridProps> = ({
  pics,
  selectedIndices,
  compareIndices,
  nsfwMode,
  viewLayout,
  gridSettings = DEFAULT_GRID_SETTINGS,
  loadingSettings = DEFAULT_IMAGE_LOADING_SETTINGS,
  onOpenLoadingSettings,
  onToggleSelect,
  onToggleCompare,
  onOpenLightbox,
  onInspectGallery,
  onContextMenuPic,
  onAutoHealPic,
  currentPage: externalCurrentPage,
  pageSize: externalPageSize,
  onPageChange: externalOnPageChange,
  onPageSizeChange: externalOnPageSizeChange,
  onToggleSelectPage,
  hasMore = true,
  isLoadingMore = false,
  infiniteScroll = true,
  loadMoreBatchSize = 100,
  onToggleInfiniteScroll,
  onChangeBatchSize,
  onLoadMore,
  sentinelRef,
}) => {
  const [internalPage, setInternalPage] = useState<number>(1);
  const [internalPageSize, setInternalPageSize] = useState<PageSizeOption>(100);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(new Set());
  const [hoveredPic, setHoveredPic] = useState<PicResult | null>(null);
  const [isSpaceLoupeActive, setIsSpaceLoupeActive] = useState<boolean>(false);
  const [loupeDimensions, setLoupeDimensions] = useState<{ width: number; height: number } | null>(null);
  const hoverDelayTimerRef = useRef<number | null>(null);

  // 300ms transition delay on grid tile hover state to prevent accidental loupe triggers while scrolling
  const handleTileHover = useCallback((pic: PicResult | null) => {
    if (hoverDelayTimerRef.current !== null) {
      window.clearTimeout(hoverDelayTimerRef.current);
      hoverDelayTimerRef.current = null;
    }
    if (!pic) {
      setHoveredPic(null);
      return;
    }
    hoverDelayTimerRef.current = window.setTimeout(() => {
      setHoveredPic(pic);
      hoverDelayTimerRef.current = null;
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverDelayTimerRef.current !== null) {
        window.clearTimeout(hoverDelayTimerRef.current);
      }
    };
  }, []);

  // Instant Spacebar Quick-Peek Loupe listener when hovering over any grid tile
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && hoveredPic && !isTypingTarget(e.target)) {
        e.preventDefault();
        if (!isSpaceLoupeActive) {
          setLoupeDimensions(null);
          setIsSpaceLoupeActive(true);
        }
      } else if (e.key === 'Escape' && isSpaceLoupeActive) {
        setIsSpaceLoupeActive(false);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && isSpaceLoupeActive) {
        e.preventDefault();
        setIsSpaceLoupeActive(false);
      }
    };

    const handleWindowBlur = () => {
      if (hoverDelayTimerRef.current !== null) {
        window.clearTimeout(hoverDelayTimerRef.current);
        hoverDelayTimerRef.current = null;
      }
      setIsSpaceLoupeActive(false);
    };

    const handleScrollCancelHover = () => {
      if (hoverDelayTimerRef.current !== null) {
        window.clearTimeout(hoverDelayTimerRef.current);
        hoverDelayTimerRef.current = null;
      }
      setHoveredPic(null);
      setIsSpaceLoupeActive(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('scroll', handleScrollCancelHover, { passive: true, capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('scroll', handleScrollCancelHover, { capture: true });
    };
  }, [hoveredPic, isSpaceLoupeActive]);

  useEffect(() => {
    setLoupeDimensions(null);
  }, [hoveredPic?.pictureUrl]);

  const activePageSize = externalPageSize ?? internalPageSize;
  const rawCurrentPage = externalCurrentPage ?? internalPage;
  const totalItems = pics.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / activePageSize));
  const safePage = Math.min(Math.max(1, rawCurrentPage), totalPages);

  const startOffset = (safePage - 1) * activePageSize;
  const endOffset = Math.min(startOffset + activePageSize, totalItems);

  const paginatedPics = useMemo(
    () => pics.slice(startOffset, endOffset),
    [pics, startOffset, endOffset]
  );

  const pageSelectedCount = useMemo(
    () => paginatedPics.filter((p) => selectedIndices.has(p.index)).length,
    [paginatedPics, selectedIndices]
  );

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const prevSafePageRef = useRef<number>(safePage);

  const scrollMainViewportToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const mainEl =
      (rootContainerRef.current?.closest('main') as HTMLElement | null) ||
      (document.querySelector('main') as HTMLElement | null);
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior });
    }
    window.scrollTo({ top: 0, behavior });
  }, []);

  // Only scroll to top when the active page number genuinely changes
  useEffect(() => {
    if (prevSafePageRef.current !== safePage) {
      prevSafePageRef.current = safePage;
      scrollMainViewportToTop('smooth');
    }
  }, [safePage, scrollMainViewportToTop]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.min(Math.max(1, nextPage), totalPages);
      if (externalOnPageChange) {
        externalOnPageChange(clamped);
      } else {
        setInternalPage(clamped);
      }
    },
    [externalOnPageChange, totalPages]
  );

  const handlePageSizeChange = useCallback(
    (nextSize: PageSizeOption) => {
      if (externalOnPageSizeChange) {
        externalOnPageSizeChange(nextSize);
      } else {
        setInternalPageSize(nextSize);
        setInternalPage(1);
      }
    },
    [externalOnPageSizeChange]
  );

  const handleToggleSelectCurrentPage = useCallback(() => {
    if (onToggleSelectPage) {
      onToggleSelectPage(paginatedPics);
    }
  }, [onToggleSelectPage, paginatedPics]);

  // Compute row-aligned batch size based on explicit columns or viewLayout
  const autoRowBatchSize =
    gridSettings.columns !== 'auto'
      ? Math.max(10, gridSettings.columns * 2)
      : viewLayout === 'grid-mini'
      ? 20 // 2 rows of 10
      : viewLayout === 'grid-compact'
      ? 12 // 2 rows of 6
      : viewLayout === 'grid-large'
      ? 12 // 4 rows of 3
      : 15; // 3 rows of 5 (or 15 list rows)

  const rowBatchSize =
    loadingSettings.batchSize === 'auto'
      ? autoRowBatchSize
      : loadingSettings.batchSize;

  const getPicKey = useCallback(
    (pic: PicResult, idx: number) => `${pic.index}_${pic.pictureUrl || idx}`,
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
    items: paginatedPics,
    batchSize: rowBatchSize,
    orderMode: loadingSettings.orderMode,
    failsafeTimeoutMs: loadingSettings.batchTimeoutMs,
    getItemKey: getPicKey,
  });

  const handleCopy = useCallback((e: React.MouseEvent, url: string, index: number) => {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    setCopiedIndex(index);
    setTimeout(() => {
      setCopiedIndex((current) => (current === index ? null : current));
    }, 1800);
  }, []);

  const handleToggleReveal = useCallback((e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    setRevealedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }, []);

  if (pics.length === 0) {
    return (
      <div className="w-full py-16 text-center space-y-2 bg-zinc-900/40 border border-zinc-800/60 rounded-2xl">
        <p className="text-sm text-zinc-300 font-semibold">No pictures match your active filter</p>
        <p className="text-xs text-zinc-500">
          Try adjusting your orientation, keyword, or selection filters above.
        </p>
      </div>
    );
  }

  // TABLE / LIST VIEW
  if (viewLayout === 'list') {
    return (
      <div ref={rootContainerRef} className="w-full">
        <PaginationControlBar
          position="top"
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={activePageSize}
          totalItems={totalItems}
          startIndex={totalItems > 0 ? startOffset + 1 : 0}
          endIndex={endOffset}
          itemLabel="photos"
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          pageSelectedCount={pageSelectedCount}
          pageItemCount={paginatedPics.length}
          onToggleSelectPage={onToggleSelectPage ? handleToggleSelectCurrentPage : undefined}
          hasMoreFromSites={hasMore}
          isLoadingMore={isLoadingMore}
          loadMoreBatchSize={loadMoreBatchSize}
          infiniteScroll={infiniteScroll}
          onToggleInfiniteScroll={onToggleInfiniteScroll}
          onChangeLoadMoreBatchSize={onChangeBatchSize}
          onLoadMoreFromSites={onLoadMore}
        />

        <OrderedLoadingProgressBar
          loadedCount={loadedCount}
          totalCount={totalCount}
          activeBatchNumber={activeBatchNumber}
          totalBatches={totalBatches}
          batchSize={rowBatchSize}
          isAllLoaded={isAllLoaded}
          thumbQuality={loadingSettings.thumbQuality}
          orderMode={loadingSettings.orderMode}
          onOpenSettings={onOpenLoadingSettings}
        />
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 w-10 text-center">Sel</th>
                  <th className="py-3 px-3 w-12 text-center">#</th>
                  <th className="py-3 px-3 w-24">Preview</th>
                  <th className="py-3 px-4">Title / Batch Name</th>
                  <th className="py-3 px-3 w-28">Source</th>
                  <th className="py-3 px-3 w-24">Orientation</th>
                  <th className="py-3 px-3 w-20">Type</th>
                  <th className="py-3 px-3 w-28">Gallery</th>
                  <th className="py-3 px-4 w-44 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 font-sans">
                {paginatedPics.map((pic, arrIdx) => (
                  <ImageListRow
                    key={getStablePicReactKey(pic)}
                    pic={pic}
                    arrIdx={arrIdx}
                    isSelected={selectedIndices.has(pic.index)}
                    isInCompare={compareIndices.has(pic.index)}
                    isCopied={copiedIndex === pic.index}
                    isItemBlurred={nsfwMode === 'blurred' && !revealedIndices.has(pic.index)}
                    isItemHidden={nsfwMode === 'hidden' && !revealedIndices.has(pic.index)}
                    unlocked={isUnlocked(arrIdx)}
                    loaded={isLoaded(arrIdx)}
                    topPriority={isTopBatch(arrIdx)}
                    thumbQuality={loadingSettings.thumbQuality}
                    showShimmerNumbers={loadingSettings.showShimmerNumbers !== false}
                    enableBlurUpPlaceholder={loadingSettings.enableBlurUpPlaceholder !== false}
                    onToggleSelect={onToggleSelect}
                    onToggleCompare={onToggleCompare}
                    onOpenLightbox={onOpenLightbox}
                    onInspectGallery={onInspectGallery}
                    onContextMenuPic={onContextMenuPic}
                    onCopyUrl={handleCopy}
                    onMarkLoaded={markLoaded}
                    onMarkErrored={markErrored}
                    onPromoteIndex={promoteIndex}
                    onAutoHealPic={onAutoHealPic}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sentinel element for infinite scroll observer on last page */}
        <div ref={sentinelRef} className="h-4 w-full pointer-events-none" aria-hidden="true" />

        <PaginationControlBar
          position="bottom"
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={activePageSize}
          totalItems={totalItems}
          startIndex={totalItems > 0 ? startOffset + 1 : 0}
          endIndex={endOffset}
          itemLabel="photos"
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          pageSelectedCount={pageSelectedCount}
          pageItemCount={paginatedPics.length}
          onToggleSelectPage={onToggleSelectPage ? handleToggleSelectCurrentPage : undefined}
          hasMoreFromSites={hasMore}
          isLoadingMore={isLoadingMore}
          loadMoreBatchSize={loadMoreBatchSize}
          infiniteScroll={infiniteScroll}
          onToggleInfiniteScroll={onToggleInfiniteScroll}
          onChangeLoadMoreBatchSize={onChangeBatchSize}
          onLoadMoreFromSites={onLoadMore}
        />
      </div>
    );
  }

  // GRID LAYOUTS: Custom GridSettings or Preset (Mini, Compact, Normal, Large)
  const isMini =
    gridSettings.columns !== 'auto'
      ? gridSettings.columns >= 8
      : viewLayout === 'grid-mini';

  const gapClass = GAP_CLASSES[gridSettings.gap] || 'gap-1';
  const radiusClass = RADIUS_CLASSES[gridSettings.cornerRadius] || 'rounded-md';
  const effectiveShowBadges = !gridSettings.cleanMode && gridSettings.showTopBadges;
  const effectiveShowFooter = !gridSettings.cleanMode && gridSettings.showCardFooter;

  const baseColClass =
    gridSettings.columns !== 'auto' && CUSTOM_COL_CLASSES[gridSettings.columns]
      ? CUSTOM_COL_CLASSES[gridSettings.columns]
      : viewLayout === 'grid-mini'
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-10'
      : viewLayout === 'grid-compact'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
      : viewLayout === 'grid-large'
      ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5';

  const gridClasses = `${baseColClass} ${gapClass}`;

  return (
    <div ref={rootContainerRef} className="w-full">
      <PaginationControlBar
        position="top"
        currentPage={safePage}
        totalPages={totalPages}
        pageSize={activePageSize}
        totalItems={totalItems}
        startIndex={totalItems > 0 ? startOffset + 1 : 0}
        endIndex={endOffset}
        itemLabel="photos"
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        pageSelectedCount={pageSelectedCount}
        pageItemCount={paginatedPics.length}
        onToggleSelectPage={onToggleSelectPage ? handleToggleSelectCurrentPage : undefined}
        hasMoreFromSites={hasMore}
        isLoadingMore={isLoadingMore}
        loadMoreBatchSize={loadMoreBatchSize}
        infiniteScroll={infiniteScroll}
        onToggleInfiniteScroll={onToggleInfiniteScroll}
        onChangeLoadMoreBatchSize={onChangeBatchSize}
        onLoadMoreFromSites={onLoadMore}
      />

      <OrderedLoadingProgressBar
        loadedCount={loadedCount}
        totalCount={totalCount}
        activeBatchNumber={activeBatchNumber}
        totalBatches={totalBatches}
        batchSize={rowBatchSize}
        isAllLoaded={isAllLoaded}
        thumbQuality={loadingSettings.thumbQuality}
        orderMode={loadingSettings.orderMode}
        onOpenSettings={onOpenLoadingSettings}
      />

      <div className={`grid ${gridClasses}`}>
        {paginatedPics.map((pic, arrIdx) => (
          <ImageGridCard
            key={getStablePicReactKey(pic)}
            pic={pic}
            arrIdx={arrIdx}
            isSelected={selectedIndices.has(pic.index)}
            isInCompare={compareIndices.has(pic.index)}
            isCopied={copiedIndex === pic.index}
            isItemBlurred={nsfwMode === 'blurred' && !revealedIndices.has(pic.index)}
            isItemHidden={nsfwMode === 'hidden' && !revealedIndices.has(pic.index)}
            unlocked={isUnlocked(arrIdx)}
            loaded={isLoaded(arrIdx)}
            topPriority={isTopBatch(arrIdx)}
            isMini={isMini}
            radiusClass={radiusClass}
            effectiveShowBadges={effectiveShowBadges}
            effectiveShowFooter={effectiveShowFooter}
            cleanMode={Boolean(gridSettings.cleanMode)}
            thumbQuality={loadingSettings.thumbQuality}
            showShimmerNumbers={loadingSettings.showShimmerNumbers !== false}
            enableBlurUpPlaceholder={loadingSettings.enableBlurUpPlaceholder !== false}
            onToggleSelect={onToggleSelect}
            onToggleCompare={onToggleCompare}
            onOpenLightbox={onOpenLightbox}
            onInspectGallery={onInspectGallery}
            onContextMenuPic={onContextMenuPic}
            onCopyUrl={handleCopy}
            onToggleReveal={handleToggleReveal}
            onMarkLoaded={markLoaded}
            onMarkErrored={markErrored}
            onPromoteIndex={promoteIndex}
            onHoverPic={handleTileHover}
            onAutoHealPic={onAutoHealPic}
          />
        ))}
      </div>

      {/* Instant Spacebar Quick-Peek High-Res Loupe Overlay */}
      {isSpaceLoupeActive && hoveredPic && (
        <div
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-100 p-4"
          aria-live="polite"
        >
          <div className="w-full max-w-[500px] bg-[#121521] border border-violet-500/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-3.5 py-2 border-b border-[#262C42] bg-[#0A0C12] flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-violet-950/90 border border-violet-700/60 text-violet-200 font-mono font-bold tabular-nums text-[11px]">
                  #{hoveredPic.index}
                </span>
                <span className="font-semibold text-white truncate">
                  {hoveredPic.customName || hoveredPic.title}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {loupeDimensions && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-700/50 text-emerald-300 font-mono text-[10px] tabular-nums">
                    {loupeDimensions.width} &times; {loupeDimensions.height} px
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono text-[10px]">
                  <ZoomIn className="w-3 h-3 text-violet-400" />
                  <span>Quick-Peek</span>
                </span>
              </div>
            </div>

            <div className="relative aspect-[3/4] w-full max-h-[72vh] bg-[#06080D] flex items-center justify-center overflow-hidden">
              <img
                key={hoveredPic.pictureUrl || hoveredPic.thumbnailUrl}
                src={hoveredPic.pictureUrl || hoveredPic.thumbnailUrl}
                alt={hoveredPic.title}
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    setLoupeDimensions({ width: img.naturalWidth, height: img.naturalHeight });
                  }
                }}
                onError={(e) =>
                  handleStrictThumbnailError(e, hoveredPic.pictureUrl, hoveredPic.thumbnailUrl)
                }
                className="w-full h-full object-contain"
              />
            </div>

            <div className="px-3.5 py-1.5 border-t border-[#262C42] bg-[#0A0C12] flex items-center justify-between text-[11px] text-zinc-400">
              <span className="font-mono text-[10px] text-zinc-400">
                {hoveredPic.sourceSiteName || hoveredPic.sourceSite || 'PornPics'}
              </span>
              <span className="text-[10px] text-violet-300 font-medium">
                Hold <kbd className="px-1 py-0.2 rounded bg-zinc-900 border border-zinc-700 font-mono">Space</kbd> to peek &bull; Release to close
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Sentinel element for infinite scroll observer */}
      <div ref={sentinelRef} className="h-4 w-full pointer-events-none" aria-hidden="true" />

      {/* Bottom Loading Indicator */}
      {isLoadingMore && (
        <div className="mt-4 flex flex-col items-center justify-center p-5 bg-zinc-900/90 border border-zinc-800 rounded-xl text-center shadow-lg animate-pulse">
          <div className="w-7 h-7 border-3 border-fuchsia-500 border-t-transparent rounded-full animate-spin mb-2" />
          <span className="text-sm font-semibold text-white">
            Fetching next batch of pictures from sites...
          </span>
          <span className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
            {pics.length} pictures currently in workspace
          </span>
        </div>
      )}

      {/* Bottom Pagination & Site Load More Bar */}
      <PaginationControlBar
        position="bottom"
        currentPage={safePage}
        totalPages={totalPages}
        pageSize={activePageSize}
        totalItems={totalItems}
        startIndex={totalItems > 0 ? startOffset + 1 : 0}
        endIndex={endOffset}
        itemLabel="photos"
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        pageSelectedCount={pageSelectedCount}
        pageItemCount={paginatedPics.length}
        onToggleSelectPage={onToggleSelectPage ? handleToggleSelectCurrentPage : undefined}
        hasMoreFromSites={hasMore}
        isLoadingMore={isLoadingMore}
        loadMoreBatchSize={loadMoreBatchSize}
        infiniteScroll={infiniteScroll}
        onToggleInfiniteScroll={onToggleInfiniteScroll}
        onChangeLoadMoreBatchSize={onChangeBatchSize}
        onLoadMoreFromSites={onLoadMore}
      />
    </div>
  );
};
