import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import http from 'http';
import https from 'https';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

const ALLOWED_EXTERNAL_HOSTS = [
  'pornpics.com',
  'www.pornpics.com',
  'cdni.pornpics.com',
  'babesource.com',
  'www.babesource.com',
  'media.babesource.com',
  'erome.com',
  'www.erome.com',
  'sexhd.pics',
  'www.sexhd.pics',
  'vip.sexhd.pics',
  'web.archive.org',
];

function isAllowedProviderUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return (
      ALLOWED_EXTERNAL_HOSTS.includes(host) ||
      host.endsWith('.pornpics.com') ||
      host.endsWith('.babesource.com') ||
      host.endsWith('.erome.com') ||
      host.endsWith('.sexhd.pics')
    );
  } catch {
    return false;
  }
}

// Initialize Gemini API client
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

interface SearchItem {
  g_url?: string;
  t_url?: string;
  t_url_460?: string;
  h?: number;
  desc?: string;
  gid?: string;
  mid?: string;
  tid?: string;
}

interface PicResult {
  index: number;
  pictureUrl: string;
  thumbnailUrl: string;
  title: string;
  galleryUrl: string;
  gid?: string;
  ratio?: string;
  orientation?: 'portrait' | 'landscape' | 'square';
  imageType?: string;
  sourceGalleryTitle?: string;
  width?: number;
  height?: number;
  customName?: string;
  sourceSite?: 'pornpics' | 'babesource' | 'erome' | 'sexhd' | 'imported';
  sourceSiteName?: string;
  sourceSiteUrl?: string;
}

const COMMON_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/html, */*; q=0.01',
  'Referer': 'https://www.pornpics.com/',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cookie': 'pp_lang=en; age_confirmed=1; safe_search=0; R18=1; ppavauth=1; ppavnv=0; ppavr=1; ugeocode=US; ugeoregcode=CA;',
};

const BABESOURCE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Referer': 'https://babesource.com/',
  'Accept-Language': 'en-US,en;q=0.9',
};

const SEXHD_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Referer': 'https://sexhd.pics/mobile/',
  'Accept-Language': 'en-US,en;q=0.9',
};

const EROME_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Referer': 'https://www.erome.com/',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Helper: infer file extension / image type from URL
function extractImageType(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
}

// Helper: convert PornPics thumbnail URL to 1280px high-res URL
function toHighResUrl(url: string): string {
  if (!url) return '';
  let highRes = url;
  if (highRes.includes('/460/')) {
    highRes = highRes.replace('/460/', '/1280/');
  } else if (highRes.includes('/300/')) {
    highRes = highRes.replace('/300/', '/1280/');
  }
  return highRes;
}

// Helper: convert BabeSource thumbnail URL to high-res image URL
function toBabeSourceHighRes(thumbUrl: string): string {
  if (!thumbUrl) return '';
  let url = thumbUrl.trim();
  if (url.startsWith('//')) url = 'https:' + url;
  // Replace /thumbs/300x406/ or /thumbs/ with /
  return url.replace(/\/thumbs(\/\d+x\d+)?\//, '/');
}

// Helper: clean SexHD URLs from archive prefixes for metadata/display
function cleanSexHdUrl(url: string): string {
  if (!url) return '';
  let clean = url.trim();
  if (clean.startsWith('//')) clean = 'https:' + clean;
  const match = clean.match(/https:\/\/(www\.)?sexhd\.pics[^\s"']*/);
  if (match) {
    return match[0].replace('www.', '');
  }
  if (clean.startsWith('/web/')) {
    const inner = clean.replace(/^\/web\/\d+(im_)?\//, '');
    if (inner.startsWith('http')) return inner.replace('www.', '');
    return `https://sexhd.pics${inner.startsWith('/') ? '' : '/'}${inner}`;
  }
  if (clean.startsWith('/')) {
    return `https://sexhd.pics${clean}`;
  }
  return clean;
}

