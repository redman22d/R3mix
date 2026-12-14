import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  ExternalLink,
  FolderOpen,
  Check,
  Copy,
  CheckSquare,
  Maximize2,
  User as UserIcon,
  Tv,
  PlusCircle,
} from 'lucide-react';
import {
  PicResult,
  NsfwMode,
  ImageFitMode,
  GalleryDetailResponse,
  ImageLoadingSettings,
  DEFAULT_IMAGE_LOADING_SETTINGS,
} from '../types';
import { useOrderedImageBatchLoader } from '../hooks/useOrderedImageBatchLoader';
import { IndexedShimmerSkeleton, OrderedLoadingProgressBar } from './IndexedShimmerSkeleton';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';

interface GalleryModalProps {
  galleryUrl: string | null;
  galleryTitle?: string;
  nsfwMode: NsfwMode;
  fitMode?: ImageFitMode;
  onFitModeChange?: (mode: ImageFitMode) => void;
  galleryLoadMode?: 'replace' | 'append';
  onGalleryLoadModeChange?: (mode: 'replace' | 'append') => void;
  loadingSettings?: ImageLoadingSettings;
  onOpenLoadingSettings?: () => void;
  onClose: () => void;
  onSelectPics: (pics: PicResult[]) => void;
  onOpenLightbox: (pic: PicResult) => void;
  onSearchTag?: (query: string) => void;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  galleryUrl,
  galleryTitle,
  nsfwMode,
  fitMode = 'smart',
  onFitModeChange,
  galleryLoadMode = 'replace',
  onGalleryLoadModeChange,
  loadingSettings = DEFAULT_IMAGE_LOADING_SETTINGS,
  onOpenLoadingSettings,
  onClose,
  onSelectPics,
  onOpenLightbox,
  onSearchTag,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [galleryPics, setGalleryPics] = useState<PicResult[]>([]);
  const [title, setTitle] = useState(galleryTitle || 'Gallery');
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Model & Channel & Tags & Source Info
  const [modelInfo, setModelInfo] = useState<{ name: string; url?: string } | null>(null);
  const [channelInfo, setChannelInfo] = useState<{ name: string; url?: string } | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [, setPaysite] = useState<string | null>(null);
  const [, setIsTeaser] = useState<boolean>(false);
  const [, setTotalGridSlots] = useState<number | undefined>(undefined);
  const [isLoadingMoreModel, setIsLoadingMoreModel] = useState(false);
  const [modelLoadedCount, setModelLoadedCount] = useState(0);
  const [showAddCustomUrl, setShowAddCustomUrl] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [localFitMode, setLocalFitMode] = useState<ImageFitMode>(fitMode);

  useEffect(() => {
    setLocalFitMode(fitMode);
  }, [fitMode]);

  const activeFitMode = onFitModeChange ? fitMode : localFitMode;
  const handleChangeFit = (nextMode: ImageFitMode) => {
    setLocalFitMode(nextMode);
    if (onFitModeChange) onFitModeChange(nextMode);
  };

