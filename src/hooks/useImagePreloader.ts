import { useEffect, useRef } from 'react';
import { preloadBatch, clearPreloadQueue } from '../utils/imagePreloader';
import { resolvePreloadThumbnailUrl } from '../utils/thumbnailUrl';
import {
  PicResult,
  GalleryItem,
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
} from '../types';

/**
 * Hook to pre-warm only lightweight thumbnails in the background in strict #1, #2, #3... order
 * based on the user's ImageLoadingSettings (thumbQuality: '300' | '460', batchSize, orderMode, enablePreload).
 * Never preloads full-resolution images.
 */
export function usePicPreloader(
  pics: PicResult[],
  settings: ImageLoadingSettings = DEFAULT_IMAGE_LOADING_SETTINGS,
  autoRowBatchSize = 15
) {
  const lastSignature = useRef<string>('');

  useEffect(() => {
    if (!settings.enablePreload || !pics || pics.length === 0) {
      clearPreloadQueue();
      lastSignature.current = '';
      return;
    }

    const count = settings.batchSize === 'auto' ? autoRowBatchSize : settings.batchSize;
    const firstThumb = resolvePreloadThumbnailUrl(
      pics[0]?.thumbnailUrl,
      pics[0]?.pictureUrl,
      settings.thumbQuality
    );
    const sig = `${settings.thumbQuality}:${settings.orderMode}:${count}:${pics.length}:${firstThumb}`;
    if (sig === lastSignature.current) return;
    lastSignature.current = sig;

    clearPreloadQueue();

    const topRowThumbUrls: string[] = [];
    const topSlice = pics.slice(0, count);
    for (const p of topSlice) {
      const thumb = resolvePreloadThumbnailUrl(
        p.thumbnailUrl,
        p.pictureUrl,
        settings.thumbQuality
      );
      if (thumb) topRowThumbUrls.push(thumb);
    }

    if (topRowThumbUrls.length > 0) {
      preloadBatch(topRowThumbUrls, 'high', settings.thumbQuality);
    }

    // If sequential or parallel preloading is active, queue the next row batch of thumbnails at normal priority
    if (pics.length > count) {
      const nextSlice = pics.slice(count, count * 2);
      const nextBatchThumbUrls: string[] = [];
      for (const p of nextSlice) {
        const thumb = resolvePreloadThumbnailUrl(
          p.thumbnailUrl,
          p.pictureUrl,
          settings.thumbQuality
        );
        if (thumb) nextBatchThumbUrls.push(thumb);
      }
      if (nextBatchThumbUrls.length > 0) {
        preloadBatch(nextBatchThumbUrls, 'normal', settings.thumbQuality);
      }
    }
  }, [
    pics,
    settings.enablePreload,
    settings.thumbQuality,
    settings.batchSize,
    settings.orderMode,
    autoRowBatchSize,
  ]);
}

/**
 * Hook to pre-warm only lightweight gallery cover thumbnails in strict #1, #2, #3... order
 * based on the user's ImageLoadingSettings. Never preloads coverHighRes full images.
 */
export function useGalleryPreloader(
  galleries: GalleryItem[],
  settings: ImageLoadingSettings = DEFAULT_IMAGE_LOADING_SETTINGS,
  autoRowBatchSize = 12
) {
  const lastSignature = useRef<string>('');

  useEffect(() => {
    if (!settings.enablePreload || !galleries || galleries.length === 0) {
      clearPreloadQueue();
      lastSignature.current = '';
      return;
    }

    const count = settings.batchSize === 'auto' ? autoRowBatchSize : settings.batchSize;
    const firstThumb = resolvePreloadThumbnailUrl(
      galleries[0]?.coverThumbnail,
      galleries[0]?.coverHighRes,
      settings.thumbQuality
    );
    const sig = `${settings.thumbQuality}:${settings.orderMode}:${count}:${galleries.length}:${firstThumb}`;
    if (sig === lastSignature.current) return;
    lastSignature.current = sig;

    clearPreloadQueue();

    const topRowThumbUrls: string[] = [];
    for (const g of galleries.slice(0, count)) {
      const thumb = resolvePreloadThumbnailUrl(
        g.coverThumbnail,
        g.coverHighRes,
        settings.thumbQuality
      );
      if (thumb) topRowThumbUrls.push(thumb);
    }

    if (topRowThumbUrls.length > 0) {
      preloadBatch(topRowThumbUrls, 'high', settings.thumbQuality);
    }

    if (galleries.length > count) {
      const nextBatchThumbUrls: string[] = [];
      for (const g of galleries.slice(count, count * 2)) {
        const thumb = resolvePreloadThumbnailUrl(
          g.coverThumbnail,
          g.coverHighRes,
          settings.thumbQuality
        );
        if (thumb) nextBatchThumbUrls.push(thumb);
      }
      if (nextBatchThumbUrls.length > 0) {
        preloadBatch(nextBatchThumbUrls, 'normal', settings.thumbQuality);
      }
    }
  }, [
    galleries,
    settings.enablePreload,
    settings.thumbQuality,
    settings.batchSize,
    settings.orderMode,
    autoRowBatchSize,
  ]);
}