// Helper: clean SexHD Gallery link to original https://sexhd.pics URL
function cleanSexHdGalleryUrl(rawHref: string): string {
  if (!rawHref) return 'https://sexhd.pics/mobile/';
  const match = rawHref.match(/https:\/\/(www\.)?sexhd\.pics[^\s"']*/);
  if (match) return match[0].replace('www.', '');
  if (rawHref.startsWith('/web/')) {
    const inner = rawHref.replace(/^\/web\/\d+(im_)?\//, '');
    if (inner.startsWith('http')) return inner.replace('www.', '');
    return `https://sexhd.pics${inner.startsWith('/') ? '' : '/'}${inner}`;
  }
  if (rawHref.startsWith('http')) return rawHref;
  return `https://sexhd.pics${rawHref.startsWith('/') ? '' : '/'}${rawHref}`;
}

// Helper: canonical CDN deduplication key (strips protocol, query params, archive prefixes, and size folders)
function getCanonicalImageKey(rawUrl: string): string {
  if (!rawUrl) return '';
  let cleaned = rawUrl.trim();
  const archiveMatch = cleaned.match(/web\.archive\.org\/web\/\d+(?:im_)?\/(https?:\/\/.+)/i);
  if (archiveMatch?.[1]) {
    cleaned = archiveMatch[1];
  }
  try {
    const u = new URL(cleaned.startsWith('//') ? `https:${cleaned}` : cleaned);
    const hostParts = u.hostname.toLowerCase().split('.');
    const baseDomain = hostParts.length >= 2 ? hostParts.slice(-2).join('.') : u.hostname.toLowerCase();
    const normPath = u.pathname
      .toLowerCase()
      .replace(/\/(300|460|720|1080|1280|1920|thumbs?|small|medium|large)(?=\/)/g, '')
      .replace(/\/thumbs\/\d+x\d+(?=\/)/g, '')
      .replace(/[-_](300|460|720|1080|1280|thumb|small|medium|large)(?=\.[a-z0-9]+$)/i, '')
      .replace(/\/+/g, '/');
    const segments = normPath.split('/').filter(Boolean);
    const tailKey = segments.length >= 2 ? segments.slice(-2).join('/') : normPath;
    return `${baseDomain}:${tailKey}`;
  } catch {
    return cleaned.toLowerCase().split('?')[0].replace(/\/(300|460|1280|thumbs?)\//g, '/');
  }
}

// Helper: parse highest-resolution image candidate from lazy-load attributes or srcset
function extractBestImageSrc($el: cheerio.Cheerio<any>): string {
  if (!$el || $el.length === 0) return '';
  const isValidCandidate = (val?: string): val is string => {
    if (!val) return false;
    const t = val.trim();
    if (!t || t.startsWith('data:image/') || t.includes('blank.gif') || t.includes('spacer.gif') || t.includes('1x1')) {
      return false;
    }
    return true;
  };

  const lazyAttrs = [
    'data-src',
    'data-lazy-src',
    'data-original',
    'data-webp',
    'data-full',
    'data-highres',
    'poster',
  ];
  for (const attr of lazyAttrs) {
    const val = $el.attr(attr);
    if (isValidCandidate(val)) return val.trim();
  }

  const srcset = $el.attr('data-srcset') || $el.attr('srcset');
  if (srcset && typeof srcset === 'string') {
    let bestUrl = '';
    let bestScore = -1;
    for (const part of srcset.split(',')) {
      const tokens = part.trim().split(/\s+/);
      const urlCandidate = tokens[0];
      if (!isValidCandidate(urlCandidate)) continue;
      let score = 1;
      const descriptor = tokens[1] || '';
      if (descriptor.endsWith('w')) {
        score = parseInt(descriptor, 10) || 1;
      } else if (descriptor.endsWith('x')) {
        score = (parseFloat(descriptor) || 1) * 1000;
      }
      if (score > bestScore) {
        bestScore = score;
        bestUrl = urlCandidate;
      }
    }
    if (bestUrl) return bestUrl;
  }

  const directSrc = $el.attr('src');
  if (isValidCandidate(directSrc)) return directSrc.trim();
  return '';
}

// Helper: exponential backoff fetch with Retry-After header support for 429, 5xx, and timeouts
async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options: { retries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): Promise<Response> {
  const retries = options.retries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 400;
  const timeoutMs = options.timeoutMs ?? 10000;
  let lastError: any = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: init.signal || AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504 || res.status === 500) {
        if (attempt < retries) {
          let delayMs = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 220);
          const retryAfter = res.headers.get('retry-after');
          if (retryAfter) {
            const parsedSec = parseInt(retryAfter, 10);
            if (!isNaN(parsedSec) && parsedSec > 0 && parsedSec <= 15) {
              delayMs = parsedSec * 1000;
            }
          }
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const delayMs = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
    }
  }
  throw lastError || new Error(`Request failed after ${retries + 1} attempts: ${url}`);
}

// ==========================================
// PORNPICS.COM SCRAPER
// ==========================================

async function fetchPornPicsSearchPage(q: string, limit: number, offset: number): Promise<SearchItem[]> {
  const url = `https://www.pornpics.com/search/srch.php?q=${encodeURIComponent(
    q
  )}&limit=${limit}&offset=${offset}`;

  const res = await fetchWithRetry(
    url,
    { headers: COMMON_HEADERS },
    { retries: 3, baseDelayMs: 400, timeoutMs: 10000 }
  );

  if (!res.ok) {
    throw new Error(`PornPics search page returned status ${res.status}`);
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function scrapePornPicsGalleryPhotos(
  galleryUrl: string,
  picsPerGallery: number,
  fallbackTitle: string,
  gid?: string
): Promise<PicResult[]> {
  const targetUrl = galleryUrl.startsWith('http')
    ? galleryUrl
    : `https://www.pornpics.com${galleryUrl.startsWith('/') ? '' : '/'}${galleryUrl}`;

  try {
    const res = await fetchWithRetry(
      targetUrl,
      { headers: COMMON_HEADERS },
      { retries: 2, baseDelayMs: 350, timeoutMs: 10000 }
    );

    if (!res.ok) {
      return [];
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const galleryTitle = $('h1').first().text().trim() || fallbackTitle;

    const photos: PicResult[] = [];
    const seenHighRes = new Set<string>();

    const linkElements =
      $('li.thumbwook a.rel-link').length > 0
        ? $('li.thumbwook a.rel-link')
        : $('a.rel-link, #main a[href*="cdni.pornpics.com"], .thumbwook a');

    linkElements.each((_, el) => {
      if (photos.length >= picsPerGallery) return;

      const href = $(el).attr('href') || '';
      const img = $(el).find('img');
      const thumb = extractBestImageSrc(img);
      const alt = img.attr('alt') || galleryTitle;

      if (!href || href.includes('/av/') || thumb.includes('/av/')) return;

        const candidateUrl =
          href.includes('cdni.pornpics.com')
            ? href
            : thumb.includes('cdni.pornpics.com')
            ? thumb
            : href.startsWith('http') && !href.includes('/galleries/') && !href.includes('/channels/') && !href.includes('/pornstars/')
            ? href
            : '';

        if (candidateUrl) {
          const width = parseInt($(el).attr('data-pswp-width') || '0', 10);
          const height = parseInt($(el).attr('data-pswp-height') || '0', 10);

          let orientation: 'portrait' | 'landscape' | 'square' = 'portrait';
          if (width > 0 && height > 0) {
            if (width > height * 1.1) orientation = 'landscape';
            else if (height > width * 1.1) orientation = 'portrait';
            else orientation = 'square';
          }

          const highRes = toHighResUrl(candidateUrl);
          const canonicalKey = getCanonicalImageKey(highRes);
          if (seenHighRes.has(canonicalKey)) return;
          seenHighRes.add(canonicalKey);

          const ratio =
            width > 0 && height > 0
              ? (width / height).toFixed(2)
              : '0.67';

          photos.push({
            index: 0,
            pictureUrl: highRes,
            thumbnailUrl:
              thumb && !thumb.includes('/av/')
                ? thumb
                : highRes.replace('/1280/', '/460/'),
            title: alt,
            galleryUrl,
            gid,
            ratio,
            orientation,
            imageType: extractImageType(highRes),
            sourceGalleryTitle: galleryTitle,
            width: width || undefined,
            height: height || undefined,
            sourceSite: 'pornpics',
            sourceSiteName: 'PornPics',
            sourceSiteUrl: 'https://www.pornpics.com/',
          });
        }
      });

      if (photos.length > 0) return photos;
  } catch {
    // ignore
  }
  return [];
}

async function scrapePornPicsRealFirstPhoto(
  galleryUrl: string,
  fallbackTitle: string,
  gid?: string
): Promise<PicResult | null> {
  const photos = await scrapePornPicsGalleryPhotos(galleryUrl, 1, fallbackTitle, gid);
  return photos.length > 0 ? photos[0] : null;
}

async function executePornPicsSearch(
  q: string,
  galleriesTarget: number,
  offset: number,
  picsPerGallery: number,
  mode: 'galleries' | 'deep'
): Promise<{ pics: PicResult[]; hasMore: boolean; nextOffset: number }> {
  let cleanQ = (q || '').trim();
  const tagMatch = cleanQ.match(/pornpics\.com\/(tags|channels|categories|pornstars|models)\/([^/?#]+)/i);
  if (tagMatch) {
    cleanQ = tagMatch[2].replace(/[-_+]/g, ' ');
  }

  // PornPics srch.php returns up to 50 items per page reliably.
  // Use chunked concurrent page fetching so requests from 50 up to 5,000 galleries complete fast and never stop at 50.
  const PAGE_STEP = 50;
  const totalPagesNeeded = Math.min(Math.max(Math.ceil((galleriesTarget + 50) / PAGE_STEP), 2), 110);
  const CHUNK_SIZE = galleriesTarget > 100 ? 8 : 4;
  const seenGalleryUrls = new Set<string>();
  const allSearchItems: SearchItem[] = [];
  let keepPaging = true;

  for (let startPage = 0; startPage < totalPagesNeeded && allSearchItems.length < galleriesTarget && keepPaging; startPage += CHUNK_SIZE) {
    const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - startPage);
    const pagePromises = Array.from({ length: chunkCount }, (_, i) => {
      const pageOffset = offset + (startPage + i) * PAGE_STEP;
      return fetchPornPicsSearchPage(cleanQ, PAGE_STEP, pageOffset).catch(() => [] as SearchItem[]);
    });

    const chunkPages = await Promise.all(pagePromises);
    let addedInChunk = 0;
    let emptyPageHit = false;

    for (const batch of chunkPages) {
      if (!Array.isArray(batch) || batch.length === 0) {
        emptyPageHit = true;
        continue;
      }
      for (const item of batch) {
        const key = item.g_url || item.t_url_460 || item.t_url || '';
        if (!key || seenGalleryUrls.has(key)) continue;
        seenGalleryUrls.add(key);
        allSearchItems.push(item);
        addedInChunk++;
        if (allSearchItems.length >= galleriesTarget) break;
      }
      if (allSearchItems.length >= galleriesTarget) break;
    }

    if (addedInChunk === 0 || (emptyPageHit && chunkPages[chunkPages.length - 1]?.length === 0)) {
      keepPaging = false;
      break;
    }
  }

  if (allSearchItems.length === 0) {
    return { pics: [], hasMore: false, nextOffset: offset };
  }

  const selectedGalleries = allSearchItems.slice(0, galleriesTarget);

  // Multi-image per gallery mode
  if (picsPerGallery > 1 || mode === 'deep') {
    const collectedPics: PicResult[] = [];
    const validGalleries = selectedGalleries.filter((item) => item.g_url);
    const BATCH_SIZE = 8;
    let galleryIndex = 0;

    while (galleryIndex < validGalleries.length) {
      const batch = validGalleries.slice(galleryIndex, galleryIndex + BATCH_SIZE);
      galleryIndex += batch.length;

      const batchResults = await Promise.all(
        batch.map(async (gallery) => {
          const scraped = await scrapePornPicsGalleryPhotos(
            gallery.g_url!,
            picsPerGallery,
            gallery.desc || q,
            gallery.gid
          );
          if (scraped.length > 0) return scraped;
          // Fallback to search item cover photo so gallery is never dropped
          const fallbackThumb = gallery.t_url_460 || gallery.t_url || '';
          if (fallbackThumb && !fallbackThumb.includes('/av/')) {
            const highRes = toHighResUrl(fallbackThumb);
            return [
              {
                index: 0,
                pictureUrl: highRes,
                thumbnailUrl: fallbackThumb,
                title: gallery.desc || `${q} photo`,
                galleryUrl: gallery.g_url!,
                gid: gallery.gid,
                ratio: '0.67',
                orientation: 'portrait' as const,
                imageType: extractImageType(highRes),
                sourceGalleryTitle: gallery.desc || q,
                sourceSite: 'pornpics' as const,
                sourceSiteName: 'PornPics',
                sourceSiteUrl: 'https://www.pornpics.com/',
              },
            ];
          }
          return [];
        })
      );

      for (const galPhotos of batchResults) {
        for (const photo of galPhotos) {
          collectedPics.push(photo);
        }
      }
    }

    return {
      pics: collectedPics,
      hasMore: keepPaging || allSearchItems.length > galleriesTarget,
      nextOffset: offset + selectedGalleries.length,
    };
  }

  // 1-image per gallery mode
  const pics: PicResult[] = [];
  let itemIdx = 0;
  const RESOLVE_CHUNK = 10;

  while (itemIdx < selectedGalleries.length) {
    const chunk = selectedGalleries.slice(itemIdx, itemIdx + RESOLVE_CHUNK);
    itemIdx += chunk.length;

    const chunkResults = await Promise.all(
      chunk.map(async (item): Promise<PicResult | null> => {
        const thumb = item.t_url_460 || item.t_url || '';
        if (thumb && !thumb.includes('/av/') && thumb.includes('cdni.pornpics.com')) {
          const highRes = toHighResUrl(thumb);
          const h = item.h || 300;
          let orientation: 'portrait' | 'landscape' | 'square' = 'portrait';
          if (h > 340) orientation = 'portrait';
          else if (h < 260) orientation = 'landscape';
          else orientation = 'square';

          return {
            index: 0,
            pictureUrl: highRes,
            thumbnailUrl: thumb,
            title: item.desc || `${q} photo`,
            galleryUrl: item.g_url || '',
            gid: item.gid,
            ratio: (300 / h).toFixed(2),
            orientation,
            imageType: extractImageType(highRes),
            sourceGalleryTitle: item.desc || q,
            width: 300,
            height: h,
            sourceSite: 'pornpics',
            sourceSiteName: 'PornPics',
            sourceSiteUrl: 'https://www.pornpics.com/',
          };
        } else if (item.g_url) {
          try {
            const realPhoto = await scrapePornPicsRealFirstPhoto(item.g_url, item.desc || q, item.gid);
            if (realPhoto && !realPhoto.pictureUrl.includes('/av/')) {
              return realPhoto;
            }
          } catch {}
        }
        return null;
      })
    );

    for (const resItem of chunkResults) {
      if (resItem) {
        pics.push(resItem);
      }
    }
  }

  return {
    pics,
    hasMore: keepPaging || allSearchItems.length > galleriesTarget,
    nextOffset: offset + selectedGalleries.length,
  };
}

// ==========================================
// BABESOURCE.COM SCRAPER
// ==========================================

async function fetchBabeSourceSearchPage(q: string, pageNum: number): Promise<string> {
  const encodedQuery = encodeURIComponent(q.trim()).replace(/%20/g, '+');
  const url =
    pageNum > 1
      ? `https://babesource.com/search/photos/${encodedQuery}/page${pageNum}.html`
      : `https://babesource.com/search/photos/${encodedQuery}/`;

  const res = await fetchWithRetry(
    url,
    { headers: BABESOURCE_HEADERS },
    { retries: 2, baseDelayMs: 400, timeoutMs: 10000 }
  );

  if (!res.ok) {
    if (res.status === 404) return '';
    throw new Error(`BabeSource returned status ${res.status}`);
  }

  return await res.text();
}

async function scrapeBabeSourceGalleryPhotos(
  galleryUrl: string,
  picsPerGallery: number,
  fallbackTitle: string
): Promise<PicResult[]> {
  try {
    const res = await fetchWithRetry(
      galleryUrl,
      { headers: BABESOURCE_HEADERS },
      { retries: 2, baseDelayMs: 350, timeoutMs: 10000 }
    );

    if (!res.ok) {
      return [];
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const galleryTitle = $('h1').first().text().trim() || fallbackTitle;

    const photos: PicResult[] = [];
    const seenUrls = new Set<string>();

    $('a[href*="/media/galleries/"], a[href*="media.babesource.com"], img[src*="media.babesource.com"]').each(
      (_, el) => {
        if (photos.length >= picsPerGallery) return;

        const href = $(el).attr('href') || $(el).attr('src') || '';
        const img = $(el).is('img') ? $(el) : $(el).find('img').first();
        const rawThumb = extractBestImageSrc(img) || href;
        const alt = img.attr('alt') || galleryTitle;

        if (!href && !rawThumb) return;

        const cleanThumb = rawThumb.startsWith('http')
          ? rawThumb
          : rawThumb.startsWith('//')
          ? `https:${rawThumb}`
          : `https://babesource.com${rawThumb.startsWith('/') ? '' : '/'}${rawThumb}`;

        const rawHigh = href
          ? href.startsWith('http')
            ? href
            : href.startsWith('//')
            ? `https:${href}`
            : `https://babesource.com${href.startsWith('/') ? '' : '/'}${href}`
          : toBabeSourceHighRes(cleanThumb);

        const highRes = toBabeSourceHighRes(rawHigh);
        const canonicalKey = getCanonicalImageKey(highRes);
        if (seenUrls.has(canonicalKey)) return;
        seenUrls.add(canonicalKey);

        photos.push({
          index: 0,
          pictureUrl: highRes,
          thumbnailUrl: cleanThumb,
          title: alt || `${galleryTitle} - Photo #${photos.length + 1}`,
          galleryUrl,
          ratio: '0.74',
          orientation: 'portrait',
          imageType: extractImageType(highRes),
          sourceGalleryTitle: galleryTitle,
          width: 300,
          height: 406,
          sourceSite: 'babesource',
          sourceSiteName: 'BabeSource',
          sourceSiteUrl: 'https://babesource.com/',
        });
      }
    );

    if (photos.length > 0) return photos;
  } catch {
    // ignore
  }
  return [];
}

async function executeBabeSourceSearch(
  q: string,
  galleriesTarget: number,
  offset: number,
  picsPerGallery: number,
  mode: 'galleries' | 'deep'
): Promise<{ pics: PicResult[]; hasMore: boolean; nextOffset: number }> {
  try {
    // BabeSource returns ~75 galleries per page; fetch in concurrent chunks up to 5,000 galleries
    const startPage = Math.floor(offset / 75) + 1;
    const totalPagesNeeded = Math.min(Math.max(Math.ceil(galleriesTarget / 65) + 2, 3), 80);
    const CHUNK_SIZE = galleriesTarget > 150 ? 6 : 3;
    const collectedGalleries: { url: string; title: string; thumb: string; highRes: string }[] = [];
    const seenHighRes = new Set<string>();
    let hasMorePages = true;

    for (let pOffset = 0; pOffset < totalPagesNeeded && collectedGalleries.length < galleriesTarget && hasMorePages; pOffset += CHUNK_SIZE) {
      const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - pOffset);
      const htmlPages = await Promise.all(
        Array.from({ length: chunkCount }, (_, i) =>
          fetchBabeSourceSearchPage(q, startPage + pOffset + i).catch(() => '')
        )
      );

      let addedInChunk = 0;
      for (const html of htmlPages) {
        if (!html) continue;
        const $ = cheerio.load(html);
        const cards = $('a[href*="/galleries/"]:has(img)');
        if (cards.length === 0) continue;

        cards.each((_, el) => {
          let href = $(el).attr('href') || '';
          if (href.startsWith('//')) href = 'https:' + href;
          else if (href.startsWith('/')) href = `https://babesource.com${href}`;

          const img = $(el).find('img');
          let thumb = extractBestImageSrc(img);
          if (thumb.startsWith('//')) thumb = 'https:' + thumb;

          const title = img.attr('alt') || $(el).text().trim() || `${q} BabeSource`;
          const highRes = toBabeSourceHighRes(thumb);
          const canonicalKey = getCanonicalImageKey(highRes);

          if (highRes && !seenHighRes.has(canonicalKey)) {
            seenHighRes.add(canonicalKey);
            collectedGalleries.push({
              url: href,
              title,
              thumb,
              highRes,
            });
            addedInChunk++;
          }
        });
      }

      if (addedInChunk === 0) {
        hasMorePages = false;
        break;
      }
    }

    if (collectedGalleries.length === 0) {
      return { pics: [], hasMore: false, nextOffset: offset };
    }

    const selectedGalleries = collectedGalleries.slice(0, galleriesTarget);

    // Multi-photo deep mode for BabeSource
    if (picsPerGallery > 1 || mode === 'deep') {
      const photos: PicResult[] = [];
      const BATCH_SIZE = 8;
      let gIdx = 0;

      while (gIdx < selectedGalleries.length) {
        const batch = selectedGalleries.slice(gIdx, gIdx + BATCH_SIZE);
        gIdx += batch.length;

        const batchResults = await Promise.all(
          batch.map(async (g) => {
            const scraped = await scrapeBabeSourceGalleryPhotos(g.url, picsPerGallery, g.title);
            if (scraped.length > 0) return scraped;
            // Fallback to gallery cover photo so gallery is never missing
            return [
              {
                index: 0,
                pictureUrl: g.highRes,
                thumbnailUrl: g.thumb,
                title: g.title,
                galleryUrl: g.url,
                ratio: '0.74',
                orientation: 'portrait' as const,
                imageType: extractImageType(g.highRes),
                sourceGalleryTitle: g.title,
                width: 300,
                height: 406,
                sourceSite: 'babesource' as const,
                sourceSiteName: 'BabeSource',
                sourceSiteUrl: 'https://babesource.com/',
              },
            ];
          })
        );

        for (const galPics of batchResults) {
          for (const p of galPics) {
            photos.push(p);
          }
        }
      }

      return {
        pics: photos,
        hasMore: hasMorePages || collectedGalleries.length > galleriesTarget,
        nextOffset: offset + selectedGalleries.length,
      };
    }

    // 1-photo per gallery mode for BabeSource (direct high-res from thumb)
    const pics: PicResult[] = selectedGalleries.map((g) => ({
      index: 0,
      pictureUrl: g.highRes,
      thumbnailUrl: g.thumb,
      title: g.title,
      galleryUrl: g.url,
      ratio: '0.74',
      orientation: 'portrait',
      imageType: extractImageType(g.highRes),
      sourceGalleryTitle: g.title,
      width: 300,
      height: 406,
      sourceSite: 'babesource',
      sourceSiteName: 'BabeSource',
      sourceSiteUrl: 'https://babesource.com/',
    }));

    return {
      pics,
      hasMore: hasMorePages || collectedGalleries.length > galleriesTarget,
      nextOffset: offset + selectedGalleries.length,
    };
  } catch (err) {
    console.warn('BabeSource search error:', err);
    return { pics: [], hasMore: false, nextOffset: offset };
  }
}

// ==========================================
// SEXHD.PICS (MOBILE) SCRAPER - MULTI-PAGE CACHED WITH RELEVANCE SCORING
// ==========================================

const SEXHD_MOBILE_ARCHIVE_PAGES = [
  'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/',
  'https://web.archive.org/web/20240426220711/https://www.sexhd.pics/mobile/2/',
  'https://web.archive.org/web/20240124075730/https://www.sexhd.pics/mobile/3/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/4/',
  'https://web.archive.org/web/20240408133651/https://www.sexhd.pics/mobile/5/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/6/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/7/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/8/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/9/',
  'https://web.archive.org/web/20240426220631/https://www.sexhd.pics/mobile/10/'
];

let cachedSexHDPhotos: (PicResult & { searchable: string })[] | null = null;
let isSexHDLoading = false;

async function getSexHDPhotosPool(): Promise<(PicResult & { searchable: string })[]> {
  if (cachedSexHDPhotos && cachedSexHDPhotos.length > 0) {
    return cachedSexHDPhotos;
  }

  if (isSexHDLoading) {
    // Wait for in-flight fetch
    while (isSexHDLoading) {
      await new Promise((r) => setTimeout(r, 150));
      if (cachedSexHDPhotos && cachedSexHDPhotos.length > 0) return cachedSexHDPhotos;
    }
  }

  isSexHDLoading = true;
  try {
    const list: (PicResult & { searchable: string })[] = [];
    const settled = await Promise.allSettled(
      SEXHD_MOBILE_ARCHIVE_PAGES.map(async (pageUrl) => {
        const res = await fetch(pageUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          signal: AbortSignal.timeout(9000),
        });
        if (!res.ok) return [];
        const html = await res.text();
        const $ = cheerio.load(html);
        const pagePhotos: (PicResult & { searchable: string })[] = [];

        $('a:has(img)').each((_, el) => {
          const rawHref = $(el).attr('href') || '';
          const img = $(el).find('img');
          let rawSrc = img.attr('src') || img.attr('data-src') || '';
          const alt = (img.attr('alt') || $(el).text() || '').trim();

          if (!rawSrc) return;

          if (rawSrc.startsWith('/web/')) {
            rawSrc = `https://web.archive.org${rawSrc}`;
          } else if (rawSrc.startsWith('//')) {
            rawSrc = `https:${rawSrc}`;
          }

          pagePhotos.push({
            index: 0,
            pictureUrl: rawSrc,
            thumbnailUrl: rawSrc,
            title: alt || 'SexHD.pics Mobile Photo',
            galleryUrl: cleanSexHdGalleryUrl(rawHref),
            ratio: '0.67',
            orientation: 'portrait',
            imageType: extractImageType(rawSrc),
            sourceGalleryTitle: alt || 'SexHD.pics Mobile Gallery',
            width: 300,
            height: 450,
            sourceSite: 'sexhd',
            sourceSiteName: 'SexHD.pics',
            sourceSiteUrl: 'https://sexhd.pics/mobile/',
            searchable: `${alt} ${rawHref} ${rawSrc}`.toLowerCase(),
          });
        });

        return pagePhotos;
      })
    );

    const seenUrls = new Set<string>();
    for (const res of settled) {
      if (res.status === 'fulfilled') {
        for (const item of res.value) {
          if (!seenUrls.has(item.pictureUrl)) {
            seenUrls.add(item.pictureUrl);
            list.push(item);
          }
        }
      }
    }

    if (list.length > 0) {
      cachedSexHDPhotos = list;
    }
    return list;
  } catch (err) {
    console.warn('Failed to load SexHD archive photos:', err);
    return [];
  } finally {
    isSexHDLoading = false;
  }
}

async function fetchSexHDModelGallery(slug: string, picsPerGallery: number = 1): Promise<PicResult[]> {
  const urls = [
    `https://web.archive.org/web/20231219035416/https://sexhd.pics/gallery/${slug}/`,
    `https://web.archive.org/web/20231219035416/https://sexhd.pics/gallery/${slug}/2/`,
    `https://web.archive.org/web/20231219035416/https://sexhd.pics/tag/${slug}/`
  ];

  const photos: PicResult[] = [];
  const seen = new Set<string>();

  for (const u of urls) {
    try {
      const res = await fetch(u, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) continue;
      const html = await res.text();
      const $ = cheerio.load(html);

      $('a:has(img)').each((_, el) => {
        const rawHref = $(el).attr('href') || '';
        const img = $(el).find('img');
        let rawSrc = img.attr('src') || img.attr('data-src') || '';
        const alt = (img.attr('alt') || $(el).text() || '').trim();
        if (!rawSrc) return;

        if (rawSrc.startsWith('/web/')) {
          rawSrc = `https://web.archive.org${rawSrc}`;
        } else if (rawSrc.startsWith('//')) {
          rawSrc = `https:${rawSrc}`;
        }

        const cleanGallery = cleanSexHdGalleryUrl(rawHref);

        if (!seen.has(rawSrc)) {
          seen.add(rawSrc);
          photos.push({
            index: 0,
            pictureUrl: rawSrc,
            thumbnailUrl: rawSrc,
            title: alt || `${slug.replace(/-/g, ' ')} SexHD Photo`,
            galleryUrl: cleanGallery,
            ratio: '0.67',
            orientation: 'portrait',
            imageType: extractImageType(rawSrc),
            sourceGalleryTitle: alt || `${slug.replace(/-/g, ' ')} SexHD Gallery`,
            width: 300,
            height: 450,
            sourceSite: 'sexhd',
            sourceSiteName: 'SexHD.pics',
            sourceSiteUrl: `https://sexhd.pics/gallery/${slug}/`,
          });

          // If picsPerGallery > 1 and image contains sequence pattern (e.g. hd-model-7.jpg), generate additional shots
          if (picsPerGallery > 1 && rawSrc.match(/hd-[a-z0-9-]+-(\d+)\.(jpg|webp|jpeg)/i)) {
            const match = rawSrc.match(/(.*?hd-[a-z0-9-]+-)(\d+)(\.(jpg|webp|jpeg).*)/i);
            if (match) {
              const prefix = match[1];
              const ext = match[3];
              const maxToAdd = Math.min(picsPerGallery, 15);
              for (let num = 1; num <= maxToAdd; num++) {
                const subUrl = `${prefix}${num}${ext}`;
                if (!seen.has(subUrl)) {
                  seen.add(subUrl);
                  photos.push({
                    index: 0,
                    pictureUrl: subUrl,
                    thumbnailUrl: subUrl,
                    title: `${alt} - Shot #${num}`,
                    galleryUrl: cleanGallery,
                    ratio: '0.67',
                    orientation: 'portrait',
                    imageType: extractImageType(subUrl),
                    sourceGalleryTitle: alt || `${slug.replace(/-/g, ' ')} SexHD Gallery`,
                    width: 300,
                    height: 450,
                    sourceSite: 'sexhd',
                    sourceSiteName: 'SexHD.pics',
                    sourceSiteUrl: `https://sexhd.pics/gallery/${slug}/`,
                  });
                }
              }
            }
          }
        }
      });
    } catch {}
  }
  return photos;
}

async function fetchSexHDSearch(
  q: string,
  targetCount: number,
  offset: number,
  picsPerGallery: number
): Promise<{ pics: PicResult[]; hasMore: boolean; nextOffset: number; isCloudflareBlocked?: boolean }> {
  try {
    const rawQ = q.trim().toLowerCase();
    const slug = rawQ.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    // 1. Check if direct model/gallery URL matches (e.g. /gallery/angela-white/)
    let modelPhotos: PicResult[] = [];
    if (slug.length >= 2) {
      modelPhotos = await fetchSexHDModelGallery(slug, picsPerGallery);
    }

    if (modelPhotos.length > 0) {
      const sliced = modelPhotos.slice(offset, offset + targetCount);
      return {
        pics: sliced,
        hasMore: offset + sliced.length < modelPhotos.length,
        nextOffset: offset + sliced.length,
        isCloudflareBlocked: false,
      };
    }

    // 2. Otherwise search across multi-page SexHD archive index with token scoring
    const allPhotos = await getSexHDPhotosPool();
    if (allPhotos.length === 0) {
      return { pics: [], hasMore: false, nextOffset: offset, isCloudflareBlocked: false };
    }

    const queryTokens = rawQ
      .split(/[\s+-_,]+/)
      .filter((tok) => tok.length >= 2);

    const scored: { item: PicResult; score: number }[] = [];

    for (const photo of allPhotos) {
      let score = 0;
      if (rawQ.length >= 2 && photo.searchable.includes(rawQ)) {
        score += 100;
      }
      if (queryTokens.length > 0) {
        let matchedCount = 0;
        for (const tok of queryTokens) {
          if (photo.searchable.includes(tok)) {
            score += 20;
            matchedCount++;
          }
        }
        if (matchedCount === queryTokens.length) {
          score += 40;
        }
      }

      if (score > 0) {
        scored.push({ item: photo, score });
      }
    }

    // Sort matching results by highest relevance score
    scored.sort((a, b) => b.score - a.score);

    let matchedList = scored.map((s) => s.item);

    // Only fall back to general archive pool if query is generic/default (never pollute specific searches with unrelated photos)
    const isGenericQuery = ['naked', 'nude', 'all', 'sex', 'sexhd', 'sexhd.pics', 'porn', 'girls', 'babe', 'babes', 'hot'].includes(rawQ);
    if (matchedList.length === 0 && isGenericQuery) {
      matchedList = allPhotos;
    }

    const sliced = matchedList.slice(offset, offset + targetCount);
    return {
      pics: sliced,
      hasMore: offset + sliced.length < matchedList.length,
      nextOffset: offset + sliced.length,
      isCloudflareBlocked: false,
    };
  } catch (err) {
    console.warn('SexHD search error:', err);
    return { pics: [], hasMore: false, nextOffset: offset };
  }
}

// ==========================================
// EROME.COM SCRAPER (LIVE & HIGH ACCURACY)
// ==========================================

async function fetchEroMeSearchPage(
  q: string,
  page: number = 1
): Promise<{ url: string; title: string; thumb: string; highRes: string }[]> {
  try {
    const url = `https://www.erome.com/search?q=${encodeURIComponent(q)}&p=${page}`;
    const res = await fetchWithRetry(
      url,
      { headers: EROME_HEADERS },
      { retries: 2, baseDelayMs: 400, timeoutMs: 8500 }
    );
    if (!res.ok) return [];
    const html = await res.text();
    const $ = cheerio.load(html);
    const albums: { url: string; title: string; thumb: string; highRes: string }[] = [];

    $('div.album').each((_, el) => {
      const a = $(el).find('a.album-link');
      const href = a.attr('href') || '';
      const img = $(el).find('img');
      const thumb = extractBestImageSrc(img);
      const title = $(el).find('.album-title').text().trim() || img.attr('alt') || `${q} EroMe Album`;

      if (thumb && href) {
        const cleanHref = href.startsWith('http') ? href : `https://www.erome.com${href}`;
        // High-res version replaces /thumbs/ with /
        const highRes = thumb.replace('/thumbs/', '/');
        albums.push({
          url: cleanHref,
          title,
          thumb,
          highRes,
        });
      }
    });

    return albums;
  } catch (err) {
    console.warn('EroMe page fetch error:', err);
    return [];
  }
}

async function scrapeEroMeAlbumPhotos(
  albumUrl: string,
  maxPhotos: number,
  fallbackTitle: string
): Promise<PicResult[]> {
  try {
    const res = await fetchWithRetry(
      albumUrl,
      { headers: EROME_HEADERS },
      { retries: 2, baseDelayMs: 350, timeoutMs: 9000 }
    );
    if (!res.ok) {
      return [];
    }
    const html = await res.text();
    const $ = cheerio.load(html);
    const title =
      $('#album_title').text().trim() ||
      $('.page-title').first().text().trim() ||
      $('h1').first().text().trim() ||
      fallbackTitle;

    const photos: PicResult[] = [];
    const seen = new Set<string>();

    const pushEroMePhoto = (rawUrl: string) => {
      if (photos.length >= maxPhotos) return;
      let clean = (rawUrl || '').trim();
      if (
        !clean ||
        clean.includes('avatar') ||
        clean.includes('logo') ||
        clean.includes('icon') ||
        clean.startsWith('data:image')
      ) {
        return;
      }
      if (clean.startsWith('//')) clean = `https:${clean}`;
      else if (clean.startsWith('/')) clean = `https://www.erome.com${clean}`;

      let highRes = clean;
      let thumb = clean;
      if (clean.includes('/thumbs/')) {
        highRes = clean.replace('/thumbs/', '/');
        thumb = clean;
      }

      const canonicalKey = getCanonicalImageKey(highRes);
      if (!seen.has(canonicalKey)) {
        seen.add(canonicalKey);
        photos.push({
          index: photos.length + 1,
          pictureUrl: highRes,
          thumbnailUrl: thumb,
          title: `${title} - Photo #${photos.length + 1}`,
          galleryUrl: albumUrl,
          ratio: '0.67',
          orientation: 'portrait',
          imageType: extractImageType(highRes),
          sourceGalleryTitle: title,
          width: 800,
          height: 1200,
          sourceSite: 'erome',
          sourceSiteName: 'EroMe',
          sourceSiteUrl: 'https://www.erome.com/',
        });
      }
    };

    // 1. Primary EroMe album media items (.media-group div.img[data-src], img.img-front, video[poster])
    $('.media-group .img[data-src], .media-group img, .media-group video[poster]').each((_, el) => {
      const src = extractBestImageSrc($(el));
      pushEroMePhoto(src);
    });

    // 2. Fallback to any other album images if .media-group was empty
    if (photos.length === 0) {
      $('div.img[data-src], img.img-front, video[poster], img').each((_, el) => {
        if ($(el).hasClass('album-thumbnail')) return;
        const src = extractBestImageSrc($(el));
        pushEroMePhoto(src);
      });
    }

    if (photos.length > 0) return photos;
  } catch {
    // ignore
  }
  return [];
}

async function executeEroMeSearch(
  q: string,
  galleriesTarget: number,
  offset: number,
  picsPerGallery: number,
  mode: 'galleries' | 'deep'
): Promise<{ pics: PicResult[]; hasMore: boolean; nextOffset: number }> {
  try {
    const startPage = Math.floor(offset / 36) + 1;
    const totalPagesNeeded = Math.min(Math.max(Math.ceil(galleriesTarget / 30) + 2, 3), 80);
    const CHUNK_SIZE = galleriesTarget > 120 ? 5 : 3;
    const collectedAlbums: { url: string; title: string; thumb: string; highRes: string }[] = [];
    const seenAlbumUrls = new Set<string>();
    let hasMorePages = true;

    for (let pOffset = 0; pOffset < totalPagesNeeded && collectedAlbums.length < galleriesTarget && hasMorePages; pOffset += CHUNK_SIZE) {
      const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - pOffset);
      const chunkBatches = await Promise.all(
        Array.from({ length: chunkCount }, (_, i) =>
          fetchEroMeSearchPage(q, startPage + pOffset + i).catch(() => [])
        )
      );

      let addedInChunk = 0;
      for (const batch of chunkBatches) {
        if (!Array.isArray(batch) || batch.length === 0) continue;
        for (const alb of batch) {
          if (!alb.url || seenAlbumUrls.has(alb.url)) continue;
          seenAlbumUrls.add(alb.url);
          collectedAlbums.push(alb);
          addedInChunk++;
          if (collectedAlbums.length >= galleriesTarget) break;
        }
        if (collectedAlbums.length >= galleriesTarget) break;
      }

      if (addedInChunk === 0) {
        hasMorePages = false;
        break;
      }
    }

    if (collectedAlbums.length === 0) {
      return { pics: [], hasMore: false, nextOffset: offset };
    }

    const selectedAlbums = collectedAlbums.slice(0, galleriesTarget);

    if (picsPerGallery > 1 || mode === 'deep') {
      const deepPhotos: PicResult[] = [];
      const BATCH_SIZE = 8;
      let aIdx = 0;

      while (aIdx < selectedAlbums.length) {
        const batch = selectedAlbums.slice(aIdx, aIdx + BATCH_SIZE);
        aIdx += batch.length;

        const batchResults = await Promise.all(
          batch.map(async (alb) => {
            const scraped = await scrapeEroMeAlbumPhotos(alb.url, picsPerGallery, alb.title);
            if (scraped.length > 0) return scraped;
            // Fallback to album cover photo so album is never missing
            return [
              {
                index: 0,
                pictureUrl: alb.highRes,
                thumbnailUrl: alb.thumb,
                title: alb.title,
                galleryUrl: alb.url,
                ratio: '0.67',
                orientation: 'portrait' as const,
                imageType: extractImageType(alb.highRes),
                sourceGalleryTitle: alb.title,
                width: 800,
                height: 1200,
                sourceSite: 'erome' as const,
                sourceSiteName: 'EroMe',
                sourceSiteUrl: 'https://www.erome.com/',
              },
            ];
          })
        );

        for (const galPhotos of batchResults) {
          for (const photo of galPhotos) {
            deepPhotos.push(photo);
          }
        }
      }

      return {
        pics: deepPhotos,
        hasMore: hasMorePages || collectedAlbums.length > galleriesTarget,
        nextOffset: offset + selectedAlbums.length,
      };
    }

    const pics: PicResult[] = selectedAlbums.map((alb, idx) => ({
      index: offset + idx + 1,
      pictureUrl: alb.highRes,
      thumbnailUrl: alb.thumb,
      title: alb.title,
      galleryUrl: alb.url,
      ratio: '0.67',
      orientation: 'portrait',
      imageType: extractImageType(alb.highRes),
      sourceGalleryTitle: alb.title,
      width: 800,
      height: 1200,
      sourceSite: 'erome',
      sourceSiteName: 'EroMe',
      sourceSiteUrl: 'https://www.erome.com/',
    }));

    return {
      pics,
      hasMore: hasMorePages || collectedAlbums.length > galleriesTarget,
      nextOffset: offset + selectedAlbums.length,
    };
  } catch (err) {
    console.warn('EroMe search error:', err);
    return { pics: [], hasMore: false, nextOffset: offset };
  }
}

// ==========================================
// RESULT COMBINATION & SORTING PRIORITY
// ==========================================

function combineAndPrioritizeResults(
  siteResults: {
    pornpics: PicResult[];
    babesource: PicResult[];
    erome: PicResult[];
    sexhd: PicResult[];
  },
  activeSites: string[],
  sitePriority: 'balanced' | 'pornpics' | 'babesource' | 'erome' | 'sexhd',
  maxPics: number,
  baseOffset: number
): PicResult[] {
  let combined: PicResult[] = [];

  if (sitePriority === 'balanced') {
    // Interleaved / Round-Robin mode:
    // Alternate 1 picture from each active site with results in turn
    const pools: { site: string; list: PicResult[] }[] = [];
    if (activeSites.includes('pornpics') && siteResults.pornpics.length > 0) {
      pools.push({ site: 'pornpics', list: [...siteResults.pornpics] });
    }
    if (activeSites.includes('babesource') && siteResults.babesource.length > 0) {
      pools.push({ site: 'babesource', list: [...siteResults.babesource] });
    }
    if (activeSites.includes('erome') && siteResults.erome.length > 0) {
      pools.push({ site: 'erome', list: [...siteResults.erome] });
    }
    if (activeSites.includes('sexhd') && siteResults.sexhd.length > 0) {
      pools.push({ site: 'sexhd', list: [...siteResults.sexhd] });
    }

    let round = 0;
    while (combined.length < maxPics && pools.some((p) => p.list.length > 0)) {
      const activePool = pools[round % pools.length];
      if (activePool.list.length > 0) {
        combined.push(activePool.list.shift()!);
      }
      round++;
    }
  } else if (sitePriority === 'pornpics') {
    combined = [
      ...siteResults.pornpics,
      ...siteResults.babesource,
      ...siteResults.erome,
      ...siteResults.sexhd,
    ].slice(0, maxPics);
  } else if (sitePriority === 'babesource') {
    combined = [
      ...siteResults.babesource,
      ...siteResults.pornpics,
      ...siteResults.erome,
      ...siteResults.sexhd,
    ].slice(0, maxPics);
  } else if (sitePriority === 'erome') {
    combined = [
      ...siteResults.erome,
      ...siteResults.pornpics,
      ...siteResults.babesource,
      ...siteResults.sexhd,
    ].slice(0, maxPics);
  } else if (sitePriority === 'sexhd') {
    combined = [
      ...siteResults.sexhd,
      ...siteResults.pornpics,
      ...siteResults.babesource,
      ...siteResults.erome,
    ].slice(0, maxPics);
  }

  // Re-index results sequentially starting at baseOffset
  return combined.map((pic, idx) => ({
    ...pic,
    index: baseOffset + idx + 1,
  }));
}

// ==========================================
// MULTI-TIER PERSISTENT DISK & MEMORY CACHE ENGINE + KEEP-ALIVE POOLING
// ==========================================
interface ServerCacheConfig {
  enabled: boolean;
  ttlSeconds: number;
  maxDiskSizeMb: number;
  cacheImagesOnDisk: boolean;
  keepAlivePooling: boolean;
}

const CACHE_ROOT_DIR = process.env.R4_CACHE_DIR
  ? path.resolve(process.env.R4_CACHE_DIR)
  : path.join(__dirname, '.cache');
const CACHE_JSON_DIR = path.join(CACHE_ROOT_DIR, 'json');
const CACHE_IMAGES_DIR = path.join(CACHE_ROOT_DIR, 'images');
const CACHE_CONFIG_PATH = path.join(CACHE_ROOT_DIR, 'cache-config.json');

function ensureCacheDirs(): void {
  try {
    fs.mkdirSync(CACHE_JSON_DIR, { recursive: true });
    fs.mkdirSync(CACHE_IMAGES_DIR, { recursive: true });
  } catch (err) {
    console.warn('Unable to create cache directories:', err);
  }
}
ensureCacheDirs();

let serverCacheConfig: ServerCacheConfig = {
  enabled: true,
  ttlSeconds: 86400, // 24 hours default
  maxDiskSizeMb: 1024, // 1 GB default
  cacheImagesOnDisk: true,
  keepAlivePooling: true,
};

// Load saved cache config from disk if available
try {
  if (fs.existsSync(CACHE_CONFIG_PATH)) {
    const raw = JSON.parse(fs.readFileSync(CACHE_CONFIG_PATH, 'utf-8'));
    serverCacheConfig = {
      ...serverCacheConfig,
      ...raw,
    };
  }
} catch {}

function saveServerCacheConfig(): void {
  try {
    ensureCacheDirs();
    fs.writeFileSync(CACHE_CONFIG_PATH, JSON.stringify(serverCacheConfig, null, 2), 'utf-8');
  } catch {}
}

// Persistent HTTP/HTTPS Keep-Alive Agents for faster scraping
const keepAliveHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 64,
  maxFreeSockets: 16,
});

const keepAliveHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 64,
  maxFreeSockets: 16,
});

http.globalAgent = keepAliveHttpAgent;
https.globalAgent = keepAliveHttpsAgent;

interface PrewarmHostStatus {
  host: string;
  label: string;
  reachable: boolean;
  latencyMs: number;
  lastChecked: number;
}

const PREWARM_TARGETS: { host: string; label: string; url: string; headers: Record<string, string> }[] = [
  { host: 'www.pornpics.com', label: 'PornPics.com', url: 'https://www.pornpics.com/', headers: COMMON_HEADERS },
  { host: 'cdni.pornpics.com', label: 'PornPics CDN', url: 'https://cdni.pornpics.com/', headers: COMMON_HEADERS },
  { host: 'babesource.com', label: 'BabeSource.com', url: 'https://babesource.com/', headers: BABESOURCE_HEADERS },
  { host: 'www.erome.com', label: 'EroMe.com', url: 'https://www.erome.com/', headers: EROME_HEADERS },
  { host: 'sexhd.pics', label: 'SexHD.pics', url: 'https://sexhd.pics/mobile/', headers: SEXHD_HEADERS },
];

let prewarmedHostsState: PrewarmHostStatus[] = PREWARM_TARGETS.map((t) => ({
  host: t.host,
  label: t.label,
  reachable: true,
  latencyMs: 0,
  lastChecked: 0,
}));

async function prewarmProviderConnections(): Promise<PrewarmHostStatus[]> {
  if (!serverCacheConfig.keepAlivePooling) {
    return prewarmedHostsState;
  }

  const results = await Promise.all(
    PREWARM_TARGETS.map(async (target) => {
      const start = Date.now();
      try {
        const res = await fetch(target.url, {
          method: 'HEAD',
          headers: {
            ...target.headers,
            Connection: 'keep-alive',
          },
          signal: AbortSignal.timeout(4500),
        });
        return {
          host: target.host,
          label: target.label,
          reachable: res.status > 0 && res.status < 504,
          latencyMs: Date.now() - start,
          lastChecked: Date.now(),
        };
      } catch {
        return {
          host: target.host,
          label: target.label,
          reachable: false,
          latencyMs: Date.now() - start,
          lastChecked: Date.now(),
        };
      }
    })
  );

  prewarmedHostsState = results;
  return results;
}

// Automatically pre-warm provider sockets in background after startup
setTimeout(() => {
  prewarmProviderConnections().catch(() => {});
}, 800);

const API_CACHE_MAX_ENTRIES = 250;
const apiResponseCache = new Map<string, { timestamp: number; payload: any }>();

let cacheSessionHits = 0;
let cacheSessionMisses = 0;
let imageCacheSessionHits = 0;
let imageCacheSessionMisses = 0;

function hashCacheKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function getEffectiveTtlMs(): number {
  if (serverCacheConfig.ttlSeconds === 0) {
    return Number.MAX_SAFE_INTEGER;
  }
  return serverCacheConfig.ttlSeconds * 1000;
}

function getCachedApiResponse(
  key: string,
  bypassCache: boolean = false
): { payload: any; source: 'memory' | 'disk' } | null {
  if (bypassCache || !serverCacheConfig.enabled) {
    cacheSessionMisses++;
    return null;
  }

  const ttlMs = getEffectiveTtlMs();

  // 1. Check L1 In-Memory Map
  const memEntry = apiResponseCache.get(key);
  if (memEntry) {
    if (Date.now() - memEntry.timestamp <= ttlMs) {
      cacheSessionHits++;
      return { payload: memEntry.payload, source: 'memory' };
    }
    apiResponseCache.delete(key);
  }

  // 2. Check L2 Persistent Disk JSON Cache
  try {
    const hash = hashCacheKey(key);
    const filePath = path.join(CACHE_JSON_DIR, `${hash}.json`);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.timestamp && parsed.payload) {
        if (Date.now() - parsed.timestamp <= ttlMs) {
          // Promote back into L1 memory
          if (apiResponseCache.size >= API_CACHE_MAX_ENTRIES) {
            const oldestKey = apiResponseCache.keys().next().value;
            if (oldestKey) apiResponseCache.delete(oldestKey);
          }
          apiResponseCache.set(key, { timestamp: parsed.timestamp, payload: parsed.payload });
          cacheSessionHits++;
          return { payload: parsed.payload, source: 'disk' };
        } else {
          try {
            fs.unlinkSync(filePath);
          } catch {}
        }
      }
    }
  } catch {}

  cacheSessionMisses++;
  return null;
}