  const modalBatchSize =
    loadingSettings.batchSize === 'auto' ? 15 : loadingSettings.batchSize;
  const getModalPicKey = useCallback(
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
    items: galleryPics,
    batchSize: modalBatchSize,
    orderMode: loadingSettings.orderMode,
    failsafeTimeoutMs: loadingSettings.batchTimeoutMs,
    getItemKey: getModalPicKey,
  });

  const handleAddCustomUrls = () => {
    if (!customUrlInput.trim()) return;
    const urls = customUrlInput
      .split(/[\r\n, ]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

    if (urls.length === 0) return;

    const existingUrls = new Set(galleryPics.map((p) => p.pictureUrl));
    const newItems: PicResult[] = [];
    let nextIdx = galleryPics.length + 1;

    urls.forEach((url) => {
      const highRes = url.replace(/\/460\//, '/1280/');
      if (!existingUrls.has(highRes)) {
        existingUrls.add(highRes);
        newItems.push({
          index: nextIdx++,
          pictureUrl: highRes,
          thumbnailUrl: highRes.replace('/1280/', '/460/'),
          title: `${title} - Direct CDN Photo`,
          galleryUrl: galleryUrl || '',
          ratio: '0.67',
          orientation: 'portrait',
          imageType: 'jpg',
          sourceGalleryTitle: title,
        });
      }
    });

    if (newItems.length > 0) {
      setGalleryPics((prev) => [...prev, ...newItems]);
      setCustomUrlInput('');
      setShowAddCustomUrl(false);
    }
  };

  useEffect(() => {
    if (!galleryUrl) return;

    let isMounted = true;
    setLoading(true);
    setError(null);
    setSelectedIndices(new Set());
    setModelInfo(null);
    setChannelInfo(null);
    setTags([]);
    setPaysite(null);
    setIsTeaser(false);
    setTotalGridSlots(undefined);
    setModelLoadedCount(0);

    fetch(`/api/gallery?url=${encodeURIComponent(galleryUrl)}`)
      .then((res) => res.json())
      .then((data: GalleryDetailResponse) => {
        if (!isMounted) return;
        if (data.error) {
          setError(data.error);
        } else {
          setTitle(data.title || galleryTitle || 'Gallery');
          const pics = data.pics || [];
          setGalleryPics(pics);
          if (data.model) setModelInfo(data.model);
          if (data.channel) setChannelInfo(data.channel);
          if (data.tags) setTags(data.tags);
          if (data.paysite) setPaysite(data.paysite);
          if (data.isTeaser !== undefined) setIsTeaser(data.isTeaser);
          if (data.totalGridSlots) setTotalGridSlots(data.totalGridSlots);

          // Never pre-select images by default
          setSelectedIndices(new Set());
        }
      })
      .catch((err) => {
        if (isMounted) setError(err.message || 'Failed to fetch gallery details');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [galleryUrl, galleryTitle]);

  if (!galleryUrl) return null;

  const handleToggleSelect = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1800);
  };

  const handleAddSelectedToSearch = () => {
    const selected =
      selectedIndices.size > 0
        ? galleryPics.filter((p) => selectedIndices.has(p.index))
        : galleryPics;
    onSelectPics(selected);
    onClose();
  };

  const handleLoadMoreFromModel = async () => {
    if (!modelInfo?.url || isLoadingMoreModel) return;
    setIsLoadingMoreModel(true);

    try {
      const res = await fetch(
        `/api/model-photos?url=${encodeURIComponent(modelInfo.url)}&name=${encodeURIComponent(
          modelInfo.name
        )}&limit=35`
      );
      const data = await res.json();
      if (data.pics && Array.isArray(data.pics) && data.pics.length > 0) {
        const existingUrls = new Set(galleryPics.map((p) => p.pictureUrl));
        const newUnique: PicResult[] = [];
        let nextIdx = galleryPics.length + 1;

        data.pics.forEach((p: PicResult) => {
          if (!existingUrls.has(p.pictureUrl)) {
            existingUrls.add(p.pictureUrl);
            newUnique.push({
              ...p,
              index: nextIdx++,
            });
          }
        });

        if (newUnique.length > 0) {
          setGalleryPics((prev) => [...prev, ...newUnique]);
          setModelLoadedCount((prev) => prev + newUnique.length);
        }
      }
    } catch (err: any) {
      console.error('Failed to load more model photos:', err);
    } finally {
      setIsLoadingMoreModel(false);
    }
  };

  const handleTagClick = (tag: string) => {
    if (onSearchTag) {
      onSearchTag(tag);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090E]/90 backdrop-blur-md p-2 sm:p-5 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#121521] border border-[#262C42] rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#262C42] bg-[#121521]/95 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-violet-950/80 border border-violet-700/50 text-violet-400 shrink-0 shadow-md">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate max-w-md sm:max-w-xl">
                  {title}
                </h3>
                <p className="text-xs text-zinc-400">
                  {galleryPics.length > 0
                    ? `${galleryPics.length} genuine high-res photos available in this set`
                    : 'Inspecting gallery photos...'}
                  {modelLoadedCount > 0 && ` (+${modelLoadedCount} from model)`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddCustomUrl(!showAddCustomUrl)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors"
                title="Add direct PornPics CDN image URLs"
              >
                <PlusCircle className="w-3.5 h-3.5 text-fuchsia-400" />
                <span className="hidden sm:inline">Add CDN Link</span>
              </button>
              <a
                href={galleryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
              >
                <span>Original Page</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Model, Channel, and Tags bar */}
          {(modelInfo || channelInfo || tags.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
              {modelInfo && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-950/60 border border-fuchsia-800/50 text-fuchsia-300 font-medium">
                  <UserIcon className="w-3 h-3 text-fuchsia-400" />
                  <span>Model: <strong>{modelInfo.name}</strong></span>
                  {modelInfo.url && (
                    <button
                      type="button"
                      onClick={handleLoadMoreFromModel}
                      disabled={isLoadingMoreModel}
                      className="ml-1.5 px-2 py-0.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[11px] font-semibold transition-all disabled:opacity-50"
                    >
                      {isLoadingMoreModel ? 'Loading...' : '+ Load Model Galleries'}
                    </button>
                  )}
                </div>
              )}

              {channelInfo && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-300 text-[11px]">
                  <Tv className="w-3 h-3 text-zinc-400" />
                  <span>Channel: {channelInfo.name}</span>
                </div>
              )}

              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTagClick(t)}
                  className="px-2 py-0.5 rounded-lg bg-zinc-800/80 hover:bg-fuchsia-950 hover:text-fuchsia-300 border border-zinc-700/60 text-zinc-400 text-[11px] transition-colors"
                >
                  #{t}
                </button>
              ))}
            </div>
          )}

          {/* Quick Selection Filter Bar */}
          {galleryPics.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-zinc-400 font-medium">Quick Pick:</span>
                <button
                  type="button"
                  onClick={() => {
                    const all = new Set<number>();
                    galleryPics.forEach((p) => all.add(p.index));
                    setSelectedIndices(all);
                  }}
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  All ({galleryPics.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const top5 = new Set<number>();
                    galleryPics.slice(0, 5).forEach((p) => top5.add(p.index));
                    setSelectedIndices(top5);
                  }}
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  First 5
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const top10 = new Set<number>();
                    galleryPics.slice(0, 10).forEach((p) => top10.add(p.index));
                    setSelectedIndices(top10);
                  }}
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  First 10
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIndices(new Set())}
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-rose-950/60 text-zinc-400 hover:text-rose-300 text-xs font-semibold transition-colors"
                >
                  Deselect All
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center rounded-lg bg-zinc-950 border border-zinc-800 p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'smart', label: 'Smart' },
                      { id: 'contain', label: 'Fit Whole' },
                      { id: 'cover', label: 'Fill' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChangeFit(opt.id)}
                      className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                        activeFitMode === opt.id
                          ? 'bg-fuchsia-600 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="text-zinc-400 font-mono text-xs tabular-nums">
                  <strong className="text-fuchsia-300">{selectedIndices.size}</strong> of {galleryPics.length} chosen
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Body: Photo Grid with multi-select */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading && (
            <div className="py-20 flex flex-col items-center justify-center space-y-3">
              <div className="w-9 h-9 border-3 border-fuchsia-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-zinc-400">
                Scraping full high-resolution image set from gallery...
              </p>
            </div>
          )}

          {error && !loading && (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-800/60 text-rose-300 text-xs space-y-2 text-center">
              <p className="font-semibold">{error}</p>
              <p className="text-zinc-400 text-[11px]">
                Could not fetch full image set for this gallery.
              </p>
              {modelInfo?.url && (
                <button
                  type="button"
                  onClick={handleLoadMoreFromModel}
                  disabled={isLoadingMoreModel}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold text-xs transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{isLoadingMoreModel ? 'Loading...' : `Load Full Galleries for ${modelInfo.name}`}</span>
                </button>
              )}
            </div>
          )}

          {!loading && !error && galleryPics.length > 0 && (
            <>
              {/* Direct CDN Link input drawer */}
              {showAddCustomUrl && (
                <div className="p-3.5 rounded-xl bg-zinc-900 border border-fuchsia-600/40 space-y-2 animate-in fade-in duration-150 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                      <PlusCircle className="w-3.5 h-3.5 text-fuchsia-400" />
                      Add Direct PornPics CDN Photo URLs
                    </span>
                    <button
                      onClick={() => setShowAddCustomUrl(false)}
                      className="text-zinc-500 hover:text-zinc-300 text-xs px-2 py-0.5 rounded hover:bg-zinc-800"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customUrlInput}
                      onChange={(e) => setCustomUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomUrls();
                        }
                      }}
                      placeholder="Paste CDN image URL(s)..."
                      className="flex-1 px-3 py-1.5 rounded-lg bg-black border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-fuchsia-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomUrls}
                      className="px-4 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-semibold shrink-0 transition-colors shadow-sm"
                    >
                      Add to Gallery
                    </button>
                  </div>
                </div>
              )}

              <OrderedLoadingProgressBar
                loadedCount={loadedCount}
                totalCount={totalCount}
                activeBatchNumber={activeBatchNumber}
                totalBatches={totalBatches}
                batchSize={modalBatchSize}
                isAllLoaded={isAllLoaded}
                thumbQuality={loadingSettings.thumbQuality}
                orderMode={loadingSettings.orderMode}
                onOpenSettings={onOpenLoadingSettings}
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1">
                {galleryPics.map((pic, arrIdx) => {
                  const isSelected = selectedIndices.has(pic.index);
                  const isBlurred = nsfwMode === 'blurred';
                  const isHidden = nsfwMode === 'hidden';
                  const unlocked = isUnlocked(arrIdx);
                  const loaded = isLoaded(arrIdx);
                  const topPriority = isTopBatch(arrIdx);
                  const thumbSrc = resolveStrictThumbnailUrl(
                    pic.thumbnailUrl,
                    pic.pictureUrl,
                    loadingSettings.thumbQuality
                  );

                  const shouldUseContain =
                    activeFitMode !== 'cover' || pic.orientation === 'landscape';

                  return (
                    <div
                      key={`${pic.index}_${pic.pictureUrl || arrIdx}`}
                      onClick={() => onOpenLightbox(pic)}
                      className={`group relative flex flex-col min-w-0 bg-[#121521] rounded-md overflow-hidden border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-violet-500 ring-1 ring-violet-500/45'
                          : 'border-[#262C42] hover:border-violet-500/50'
                      }`}
                    >
                      <div className="relative aspect-[3/4] w-full bg-[#141722] overflow-hidden select-none flex items-center justify-center">
                        {isHidden ? (
                          <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-zinc-900 text-zinc-400">
                            <span className="text-[10px] uppercase font-bold text-zinc-500">
                              NSFW Hidden
                            </span>
                            <span className="text-[10px] text-zinc-600 mt-1">
                              Click to preview
                            </span>
                          </div>
                        ) : (
                          <>
                            <IndexedShimmerSkeleton
                              indexNumber={pic.index}
                              isUnlocked={unlocked}
                              isLoaded={loaded}
                              showIndexNumber={loadingSettings.showShimmerNumbers !== false}
                              onPromote={() => promoteIndex(arrIdx)}
                            />
                            {unlocked && (
                              <img
                                src={thumbSrc}
                                alt={pic.title}
                                loading="lazy"
                                decoding="async"
                                fetchPriority={topPriority ? 'high' : 'auto'}
                                referrerPolicy="no-referrer"
                                onLoad={() => markLoaded(arrIdx)}
                                onError={(e) =>
                                  handleStrictThumbnailError(e, thumbSrc, pic.pictureUrl, () =>
                                    markErrored(arrIdx)
                                  )
                                }
                                className={`w-full h-full ${
                                  shouldUseContain ? 'object-contain' : 'object-cover'
                                } transition-opacity duration-300 ${
                                  loaded ? 'opacity-100' : 'opacity-0'
                                } ${
                                  isBlurred
                                    ? 'blur-md hover:blur-none'
                                    : ''
                                }`}
                              />
                            )}
                          </>
                        )}

                        {/* Index Badge */}
                        <div className="absolute top-2 left-2 z-20">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums bg-black/80 text-zinc-200 backdrop-blur-sm border border-white/10">
                            #{pic.index}
                          </span>
                        </div>

                        {/* Select Checkbox */}
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSelect(pic.index);
                          }}
                          className={`absolute top-2 right-2 z-20 p-1.5 rounded-lg backdrop-blur-md transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-fuchsia-600 border-fuchsia-400 text-white shadow-md'
                              : 'bg-black/70 border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-3.5 h-3.5 accent-fuchsia-500 cursor-pointer pointer-events-none block"
                          />
                        </div>

                        {/* Fullscreen Preview Hover overlay */}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                          <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/80 text-white text-[11px] font-semibold backdrop-blur-sm border border-white/20">
                            <Maximize2 className="w-3 h-3 text-fuchsia-400" />
                            <span>Preview</span>
                          </span>
                        </div>
                      </div>

                      <div className="p-2 flex items-center justify-between text-[11px] text-zinc-400 bg-zinc-900 border-t border-zinc-800">
                        <span className="truncate max-w-[100px] capitalize text-[10px] font-mono">
                          {pic.orientation || 'Portrait'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(pic.pictureUrl);
                          }}
                          className="p-1 rounded hover:bg-zinc-800 hover:text-white transition-colors"
                          title="Copy direct picture URL"
                        >
                          {copiedUrl === pic.pictureUrl ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#262C42] bg-[#121521] flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="text-[#8C93A8] flex items-center gap-3 flex-wrap">
            <span>
              <strong className="text-white font-mono tabular-nums">{selectedIndices.size}</strong> of {galleryPics.length} selected
            </span>
            {onGalleryLoadModeChange && (
              <div className="inline-flex items-center rounded-lg bg-[#0A0C12] border border-[#262C42] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('replace')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    galleryLoadMode === 'replace'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#8C93A8] hover:text-white'
                  }`}
                  title="Replace existing Photo Grid with only selected photos"
                >
                  Replace Grid
                </button>
                <button
                  type="button"
                  onClick={() => onGalleryLoadModeChange('append')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    galleryLoadMode === 'append'
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#8C93A8] hover:text-white'
                  }`}
                  title="Append selected photos onto existing Photo Grid"
                >
                  Append
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#171B2B] hover:bg-[#1E2438] border border-[#262C42] text-[#C7CCDC] font-medium transition-colors"
            >
              Close
            </button>

            {galleryPics.length > 0 && (
              <button
                type="button"
                onClick={handleAddSelectedToSearch}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] border border-violet-500/60 text-white font-semibold shadow-lg shadow-violet-950/50 transition-all active:scale-95"
              >
                <CheckSquare className="w-4 h-4" />
                <span>
                  {galleryLoadMode === 'append'
                    ? selectedIndices.size > 0
                      ? `Append ${selectedIndices.size} Photos to Grid`
                      : `Append All ${galleryPics.length} Photos`
                    : selectedIndices.size > 0
                    ? `Load ${selectedIndices.size} Photos (Replace Grid)`
                    : `Load All ${galleryPics.length} Photos (Replace Grid)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
