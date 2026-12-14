import React from 'react';
import { ThumbnailQualityTier } from '../types';

let globalDiskCacheAllThumbnails = false;

export function setGlobalDiskCacheAllThumbnails(enabled: boolean): void {
  globalDiskCacheAllThumbnails = enabled;
}

export function getGlobalDiskCacheAllThumbnails(): boolean {
  return globalDiskCacheAllThumbnails;
}

function wrapWithLocalDiskProxyIfEnabled(url: string): string {
  if (!url || !globalDiskCacheAllThumbnails) return url;
  if (url.startsWith('/api/proxy-image') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  return `/api/proxy-image?url=${encodeURIComponent(url)}`;
}

/**
 * Resolves a strict lightweight thumbnail URL for grid, list, gallery explorer,
 * and gallery modal views. Never returns a full-size 1280px+ URL when a
 * thumbnail path can be derived.
 */
export function resolveStrictThumbnailUrl(
  rawThumbUrl?: string,
  fallbackFullUrl?: string,
  tier: ThumbnailQualityTier = '460'
): string {
  const candidate = (rawThumbUrl || fallbackFullUrl || '').trim();
  if (!candidate) return '';

  let resolved = candidate;

  // PornPics CDN: supports /300/ and /460/ thumbnail tiers natively
  if (
    candidate.includes('cdni.pornpics.com') ||
    candidate.includes('/1280/') ||
    candidate.includes('/460/') ||
    candidate.includes('/300/')
  ) {
    resolved = candidate.replace(/\/(1280|460|300)\//, `/${tier}/`);
  } else if (rawThumbUrl && rawThumbUrl.includes('/thumbs/')) {
    // EroMe CDN: if candidate is full image but fallback/raw had /thumbs/, prefer /thumbs/
    resolved = rawThumbUrl;
  } else if (rawThumbUrl && rawThumbUrl.includes('babesource.com')) {
    // BabeSource CDN: prefer rawThumbUrl if it contains /thumbs/
    resolved = rawThumbUrl;
  }

  return wrapWithLocalDiskProxyIfEnabled(resolved);
}

/**
 * Strictly resolves a thumbnail-only URL for background preloading.
 * Guarantees that full-resolution images are never preloaded in the background:
 * - Converts PornPics CDN URLs (/1280/, /460/, /300/) to the configured thumbnail tier ('300' or '460').
 * - Uses dedicated thumbnail URLs when distinct from the full-res pictureUrl.
 * - Returns an empty string if only an unconvertible full-res URL is available.
 */
export function resolvePreloadThumbnailUrl(
  rawThumbUrl?: string,
  fallbackFullUrl?: string,
  tier: ThumbnailQualityTier = '300'
): string {
  const thumb = (rawThumbUrl || '').trim();
  const full = (fallbackFullUrl || '').trim();
  const candidate = thumb || full;
  if (!candidate) return '';

  // PornPics CDN: always force the configured thumbnail tier (/300/ or /460/), never /1280/
  if (
    candidate.includes('cdni.pornpics.com') ||
    candidate.includes('/1280/') ||
    candidate.includes('/460/') ||
    candidate.includes('/300/')
  ) {
    return wrapWithLocalDiskProxyIfEnabled(candidate.replace(/\/(1280|460|300)\//, `/${tier}/`));
  }

  // Dedicated thumbnail paths on EroMe / BabeSource / other providers
  if (
    thumb &&
    (thumb.includes('/thumbs/') ||
      thumb.includes('thumb') ||
      thumb.includes('small') ||
      (full && thumb !== full))
  ) {
    return wrapWithLocalDiskProxyIfEnabled(thumb);
  }

  // If rawThumbUrl was explicitly provided and doesn't look like a 1280p full asset, allow it
  if (thumb && !thumb.includes('/1280/')) {
    return wrapWithLocalDiskProxyIfEnabled(thumb);
  }

  return '';
}

/**
 * Fallback chain for thumbnail <img> elements in grids and modals:
 * 1. First retry via backend proxy with the THUMBNAIL URL (/api/proxy-image?url=<thumbUrl>)
 * 2. Only if proxied thumbnail fails, fallback to full image URL
 * 3. If direct full image fails, try proxied full image
 * 4. Call onFinalFail() so ordered batch scheduler advances cleanly
 */
export function handleStrictThumbnailError(
  e: React.SyntheticEvent<HTMLImageElement>,
  thumbUrl: string,
  fullPictureUrl?: string,
  onFinalFail?: () => void
): void {
  const target = e.currentTarget;
  const cleanThumb = thumbUrl || fullPictureUrl || '';

  // Step 1: Try proxied thumbnail first (avoids downloading full image unless thumb truly doesn't exist)
  if (cleanThumb && !target.dataset.triedThumbProxy) {
    target.dataset.triedThumbProxy = 'true';
    target.src = `/api/proxy-image?url=${encodeURIComponent(cleanThumb)}`;
    return;
  }

  // Step 2: Fallback to full image URL if different from thumbUrl
  if (
    fullPictureUrl &&
    fullPictureUrl !== cleanThumb &&
    !target.dataset.triedFullFallback
  ) {
    target.dataset.triedFullFallback = 'true';
    target.src = fullPictureUrl;
    return;
  }

  // Step 3: Try proxied full image as last resort
  if (
    fullPictureUrl &&
    fullPictureUrl !== cleanThumb &&
    !target.dataset.triedFullProxy
  ) {
    target.dataset.triedFullProxy = 'true';
    target.src = `/api/proxy-image?url=${encodeURIComponent(fullPictureUrl)}`;
    return;
  }

  // Step 4: Mark slot settled
  onFinalFail?.();
}