function enforceDiskQuotaIfNeeded(): void {
  try {
    const maxBytes = (serverCacheConfig.maxDiskSizeMb || 1024) * 1024 * 1024;
    const allFiles: { fullPath: string; size: number; mtimeMs: number }[] = [];

    for (const dir of [CACHE_JSON_DIR, CACHE_IMAGES_DIR]) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        const fullPath = path.join(dir, name);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isFile()) {
            allFiles.push({ fullPath, size: stat.size, mtimeMs: stat.mtimeMs });
          }
        } catch {}
      }
    }

    let totalBytes = allFiles.reduce((acc, f) => acc + f.size, 0);
    if (totalBytes <= maxBytes) return;

    // Sort oldest first (LRU eviction)
    allFiles.sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const file of allFiles) {
      if (totalBytes <= maxBytes * 0.85) break;
      try {
        fs.unlinkSync(file.fullPath);
        totalBytes -= file.size;
      } catch {}
    }
  } catch {}
}

let writeCounterSinceQuotaCheck = 0;

function setCachedApiResponse(key: string, payload: any): void {
  if (!serverCacheConfig.enabled) return;

  const now = Date.now();
  if (apiResponseCache.size >= API_CACHE_MAX_ENTRIES) {
    const oldestKey = apiResponseCache.keys().next().value;
    if (oldestKey) apiResponseCache.delete(oldestKey);
  }
  apiResponseCache.set(key, { timestamp: now, payload });

  // Persist to disk asynchronously
  try {
    ensureCacheDirs();
    const hash = hashCacheKey(key);
    const filePath = path.join(CACHE_JSON_DIR, `${hash}.json`);
    const record = JSON.stringify({
      key,
      timestamp: now,
      payload,
    });
    fs.writeFileSync(filePath, record, 'utf-8');
    writeCounterSinceQuotaCheck++;
    if (writeCounterSinceQuotaCheck >= 25) {
      writeCounterSinceQuotaCheck = 0;
      enforceDiskQuotaIfNeeded();
    }
  } catch {}
}

