import React, { useEffect, useRef } from 'react';

interface IndexedShimmerSkeletonProps {
  /** 1-based display index (#1, #2, #3...) */
  indexNumber: number;
  /** Whether this slot's batch is unlocked and actively downloading */
  isUnlocked: boolean;
  /** Whether this slot has finished loading */
  isLoaded: boolean;
  /** Compact mode for 10-column mini grid, 9-column gallery grid, or list thumbnails */
  compact?: boolean;
  /** Tiny mode for table/list row thumbnails */
  tiny?: boolean;
  /** Whether to show the #1, #2 index badge on the shimmer placeholder (defaults to true) */
  showIndexNumber?: boolean;
  /** Very low-resolution data URI thumbnail displayed with a blur-up effect while actual thumbnail is fetched */
  blurDataUri?: string;
  /** Callback when the user scrolls this queued slot into the visible viewport */
  onPromote?: () => void;
}

// Shared module-level IntersectionObserver to avoid creating hundreds of observers across large grids
type PromoteCallback = () => void;
const observerCallbacks = new WeakMap<Element, PromoteCallback>();
let sharedPromoteObserver: IntersectionObserver | null = null;

function getSharedPromoteObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null;
  if (!sharedPromoteObserver) {
    sharedPromoteObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = observerCallbacks.get(entry.target);
            if (cb) {
              observerCallbacks.delete(entry.target);
              sharedPromoteObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      { rootMargin: '220px 0px' }
    );
  }
  return sharedPromoteObserver;
}

export const IndexedShimmerSkeleton: React.FC<IndexedShimmerSkeletonProps> = React.memo(({
  indexNumber,
  isUnlocked,
  isLoaded,
  compact = false,
  tiny = false,
  showIndexNumber = true,
  blurDataUri,
  onPromote,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onPromoteRef = useRef(onPromote);
  onPromoteRef.current = onPromote;

  // Register queued card with the single shared IntersectionObserver
  useEffect(() => {
    if (isUnlocked || isLoaded || !onPromoteRef.current) return;
    const el = containerRef.current;
    const observer = getSharedPromoteObserver();
    if (!el || !observer) return;

    observerCallbacks.set(el, () => onPromoteRef.current?.());
    observer.observe(el);

    return () => {
      observerCallbacks.delete(el);
      observer.unobserve(el);
    };
  }, [isUnlocked, isLoaded]);

  if (tiny) {
    return (
      <div
        ref={containerRef}
        aria-hidden={isLoaded}
        className={`absolute inset-0 z-10 flex items-center justify-center overflow-hidden select-none pointer-events-none transition-opacity duration-500 ease-out ${
          isLoaded ? 'opacity-0' : 'opacity-100'
        } ${blurDataUri ? 'bg-zinc-950/20' : 'bg-zinc-900'}`}
      >
        {blurDataUri && (
          <img
            src={blurDataUri}
            alt=""
            aria-hidden="true"
            decoding="sync"
            className={`absolute inset-0 w-full h-full object-cover blur-md transition-transform duration-500 ease-out ${
              isLoaded ? 'scale-100' : 'scale-110'
            }`}
          />
        )}
        {showIndexNumber && (
          <span className="relative z-10 font-mono text-[10px] font-bold text-zinc-200 drop-shadow tabular-nums">
            #{indexNumber}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden={isLoaded}
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden select-none pointer-events-none transition-opacity duration-500 ease-out ${
        isLoaded ? 'opacity-0' : 'opacity-100'
      } ${blurDataUri ? 'bg-zinc-950/30' : 'bg-zinc-950'}`}
    >
      {/* Ultra-low-resolution Data URI Blur-Up Layer */}
      {blurDataUri && (
        <img
          src={blurDataUri}
          alt=""
          aria-hidden="true"
          decoding="sync"
          className={`absolute inset-0 w-full h-full object-cover blur-xl transition-transform duration-700 ease-out ${
            isLoaded ? 'scale-100' : 'scale-110'
          }`}
        />
      )}

      {/* Subtle dark vignette overlay so badge stays legible over the low-res blur-up preview */}
      {blurDataUri && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/15 to-black/35" />
      )}

      {/* Center Index Badge (#1, #2...) or clean minimal indicator */}
      {showIndexNumber ? (
        <div
          className={`relative z-10 flex flex-col items-center justify-center rounded-xl border backdrop-blur-md transition-transform duration-300 ${
            isLoaded ? 'scale-95' : 'scale-100'
          } ${
            isUnlocked
              ? 'bg-zinc-950/75 border-fuchsia-500/45 text-zinc-100 shadow-lg'
              : 'bg-zinc-950/60 border-white/10 text-zinc-300'
          } ${compact ? 'px-2 py-1 gap-0.5' : 'px-3 py-2 gap-1'}`}
        >
          <span
            className={`font-mono font-bold tracking-tight tabular-nums ${
              compact ? 'text-xs' : 'text-sm'
            } ${isUnlocked ? 'text-fuchsia-300' : 'text-zinc-300'}`}
          >
            #{indexNumber}
          </span>

          {!compact && (
            <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-400">
              {isUnlocked ? 'Blur-Up' : 'Queued'}
            </span>
          )}
        </div>
      ) : (
        <div className="relative z-10 w-6 h-1 rounded-full bg-white/20 backdrop-blur-sm" />
      )}
    </div>
  );
});

interface OrderedLoadingProgressBarProps {
  loadedCount: number;
  totalCount: number;
  activeBatchNumber: number;
  totalBatches: number;
  batchSize: number;
  isAllLoaded: boolean;
  thumbQuality?: '300' | '460';
  orderMode?: 'sequential' | 'parallel';
  onOpenSettings?: () => void;
}

export const OrderedLoadingProgressBar: React.FC<OrderedLoadingProgressBarProps> = ({
  loadedCount,
  totalCount,
  activeBatchNumber,
  totalBatches,
  batchSize,
  isAllLoaded,
  thumbQuality = '460',
  orderMode = 'sequential',
  onOpenSettings,
}) => {
  if (totalCount === 0 || isAllLoaded) return null;

  const pct = Math.min(100, Math.round((loadedCount / totalCount) * 100));
  const currentRangeEnd = Math.min(totalCount, activeBatchNumber * batchSize);
  const currentRangeStart = Math.max(1, (activeBatchNumber - 1) * batchSize + 1);

  return (
    <div className="mb-2 px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800/90 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-medium text-zinc-200">
          {orderMode === 'sequential' ? 'Loading Rows' : 'Parallel Loading'}
        </span>
        <span className="text-zinc-500 font-mono text-[11px] tabular-nums">
          {thumbQuality}px
          {orderMode === 'sequential' &&
            ` · Batch ${activeBatchNumber}/${totalBatches} (#${currentRangeStart}–#${currentRangeEnd})`}
        </span>
      </div>

      <div className="flex items-center gap-2.5 flex-1 max-w-xs justify-end">
        <div className="w-24 sm:w-32 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-fuchsia-500 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-zinc-300 font-semibold tabular-nums shrink-0">
          {loadedCount}/{totalCount} ({pct}%)
        </span>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[10px] font-medium transition-colors shrink-0"
          >
            Loader
          </button>
        )}
      </div>
    </div>
  );
};


