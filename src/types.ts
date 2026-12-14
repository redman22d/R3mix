export type SourceSite = 'pornpics' | 'babesource' | 'erome' | 'sexhd' | 'imported';

export type SourceFilter = 'all' | 'pornpics' | 'babesource' | 'erome' | 'sexhd' | 'imported';

export type SitePriority = 'balanced' | 'pornpics' | 'babesource' | 'erome' | 'sexhd';

export interface PicResult {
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
  customName?: string; // Batch-renamed title
  tags?: string[]; // Custom and extracted tags
  sourceSite?: SourceSite;
  sourceSiteName?: string;
  sourceSiteUrl?: string;
  /** Optional low-resolution data URI thumbnail for instant lazy-load blur-up placeholder */
  blurDataUri?: string;
}

export interface SearchApiResponse {
  success: boolean;
  query: string;
  mode: 'galleries' | 'deep';
  siteAmountOfPics: number;
  amountOutOfTarget: string;
  requestedLimit?: number;
  requestedGalleries?: number;
  picsPerGallery?: number;
  totalGalleriesScraped?: number;
  pics: PicResult[];
  error?: string;
  hasMore?: boolean;
  nextOffset?: number;
  nextGalleryOffset?: number;
  sourcesSearched?: string[];
  sourceCounts?: Record<string, number>;
  sitePriority?: SitePriority;
  cached?: boolean;
  cacheSource?: 'idb' | 'memory' | 'disk' | 'live';
  cacheLatencyMs?: number;
}

export type SortOption =
  | 'relevance'
  | 'site-priority'
  | 'source-site'
  | 'date-desc'
  | 'date-asc'
  | 'title-asc'
  | 'title-desc'
  | 'portrait'
  | 'landscape'
  | 'ratio'
  | 'gallery'
  | 'random';

export type OrientationFilter = 'all' | 'portrait' | 'landscape' | 'square';

export type ImageTypeFilter = 'all' | 'jpg' | 'webp' | 'png';

export type SelectionFilter = 'all' | 'selected' | 'unselected';

export type NsfwMode = 'revealed' | 'blurred' | 'hidden';

export type ViewLayout = 'grid-mini' | 'grid-compact' | 'grid-normal' | 'grid-large' | 'list';

export type GalleryViewLayout = 'grid-6' | 'grid-9' | 'carousel' | 'list';

export type ImageFitMode = 'smart' | 'contain' | 'cover';

export interface BatchRenameConfig {
  pattern: string;
  prefix: string;
  suffix: string;
  caseStyle: 'original' | 'title' | 'upper' | 'lower' | 'capitalized';
  padDigits: number;
  findText: string;
  replaceText: string;
  removeNumericIds: boolean;
}

export interface AiSuggestionsResponse {
  querySuggestions: string[];
  relatedCategories: string[];
  recommendedAngles: string[];
  popularTags: string[];
}

export interface AiComparisonAnalysis {
  summary: string;
  verdictA: string;
  verdictB: string;
  recommendation: string;
  suitabilityA: string;
  suitabilityB: string;
}

export interface UrlValidationResult {
  url: string;
  originalIndex?: number;
  title?: string;
  status: number;
  statusText: string;
  contentType?: string;
  contentLength?: number;
  responseTimeMs: number;
  isValidImage: boolean;
  isAgeGated: boolean;
  isBroken: boolean;
  error?: string | null;
  replacementUrl?: string;
}

export interface BulkUrlValidationSummary {
  total: number;
  valid: number;
  ageGated: number;
  broken: number;
  avgLatencyMs: number;
}

export interface GalleryDetailResponse {
  success: boolean;
  title: string;
  url: string;
  totalPics: number;
  pics: PicResult[];
  model?: { name: string; url?: string } | null;
  channel?: { name: string; url?: string } | null;
  tags?: string[];
  paysite?: string | null;
  isTeaser?: boolean;
  totalGridSlots?: number;
  error?: string;
  cached?: boolean;
  cacheSource?: 'idb' | 'memory' | 'disk' | 'live';
}

export interface GalleryItem {
  id: string;
  url: string;
  title: string;
  coverThumbnail: string;
  coverHighRes: string;
  previewThumbnails?: string[];
  sourceSite: SourceSite;
  sourceSiteName: string;
  sourceSiteUrl?: string;
  gid?: string;
  modelName?: string;
  estimatedPicsCount?: number;
}

export interface GallerySearchResponse {
  success: boolean;
  query: string;
  totalGalleries: number;
  galleries: GalleryItem[];
  sourcesSearched?: string[];
  sourceCounts?: Record<string, number>;
  error?: string;
  cached?: boolean;
  cacheSource?: 'idb' | 'memory' | 'disk' | 'live';
  cacheLatencyMs?: number;
}

export type AppWorkflowMode = 'direct-images' | 'gallery-explorer';