function getCachedDiskImage(url: string): { buffer: Buffer; contentType: string } | null {
  if (!serverCacheConfig.enabled || !serverCacheConfig.cacheImagesOnDisk) {
    imageCacheSessionMisses++;
    return null;
  }

  try {
    const hash = hashCacheKey(url);
    const binPath = path.join(CACHE_IMAGES_DIR, `${hash}.bin`);
    const metaPath = path.join(CACHE_IMAGES_DIR, `${hash}.meta.json`);
    if (!fs.existsSync(binPath) || !fs.existsSync(metaPath)) {
      imageCacheSessionMisses++;
      return null;
    }

    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    const ttlMs = getEffectiveTtlMs();
    if (Date.now() - (meta.timestamp || 0) > ttlMs) {
      try {
        fs.unlinkSync(binPath);
        fs.unlinkSync(metaPath);
      } catch {}
      imageCacheSessionMisses++;
      return null;
    }

    const buffer = fs.readFileSync(binPath);
    imageCacheSessionHits++;
    return {
      buffer,
      contentType: meta.contentType || 'image/jpeg',
    };
  } catch {
    imageCacheSessionMisses++;
    return null;
  }
}

function setCachedDiskImage(url: string, buffer: Buffer, contentType: string): void {
  if (!serverCacheConfig.enabled || !serverCacheConfig.cacheImagesOnDisk) return;

  try {
    ensureCacheDirs();
    const hash = hashCacheKey(url);
    const binPath = path.join(CACHE_IMAGES_DIR, `${hash}.bin`);
    const metaPath = path.join(CACHE_IMAGES_DIR, `${hash}.meta.json`);
    fs.writeFileSync(binPath, buffer);
    fs.writeFileSync(
      metaPath,
      JSON.stringify({
        url,
        contentType,
        size: buffer.length,
        timestamp: Date.now(),
      }),
      'utf-8'
    );
    writeCounterSinceQuotaCheck++;
    if (writeCounterSinceQuotaCheck >= 25) {
      writeCounterSinceQuotaCheck = 0;
      enforceDiskQuotaIfNeeded();
    }
  } catch {}
}

function computeDirectoryStats(dirPath: string, extFilter?: string): { entries: number; sizeBytes: number } {
  try {
    if (!fs.existsSync(dirPath)) return { entries: 0, sizeBytes: 0 };
    const names = fs.readdirSync(dirPath);
    let entries = 0;
    let sizeBytes = 0;
    for (const name of names) {
      const fullPath = path.join(dirPath, name);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          sizeBytes += stat.size;
          if (!extFilter || name.endsWith(extFilter)) {
            entries++;
          }
        }
      } catch {}
    }
    return { entries, sizeBytes };
  } catch {
    return { entries: 0, sizeBytes: 0 };
  }
}

// API: Get Live Disk & Memory Cache Statistics
app.get('/api/cache/stats', (_, res) => {
  const jsonStats = computeDirectoryStats(CACHE_JSON_DIR, '.json');
  const imageStats = computeDirectoryStats(CACHE_IMAGES_DIR, '.bin');
  return res.json({
    success: true,
    config: serverCacheConfig,
    cacheDir: CACHE_ROOT_DIR,
    jsonEntries: jsonStats.entries,
    jsonSizeBytes: jsonStats.sizeBytes,
    imageEntries: imageStats.entries,
    imageSizeBytes: imageStats.sizeBytes,
    totalSizeBytes: jsonStats.sizeBytes + imageStats.sizeBytes,
    memoryEntries: apiResponseCache.size,
    hits: cacheSessionHits,
    misses: cacheSessionMisses,
    imageHits: imageCacheSessionHits,
    imageMisses: imageCacheSessionMisses,
    prewarmedHosts: prewarmedHostsState,
  });
});

// API: Update Cache Configuration (TTL, Max Disk Size, Toggles)
app.post('/api/cache/config', (req, res) => {
  try {
    const body = req.body || {};
    if (typeof body.enabled === 'boolean') serverCacheConfig.enabled = body.enabled;
    if (typeof body.ttlSeconds === 'number' && body.ttlSeconds >= 0) {
      serverCacheConfig.ttlSeconds = body.ttlSeconds;
    }
    if (typeof body.maxDiskSizeMb === 'number' && body.maxDiskSizeMb >= 50) {
      serverCacheConfig.maxDiskSizeMb = body.maxDiskSizeMb;
    }
    if (typeof body.cacheImagesOnDisk === 'boolean') {
      serverCacheConfig.cacheImagesOnDisk = body.cacheImagesOnDisk;
    }
    if (typeof body.keepAlivePooling === 'boolean') {
      serverCacheConfig.keepAlivePooling = body.keepAlivePooling;
    }

    saveServerCacheConfig();
    enforceDiskQuotaIfNeeded();

    const jsonStats = computeDirectoryStats(CACHE_JSON_DIR, '.json');
    const imageStats = computeDirectoryStats(CACHE_IMAGES_DIR, '.bin');

    return res.json({
      success: true,
      config: serverCacheConfig,
      cacheDir: CACHE_ROOT_DIR,
      jsonEntries: jsonStats.entries,
      jsonSizeBytes: jsonStats.sizeBytes,
      imageEntries: imageStats.entries,
      imageSizeBytes: imageStats.sizeBytes,
      totalSizeBytes: jsonStats.sizeBytes + imageStats.sizeBytes,
      memoryEntries: apiResponseCache.size,
      hits: cacheSessionHits,
      misses: cacheSessionMisses,
      imageHits: imageCacheSessionHits,
      imageMisses: imageCacheSessionMisses,
      prewarmedHosts: prewarmedHostsState,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to update cache config' });
  }
});

// API: Clear Disk & Memory Caches ('all' | 'json' | 'images')
app.post('/api/cache/clear', (req, res) => {
  try {
    const target = (req.body?.target as 'all' | 'json' | 'images') || 'all';

    if (target === 'all' || target === 'json') {
      apiResponseCache.clear();
      if (fs.existsSync(CACHE_JSON_DIR)) {
        for (const f of fs.readdirSync(CACHE_JSON_DIR)) {
          try {
            fs.unlinkSync(path.join(CACHE_JSON_DIR, f));
          } catch {}
        }
      }
    }

    if (target === 'all' || target === 'images') {
      if (fs.existsSync(CACHE_IMAGES_DIR)) {
        for (const f of fs.readdirSync(CACHE_IMAGES_DIR)) {
          try {
            fs.unlinkSync(path.join(CACHE_IMAGES_DIR, f));
          } catch {}
        }
      }
    }

    const jsonStats = computeDirectoryStats(CACHE_JSON_DIR, '.json');
    const imageStats = computeDirectoryStats(CACHE_IMAGES_DIR, '.bin');

    return res.json({
      success: true,
      cleared: target,
      jsonEntries: jsonStats.entries,
      jsonSizeBytes: jsonStats.sizeBytes,
      imageEntries: imageStats.entries,
      imageSizeBytes: imageStats.sizeBytes,
      totalSizeBytes: jsonStats.sizeBytes + imageStats.sizeBytes,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to clear cache' });
  }
});

// API: Pre-Warm HTTP/HTTPS Keep-Alive Connection Pool
app.post('/api/cache/prewarm', async (_, res) => {
  try {
    const hosts = await prewarmProviderConnections();
    return res.json({
      success: true,
      prewarmedHosts: hosts,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to prewarm connections' });
  }
});

// ==========================================
// API: SEARCH ENDPOINT (MULTI-SITE & PRIORITY)
// ==========================================
app.get('/api/search', async (req, res) => {
  try {
    const startTs = Date.now();
    const q = ((req.query.q as string) || '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Search query "q" is required' });
    }

    const bypassCache =
      req.query.nocache === '1' ||
      req.query.nocache === 'true' ||
      req.query.refresh === '1' ||
      req.query.refresh === 'true';
    const rawSitesQuery = ((req.query.sites || req.query.sources) as string) || 'pornpics,babesource,erome,sexhd';
    const rawPriorityQuery = ((req.query.sitePriority || req.query.priority) as string) || 'balanced';
    const searchCacheKey = `search:${q.toLowerCase()}:${req.query.galleries || req.query.limit || 50}:${req.query.picsPerGallery || 1}:${req.query.offset || 0}:${req.query.mode || ''}:${rawSitesQuery}:${rawPriorityQuery}`;
    const cachedSearch = getCachedApiResponse(searchCacheKey, bypassCache);
    if (cachedSearch) {
      return res.json({
        ...cachedSearch.payload,
        cached: true,
        cacheSource: cachedSearch.source,
        cacheLatencyMs: Date.now() - startTs,
      });
    }

    // Direct CDN image URL input (single or multiple URLs from PornPics, BabeSource, or SexHD)
    if (
      q.includes('cdni.pornpics.com/') ||
      q.includes('media.babesource.com/') ||
      q.includes('sexhd.pics/photo/')
    ) {
      const urls = q
        .split(/[\r\n, ]+/)
        .map((u) => u.trim())
        .filter(
          (u) =>
            u.includes('cdni.pornpics.com/') ||
            u.includes('media.babesource.com/') ||
            u.includes('sexhd.pics/photo/')
        );

      if (urls.length > 0) {
        const pics: PicResult[] = urls.map((rawUrl, idx) => {
          let highRes = rawUrl;
          let thumb = rawUrl;
          let sourceSite: 'pornpics' | 'babesource' | 'sexhd' = 'pornpics';
          let sourceSiteName = 'PornPics';
          let sourceSiteUrl = 'https://www.pornpics.com/';

          if (rawUrl.includes('media.babesource.com/')) {
            sourceSite = 'babesource';
            sourceSiteName = 'BabeSource';
            sourceSiteUrl = 'https://babesource.com/';
            highRes = toBabeSourceHighRes(rawUrl);
            thumb = rawUrl;
          } else if (rawUrl.includes('sexhd.pics/photo/')) {
            sourceSite = 'sexhd';
            sourceSiteName = 'SexHD.pics';
            sourceSiteUrl = 'https://sexhd.pics/mobile/';
            highRes = cleanSexHdUrl(rawUrl);
            thumb = highRes;
          } else {
            highRes = toHighResUrl(rawUrl);
            thumb = highRes.replace('/1280/', '/460/');
          }

          return {
            index: idx + 1,
            pictureUrl: highRes,
            thumbnailUrl: thumb,
            title: `Direct ${sourceSiteName} Photo #${idx + 1}`,
            galleryUrl: '',
            ratio: '0.67',
            orientation: 'portrait',
            imageType: extractImageType(highRes),
            sourceSite,
            sourceSiteName,
            sourceSiteUrl,
          };
        });

        return res.json({
          success: true,
          query: q,
          total: pics.length,
          returned: pics.length,
          siteAmountOfPics: pics.length,
          amountOutOfTarget: `${pics.length} / ${pics.length}`,
          hasMore: false,
          pics,
        });
      }
    }

    // Direct gallery URL input (PornPics or BabeSource or SexHD)
    if (q.includes('pornpics.com/galleries/')) {
      const targetGalleryUrl = q.startsWith('http') ? q : `https://${q}`;
      const photos = await scrapePornPicsGalleryPhotos(targetGalleryUrl, 999, 'Direct Gallery');
      return res.json({
        success: true,
        query: q,
        total: photos.length,
        returned: photos.length,
        siteAmountOfPics: photos.length,
        amountOutOfTarget: `${photos.length} / ${photos.length}`,
        hasMore: false,
        pics: photos.map((p, idx) => ({ ...p, index: idx + 1 })),
      });
    }

    if (q.includes('babesource.com/galleries/')) {
      const targetGalleryUrl = q.startsWith('http') ? q : `https://${q}`;
      const photos = await scrapeBabeSourceGalleryPhotos(targetGalleryUrl, 999, 'Direct BabeSource Gallery');
      return res.json({
        success: true,
        query: q,
        total: photos.length,
        returned: photos.length,
        siteAmountOfPics: photos.length,
        amountOutOfTarget: `${photos.length} / ${photos.length}`,
        hasMore: false,
        pics: photos.map((p, idx) => ({ ...p, index: idx + 1 })),
      });
    }

    const requestedGalleries = Math.min(
      Math.max(
        parseInt((req.query.galleries || req.query.galleriesLimit || req.query.limit) as string) || 50,
        1
      ),
      5000
    );
    const picsPerGallery = Math.min(
      Math.max(parseInt(req.query.picsPerGallery as string) || 1, 1),
      999
    );
    const baseOffset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const mode = ((req.query.mode as string) || (picsPerGallery > 1 ? 'deep' : 'galleries')) as
      | 'galleries'
      | 'deep';

    // Parse active sites to search (accepts sites=... or sources=...)
    const rawSites = rawSitesQuery;
    const parsedSites = rawSites
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ['pornpics', 'babesource', 'erome', 'sexhd', 'all'].includes(s));

    const activeSites = parsedSites.includes('all') || parsedSites.length === 0
      ? ['pornpics', 'babesource', 'erome', 'sexhd']
      : Array.from(new Set(parsedSites));

    // Parse sorting priority (accepts sitePriority=... or priority=...)
    const rawPriority = rawPriorityQuery.toLowerCase();
    const sitePriority = (['balanced', 'pornpics', 'babesource', 'erome', 'sexhd'].includes(rawPriority)
      ? rawPriority
      : 'balanced') as 'balanced' | 'pornpics' | 'babesource' | 'erome' | 'sexhd';

    // Request generous per-site quota so if one site has fewer matches for a query, the others fill requestedGalleries up to 5,000
    const siteGalleriesTarget =
      activeSites.length === 1
        ? requestedGalleries
        : sitePriority === 'balanced'
        ? Math.min(5000, Math.max(Math.ceil(requestedGalleries * 0.65), Math.ceil(requestedGalleries / activeSites.length) + 25))
        : requestedGalleries;

    const perSiteOffset =
      activeSites.length > 1 && sitePriority === 'balanced'
        ? Math.floor(baseOffset / activeSites.length)
        : baseOffset;

    // Fetch in parallel across all requested sites
    const promiseMap: { [site: string]: Promise<{ pics: PicResult[]; hasMore: boolean; nextOffset: number; isCloudflareBlocked?: boolean }> } = {};

    if (activeSites.includes('pornpics')) {
      promiseMap['pornpics'] = executePornPicsSearch(
        q,
        siteGalleriesTarget,
        perSiteOffset,
        picsPerGallery,
        mode
      );
    }
    if (activeSites.includes('babesource')) {
      promiseMap['babesource'] = executeBabeSourceSearch(
        q,
        siteGalleriesTarget,
        perSiteOffset,
        picsPerGallery,
        mode
      );
    }
    if (activeSites.includes('erome')) {
      promiseMap['erome'] = executeEroMeSearch(
        q,
        siteGalleriesTarget,
        perSiteOffset,
        picsPerGallery,
        mode
      );
    }
    if (activeSites.includes('sexhd')) {
      promiseMap['sexhd'] = fetchSexHDSearch(
        q,
        siteGalleriesTarget,
        perSiteOffset,
        picsPerGallery
      );
    }

    const settledEntries = await Promise.all(
      Object.entries(promiseMap).map(async ([site, prom]): Promise<[string, { pics: PicResult[]; hasMore: boolean; nextOffset: number; isCloudflareBlocked?: boolean }]> => {
        try {
          const resData = await prom;
          return [site, resData];
        } catch (err) {
          console.warn(`Search error for ${site}:`, err);
          return [site, { pics: [], hasMore: false, nextOffset: 0, isCloudflareBlocked: false }];
        }
      })
    );

    const siteResults: { pornpics: PicResult[]; babesource: PicResult[]; erome: PicResult[]; sexhd: PicResult[] } = {
      pornpics: [],
      babesource: [],
      erome: [],
      sexhd: [],
    };

    let anyHasMore = false;
    let sexhdCloudflareBlocked = false;
    const sourceCounts: Record<string, number> = {};

    for (const [site, data] of settledEntries) {
      if (site in siteResults) {
        siteResults[site as keyof typeof siteResults] = data.pics || [];
        sourceCounts[site] = (data.pics || []).length;
        if (data.hasMore) anyHasMore = true;
        if (site === 'sexhd' && data.isCloudflareBlocked) {
          sexhdCloudflareBlocked = true;
        }
      }
    }

    const maxPics = requestedGalleries * Math.min(picsPerGallery, 999);

    const combinedPics = combineAndPrioritizeResults(
      siteResults,
      activeSites,
      sitePriority,
      maxPics,
      baseOffset
    );

    const responsePayload = {
      success: true,
      query: q,
      mode,
      siteAmountOfPics: combinedPics.length,
      amountOutOfTarget: `${combinedPics.length} pics from ${requestedGalleries} galleries`,
      requestedGalleries,
      requestedLimit: maxPics,
      picsPerGallery,
      sourcesSearched: activeSites,
      sourceCounts,
      sitePriority,
      sexhdCloudflareBlocked,
      pics: combinedPics,
      hasMore: anyHasMore,
      nextOffset: baseOffset + combinedPics.length,
    };

    if (combinedPics.length > 0) {
      setCachedApiResponse(searchCacheKey, responsePayload);
    }

    return res.json(responsePayload);
  } catch (error: any) {
    console.error('Search error:', error);
    return res.status(500).json({ error: error.message || 'Failed to search picture sites' });
  }
});

// ==========================================
// API: SEARCH GALLERIES (Browse galleries first mode)
// ==========================================
interface GallerySearchResultItem {
  id: string;
  url: string;
  title: string;
  coverThumbnail: string;
  coverHighRes: string;
  previewThumbnails?: string[];
  sourceSite: 'pornpics' | 'babesource' | 'erome' | 'sexhd';
  sourceSiteName: string;
  sourceSiteUrl?: string;
  gid?: string;
  modelName?: string;
  estimatedPicsCount?: number;
}

function generateGalleryPreviewThumbnails(thumbUrl: string, count: number = 6): string[] {
  if (!thumbUrl) return [];
  const thumbs: string[] = [thumbUrl];

  if (thumbUrl.includes('cdni.pornpics.com')) {
    if (thumbUrl.match(/_001_/)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_001_/, `_${String(i).padStart(3, '0')}_`));
      }
    } else if (thumbUrl.match(/_01_/)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_01_/, `_${String(i).padStart(2, '0')}_`));
      }
    } else if (thumbUrl.match(/_1_/)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_1_/, `_${i}_`));
      }
    } else if (thumbUrl.match(/_001\./)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_001\./, `_${String(i).padStart(3, '0')}.`));
      }
    } else if (thumbUrl.match(/_01\./)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_01\./, `_${String(i).padStart(2, '0')}.`));
      }
    } else if (thumbUrl.match(/_1\./)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/_1\./, `_${i}.`));
      }
    }
  } else if (thumbUrl.includes('babesource.com')) {
    if (thumbUrl.match(/\/01\.(jpg|jpeg|webp)/i)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/\/01\./i, `/${String(i).padStart(2, '0')}.`));
      }
    } else if (thumbUrl.match(/\/1\.(jpg|jpeg|webp)/i)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/\/1\./i, `/${i}.`));
      }
    }
  } else if (thumbUrl.includes('sexhd')) {
    if (thumbUrl.match(/-1\.(jpg|jpeg|webp)/i)) {
      for (let i = 2; i <= count; i++) {
        thumbs.push(thumbUrl.replace(/-1\./i, `-${i}.`));
      }
    }
  }

  return thumbs;
}

