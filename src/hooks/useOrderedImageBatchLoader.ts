import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { LoadingOrderMode } from '../types';

interface UseOrderedImageBatchLoaderOptions<T> {
  items: T[];
  /** Number of items per sequential row batch (10-20 recommended) */
  batchSize: number;
  /** 'sequential' loads row-by-row batches (#1, #2...); 'parallel' unlocks all batches immediately */
  orderMode?: LoadingOrderMode;
  /** Maximum time (ms) a single batch can wait before unlocking the next row batch */
  failsafeTimeoutMs?: number;
  /** Unique key extractor for each item */
  getItemKey: (item: T, index: number) => string | number;
}

export interface OrderedBatchLoaderState {
  /** Whether the image at 0-based array index is unlocked to attach its `src` attribute */
  isUnlocked: (index: number) => boolean;
  /** Whether the image at 0-based array index has finished downloading/decoding */
  isLoaded: (index: number) => boolean;
  /** Whether the image belongs to the very first visible top batch (high fetchPriority) */
  isTopBatch: (index: number) => boolean;
  /** Call when `<img onLoad>` fires for 0-based array index */
  markLoaded: (index: number) => void;
  /** Call when `<img onError>` settles after fallbacks for 0-based array index */
  markErrored: (index: number) => void;
  /** Call when IntersectionObserver detects user scrolled to a queued card */
  promoteIndex: (index: number) => void;
  /** Count of settled (loaded or errored) images */
  loadedCount: number;
  /** Count of currently unlocked images */
  unlockedCount: number;
  /** Total images in current view */
  totalCount: number;
  /** 1-based current active batch number */
  activeBatchNumber: number;
  /** Total number of row batches */
  totalBatches: number;
  /** True when all items in the list have finished loading */
  isAllLoaded: boolean;
}

/**
 * Coordinates deterministic row-by-row sequential image loading in batches of 10-30 items,
 * or parallel viewport loading when orderMode === 'parallel'.
 */
