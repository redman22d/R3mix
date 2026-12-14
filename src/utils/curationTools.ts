import { PicResult } from '../types';

/**
 * Generates a canonical deduplication key for an image URL by stripping protocol,
 * query parameters, CDN shard prefixes, archive timestamps, and size tier folders
 * (e.g., /300/, /460/, /1280/, /thumbs/, /small/).
 */
export function getCanonicalUrlKey(rawUrl: string | undefined | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let cleaned = rawUrl.trim();
  if (!cleaned) return '';

  // Unwrap local /api/proxy-image?url=... if present
  if (cleaned.includes('/api/proxy-image')) {
    try {
      const parsed = new URL(cleaned, 'http://localhost');
      const inner = parsed.searchParams.get('url');
      if (inner) cleaned = inner;
    } catch {
      // ignore
    }
  }

  // Strip archive.org wrapper if present
  const archiveMatch = cleaned.match(/web\.archive\.org\/web\/\d+(?:im_)?\/(https?:\/\/.+)/i);
  if (archiveMatch?.[1]) {
    cleaned = archiveMatch[1];
  }

  try {
    const u = new URL(cleaned.startsWith('//') ? `https:${cleaned}` : cleaned);
    // Normalize hostname: strip www, cdni, cdn1..9, img1..9, media1..9 shard prefixes
    const hostParts = u.hostname.toLowerCase().split('.');
    const baseDomain = hostParts.length >= 2 ? hostParts.slice(-2).join('.') : u.hostname.toLowerCase();

    // Normalize pathname: strip size tiers (/300/, /460/, /1280/, /thumbs/, /thumb/, /small/, /medium/, /large/)
    const normalizedPath = u.pathname
      .toLowerCase()
      .replace(/\/(300|460|720|1080|1280|1920|thumbs?|small|medium|large)(?=\/)/g, '')
      .replace(/\/thumbs\/\d+x\d+(?=\/)/g, '')
      .replace(/[-_](300|460|720|1080|1280|thumb|small|medium|large)(?=\.[a-z0-9]+$)/i, '')
      .replace(/\/+/g, '/');

    // Keep last 2 path segments (usually gallery ID + filename) for strong CDN invariance
    const segments = normalizedPath.split('/').filter(Boolean);
    const tailKey = segments.length >= 2 ? segments.slice(-2).join('/') : normalizedPath;
    return `${baseDomain}:${tailKey}`;
  } catch {
    return cleaned
      .toLowerCase()
      .split('?')[0]
      .replace(/^https?:\/\//, '')
      .replace(/\/(300|460|1280|thumbs?)\//g, '/');
  }
}

/**
 * Generates a canonical identity key for a PicResult combining its primary pictureUrl key
 * and thumbnailUrl key.
 */
export function getCanonicalPicKey(pic: PicResult): string {
  const urlKey = getCanonicalUrlKey(pic.pictureUrl);
  if (urlKey) return urlKey;
  const thumbKey = getCanonicalUrlKey(pic.thumbnailUrl);
  if (thumbKey) return thumbKey;
  return `${(pic.sourceSite || 'src').toLowerCase()}:${(pic.title || '').trim().toLowerCase()}`;
}

/**
 * Scores a PicResult so deduplication retains the highest-resolution and richest metadata entry.
 */
function scorePicQuality(pic: PicResult): number {
  let score = 0;
  if (pic.pictureUrl && /\/1280\/|\/1920\/|full|orig/i.test(pic.pictureUrl)) score += 30;
  if (pic.pictureUrl && !pic.pictureUrl.includes('/av/')) score += 20;
  if (pic.thumbnailUrl && pic.thumbnailUrl !== pic.pictureUrl) score += 10;
  if (pic.galleryUrl) score += 10;
  if (pic.tags && pic.tags.length > 0) score += Math.min(10, pic.tags.length);
  if (pic.width && pic.height) score += 5;
  return score;
}

/**
 * Deduplicates an array of PicResult items in-place order, preserving the highest quality
 * entry when duplicate CDN assets or multi-tier thumbnails appear across pages.
 */
export function deduplicatePics(pics: PicResult[]): {
  uniquePics: PicResult[];
  removedCount: number;
  removedUrls: string[];
} {
  const seenMap = new Map<string, { index: number; pic: PicResult; score: number }>();
  const removedUrls: string[] = [];

  for (const pic of pics) {
    const key = getCanonicalPicKey(pic);
    const score = scorePicQuality(pic);
    const existing = seenMap.get(key);

    if (!existing) {
      seenMap.set(key, { index: seenMap.size, pic, score });
    } else {
      if (score > existing.score) {
        removedUrls.push(existing.pic.pictureUrl);
        seenMap.set(key, { index: existing.index, pic, score });
      } else {
        removedUrls.push(pic.pictureUrl);
      }
    }
  }

  const ordered = Array.from(seenMap.values())
    .sort((a, b) => a.index - b.index)
    .map((entry, idx) => ({
      ...entry.pic,
      index: idx + 1,
    }));

  return {
    uniquePics: ordered,
    removedCount: pics.length - ordered.length,
    removedUrls,
  };
}