async function fetchPornPicsGalleriesMetadata(
  q: string,
  limit: number,
  baseOffset: number = 0
): Promise<GallerySearchResultItem[]> {
  try {
    let cleanQ = (q || '').trim();

    // 1. Direct Gallery URL Handling
    if (cleanQ.includes('pornpics.com/galleries/') || cleanQ.match(/\/galleries\/[a-z0-9-_]+-\d+\/?/i)) {
      const galleryUrl = cleanQ.startsWith('http') ? cleanQ : `https://${cleanQ}`;
      const photos = await scrapePornPicsGalleryPhotos(galleryUrl, 2, 'PornPics Gallery');
      if (photos.length > 0) {
        const p = photos[0];
        return [{
          id: galleryUrl,
          url: galleryUrl,
          title: p.sourceGalleryTitle || p.title || 'PornPics Gallery',
          coverThumbnail: p.thumbnailUrl || p.pictureUrl,
          coverHighRes: p.pictureUrl,
          sourceSite: 'pornpics',
          sourceSiteName: 'PornPics',
          sourceSiteUrl: 'https://www.pornpics.com/',
          gid: p.gid,
          estimatedPicsCount: 20,
        }];
      }
    }

    // 2. Tag / Channel URL extraction
    const tagMatch = cleanQ.match(/pornpics\.com\/(tags|channels|categories|pornstars|models)\/([^/?#]+)/i);
    if (tagMatch) {
      cleanQ = tagMatch[2].replace(/[-_+]/g, ' ');
    }

    // 3. Domain / generic query normalization
    const lower = cleanQ.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
    if (
      !cleanQ ||
      ['pornpics.com', 'pornpics', 'porn pics', 'pornpic', 'all', 'galleries', 'gallery', 'photos', 'pics'].includes(lower)
    ) {
      cleanQ = 'naked';
    } else if (lower.endsWith('.com') || lower.endsWith('.net') || lower.endsWith('.org')) {
      cleanQ = cleanQ.replace(/\.(com|net|org|pics|xxx)$/i, '').trim() || 'naked';
    }

    // 4. Multi-page chunked concurrent fetching (supports up to 5,000 galleries using 50-item native pages)
    const PAGE_STEP = 50;
    const totalPagesNeeded = Math.min(Math.ceil((limit + 50) / PAGE_STEP), 110);
    const CHUNK_SIZE = 10;
    const seen = new Set<string>();
    const galleries: GallerySearchResultItem[] = [];

    for (let startPage = 0; startPage < totalPagesNeeded && galleries.length < limit; startPage += CHUNK_SIZE) {
      const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - startPage);
      const pagePromises = Array.from({ length: chunkCount }, (_, i) => {
        const pageOffset = baseOffset + (startPage + i) * PAGE_STEP;
        return fetchPornPicsSearchPage(cleanQ, PAGE_STEP, pageOffset).catch(() => []);
      });

      const pageResults = await Promise.all(pagePromises);
      let anyReturnedInChunk = false;

      for (const items of pageResults) {
        if (!Array.isArray(items) || items.length === 0) continue;
        anyReturnedInChunk = true;
        for (const item of items) {
          if (!item.g_url) continue;
          const cleanGUrl = item.g_url.startsWith('http')
            ? item.g_url
            : `https://www.pornpics.com${item.g_url.startsWith('/') ? '' : '/'}${item.g_url}`;
          if (seen.has(cleanGUrl)) continue;
          seen.add(cleanGUrl);

          const thumb = item.t_url_460 || item.t_url || '';
          const highRes = thumb ? toHighResUrl(thumb) : '';

          let estCount = 20;
          if (item.desc) {
            const numMatch = item.desc.match(/(\d+)\s*(pics|photos|images)/i);
            if (numMatch) estCount = parseInt(numMatch[1], 10);
          }

          const previewThumbs = generateGalleryPreviewThumbnails(thumb, 6);

          galleries.push({
            id: cleanGUrl,
            url: cleanGUrl,
            title: item.desc || `${cleanQ} PornPics Gallery`,
            coverThumbnail: thumb,
            coverHighRes: highRes,
            previewThumbnails: previewThumbs,
            sourceSite: 'pornpics',
            sourceSiteName: 'PornPics',
            sourceSiteUrl: 'https://www.pornpics.com/',
            gid: item.gid,
            estimatedPicsCount: estCount,
          });

          if (galleries.length >= limit) break;
        }
        if (galleries.length >= limit) break;
      }

      if (!anyReturnedInChunk) break;
    }

    // 5. Fallback if 0 results found (try popular tag)
    if (galleries.length === 0 && cleanQ !== 'naked') {
      const fallbackItems = await fetchPornPicsSearchPage('naked', Math.min(limit, 50), 0).catch(() => []);
      for (const item of fallbackItems) {
        if (!item.g_url || seen.has(item.g_url)) continue;
        seen.add(item.g_url);
        const thumb = item.t_url_460 || item.t_url || '';
        galleries.push({
          id: item.g_url,
          url: item.g_url,
          title: item.desc || 'PornPics Featured Gallery',
          coverThumbnail: thumb,
          coverHighRes: thumb ? toHighResUrl(thumb) : '',
          sourceSite: 'pornpics',
          sourceSiteName: 'PornPics',
          sourceSiteUrl: 'https://www.pornpics.com/',
          gid: item.gid,
          estimatedPicsCount: 20,
        });
        if (galleries.length >= limit) break;
      }
    }

    return galleries;
  } catch (err) {
    console.warn('Error fetching PornPics galleries metadata:', err);
    return [];
  }
}

async function fetchBabeSourceGalleriesMetadata(
  q: string,
  limit: number,
  baseOffset: number = 0
): Promise<GallerySearchResultItem[]> {
  try {
    let cleanQ = (q || '').trim();
    if (['babesource.com', 'babesource', 'all'].includes(cleanQ.toLowerCase())) {
      cleanQ = 'naked';
    }
    // BabeSource returns ~75 galleries per page; allow up to 35 pages (~2,625 galleries)
    const startPageOffset = Math.floor(baseOffset / 75);
    const totalPagesNeeded = Math.min(Math.ceil((limit + 75) / 70), 35);
    const CHUNK_SIZE = 6;

    const galleries: GallerySearchResultItem[] = [];
    const seen = new Set<string>();

    for (let startIdx = 0; startIdx < totalPagesNeeded && galleries.length < limit; startIdx += CHUNK_SIZE) {
      const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - startIdx);
      const pagePromises = Array.from({ length: chunkCount }, (_, i) =>
        fetchBabeSourceSearchPage(cleanQ, startPageOffset + startIdx + i + 1).catch(() => '')
      );
      const htmls = await Promise.all(pagePromises);
      let addedInChunk = 0;

      for (const html of htmls) {
        if (!html) continue;
        const $ = cheerio.load(html);

        $('a[href*="/galleries/"]:has(img)').each((_, el) => {
          let href = $(el).attr('href') || '';
          if (!href) return;
          if (href.startsWith('//')) href = 'https:' + href;
          else if (href.startsWith('/')) href = `https://babesource.com${href}`;

          if (seen.has(href)) return;
          seen.add(href);

          const img = $(el).find('img');
          let thumb = img.attr('src') || img.attr('data-src') || img.attr('data-original') || '';
          if (thumb.startsWith('//')) thumb = 'https:' + thumb;
          else if (thumb.startsWith('/')) thumb = `https://babesource.com${thumb}`;
          const title = img.attr('alt') || $(el).text().trim() || `${cleanQ} BabeSource Gallery`;
          const highRes = toBabeSourceHighRes(thumb);

          galleries.push({
            id: href,
            url: href,
            title,
            coverThumbnail: thumb,
            coverHighRes: highRes || thumb,
            previewThumbnails: generateGalleryPreviewThumbnails(thumb, 6),
            sourceSite: 'babesource',
            sourceSiteName: 'BabeSource',
            sourceSiteUrl: 'https://babesource.com/',
            estimatedPicsCount: 16,
          });
          addedInChunk++;
        });
        if (galleries.length >= limit) break;
      }

      if (addedInChunk === 0) break;
    }

    return galleries.slice(0, limit);
  } catch {
    return [];
  }
}

async function fetchEroMeGalleriesMetadata(
  q: string,
  limit: number,
  baseOffset: number = 0
): Promise<GallerySearchResultItem[]> {
  try {
    let cleanQ = (q || '').trim();
    if (['erome.com', 'erome', 'all'].includes(cleanQ.toLowerCase())) {
      cleanQ = 'naked';
    }
    // EroMe returns 36 albums per page; allow up to 35 pages (~1,260 galleries) in chunks of 4
    const startPageOffset = Math.floor(baseOffset / 36);
    const totalPagesNeeded = Math.min(Math.ceil((limit + 36) / 34), 35);
    const CHUNK_SIZE = 4;

    const seen = new Set<string>();
    const galleries: GallerySearchResultItem[] = [];

    for (let startIdx = 0; startIdx < totalPagesNeeded && galleries.length < limit; startIdx += CHUNK_SIZE) {
      const chunkCount = Math.min(CHUNK_SIZE, totalPagesNeeded - startIdx);
      const pagePromises = Array.from({ length: chunkCount }, (_, i) =>
        fetchEroMeSearchPage(cleanQ, startPageOffset + startIdx + i + 1).catch(() => [])
      );
      const albumPages = await Promise.all(pagePromises);
      let addedInChunk = 0;

      for (const albums of albumPages) {
        for (const alb of albums) {
          if (!alb.url || seen.has(alb.url)) continue;
          seen.add(alb.url);
          galleries.push({
            id: alb.url,
            url: alb.url,
            title: alb.title,
            coverThumbnail: alb.thumb,
            coverHighRes: alb.highRes,
            previewThumbnails: [alb.thumb, alb.highRes],
            sourceSite: 'erome' as const,
            sourceSiteName: 'EroMe',
            sourceSiteUrl: 'https://www.erome.com/',
            estimatedPicsCount: 14,
          });
          addedInChunk++;
          if (galleries.length >= limit) break;
        }
        if (galleries.length >= limit) break;
      }

      if (addedInChunk === 0) break;
    }

    return galleries;
  } catch {
    return [];
  }
}

async function fetchSexHDGalleriesMetadata(q: string, limit: number): Promise<GallerySearchResultItem[]> {
  try {
    const allPhotos = await getSexHDPhotosPool();
    let rawQ = (q || '').trim().toLowerCase();
    if (['sexhd.pics', 'sexhd', 'all'].includes(rawQ)) {
      rawQ = '';
    }
    const queryTokens = rawQ.split(/[\s+-_,]+/).filter((tok) => tok.length >= 2);

    const scoredGalleries: { gal: GallerySearchResultItem; score: number }[] = [];
    const seenGalleries = new Set<string>();

    for (const photo of allPhotos) {
      const gUrl = photo.galleryUrl || `https://sexhd.pics/gallery/${photo.sourceGalleryTitle || 'set'}/`;
      if (seenGalleries.has(gUrl)) continue;

      let score = 0;
      if (rawQ.length >= 2 && photo.searchable.includes(rawQ)) score += 100;
      for (const tok of queryTokens) {
        if (photo.searchable.includes(tok)) score += 20;
      }

      const isGenericQuery =
        !rawQ ||
        ['naked', 'nude', 'all', 'sex', 'sexhd', 'sexhd.pics', 'porn', 'girls', 'babe', 'babes', 'hot'].includes(rawQ);

      if (score > 0 || (isGenericQuery && scoredGalleries.length < limit)) {
        seenGalleries.add(gUrl);
        scoredGalleries.push({
          gal: {
            id: gUrl,
            url: gUrl,
            title: photo.sourceGalleryTitle || `${photo.title} Gallery`,
            coverThumbnail: photo.thumbnailUrl || photo.pictureUrl,
            coverHighRes: photo.pictureUrl,
            previewThumbnails: generateGalleryPreviewThumbnails(photo.thumbnailUrl || photo.pictureUrl, 6),
            sourceSite: 'sexhd' as const,
            sourceSiteName: 'SexHD.pics',
            sourceSiteUrl: 'https://sexhd.pics/mobile/',
            estimatedPicsCount: 15,
          },
          score: score > 0 ? score : 5,
        });
      }
    }

    scoredGalleries.sort((a, b) => b.score - a.score);
    return scoredGalleries.slice(0, limit).map((s) => s.gal);
  } catch {
    return [];
  }
}

// In-memory store of discovered gallery metadata so multi-gallery scraping always has cover/preview fallback
const discoveredGalleryMetaMap = new Map<string, GallerySearchResultItem>();

function buildFallbackPicsFromGalleryMeta(
  url: string,
  picsPerGallery: number,
  meta?: Partial<GallerySearchResultItem>
): PicResult[] {
  const cachedMeta = meta || discoveredGalleryMetaMap.get(url);
  if (!cachedMeta) return [];

  const title = cachedMeta.title || 'Gallery Photo';
  const sourceSite = cachedMeta.sourceSite || (
    url.includes('babesource.com')
      ? 'babesource'
      : url.includes('erome.com')
      ? 'erome'
      : url.includes('sexhd.pics')
      ? 'sexhd'
      : 'pornpics'
  );
  const sourceSiteName =
    cachedMeta.sourceSiteName ||
    (sourceSite === 'babesource'
      ? 'BabeSource'
      : sourceSite === 'erome'
      ? 'EroMe'
      : sourceSite === 'sexhd'
      ? 'SexHD.pics'
      : 'PornPics');

  const candidateThumbs =
    cachedMeta.previewThumbnails && cachedMeta.previewThumbnails.length > 0
      ? cachedMeta.previewThumbnails
      : [cachedMeta.coverThumbnail || cachedMeta.coverHighRes || ''].filter(Boolean);

  const uniqueCandidateThumbs = Array.from(new Set(candidateThumbs.filter(Boolean)));
  if (uniqueCandidateThumbs.length === 0) return [];

  const maxToReturn = Math.min(uniqueCandidateThumbs.length, Math.max(1, picsPerGallery));
  return uniqueCandidateThumbs.slice(0, maxToReturn).map((thumbUrl, idx) => {
    let highRes = cachedMeta.coverHighRes || thumbUrl;
    if (sourceSite === 'pornpics') {
      highRes = toHighResUrl(thumbUrl);
    } else if (sourceSite === 'babesource') {
      highRes = toBabeSourceHighRes(thumbUrl);
    } else if (sourceSite === 'erome' && thumbUrl.includes('/thumbs/')) {
      highRes = thumbUrl.replace('/thumbs/', '/');
    }

    return {
      index: idx + 1,
      pictureUrl: highRes,
      thumbnailUrl: thumbUrl,
      title: maxToReturn > 1 ? `${title} - Photo #${idx + 1}` : title,
      galleryUrl: url,
      gid: cachedMeta.gid,
      ratio: '0.67',
      orientation: 'portrait',
      imageType: extractImageType(highRes),
      sourceGalleryTitle: title,
      width: 300,
      height: 450,
      sourceSite,
      sourceSiteName,
      sourceSiteUrl: cachedMeta.sourceSiteUrl,
    };
  });
}

// Scrape universal photos for a single gallery URL with guaranteed fallback
async function scrapeUniversalGalleryPhotos(
  url: string,
  picsPerGallery: number = 999,
  fallbackMeta?: Partial<GallerySearchResultItem>
): Promise<PicResult[]> {
  try {
    let scraped: PicResult[] = [];

    if (url.includes('erome.com')) {
      scraped = await scrapeEroMeAlbumPhotos(
        url,
        picsPerGallery,
        fallbackMeta?.title || 'EroMe Album'
      );
    } else if (url.includes('babesource.com')) {
      scraped = await scrapeBabeSourceGalleryPhotos(
        url,
        picsPerGallery,
        fallbackMeta?.title || 'BabeSource Gallery'
      );
    } else if (url.includes('sexhd.pics')) {
      // 1. First check cached SexHD archive pool for the exact working archive photo
      const pool = await getSexHDPhotosPool();
      const normalizedGalleryUrl = cleanSexHdGalleryUrl(url);
      const matchingPoolPhotos = pool.filter(
        (p) => p.galleryUrl === normalizedGalleryUrl || p.galleryUrl === url
      );

      if (matchingPoolPhotos.length > 0) {
        const basePhoto = matchingPoolPhotos[0];
        scraped.push({
          ...basePhoto,
          index: 1,
        });

        // Expand sequence shots from the real archived URL if picsPerGallery > 1
        if (picsPerGallery > 1) {
          const seqMatch = basePhoto.pictureUrl.match(/(.*?hd-[a-z0-9-]+-)(\d+)(\.(jpg|webp|jpeg).*)/i);
          if (seqMatch) {
            const prefix = seqMatch[1];
            const ext = seqMatch[3];
            const maxToAdd = Math.min(picsPerGallery, 15);
            for (let num = 1; num <= maxToAdd; num++) {
              const subUrl = `${prefix}${num}${ext}`;
              if (!scraped.some((s) => s.pictureUrl === subUrl)) {
                scraped.push({
                  ...basePhoto,
                  index: scraped.length + 1,
                  pictureUrl: subUrl,
                  thumbnailUrl: subUrl,
                  title: `${basePhoto.sourceGalleryTitle || basePhoto.title} - Shot #${num}`,
                });
              }
              if (scraped.length >= picsPerGallery) break;
            }
          }
        }
      } else {
        // 2. Match /gallery/, /photo/, or /mobile/ path segments
        const match = url.match(/sexhd\.pics\/(gallery|photo|mobile)\/([^\s"'?#]+)/);
        const subpath = match ? match[2].replace(/\/+$/, '') : '';
        const parts = subpath.split('/').filter(Boolean);
        const studio = parts[0] || 'studio';
        const model = parts[1] || parts[0] || 'model';
        const titleSlug = parts[2] || parts[1] || 'gallery';

        const ts = '20231219035416';
        const count = Math.min(picsPerGallery, 15);
        for (let i = 1; i <= count; i++) {
          const photoUrl = `https://web.archive.org/web/${ts}im_/https://www.sexhd.pics/photo/${studio}/${model}/${titleSlug}/hd-${model}-${i}.jpg`;
          scraped.push({
            index: i,
            pictureUrl: photoUrl,
            thumbnailUrl: photoUrl,
            title: `${model.replace(/-/g, ' ')} - Photo #${i}`,
            galleryUrl: normalizedGalleryUrl,
            ratio: '0.67',
            orientation: 'portrait',
            imageType: 'jpg',
            sourceGalleryTitle: fallbackMeta?.title || `${model.replace(/-/g, ' ')} Gallery`,
            width: 300,
            height: 450,
            sourceSite: 'sexhd',
            sourceSiteName: 'SexHD.pics',
            sourceSiteUrl: `https://sexhd.pics/gallery/${model}/`,
          });
        }
      }
    } else {
      // PornPics default
      scraped = await scrapePornPicsGalleryPhotos(
        url,
        picsPerGallery,
        fallbackMeta?.title || 'PornPics Gallery',
        fallbackMeta?.gid
      );
    }

    if (scraped.length > 0) {
      return scraped.slice(0, picsPerGallery);
    }

    // Guaranteed fallback to gallery metadata cover/preview thumbnails so gallery is never missing
    return buildFallbackPicsFromGalleryMeta(url, picsPerGallery, fallbackMeta);
  } catch (err) {
    console.warn(`Error universal scraping ${url}:`, err);
    return buildFallbackPicsFromGalleryMeta(url, picsPerGallery, fallbackMeta);
  }
}

// API: Search Matching Galleries Only
app.get('/api/search-galleries', async (req, res) => {
  try {
    const q = ((req.query.q as string) || '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Search query "q" is required' });
    }

    const requestedGalleries = Math.min(
      Math.max(parseInt((req.query.galleries || req.query.galleriesLimit || req.query.limit) as string) || 100, 1),
      5000
    );
    const baseOffset = Math.max(parseInt(req.query.offset as string) || 0, 0);

    const startTs = Date.now();
    const bypassCache =
      req.query.nocache === '1' ||
      req.query.nocache === 'true' ||
      req.query.refresh === '1' ||
      req.query.refresh === 'true';
    const rawSitesQuery = ((req.query.sites || req.query.sources) as string) || 'pornpics,babesource,erome,sexhd';
    const rawPriorityQuery = ((req.query.priority || req.query.sitePriority) as string) || 'balanced';
    const galleriesCacheKey = `galleries:${q.toLowerCase()}:${requestedGalleries}:${baseOffset}:${rawSitesQuery}:${rawPriorityQuery}`;
    const cachedGalleries = getCachedApiResponse(galleriesCacheKey, bypassCache);
    if (cachedGalleries) {
      return res.json({
        ...cachedGalleries.payload,
        cached: true,
        cacheSource: cachedGalleries.source,
        cacheLatencyMs: Date.now() - startTs,
      });
    }

    const rawSites = rawSitesQuery;
    const parsedSites = rawSites
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ['pornpics', 'babesource', 'erome', 'sexhd', 'all'].includes(s));

    const activeSites = parsedSites.includes('all') || parsedSites.length === 0
      ? ['pornpics', 'babesource', 'erome', 'sexhd']
      : Array.from(new Set(parsedSites));

    // Request generous per-site limits so even if one provider has fewer galleries, others fill the full requestedGalleries quota
    const perSiteLimit =
      activeSites.length === 1
        ? requestedGalleries
        : Math.min(Math.max(Math.ceil(requestedGalleries * 0.75), Math.ceil(requestedGalleries / activeSites.length) + 150), 5000);

    const perSiteOffset =
      activeSites.length === 1
        ? baseOffset
        : Math.floor(baseOffset / activeSites.length);

    const promiseMap: { [site: string]: Promise<GallerySearchResultItem[]> } = {};

    if (activeSites.includes('pornpics')) {
      promiseMap['pornpics'] = fetchPornPicsGalleriesMetadata(q, perSiteLimit, perSiteOffset);
    }
    if (activeSites.includes('babesource')) {
      promiseMap['babesource'] = fetchBabeSourceGalleriesMetadata(q, perSiteLimit, perSiteOffset);
    }
    if (activeSites.includes('erome')) {
      promiseMap['erome'] = fetchEroMeGalleriesMetadata(q, perSiteLimit, perSiteOffset);
    }
    if (activeSites.includes('sexhd')) {
      promiseMap['sexhd'] = fetchSexHDGalleriesMetadata(q, perSiteLimit);
    }

    const settled = await Promise.all(
      Object.entries(promiseMap).map(async ([site, prom]): Promise<[string, GallerySearchResultItem[]]> => {
        try {
          return [site, await prom];
        } catch {
          return [site, []];
        }
      })
    );

    const siteLists: Record<string, GallerySearchResultItem[]> = {};
    const sourceCounts: Record<string, number> = {};

    for (const [site, list] of settled) {
      siteLists[site] = list;
      sourceCounts[site] = 0;
      for (const item of list) {
        if (item.url) {
          discoveredGalleryMetaMap.set(item.url, item);
        }
      }
    }

    const rawPriority = rawPriorityQuery.toLowerCase();
    const isBalanced = rawPriority === 'equal' || rawPriority === 'balanced';

    // Organize order of pools according to priority
    const sitePriorityOrder: string[] = [];
    if (!isBalanced && siteLists[rawPriority] && siteLists[rawPriority].length > 0) {
      sitePriorityOrder.push(rawPriority);
    }
    for (const site of activeSites) {
      if (!sitePriorityOrder.includes(site) && siteLists[site] && siteLists[site].length > 0) {
        sitePriorityOrder.push(site);
      }
    }

    const interleaved: GallerySearchResultItem[] = [];
    const seenFinalUrls = new Set<string>();

    const pushUniqueGallery = (gal: GallerySearchResultItem) => {
      if (!gal || !gal.url || seenFinalUrls.has(gal.url)) return;
      seenFinalUrls.add(gal.url);
      interleaved.push(gal);
      sourceCounts[gal.sourceSite] = (sourceCounts[gal.sourceSite] || 0) + 1;
    };

    if (!isBalanced && siteLists[rawPriority] && siteLists[rawPriority].length > 0) {
      // Prioritized mode: Take 65% of requested from priority site first
      const priorityPool = siteLists[rawPriority];
      const priorityTarget =
        activeSites.length === 1
          ? requestedGalleries
          : Math.min(priorityPool.length, Math.ceil(requestedGalleries * 0.65));
      for (let i = 0; i < priorityTarget; i++) {
        if (priorityPool.length > 0) {
          pushUniqueGallery(priorityPool.shift()!);
        }
      }
    }

    // Interleave remaining pools until requestedGalleries is reached
    const remainingPools = sitePriorityOrder
      .map((site) => siteLists[site])
      .filter((l) => l && l.length > 0);

    let round = 0;
    while (interleaved.length < requestedGalleries && remainingPools.some((p) => p.length > 0)) {
      const nonEmptyPools = remainingPools.filter((p) => p.length > 0);
      if (nonEmptyPools.length === 0) break;
      const activePool = nonEmptyPools[round % nonEmptyPools.length];
      if (activePool && activePool.length > 0) {
        pushUniqueGallery(activePool.shift()!);
      }
      round++;
    }

    const galleriesPayload = {
      success: true,
      query: q,
      totalGalleries: interleaved.length,
      galleries: interleaved,
      sourcesSearched: activeSites,
      sourceCounts,
    };

    if (interleaved.length > 0) {
      setCachedApiResponse(galleriesCacheKey, galleriesPayload);
    }

    return res.json(galleriesPayload);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to search galleries' });
  }
});

// API: Multi-Gallery Concurrent Photo Scraping
app.post('/api/multi-gallery-photos', async (req, res) => {
  try {
    const { galleryUrls, galleriesMetadata, galleries, picsPerGallery = 999 } = req.body || {};
    const effectiveMetadata = Array.isArray(galleriesMetadata)
      ? galleriesMetadata
      : Array.isArray(galleries)
      ? galleries
      : [];
    const effectiveUrls: string[] = Array.isArray(galleryUrls) && galleryUrls.length > 0
      ? galleryUrls
      : Array.isArray(galleries)
      ? galleries.map((g: any) => (typeof g === 'string' ? g : g?.url || '')).filter(Boolean)
      : [];

    if (effectiveUrls.length === 0) {
      return res.status(400).json({ error: 'Array of galleryUrls is required' });
    }

    // Populate metadata lookup map from client-provided galleriesMetadata if available
    const clientMetaMap = new Map<string, Partial<GallerySearchResultItem>>();
    for (const m of effectiveMetadata) {
      if (m && typeof m.url === 'string') {
        clientMetaMap.set(m.url.trim(), m);
        discoveredGalleryMetaMap.set(m.url.trim(), m as GallerySearchResultItem);
      }
    }

    const cleanUrls = effectiveUrls
      .map((u: string) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u) => isAllowedProviderUrl(u))
      .slice(0, 5000);

    const CONCURRENCY = 10;
    const allPics: PicResult[] = [];

    for (let i = 0; i < cleanUrls.length; i += CONCURRENCY) {
      const chunk = cleanUrls.slice(i, i + CONCURRENCY);
      const chunkResults = await Promise.all(
        chunk.map((gUrl) =>
          scrapeUniversalGalleryPhotos(
            gUrl,
            picsPerGallery,
            clientMetaMap.get(gUrl) || discoveredGalleryMetaMap.get(gUrl)
          )
        )
      );

      for (const galPhotos of chunkResults) {
        for (const p of galPhotos) {
          allPics.push(p);
        }
      }
    }

    // Re-index sequentially
    const reindexed = allPics.map((p, idx) => ({
      ...p,
      index: idx + 1,
    }));

    return res.json({
      success: true,
      totalPics: reindexed.length,
      galleriesScraped: cleanUrls.length,
      pics: reindexed,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to scrape multi-gallery photos' });
  }
});

// API: Scrape single gallery (supporting PornPics, BabeSource, EroMe, and SexHD)
app.get('/api/gallery', async (req, res) => {
  try {
    const url = ((req.query.url as string) || '').trim();
    if (!url || !isAllowedProviderUrl(url)) {
      return res.status(400).json({ error: 'Valid gallery URL is required' });
    }

    const bypassCache = req.query.nocache === '1' || req.query.nocache === 'true';
    const galleryCacheKey = `gallery:${url}`;
    const cachedGallery = getCachedApiResponse(galleryCacheKey, bypassCache);
    if (cachedGallery) {
      return res.json({
        ...cachedGallery.payload,
        cached: true,
        cacheSource: cachedGallery.source,
      });
    }

    const fallbackMeta = discoveredGalleryMetaMap.get(url);

    // 1. EROME ALBUM
    if (url.includes('erome.com')) {
      const response = await fetch(url, { headers: EROME_HEADERS });
      if (!response.ok) {
        const fallbackPics = buildFallbackPicsFromGalleryMeta(url, 50, fallbackMeta);
        if (fallbackPics.length > 0) {
          return res.json({
            success: true,
            title: fallbackMeta?.title || 'EroMe Album',
            url,
            model: null,
            channel: null,
            tags: ['EroMe'],
            paysite: null,
            isTeaser: false,
            totalGridSlots: fallbackPics.length,
            totalPics: fallbackPics.length,
            pics: fallbackPics,
          });
        }
        return res.status(response.status).json({ error: 'Failed to fetch EroMe album' });
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      const title =
        $('.page-title').first().text().trim() ||
        $('#album_title').text().trim() ||
        $('h1').first().text().trim() ||
        fallbackMeta?.title ||
        'EroMe Album';

      const userEl = $('.user-info a, a[href*="/u/"], #user_name').first();
      const userName = userEl.text().trim() || null;
      let userUrl = userEl.attr('href') || null;
      if (userUrl && !userUrl.startsWith('http')) {
        userUrl = `https://www.erome.com${userUrl}`;
      }

      const tags: string[] = [];
      $('.tags a, a[href*="/search?q="]').each((_, el) => {
        const t = $(el).text().trim().replace(/^#/, '');
        if (t && !tags.includes(t)) tags.push(t);
      });

      const pics: PicResult[] = [];
      const seen = new Set<string>();

      const pushEroMePic = (rawSrc: string) => {
        const src = rawSrc.trim();
        if (
          !src ||
          src.includes('avatar') ||
          src.includes('logo') ||
          src.includes('icon') ||
          src.includes('blank.') ||
          src.includes('data:image')
        ) {
          return;
        }
        let highRes = src;
        let thumb = src;
        if (src.includes('/thumbs/')) {
          highRes = src.replace('/thumbs/', '/');
          thumb = src;
        }
        if (!seen.has(highRes)) {
          seen.add(highRes);
          pics.push({
            index: pics.length + 1,
            pictureUrl: highRes,
            thumbnailUrl: thumb,
            title: `${title} - Photo #${pics.length + 1}`,
            galleryUrl: url,
            ratio: '0.67',
            orientation: 'portrait',
            imageType: extractImageType(highRes),
            sourceGalleryTitle: title,
            width: 800,
            height: 1200,
            sourceSite: 'erome',
            sourceSiteName: 'EroMe',
            sourceSiteUrl: 'https://www.erome.com/',
          });
        }
      };

      $('.media-group .img[data-src], .media-group img, .media-group video[poster]').each((_, el) => {
        const src = $(el).attr('data-src') || $(el).attr('poster') || $(el).attr('src') || '';
        pushEroMePic(src);
      });

      if (pics.length === 0) {
        $('div.img[data-src], img.img-front, video[poster], img').each((_, el) => {
          if ($(el).hasClass('album-thumbnail')) return;
          const src = $(el).attr('data-src') || $(el).attr('poster') || $(el).attr('src') || '';
          pushEroMePic(src);
        });
      }

      if (pics.length === 0) {
        const fallbackPics = buildFallbackPicsFromGalleryMeta(url, 50, fallbackMeta);
        pics.push(...fallbackPics);
      }

      const payload = {
        success: true,
        title,
        url,
        model: userName ? { name: userName, url: userUrl } : null,
        channel: null,
        tags,
        paysite: null,
        isTeaser: false,
        totalGridSlots: pics.length,
        totalPics: pics.length,
        pics,
      };
      if (pics.length > 0) setCachedApiResponse(galleryCacheKey, payload);
      return res.json(payload);
    }

    // 2. BABESOURCE GALLERY
    if (url.includes('babesource.com')) {
      const response = await fetch(url, { headers: BABESOURCE_HEADERS });
      if (!response.ok) {
        const fallbackPics = buildFallbackPicsFromGalleryMeta(url, 50, fallbackMeta);
        if (fallbackPics.length > 0) {
          return res.json({
            success: true,
            title: fallbackMeta?.title || 'BabeSource Gallery',
            url,
            model: null,
            channel: null,
            tags: ['BabeSource'],
            paysite: null,
            isTeaser: false,
            totalGridSlots: fallbackPics.length,
            totalPics: fallbackPics.length,
            pics: fallbackPics,
          });
        }
        return res.status(response.status).json({ error: 'Failed to fetch BabeSource gallery' });
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      const title =
        $('h1').first().text().trim() ||
        $('title').text().trim() ||
        fallbackMeta?.title ||
        'BabeSource Gallery';

      const modelEl = $('a[href*="/pornstars/"], a[href*="/model/"]').first();
      const modelName = modelEl.text().trim() || null;
      let modelUrl = modelEl.attr('href') || null;
      if (modelUrl && !modelUrl.startsWith('http')) {
        modelUrl = `https://babesource.com${modelUrl}`;
      }

      const channelEl = $('a[href*="/paysites/"]').first();
      const channelName = channelEl.text().trim() || null;
      let channelUrl = channelEl.attr('href') || null;
      if (channelUrl && !channelUrl.startsWith('http')) {
        channelUrl = `https://babesource.com${channelUrl}`;
      }

      const tags: string[] = [];
      $('a[href*="/tags/"], a[href*="/search/photos/"]').each((_, el) => {
        const t = $(el).text().trim();
        if (t && t !== 'Tags' && !tags.includes(t)) tags.push(t);
      });

      const pics = await scrapeBabeSourceGalleryPhotos(url, 200, title);
      if (pics.length === 0) {
        pics.push(...buildFallbackPicsFromGalleryMeta(url, 50, fallbackMeta));
      }

      const payload = {
        success: true,
        title,
        url,
        model: modelName ? { name: modelName, url: modelUrl } : null,
        channel: channelName ? { name: channelName, url: channelUrl } : null,
        tags,
        paysite: channelName,
        isTeaser: false,
        totalGridSlots: pics.length,
        totalPics: pics.length,
        pics: pics.map((p, idx) => ({ ...p, index: idx + 1 })),
      };
      if (pics.length > 0) setCachedApiResponse(galleryCacheKey, payload);
      return res.json(payload);
    }

    // 3. SEXHD GALLERY
    if (url.includes('sexhd.pics')) {
      const match = url.match(/sexhd\.pics\/(gallery|photo|mobile)\/([^\s"'?#]+)/);
      const subpath = match ? match[2].replace(/\/+$/, '') : '';
      const parts = subpath.split('/').filter(Boolean);
      const studio = parts[0] || 'studio';
      const model = parts[1] || parts[0] || 'model';

      const pics = await scrapeUniversalGalleryPhotos(url, 50, fallbackMeta);
      const displayTitle =
        fallbackMeta?.title ||
        pics[0]?.sourceGalleryTitle ||
        `${model ? model.replace(/-/g, ' ') : 'SexHD'} Gallery`;

      const payload = {
        success: true,
        title: displayTitle,
        url: cleanSexHdGalleryUrl(url),
        model: model ? { name: model.replace(/-/g, ' '), url: `https://sexhd.pics/gallery/${model}/` } : null,
        channel: studio ? { name: studio, url: `https://sexhd.pics/gallery/${studio}/` } : null,
        tags: ['SexHD', 'Mobile', studio, model].filter(Boolean),
        paysite: null,
        isTeaser: false,
        totalGridSlots: pics.length,
        totalPics: pics.length,
        pics: pics.map((p, idx) => ({ ...p, index: idx + 1 })),
      };
      if (pics.length > 0) setCachedApiResponse(galleryCacheKey, payload);
      return res.json(payload);
    }

    // 3. PORNPICS GALLERY (Default)
    if (!url.startsWith('https://www.pornpics.com/')) {
      return res.status(400).json({ error: 'Valid gallery URL is required' });
    }

    const response = await fetch(url, { headers: COMMON_HEADERS });
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to fetch gallery' });
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const title = $('h1').text().trim() || 'Gallery';

    // Extract Model & Channel & Tags
    const modelEl = $('a[href*="/pornstars/"]').not('a[href="/pornstars/"]').first();
    const modelName = modelEl.text().trim() || null;
    let modelUrl = modelEl.attr('href') || null;
    if (modelUrl && !modelUrl.startsWith('http')) {
      modelUrl = `https://www.pornpics.com${modelUrl}`;
    }

    const channelEl = $('a[href*="/channels/"]').not('a[href="/channels/"]').first();
    const channelName = channelEl.text().trim() || null;
    let channelUrl = channelEl.attr('href') || null;
    if (channelUrl && !channelUrl.startsWith('http')) {
      channelUrl = `https://www.pornpics.com${channelUrl}`;
    }

    const tags: string[] = [];
    $('a[href*="/tags/"]').each((_, el) => {
      const t = $(el).text().trim();
      if (t && t !== 'Tags' && !tags.includes(t)) {
        tags.push(t);
      }
    });

    const pics: PicResult[] = [];

    $('li.thumbwook a.rel-link').each((_, el) => {
      const href = $(el).attr('href') || '';
      const img = $(el).find('img');
      const thumb = img.attr('data-src') || img.attr('src') || '';
      const alt = img.attr('alt') || title;

      if (
        href &&
        !href.includes('/av/') &&
        !thumb.includes('/av/') &&
        (href.startsWith('http') || href.includes('cdni.pornpics.com'))
      ) {
        const highRes = toHighResUrl(href);
        const width = parseInt($(el).attr('data-pswp-width') || '0', 10);
        const height = parseInt($(el).attr('data-pswp-height') || '0', 10);

        let orientation: 'portrait' | 'landscape' | 'square' = 'portrait';
        if (width > 0 && height > 0) {
          if (width > height * 1.1) orientation = 'landscape';
          else if (height > width * 1.1) orientation = 'portrait';
          else orientation = 'square';
        }

        pics.push({
          index: pics.length + 1,
          pictureUrl: highRes,
          thumbnailUrl: thumb && !thumb.includes('/av/') ? thumb : highRes.replace('/1280/', '/460/'),
          title: alt,
          galleryUrl: url,
          ratio: width > 0 && height > 0 ? (width / height).toFixed(2) : '0.67',
          orientation,
          imageType: extractImageType(highRes),
          sourceGalleryTitle: title,
          width: width || undefined,
          height: height || undefined,
        });
      }
    });

    const paysiteMatch = html.match(/var PAYSITE = '([^']*)'/);
    const paysite = paysiteMatch && paysiteMatch[1] ? paysiteMatch[1] : null;
    const totalGridSlots = $('li.thumbwook').length;
    const isTeaser = pics.length < 6 && (paysite !== null || totalGridSlots > pics.length * 2);

    const galleryPayload = {
      success: true,
      title,
      url,
      model: modelName ? { name: modelName, url: modelUrl } : null,
      channel: channelName ? { name: channelName, url: channelUrl } : null,
      tags,
      paysite,
      isTeaser,
      totalGridSlots,
      totalPics: pics.length,
      pics,
    };

    if (pics.length > 0) {
      setCachedApiResponse(galleryCacheKey, galleryPayload);
    }

    return res.json(galleryPayload);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Error parsing gallery' });
  }
});

// API: Scrape additional real photos from a model or channel
app.get('/api/model-photos', async (req, res) => {
  try {
    const modelUrl = req.query.url as string;
    const modelName = (req.query.name as string) || 'Model';
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 30, 1), 60);

    if (!modelUrl || !modelUrl.startsWith('https://www.pornpics.com/')) {
      return res.status(400).json({ error: 'Valid PornPics model/channel URL is required' });
    }

    const response = await fetch(modelUrl, { headers: COMMON_HEADERS });
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to fetch model page' });
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const galleryLinks: string[] = [];
    $('li.thumbwook a.rel-link').each((_, el) => {
      const h = $(el).attr('href') || '';
      if (h.startsWith('https://www.pornpics.com/galleries/') && !galleryLinks.includes(h)) {
        galleryLinks.push(h);
      }
    });

    const photos: PicResult[] = [];
    for (const gUrl of galleryLinks.slice(0, 8)) {
      if (photos.length >= limit) break;
      try {
        const gRes = await fetch(gUrl, { headers: COMMON_HEADERS });
        if (!gRes.ok) continue;
        const gHtml = await gRes.text();
        const g$ = cheerio.load(gHtml);
        const gTitle = g$('h1').text().trim() || modelName;

        g$('li.thumbwook a.rel-link').each((_, el) => {
          if (photos.length >= limit) return;
          const href = g$(el).attr('href') || '';
          const img = g$(el).find('img');
          const thumb = img.attr('data-src') || img.attr('src') || '';
          if (!href || href.includes('/av/') || thumb.includes('/av/')) return;
          if (href.includes('cdni.pornpics.com')) {
            const highRes = toHighResUrl(href);
            const width = parseInt(g$(el).attr('data-pswp-width') || '0', 10);
            const height = parseInt(g$(el).attr('data-pswp-height') || '0', 10);
            let orientation: 'portrait' | 'landscape' | 'square' = 'portrait';
            if (width > 0 && height > 0) {
              if (width > height * 1.1) orientation = 'landscape';
              else if (height > width * 1.1) orientation = 'portrait';
              else orientation = 'square';
            }

            photos.push({
              index: photos.length + 1,
              pictureUrl: highRes,
              thumbnailUrl: thumb || highRes.replace('/1280/', '/460/'),
              title: `${modelName} - ${gTitle}`,
              galleryUrl: gUrl,
              ratio: width > 0 && height > 0 ? (width / height).toFixed(2) : '0.67',
              orientation,
              imageType: extractImageType(highRes),
              sourceGalleryTitle: gTitle,
              width: width || undefined,
              height: height || undefined,
            });
          }
        });
      } catch {}
    }

    return res.json({
      success: true,
      modelName,
      modelUrl,
      totalPics: photos.length,
      pics: photos,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Error fetching model photos' });
  }
});

// In-flight proxy request coalescing & per-host concurrency limiter
const inFlightProxyRequests = new Map<
  string,
  Promise<{ buffer: Buffer; contentType: string } | null>
>();
const hostActiveCounts = new Map<string, number>();
const hostWaitQueues = new Map<string, Array<() => void>>();
const MAX_CONCURRENT_PROXY_PER_HOST = 10;

async function withHostConcurrency<T>(rawUrl: string, fn: () => Promise<T>): Promise<T> {
  let host = 'default';
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    // ignore
  }
  const active = hostActiveCounts.get(host) || 0;
  if (active >= MAX_CONCURRENT_PROXY_PER_HOST) {
    await new Promise<void>((resolve) => {
      const queue = hostWaitQueues.get(host) || [];
      queue.push(resolve);
      hostWaitQueues.set(host, queue);
    });
  }
  hostActiveCounts.set(host, (hostActiveCounts.get(host) || 0) + 1);
  try {
    return await fn();
  } finally {
    const remaining = (hostActiveCounts.get(host) || 1) - 1;
    hostActiveCounts.set(host, Math.max(0, remaining));
    const queue = hostWaitQueues.get(host);
    if (queue && queue.length > 0) {
      const next = queue.shift();
      if (next) next();
    }
  }
}

// API: Resilient Image Proxy with Multi-Source Fallback, Request Coalescing & Matching Referer
app.get('/api/proxy-image', async (req, res) => {
  try {
    const rawUrl = ((req.query.url as string) || '').trim();
    const forceRetry = Boolean(req.query.retry);
    if (!rawUrl || !isAllowedProviderUrl(rawUrl)) {
      return res.status(400).send('Invalid or disallowed image url');
    }

    // 1. Check Persistent Local Disk Image Cache first (unless explicit manual retry requested)
    if (!forceRetry) {
      const cachedImg = getCachedDiskImage(rawUrl);
      if (cachedImg) {
        res.setHeader('Content-Type', cachedImg.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
        res.setHeader('X-Cache', 'HIT-DISK');
        return res.send(cachedImg.buffer);
      }
    }

    // 2. Coalesce concurrent requests for the exact same upstream URL
    let fetchPromise = inFlightProxyRequests.get(rawUrl);
    if (!fetchPromise) {
      fetchPromise = withHostConcurrency(rawUrl, async () => {
        const candidateUrls: string[] = [];

        if (rawUrl.includes('web.archive.org')) {
          candidateUrls.push(rawUrl);
          const clean = cleanSexHdUrl(rawUrl);
          if (clean && clean !== rawUrl && isAllowedProviderUrl(clean)) {
            candidateUrls.push(`https://web.archive.org/web/20231219035416im_/${clean}`);
            candidateUrls.push(`https://web.archive.org/web/20231219035341im_/${clean}`);
            candidateUrls.push(`https://web.archive.org/web/20240426220711im_/${clean}`);
            candidateUrls.push(`https://web.archive.org/web/20240124075730im_/${clean}`);
            candidateUrls.push(`https://web.archive.org/web/20210814140835im_/${clean}`);
            candidateUrls.push(clean);
          }
        } else if (rawUrl.includes('sexhd.pics')) {
          candidateUrls.push(`https://web.archive.org/web/20231219035416im_/${rawUrl}`);
          candidateUrls.push(`https://web.archive.org/web/20231219035341im_/${rawUrl}`);
          candidateUrls.push(`https://web.archive.org/web/20240426220711im_/${rawUrl}`);
          candidateUrls.push(`https://web.archive.org/web/20240124075730im_/${rawUrl}`);
          candidateUrls.push(`https://web.archive.org/web/20210814140835im_/${rawUrl}`);
          candidateUrls.push(rawUrl);
        } else {
          candidateUrls.push(rawUrl);
          // Automatic size-tier fallback inside proxy if 1280px or 460px fails
          if (rawUrl.includes('/1280/')) {
            candidateUrls.push(rawUrl.replace('/1280/', '/460/'));
            candidateUrls.push(rawUrl.replace('/1280/', '/300/'));
          } else if (rawUrl.includes('/460/')) {
            candidateUrls.push(rawUrl.replace('/460/', '/300/'));
          }
        }

        for (const u of candidateUrls) {
          try {
            const refererHeader = u.includes('web.archive.org')
              ? 'https://web.archive.org/'
              : u.includes('pornpics.com')
              ? 'https://www.pornpics.com/'
              : u.includes('babesource.com')
              ? 'https://babesource.com/'
              : u.includes('erome.com')
              ? 'https://www.erome.com/'
              : 'https://sexhd.pics/';

            const upstream = await fetchWithRetry(
              u,
              {
                headers: {
                  'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                  'Referer': refererHeader,
                  'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                },
              },
              { retries: 1, baseDelayMs: 300, timeoutMs: 6500 }
            );

            if (upstream.ok) {
              const ct = upstream.headers.get('content-type') || '';
              if (ct.startsWith('image/') || ct.includes('octet-stream')) {
                const arrayBuf = await upstream.arrayBuffer();
                if (arrayBuf.byteLength > 400) {
                  return {
                    buffer: Buffer.from(arrayBuf),
                    contentType: ct.startsWith('image/') ? ct : 'image/jpeg',
                  };
                }
              }
            }
          } catch {}
        }
        return null;
      }).finally(() => {
        inFlightProxyRequests.delete(rawUrl);
      });
      inFlightProxyRequests.set(rawUrl, fetchPromise);
    }

    const fetched = await fetchPromise;

    if (fetched) {
      setCachedDiskImage(rawUrl, fetched.buffer, fetched.contentType);
      res.setHeader('Content-Type', fetched.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('X-Cache', 'MISS-SAVED');
      return res.send(fetched.buffer);
    }

    // Fallback placeholder SVG
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450" fill="#18181b">
      <rect width="300" height="450" fill="#18181b"/>
      <circle cx="150" cy="200" r="40" fill="#27272a"/>
      <path d="M100 320 L150 250 L200 320 Z" fill="#3f3f46"/>
      <text x="150" y="380" fill="#71717a" font-family="sans-serif" font-size="12" text-anchor="middle">Photo Preview</text>
    </svg>`);
  } catch (err: any) {
    return res.status(500).send(err.message || 'Proxy error');
  }
});

// API: Bulk URL Validator
app.post('/api/validate-urls', async (req, res) => {
  try {
    const { urls, items: bodyItems, checkAgeGate = true } = req.body || {};
    const rawInputs = Array.isArray(urls) && urls.length > 0
      ? urls
      : Array.isArray(bodyItems) && bodyItems.length > 0
      ? bodyItems
      : null;

    if (!rawInputs) {
      return res.status(400).json({ error: 'Array of URLs or items is required' });
    }

    interface UrlItemInput {
      url: string;
      originalIndex?: number;
      title?: string;
      galleryUrl?: string;
    }

    const items: UrlItemInput[] = rawInputs
      .slice(0, 500)
      .map((u: any, idx: number) => {
        if (typeof u === 'string') {
          return { url: u.trim(), originalIndex: idx + 1 };
        }
        return {
          url: (u.url || u.pictureUrl || '').trim(),
          originalIndex: u.originalIndex ?? u.index ?? idx + 1,
          title: u.title,
          galleryUrl: u.galleryUrl,
        };
      })
      .filter((i) => i.url.length > 0 && (i.url.startsWith('http://') || i.url.startsWith('https://')));

    const CONCURRENCY = 12;
    const results: any[] = [];

    async function validateSingle(item: UrlItemInput) {
      const start = Date.now();
      let status = 0;
      let statusText = 'Unknown';
      let contentType = '';
      let contentLength = 0;
      let error: string | null = null;
      let isAgeGated = false;
      let replacementUrl: string | undefined = undefined;

      // 1. Explicit check: /av/ URLs are PornPics "verify your age" banner graphics
      if (item.url.includes('/av/')) {
        isAgeGated = true;
      }

      try {
        const response = await fetch(item.url, {
          method: 'GET',
          headers: {
            ...COMMON_HEADERS,
            'Range': 'bytes=0-4096', // Fast range request to inspect headers and initial bytes
          },
          signal: AbortSignal.timeout(5000),
        });

        status = response.status;
        statusText = response.statusText || (response.ok ? 'OK' : 'Error');
        contentType = response.headers.get('content-type') || '';
        const clHeader = response.headers.get('content-range') || response.headers.get('content-length');
        if (clHeader) {
          const match = clHeader.match(/\/(\d+)/);
          contentLength = match ? parseInt(match[1], 10) : parseInt(clHeader, 10) || 0;
        }

        // If server responded with 403 Forbidden or HTML instead of image
        if (status === 403 || (contentType.includes('text/html') && !contentType.includes('image/'))) {
          isAgeGated = true;
        }
      } catch (err: any) {
        status = 0;
        statusText = 'Failed';
        error = err.name === 'TimeoutError' ? 'Connection Timeout' : err.message || 'Network error';
      }

      const responseTimeMs = Date.now() - start;
      const isValidImage =
        (status === 200 || status === 206) &&
        contentType.startsWith('image/') &&
        !isAgeGated;
      const isBroken = !isValidImage && !isAgeGated;

      // Auto-heal replacement resolution from parent gallery when age-gated or broken
      if (checkAgeGate && (isAgeGated || isBroken) && item.galleryUrl) {
        try {
          if (item.galleryUrl.includes('babesource.com')) {
            const bPhotos = await scrapeBabeSourceGalleryPhotos(item.galleryUrl, 3, item.title || '');
            const candidate = bPhotos.find((p) => p.pictureUrl && p.pictureUrl !== item.url);
            if (candidate) replacementUrl = candidate.pictureUrl;
          } else if (item.galleryUrl.includes('erome.com')) {
            const ePhotos = await scrapeEroMeAlbumPhotos(item.galleryUrl, 3, item.title || '');
            const candidate = ePhotos.find((p) => p.pictureUrl && p.pictureUrl !== item.url);
            if (candidate) replacementUrl = candidate.pictureUrl;
          } else {
            const real = await scrapePornPicsRealFirstPhoto(item.galleryUrl, item.title || '', undefined);
            if (real && real.pictureUrl && !real.pictureUrl.includes('/av/')) {
              replacementUrl = real.pictureUrl;
            }
          }
        } catch {}
      }

      return {
        url: item.url,
        originalIndex: item.originalIndex,
        title: item.title,
        status,
        statusText,
        contentType,
        contentLength,
        responseTimeMs,
        isValidImage,
        isAgeGated,
        isBroken,
        error,
        replacementUrl,
      };
    }

    for (let i = 0; i < items.length; i += CONCURRENCY) {
      const chunk = items.slice(i, i + CONCURRENCY);
      const chunkResults = await Promise.all(chunk.map(validateSingle));
      results.push(...chunkResults);
    }

    const total = results.length;
    const valid = results.filter((r) => r.isValidImage).length;
    const ageGated = results.filter((r) => r.isAgeGated).length;
    const broken = results.filter((r) => r.isBroken).length;
    const totalLatency = results.reduce((acc, r) => acc + r.responseTimeMs, 0);
    const avgLatencyMs = total > 0 ? Math.round(totalLatency / total) : 0;

    return res.json({
      success: true,
      summary: {
        total,
        valid,
        ageGated,
        broken,
        avgLatencyMs,
      },
      results,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Bulk URL validation failed' });
  }
});

// Popular categories
app.get('/api/popular', (_, res) => {
  const categories = [
    { name: 'Naked', tag: 'naked', count: '150k+' },
    { name: 'Nude', tag: 'nude', count: '180k+' },
    { name: 'Pussy', tag: 'pussy', count: '300k+' },
    { name: 'Blowjob', tag: 'blowjob', count: '240k+' },
    { name: 'Hardcore', tag: 'hardcore', count: '210k+' },
    { name: 'Anal', tag: 'anal', count: '190k+' },
    { name: 'MILF', tag: 'milf', count: '280k+' },
    { name: 'Lesbian', tag: 'lesbian', count: '160k+' },
    { name: 'Tits', tag: 'tits', count: '350k+' },
    { name: 'Threesome', tag: 'threesome', count: '120k+' },
    { name: 'Masturbation', tag: 'masturbation', count: '170k+' },
    { name: 'Solo', tag: 'solo', count: '200k+' },
    { name: 'Blonde', tag: 'blonde', count: '250k+' },
    { name: 'Brunette', tag: 'brunette', count: '220k+' },
    { name: 'Latina', tag: 'latina', count: '130k+' },
    { name: 'Asian', tag: 'asian', count: '110k+' },
    { name: 'Lingerie', tag: 'lingerie', count: '140k+' },
    { name: 'Bikini', tag: 'bikini', count: '100k+' },
  ];

  res.json({
    success: true,
    popular: categories.map((c) => c.name),
    categories,
  });
});

// ==========================================
// GEMINI AI FEATURES
// ==========================================

// AI Feature 1: Smart Query Suggestions & Discovery
app.get('/api/ai/suggestions', async (req, res) => {
  const q = ((req.query.q as string) || 'bikini').trim();

  // Heuristic fallbacks if AI is unavailable or rate-limited
  const fallbackData = {
    querySuggestions: [
      `${q} photoshoot`,
      `outdoor ${q}`,
      `blonde in ${q}`,
      `brunette ${q} model`,
      `summer ${q} beach`,
      `high-res ${q} glamour`,
      `candid ${q} selfie`,
      `sexy vintage ${q}`,
    ],
    relatedCategories: [
      'Glamour Photography',
      'Beach & Swimwear',
      'Editorial Modeling',
      'Outdoor Fitness',
      'Lingerie & Boudoir',
      'Sun-drenched Golden Hour',
    ],
    recommendedAngles: [
      'Golden hour outdoor natural lighting',
      'Clean studio backdrop with high contrast',
      'Tropical resort and poolside aesthetic',
      'Candid mobile selfie perspective',
    ],
    popularTags: [q, 'swimwear', 'summer', 'model', 'glamour', 'fitness', 'beach', 'portrait'],
  };

  if (!ai) {
    return res.json({ success: true, ...fallbackData });
  }

  try {
    const prompt = `You are an expert adult glamour and aesthetic photography search engine optimizer.
The user is currently searching for: "${q}".
Generate a JSON object with:
1. "querySuggestions": exactly 8 high-relevance, popular, specific search queries related to "${q}" on adult photo galleries.
2. "relatedCategories": exactly 6 related aesthetic photo categories or modeling niches.
3. "recommendedAngles": exactly 4 creative composition/style angles (e.g., lighting, location, aesthetic).
4. "popularTags": exactly 8 short relevant search tags.

Respond ONLY with valid JSON matching this exact structure:
{
  "querySuggestions": ["..."],
  "relatedCategories": ["..."],
  "recommendedAngles": ["..."],
  "popularTags": ["..."]
}`;

    const aiRes = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = aiRes.text?.trim();
    if (!text) {
      return res.json({ success: true, ...fallbackData });
    }

    const parsed = JSON.parse(text);
    return res.json({
      success: true,
      querySuggestions: parsed.querySuggestions || fallbackData.querySuggestions,
      relatedCategories: parsed.relatedCategories || fallbackData.relatedCategories,
      recommendedAngles: parsed.recommendedAngles || fallbackData.recommendedAngles,
      popularTags: parsed.popularTags || fallbackData.popularTags,
    });
  } catch (err: any) {
    console.error('AI suggestions error:', err);
    return res.json({ success: true, ...fallbackData });
  }
});

// AI Feature 2: Batch Renamer & Title Cleaner
app.post('/api/ai/batch-rename', async (req, res) => {
  let algorithmicRenamed: string[] = [];
  try {
    const { titles, instruction, query } = req.body;
    if (!Array.isArray(titles) || titles.length === 0) {
      return res.status(400).json({ error: 'titles array is required' });
    }

    const inputTitles: string[] = titles.slice(0, 100); // Process up to 100 at a time

    // Algorithmic fallback
    algorithmicRenamed = inputTitles.map((t: string, i: number) => {
      let cleaned = t
        // Remove 7-10 digit numbers often tacked at the end of PornPics titles
        .replace(/\b\d{6,10}\b/g, '')
        // Clean multiple dashes and spaces
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleaned) cleaned = `${query || 'Photo'} ${i + 1}`;
      // Title Case
      return cleaned
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
    });

    if (!ai) {
      return res.json({ success: true, renamedTitles: algorithmicRenamed });
    }

    const prompt = `You are a professional digital photo cataloguer and spreadsheet formatter.
Format and clean up these ${inputTitles.length} picture titles for an organized Google Sheets export.
User instruction: ${instruction || 'Remove random gallery numbers/IDs, remove duplicate words, fix typos, standardize into clean descriptive Title Case names.'}
Context keyword: "${query || ''}".

Input titles:
${JSON.stringify(inputTitles)}

Respond ONLY with a JSON array of strings containing the exact same number (${inputTitles.length}) of cleaned titles:
["Title 1", "Title 2", ...]`;

    const aiRes = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = aiRes.text?.trim();
    if (!text) {
      return res.json({ success: true, renamedTitles: algorithmicRenamed });
    }

    const parsed = JSON.parse(text);
    if (Array.isArray(parsed) && parsed.length === inputTitles.length) {
      return res.json({ success: true, renamedTitles: parsed });
    }

    return res.json({ success: true, renamedTitles: algorithmicRenamed });
  } catch (err: any) {
    console.warn('AI batch rename fallback triggered:', err);
    return res.json({ success: true, renamedTitles: algorithmicRenamed });
  }
});

// AI Feature 3: Image Comparison Analysis
app.post('/api/ai/compare', async (req, res) => {
  let fallbackAnalysis: any = null;
  try {
    const { picA, picB } = req.body;
    if (!picA || !picB) {
      return res.status(400).json({ error: 'picA and picB objects are required' });
    }

    fallbackAnalysis = {
      summary: `Comparing "${picA.title}" (${picA.orientation || 'standard'}) and "${picB.title}" (${picB.orientation || 'standard'}).`,
      verdictA: `Picture A is a ${picA.orientation} photo (${picA.ratio} aspect ratio). Excellent for vertical mobile displays, portrait galleries, and social pins.`,
      verdictB: `Picture B is a ${picB.orientation} photo (${picB.ratio} aspect ratio). Well-suited for desktop screens, hero banners, and horizontal grid cards.`,
      recommendation:
        picA.orientation === picB.orientation
          ? 'Both have matching orientation; choose based on composition or keep both for maximum variety in your Google Sheet.'
          : 'Picture A is ideal for mobile wallpaper/story layout, while Picture B fits horizontal header formats.',
      suitabilityA: picA.orientation === 'portrait' ? 'Mobile / Portrait / Wallpaper' : 'Landscape / Banner',
      suitabilityB: picB.orientation === 'portrait' ? 'Mobile / Portrait / Wallpaper' : 'Landscape / Banner',
    };

    if (!ai) {
      return res.json({ success: true, analysis: fallbackAnalysis });
    }

    const prompt = `You are an expert photography and visual asset curator.
Compare these two adult glamour photos based on their metadata:
Photo A:
- Title: "${picA.title}"
- Orientation: ${picA.orientation}
- Aspect Ratio: ${picA.ratio}
- Dimensions: ${picA.width || 300}x${picA.height || 450}
- Image Type: ${picA.imageType || 'jpg'}

Photo B:
- Title: "${picB.title}"
- Orientation: ${picB.orientation}
- Aspect Ratio: ${picB.ratio}
- Dimensions: ${picB.width || 300}x${picB.height || 450}
- Image Type: ${picB.imageType || 'jpg'}

Provide an insightful comparison in JSON format with:
{
  "summary": "2-3 concise sentences comparing both photos' visual angle and style",
  "verdictA": "key strengths and best practical use cases for Photo A",
  "verdictB": "key strengths and best practical use cases for Photo B",
  "recommendation": "curator recommendation on which to choose or how to pair them in a collection",
  "suitabilityA": "best format/platform tag for A",
  "suitabilityB": "best format/platform tag for B"
}`;

    const aiRes = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = aiRes.text?.trim();
    if (!text) {
      return res.json({ success: true, analysis: fallbackAnalysis });
    }

    const parsed = JSON.parse(text);
    return res.json({ success: true, analysis: parsed });
  } catch (err: any) {
    console.warn('AI compare fallback triggered:', err);
    return res.json({ success: true, analysis: fallbackAnalysis });
  }
});

// ==========================================
// NATIVE WINDOWS DESKTOP: LOCAL PC FOLDER BATCH IMAGE DOWNLOADER
// ==========================================

function getDefaultDownloadsBaseDir(): string {
  const home = process.env.USERPROFILE || process.env.HOME || __dirname;
  return path.join(home, 'Pictures', 'R4_Desktop_Exports');
}

function sanitizeWindowsFilename(name: string): string {
  return (name || 'image')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110);
}

app.get('/api/local/default-path', (req, res) => {
  const query = sanitizeWindowsFilename(String(req.query.q || 'collection'));
  const baseDir = getDefaultDownloadsBaseDir();
  const suggestedFolder = path.join(baseDir, query);
  res.json({
    success: true,
    baseDir,
    suggestedFolder,
    platform: process.platform,
  });
});

app.post('/api/local/download-batch', async (req, res) => {
  try {
    const { items, targetFolder, subfolderName, overwriteExisting = false } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'No images provided for download' });
    }

    const baseFolder =
      typeof targetFolder === 'string' && targetFolder.trim().length > 0
        ? path.resolve(targetFolder.trim())
        : getDefaultDownloadsBaseDir();

    const finalFolder =
      typeof subfolderName === 'string' && subfolderName.trim().length > 0
        ? path.join(baseFolder, sanitizeWindowsFilename(subfolderName.trim()))
        : baseFolder;

    fs.mkdirSync(finalFolder, { recursive: true });

    const results: {
      index: number;
      filename: string;
      savedPath: string;
      status: 'saved' | 'skipped' | 'failed';
      bytes: number;
      error?: string;
    }[] = [];

    const CONCURRENCY = 6;
    let totalBytesSaved = 0;

    for (let i = 0; i < items.length; i += CONCURRENCY) {
      const chunk = items.slice(i, i + CONCURRENCY);
      const chunkRes = await Promise.all(
        chunk.map(async (item: any, chunkIdx: number) => {
          const itemIdx = Number(item.index) || i + chunkIdx + 1;
          const rawUrl = String(item.pictureUrl || item.thumbnailUrl || '').trim();
          if (!rawUrl || !isAllowedProviderUrl(rawUrl)) {
            return {
              index: itemIdx,
              filename: '',
              savedPath: '',
              status: 'failed' as const,
              bytes: 0,
              error: 'Unsupported or disallowed URL',
            };
          }

          const ext = extractImageType(rawUrl) || 'jpg';
          const padIdx = String(itemIdx).padStart(4, '0');
          const cleanTitle = sanitizeWindowsFilename(item.customName || item.title || `photo_${padIdx}`);
          const filename = `${padIdx}_${cleanTitle}.${ext}`;
          const destPath = path.join(finalFolder, filename);

          if (!overwriteExisting && fs.existsSync(destPath)) {
            try {
              const stat = fs.statSync(destPath);
              if (stat.size > 0) {
                return {
                  index: itemIdx,
                  filename,
                  savedPath: destPath,
                  status: 'skipped' as const,
                  bytes: stat.size,
                };
              }
            } catch {}
          }

          try {
            let referer = 'https://www.pornpics.com/';
            if (rawUrl.includes('babesource.com')) referer = 'https://babesource.com/';
            else if (rawUrl.includes('erome.com')) referer = 'https://www.erome.com/';
            else if (rawUrl.includes('sexhd.pics') || rawUrl.includes('archive.org')) {
              referer = 'https://sexhd.pics/mobile/';
            }

            const imgResp = await fetch(rawUrl, {
              headers: {
                'User-Agent': COMMON_HEADERS['User-Agent'],
                Referer: referer,
                Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
              },
              signal: AbortSignal.timeout(15000),
            });

            if (!imgResp.ok) {
              return {
                index: itemIdx,
                filename,
                savedPath: destPath,
                status: 'failed' as const,
                bytes: 0,
                error: `HTTP ${imgResp.status}`,
              };
            }

            const arrayBuf = await imgResp.arrayBuffer();
            const buffer = Buffer.from(arrayBuf);
            fs.writeFileSync(destPath, buffer);
            totalBytesSaved += buffer.length;

            return {
              index: itemIdx,
              filename,
              savedPath: destPath,
              status: 'saved' as const,
              bytes: buffer.length,
            };
          } catch (err: any) {
            return {
              index: itemIdx,
              filename,
              savedPath: destPath,
              status: 'failed' as const,
              bytes: 0,
              error: err?.message || 'Network timeout',
            };
          }
        })
      );

      results.push(...chunkRes);
    }

    const savedCount = results.filter((r) => r.status === 'saved').length;
    const skippedCount = results.filter((r) => r.status === 'skipped').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;

    return res.json({
      success: true,
      folderPath: finalFolder,
      totalRequested: items.length,
      savedCount,
      skippedCount,
      failedCount,
      totalBytesSaved,
      results,
    });
  } catch (err: any) {
    console.error('Error in /api/local/download-batch:', err);
    return res.status(500).json({ error: err?.message || 'Failed to save images to local folder' });
  }
});

// ==========================================
// NATIVE WINUI 3 BACKEND HEALTH & SOLUTION STATUS
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'remix-r3-native-backend',
    pid: process.pid,
    host: process.env.HOST || '127.0.0.1',
    port: PORT,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: Date.now(),
    cacheEnabled: serverCacheConfig.enabled,
    keepAlivePooling: serverCacheConfig.keepAlivePooling,
  });
});

app.get('/api/native-solution/status', (_req, res) => {
  const rootWorkspaceDir = fs.existsSync(path.join(__dirname, 'RemixR3.Native.sln'))
    ? __dirname
    : path.resolve(__dirname, '..');

  const solutionFiles = [
    'RemixR3.Native.sln',
    'PHASE1_SOURCE_AUDIT.md',
    'README-NATIVE.md',
    'scripts/Build-Native.ps1',
    'scripts/Publish-Native.ps1',
    'scripts/Bundle-Backend.mjs',
    'backend/server.mjs',
    'src/RemixR3.App/RemixR3.App.csproj',
    'src/RemixR3.App/app.manifest',
    'src/RemixR3.App/App.xaml',
    'src/RemixR3.App/App.xaml.cs',
    'src/RemixR3.App/MainWindow.xaml',
    'src/RemixR3.App/MainWindow.xaml.cs',
    'src/RemixR3.App/Themes/Colors.xaml',
    'src/RemixR3.App/Themes/Styles.xaml',
    'src/RemixR3.App/Models/PicResult.cs',
    'src/RemixR3.App/Models/GalleryItem.cs',
    'src/RemixR3.App/Models/ApiModels.cs',
    'src/RemixR3.App/Models/AppSettings.cs',
    'src/RemixR3.App/Services/LoggingService.cs',
    'src/RemixR3.App/Services/SettingsService.cs',
    'src/RemixR3.App/Services/BackendProcessService.cs',
    'src/RemixR3.App/Services/BackendApiClient.cs',
    'src/RemixR3.App/Services/ImageCacheService.cs',
    'src/RemixR3.App/Services/ImageDownloadService.cs',
    'src/RemixR3.App/Services/ClipboardService.cs',
    'src/RemixR3.App/Services/ExportService.cs',
    'src/RemixR3.App/ViewModels/MainViewModel.cs',
    'src/RemixR3.App/ViewModels/SearchViewModel.cs',
    'src/RemixR3.App/ViewModels/GalleryExplorerViewModel.cs',
    'src/RemixR3.App/ViewModels/ImageGridViewModel.cs',
    'src/RemixR3.App/ViewModels/SettingsViewModel.cs',
    'src/RemixR3.App/Views/SearchPage.xaml',
    'src/RemixR3.App/Views/SearchPage.xaml.cs',
    'src/RemixR3.App/Views/GalleryExplorerPage.xaml',
    'src/RemixR3.App/Views/GalleryExplorerPage.xaml.cs',
    'src/RemixR3.App/Views/SettingsPage.xaml',
    'src/RemixR3.App/Views/SettingsPage.xaml.cs',
    'src/RemixR3.App/Views/AboutPage.xaml',
    'src/RemixR3.App/Views/AboutPage.xaml.cs',
    'src/RemixR3.App/Controls/ImageTile.xaml',
    'src/RemixR3.App/Controls/ImageTile.xaml.cs',
    'src/RemixR3.App/Controls/GalleryTile.xaml',
    'src/RemixR3.App/Controls/GalleryTile.xaml.cs',
    'src/RemixR3.App/Controls/ImageLightbox.xaml',
    'src/RemixR3.App/Controls/ImageLightbox.xaml.cs',
    'src/RemixR3.App/Controls/FilterPanel.xaml',
    'src/RemixR3.App/Controls/FilterPanel.xaml.cs',
    'src/RemixR3.App/Controls/ComparePanel.xaml',
    'src/RemixR3.App/Controls/ComparePanel.xaml.cs',
  ];

  const fileStatuses = solutionFiles.map((relPath) => {
    const absPath = path.join(rootWorkspaceDir, relPath);
    let exists = false;
    let sizeBytes = 0;
    try {
      const stat = fs.statSync(absPath);
      exists = stat.isFile();
      sizeBytes = stat.size;
    } catch {}
    return { path: relPath, exists, sizeBytes };
  });

  res.json({
    success: true,
    solutionName: 'RemixR3.Native.sln',
    targetFramework: 'net10.0-windows10.0.22621.0 (WinUI 3 / Windows App SDK)',
    architecture: 'win-x64 (ARM64 ready)',
    excludedByRequest: ['Google Sheets OAuth & Cloud Export', 'Gemini AI Endpoints'],
    includedExports: ['CSV File Export', 'Plain-Text URL List (.txt)', 'Structured JSON (.json)', 'Clipboard (URLs, Markdown, HTML, JSON)', 'Direct Local PC Folder High-Res Photo Downloader'],
    totalFiles: fileStatuses.length,
    verifiedFiles: fileStatuses.filter((f) => f.exists).length,
    files: fileStatuses,
  });
});

async function startServer() {
  const HOST = process.env.HOST || '0.0.0.0';
  const isNativeBackendOnly = process.env.NATIVE_BACKEND_ONLY === '1';

  if (!isNativeBackendOnly) {
    if (process.env.NODE_ENV === 'production') {
      const staticCandidates = [
        process.env.R4_STATIC_DIR,
        path.join(__dirname, 'dist'),
        path.join(__dirname, '..', 'dist'),
      ].filter((p): p is string => Boolean(p && fs.existsSync(path.join(p, 'index.html'))));

      const distDir = staticCandidates[0];
      if (distDir) {
        app.use(express.static(distDir));
        app.get('*', (_, res) => {
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT} (nativeBackendOnly=${isNativeBackendOnly})`);
  });
}

startServer();

