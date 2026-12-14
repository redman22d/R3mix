import { PicResult, GalleryItem } from '../types';

const lqipDataUriCache = new Map<string, string>();
const MAX_LQIP_CACHE_SIZE = 2500;

/**
 * Deterministic 32-bit FNV-1a string hash for generating consistent low-res pixel colors
 */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates an ultra-low-resolution (24x32 or 32x24) SVG Data URI thumbnail
 * (`data:image/svg+xml;utf8,...`) from a picture or gallery item's URL, index, and source site.
 *
 * When rendered inside an `<img>` tag with a blur filter while the high-quality thumbnail
 * is being fetched from the cache/server, it provides an instant zero-network "lazy-load blur-up"
 * placeholder that smoothly cross-fades and sharpens into the real thumbnail.
 */
export function getLowResPlaceholderDataUri(item: {
  url?: string;
  title?: string;
  index?: number;
  sourceSite?: string;
  orientation?: 'portrait' | 'landscape' | 'square';
  blurDataUri?: string;
}): string {
  if (item.blurDataUri && item.blurDataUri.startsWith('data:image/')) {
    return item.blurDataUri;
  }

  const seedKey = `${item.url || ''}_${item.title || ''}_${item.index ?? 0}_${item.sourceSite || ''}`;
  const cached = lqipDataUriCache.get(seedKey);
  if (cached) return cached;

  const h1 = hashString(seedKey);
  const h2 = hashString(`${seedKey}_layer2`);
  const h3 = hashString(`${seedKey}_layer3`);

  // Determine base hue range by provider or seed so placeholders feel cohesive and organic
  let baseHue = h1 % 360;
  if (item.sourceSite === 'pornpics') {
    baseHue = 315 + (h1 % 45); // Rose / Fuchsia / Warm skin tones
  } else if (item.sourceSite === 'babesource') {
    baseHue = 265 + (h1 % 50); // Violet / Purple / Magenta tones
  } else if (item.sourceSite === 'erome') {
    baseHue = 155 + (h1 % 45); // Emerald / Teal / Warm darks
  } else if (item.sourceSite === 'sexhd') {
    baseHue = 20 + (h1 % 40); // Amber / Gold / Warm skin tones
  }

  const hue1 = baseHue % 360;
  const hue2 = (baseHue + 28 + (h2 % 35)) % 360;
  const hue3 = (baseHue + 195 + (h3 % 40)) % 360;
  const skinHighlightHue = (18 + (h2 % 24)) % 360;

  const sat1 = 42 + (h1 % 28);
  const sat2 = 48 + (h2 % 30);
  const sat3 = 35 + (h3 % 25);

  const light1 = 14 + (h1 % 10);
  const light2 = 24 + (h2 % 14);
  const light3 = 18 + (h3 % 12);
  const highlightLight = 36 + (h2 % 18);

  const isLandscape = item.orientation === 'landscape';
  const w = isLandscape ? 32 : 24;
  const h = isLandscape ? 24 : 32;

  // Focal coordinates for the low-res subject silhouette / glow
  const cx1 = 8 + (h1 % Math.max(4, w - 14));
  const cy1 = 7 + (h2 % Math.max(4, h - 14));
  const cx2 = 6 + (h3 % Math.max(4, w - 12));
  const cy2 = 12 + (h1 % Math.max(4, h - 16));

  // Build a tiny 4x4 pixel-grid + soft radial subject mesh SVG (simulates a 24x32 decoded micro-JPEG)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="hsl(${hue1},${sat1}%,${light1}%)" />
        <stop offset="55%" stop-color="hsl(${hue2},${sat2}%,${light2}%)" />
        <stop offset="100%" stop-color="hsl(${hue3},${sat3}%,${light3}%)" />
      </linearGradient>
      <radialGradient id="fg1" cx="${Math.round((cx1 / w) * 100)}%" cy="${Math.round((cy1 / h) * 100)}%" r="65%">
        <stop offset="0%" stop-color="hsl(${skinHighlightHue},55%,${highlightLight}%)" stop-opacity="0.75" />
        <stop offset="100%" stop-color="hsl(${hue2},${sat2}%,${light1}%)" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="fg2" cx="${Math.round((cx2 / w) * 100)}%" cy="${Math.round((cy2 / h) * 100)}%" r="55%">
        <stop offset="0%" stop-color="hsl(${hue1},${sat2}%,${light2 + 12}%)" stop-opacity="0.6" />
        <stop offset="100%" stop-color="hsl(${hue3},${sat1}%,${light1}%)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)" />
    <rect width="${w}" height="${h}" fill="url(#fg1)" />
    <rect width="${w}" height="${h}" fill="url(#fg2)" />
    <ellipse cx="${cx1}" cy="${cy1}" rx="${Math.round(w * 0.34)}" ry="${Math.round(h * 0.28)}" fill="hsl(${skinHighlightHue},48%,${highlightLight + 6}%)" fill-opacity="0.38" />
    <ellipse cx="${cx2}" cy="${cy2}" rx="${Math.round(w * 0.28)}" ry="${Math.round(h * 0.32)}" fill="hsl(${hue2},${sat2}%,${light2 + 8}%)" fill-opacity="0.32" />
  </svg>`;

  const compactSvg = svg.replace(/\s+/g, ' ').trim();
  const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(compactSvg)}`;

  if (lqipDataUriCache.size >= MAX_LQIP_CACHE_SIZE) {
    const oldestKey = lqipDataUriCache.keys().next().value;
    if (oldestKey) lqipDataUriCache.delete(oldestKey);
  }
  lqipDataUriCache.set(seedKey, dataUri);
  return dataUri;
}

/**
 * Convenience helper for PicResult items in ImageGrid
 */
export function getPicBlurUpDataUri(pic: PicResult): string {
  return getLowResPlaceholderDataUri({
    url: pic.thumbnailUrl || pic.pictureUrl,
    title: pic.title,
    index: pic.index,
    sourceSite: pic.sourceSite,
    orientation: pic.orientation,
    blurDataUri: pic.blurDataUri,
  });
}

/**
 * Convenience helper for GalleryItem cards in GalleryExplorer
 */
export function getGalleryBlurUpDataUri(gal: GalleryItem, orderIndex?: number): string {
  return getLowResPlaceholderDataUri({
    url: gal.coverThumbnail || gal.coverHighRes || gal.url,
    title: gal.title,
    index: orderIndex,
    sourceSite: gal.sourceSite,
  });
}

/**
 * Derives a subtle ambient studio background color from the image URL/metadata
 * with a neutral dark gray fallback (#181A20) so letterboxed landscape photos
 * inside 3:4 containers sit against a harmonious backdrop without cropping.
 */
export function getPicAmbientColor(pic: PicResult): string {
  const seed = `${pic.thumbnailUrl || pic.pictureUrl || ''}_${pic.title || ''}`;
  if (!seed || seed === '_') {
    return '#181A20';
  }
  const h = hashString(seed);
  let baseHue = h % 360;
  if (pic.sourceSite === 'pornpics') {
    baseHue = 320 + (h % 36);
  } else if (pic.sourceSite === 'babesource') {
    baseHue = 265 + (h % 40);
  } else if (pic.sourceSite === 'erome') {
    baseHue = 160 + (h % 36);
  } else if (pic.sourceSite === 'sexhd') {
    baseHue = 24 + (h % 32);
  }
  const hue = baseHue % 360;
  const sat = 12 + (h % 10); // Low saturation neutral-tinted ambient gray
  const light = 11 + (h % 4); // Deep studio neutral luminance (11%–14%)
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