export type ThumbnailQualityTier = '300' | '460';

export type LoadingOrderMode = 'sequential' | 'parallel';

export type BatchSizeOption = 'auto' | 10 | 15 | 20 | 30;

export type BatchTimeoutOption = 600 | 1200 | 2500;

export type PageSizeOption = 100 | 500 | 1000;

export const PAGE_SIZE_OPTIONS: PageSizeOption[] = [100, 500, 1000];

export type CacheTtlOption = 3600 | 43200 | 86400 | 604800 | 0; // 1h, 12h, 24h, 7d, Never (0)

export type MaxDiskSizeMbOption = 250 | 500 | 1024 | 2048 | 5120; // 250MB to 5GB

export interface CacheConfig {
  /** Master toggle for Server Disk JSON & Memory Caching */
  enabled: boolean;
  /** Time-To-Live in seconds (0 = infinite / never expire until cleared) */
  ttlSeconds: CacheTtlOption;
  /** Maximum disk cache quota in MB before LRU eviction prunes oldest files */
  maxDiskSizeMb: MaxDiskSizeMbOption;
  /** Cache thumbnail & image binary buffers on local disk (.cache/images/) */
  cacheImagesOnDisk: boolean;
  /** Enable HTTP/HTTPS Keep-Alive persistent connection pooling for faster scraping */
  keepAlivePooling: boolean;
}

export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  enabled: true,
  ttlSeconds: 86400, // 24 hours
  maxDiskSizeMb: 1024, // 1 GB
  cacheImagesOnDisk: true,
  keepAlivePooling: true,
};

export interface PrewarmHostStatus {
  host: string;
  label: string;
  reachable: boolean;
  latencyMs: number;
  lastChecked: number;
}

export interface CacheStatsResponse {
  success: boolean;
  config: CacheConfig;
  cacheDir: string;
  jsonEntries: number;
  jsonSizeBytes: number;
  imageEntries: number;
  imageSizeBytes: number;
  totalSizeBytes: number;
  memoryEntries: number;
  hits: number;
  misses: number;
  imageHits: number;
  imageMisses: number;
  prewarmedHosts: PrewarmHostStatus[];
}

export interface ImageLoadingSettings {
  /** Strictly load thumbnails only in grid/gallery/modal loader ('300' ultra-fast or '460' crisp) */
  thumbQuality: ThumbnailQualityTier;
  /** 'sequential' loads row-by-row batches (#1, #2, #3...); 'parallel' unlocks all visible rows simultaneously */
  orderMode: LoadingOrderMode;
  /** Row batch size ('auto' aligns with column count, or fixed 10/15/20/30) */
  batchSize: BatchSizeOption;
  /** Failsafe timeout per batch in ms before advancing to next row batch */
  batchTimeoutMs: BatchTimeoutOption;
  /** Whether to pre-warm top visible row thumbnails in background */
  enablePreload: boolean;
  /** Whether to display shimmer index numbers (#1, #2...) on thumbnail skeletons while waiting for loads */
  showShimmerNumbers: boolean;
  /** Enable browser IndexedDB persistent cache for instant <30ms repeat queries and offline startup */
  enableIndexedDbCache: boolean;
  /** Route grid thumbnails through local disk cache proxy (/api/proxy-image) so browsed thumbnails persist offline on disk */
  diskCacheAllThumbnails: boolean;
  /** Display a very low-resolution data URI thumbnail with a smooth blur-up transition while the high-quality thumbnail is fetched from cache/server */
  enableBlurUpPlaceholder?: boolean;
}

export const DEFAULT_IMAGE_LOADING_SETTINGS: ImageLoadingSettings = {
  thumbQuality: '300',
  orderMode: 'sequential',
  batchSize: 'auto',
  batchTimeoutMs: 1200,
  enablePreload: true,
  showShimmerNumbers: true,
  enableIndexedDbCache: true,
  diskCacheAllThumbnails: false,
  enableBlurUpPlaceholder: true,
};

export type GridColumnsOption = 'auto' | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
export type GridAspectRatio = 'auto' | '2/3' | '3/4' | '1/1' | '4/3' | '16/10';
export type GridGapSize = 'none' | 'tight' | 'normal' | 'airy';
export type GridCornerRadius = 'none' | 'sm' | 'lg';

export interface GridSettings {
  columns: GridColumnsOption;
  aspectRatio: GridAspectRatio;
  gap: GridGapSize;
  cornerRadius: GridCornerRadius;
  cleanMode: boolean;
  showCardFooter: boolean;
  showTopBadges: boolean;
}

export const DEFAULT_GRID_SETTINGS: GridSettings = {
  columns: 'auto',
  aspectRatio: '3/4',
  gap: 'tight',
  cornerRadius: 'sm',
  cleanMode: false,
  showCardFooter: true,
  showTopBadges: true,
};
