/**
 * High-Performance Thumbnail-Only Image Preloader & Cache Manager
 * Pre-fetches and asynchronously decodes only lightweight thumbnails off the main thread.
 */
import { ThumbnailQualityTier } from '../types';

const preloadedUrls = new Set<string>();
const failedUrls = new Set<string>();
const activePreloadQueue: string[] = [];
let isProcessingQueue = false;

const MAX_CONCURRENT_PRELOADS = 4;
let currentPreloadsInProgress = 0;

/**
 * Sanitizes a URL for the background preloader to guarantee full-res (/1280/) images are never preloaded.
 */
function enforceThumbnailOnlyUrl(url: string, tier: ThumbnailQualityTier = '300'): string {
  if (!url) return '';
  if (url.includes('/1280/')) {
    return url.replace('/1280/', `/${tier}/`);
  }
  return url;
}

/**
 * Clears any pending items in the background preload queue (e.g. when settings change or preload is disabled).
 */
export function clearPreloadQueue(): void {
  activePreloadQueue.length = 0;
}

/**
 * Preload and asynchronously decode a single thumbnail URL off the main thread.
 */
export function preloadImage(url: string, tier: ThumbnailQualityTier = '300'): Promise<boolean> {
  const safeThumbUrl = enforceThumbnailOnlyUrl(url, tier);
  if (!safeThumbUrl || preloadedUrls.has(safeThumbUrl)) {
    return Promise.resolve(true);
  }
  if (failedUrls.has(safeThumbUrl)) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    const finalizeDecode = (targetImg: HTMLImageElement, cachedKey: string) => {
      if (typeof targetImg.decode === 'function') {
        targetImg
          .decode()
          .catch(() => {})
          .finally(() => {
            preloadedUrls.add(cachedKey);
            resolve(true);
          });
      } else {
        preloadedUrls.add(cachedKey);
        resolve(true);
      }
    };

    img.onload = () => {
      finalizeDecode(img, safeThumbUrl);
    };

    img.onerror = () => {
      // Fallback: try proxy thumbnail URL (still strictly thumbnail-only, never full image)
      if (!safeThumbUrl.startsWith('/api/proxy-image')) {
        const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(safeThumbUrl)}`;
        const fallbackImg = new Image();
        fallbackImg.decoding = 'async';
        fallbackImg.onload = () => {
          finalizeDecode(fallbackImg, safeThumbUrl);
        };
        fallbackImg.onerror = () => {
          failedUrls.add(safeThumbUrl);
          resolve(false);
        };
        fallbackImg.src = proxyUrl;
      } else {
        failedUrls.add(safeThumbUrl);
        resolve(false);
      }
    };

    img.src = safeThumbUrl;
  });
}

/**
 * Process queue sequentially in small non-blocking idle batches off the main thread
 */
function processPreloadQueue(tier: ThumbnailQualityTier = '300') {
  if (isProcessingQueue || activePreloadQueue.length === 0) return;
  isProcessingQueue = true;

  const scheduleNextStep = (fn: () => void) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(fn, { timeout: 1200 });
    } else {
      setTimeout(fn, 60);
    }
  };

  const runNext = () => {
    while (currentPreloadsInProgress < MAX_CONCURRENT_PRELOADS && activePreloadQueue.length > 0) {
      const rawUrl = activePreloadQueue.shift();
      const nextUrl = rawUrl ? enforceThumbnailOnlyUrl(rawUrl, tier) : '';
      if (!nextUrl || preloadedUrls.has(nextUrl) || failedUrls.has(nextUrl)) continue;

      currentPreloadsInProgress++;
      preloadImage(nextUrl, tier).finally(() => {
        currentPreloadsInProgress--;
        if (activePreloadQueue.length > 0) {
          scheduleNextStep(runNext);
        } else if (currentPreloadsInProgress === 0) {
          isProcessingQueue = false;
        }
      });
    }

    if (activePreloadQueue.length === 0 && currentPreloadsInProgress === 0) {
      isProcessingQueue = false;
    }
  };

  scheduleNextStep(runNext);
}

/**
 * Preload a batch of thumbnail URLs based on the active thumbnail quality tier
 */
export function preloadBatch(
  urls: string[],
  priority: 'high' | 'normal' | 'low' = 'normal',
  tier: ThumbnailQualityTier = '300'
) {
  if (!urls || urls.length === 0) return;

  const validThumbUrls = urls
    .map((u) => enforceThumbnailOnlyUrl(u, tier))
    .filter((u) => u && !preloadedUrls.has(u) && !failedUrls.has(u));

  if (validThumbUrls.length === 0) return;

  if (priority === 'high') {
    activePreloadQueue.unshift(...validThumbUrls);
  } else {
    activePreloadQueue.push(...validThumbUrls);
  }

  processPreloadQueue(tier);
}

/**
 * Check if thumbnail URL has already been cached / preloaded
 */
export function isImagePreloaded(url: string): boolean {
  return preloadedUrls.has(url);
}