export function useOrderedImageBatchLoader<T>({
  items,
  batchSize,
  orderMode = 'sequential',
  failsafeTimeoutMs = 1200,
  getItemKey,
}: UseOrderedImageBatchLoaderOptions<T>): OrderedBatchLoaderState {
  const safeBatchSize = Math.max(1, batchSize);
  const totalCount = items.length;
  const totalBatches = Math.max(1, Math.ceil(totalCount / safeBatchSize));

  // Track which batch indices (0, 1, 2...) are unlocked
  const [unlockedBatches, setUnlockedBatches] = useState<Set<number>>(() => new Set([0]));
  // Coalesced render tick for settledKeysRef so 100 image loads don't trigger 100 full grid re-renders
  const [, setRenderTick] = useState(0);

  const settledKeysRef = useRef<Set<string | number>>(new Set());
  const unlockedBatchesRef = useRef<Set<number>>(new Set([0]));
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevFirstKeysRef = useRef<string>('');
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build stable array of keys for current items
  const itemKeys = useMemo(
    () => items.map((item, idx) => getItemKey(item, idx)),
    [items, getItemKey]
  );

  const itemKeysRef = useRef<(string | number)[]>(itemKeys);
  itemKeysRef.current = itemKeys;

  // Detect whether dataset was replaced (new search / filter / sort) vs appended (load more)
  useEffect(() => {
    if (items.length === 0) {
      prevFirstKeysRef.current = '';
      settledKeysRef.current = new Set();
      unlockedBatchesRef.current = new Set([0]);
      setUnlockedBatches(new Set([0]));
      setRenderTick((t) => t + 1);
      return;
    }

    const prefixSignature = itemKeys.slice(0, Math.min(5, itemKeys.length)).join('|');
    const prevPrefix = prevFirstKeysRef.current;

    if (!prevPrefix || !prefixSignature.startsWith(prevPrefix)) {
      // Dataset changed — reset to unlock Batch 0 (top visible rows) first
      prevFirstKeysRef.current = prefixSignature;
      settledKeysRef.current = new Set();
      unlockedBatchesRef.current = new Set([0]);
      setUnlockedBatches(new Set([0]));
      setRenderTick((t) => t + 1);
    } else {
      prevFirstKeysRef.current = prefixSignature;
    }
  }, [items.length, itemKeys]);

  // Helper to unlock the next sequential batch that isn't unlocked yet
  const unlockNextSequentialBatch = useCallback(() => {
    setUnlockedBatches((prev) => {
      for (let b = 0; b < totalBatches; b++) {
        if (!prev.has(b)) {
          const next = new Set(prev);
          next.add(b);
          unlockedBatchesRef.current = next;
          return next;
        }
      }
      return prev;
    });
  }, [totalBatches]);

  // Check if all currently unlocked batches have settled; if so, unlock the next batch
  const checkAndAdvanceBatches = useCallback(() => {
    const keys = itemKeysRef.current;
    const len = keys.length;
    if (len === 0) return;

    const currentUnlocked = unlockedBatchesRef.current;
    const currentSettled = settledKeysRef.current;
    const batchesTotal = Math.max(1, Math.ceil(len / safeBatchSize));

    if (currentUnlocked.size >= batchesTotal) return;

    let allUnlockedSettled = true;
    for (const batchIdx of currentUnlocked) {
      const start = batchIdx * safeBatchSize;
      const end = Math.min(start + safeBatchSize, len);
      for (let i = start; i < end; i++) {
        const key = keys[i];
        if (key !== undefined && !currentSettled.has(key)) {
          allUnlockedSettled = false;
          break;
        }
      }
      if (!allUnlockedSettled) break;
    }

    if (allUnlockedSettled) {
      unlockNextSequentialBatch();
    }
  }, [safeBatchSize, unlockNextSequentialBatch]);

  // Failsafe timer: if any image in the active batch is slow, advance to the next batch after failsafeTimeoutMs
  useEffect(() => {
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }

    if (orderMode === 'parallel' || totalCount === 0 || unlockedBatches.size >= totalBatches) {
      return;
    }

    failsafeTimerRef.current = setTimeout(() => {
      unlockNextSequentialBatch();
    }, failsafeTimeoutMs);

    return () => {
      if (failsafeTimerRef.current) {
        clearTimeout(failsafeTimerRef.current);
        failsafeTimerRef.current = null;
      }
    };
  }, [orderMode, unlockedBatches, totalCount, totalBatches, failsafeTimeoutMs, unlockNextSequentialBatch]);

  // Cleanup flush timer on unmount
  useEffect(() => {
    return () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      setRenderTick((t) => t + 1);
      checkAndAdvanceBatches();
    }, 110);
  }, [checkAndAdvanceBatches]);

  const markSettled = useCallback(
    (index: number) => {
      const key = itemKeysRef.current[index];
      if (key === undefined || settledKeysRef.current.has(key)) return;
      settledKeysRef.current.add(key);
      checkAndAdvanceBatches();
      scheduleFlush();
    },
    [checkAndAdvanceBatches, scheduleFlush]
  );

  const promoteIndex = useCallback(
    (index: number) => {
      const targetBatch = Math.floor(index / safeBatchSize);
      if (unlockedBatchesRef.current.has(targetBatch)) return;
      setUnlockedBatches((prev) => {
        if (prev.has(targetBatch)) return prev;
        const next = new Set(prev);
        next.add(targetBatch);
        unlockedBatchesRef.current = next;
        return next;
      });
    },
    [safeBatchSize]
  );

  const isUnlocked = useCallback(
    (index: number) => {
      if (orderMode === 'parallel') return true;
      const batchIdx = Math.floor(index / safeBatchSize);
      return unlockedBatches.has(batchIdx);
    },
    [orderMode, unlockedBatches, safeBatchSize]
  );

  const isLoaded = useCallback(
    (index: number) => {
      const key = itemKeys[index];
      return key !== undefined ? settledKeysRef.current.has(key) : false;
    },
    [itemKeys]
  );

  const isTopBatch = useCallback(
    (index: number) => {
      return index < safeBatchSize;
    },
    [safeBatchSize]
  );

  let loadedCount = 0;
  for (let i = 0; i < totalCount; i++) {
    if (settledKeysRef.current.has(itemKeys[i])) loadedCount++;
  }

  const unlockedCount = useMemo(() => {
    if (orderMode === 'parallel') return totalCount;
    let count = 0;
    for (const b of unlockedBatches) {
      const start = b * safeBatchSize;
      const end = Math.min(start + safeBatchSize, totalCount);
      if (end > start) count += end - start;
    }
    return count;
  }, [orderMode, unlockedBatches, safeBatchSize, totalCount]);

  return {
    isUnlocked,
    isLoaded,
    isTopBatch,
    markLoaded: markSettled,
    markErrored: markSettled,
    promoteIndex,
    loadedCount,
    unlockedCount,
    totalCount,
    activeBatchNumber: orderMode === 'parallel' ? totalBatches : Math.min(unlockedBatches.size, totalBatches),
    totalBatches,
    isAllLoaded: totalCount > 0 && loadedCount >= totalCount,
  };
}

