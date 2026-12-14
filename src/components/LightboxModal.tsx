import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  FolderOpen,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Tag,
  Plus,
  Sparkles,
} from 'lucide-react';
import { PicResult, NsfwMode } from '../types';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';

interface LightboxModalProps {
  pic: PicResult | null;
  pics: PicResult[];
  nsfwMode: NsfwMode;
  onClose: () => void;
  onNavigate: (pic: PicResult) => void;
  onInspectGallery?: (galleryUrl: string, title?: string) => void;
  onUpdateTags?: (picIndex: number, tags: string[]) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  pic,
  pics,
  nsfwMode,
  onClose,
  onNavigate,
  onInspectGallery,
  onUpdateTags,
}) => {
  const [copied, setCopied] = useState(false);
  const [blurredInModal, setBlurredInModal] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imageRatio, setImageRatio] = useState<'landscape' | 'portrait' | 'square'>('portrait');
  const [isHighResLoading, setIsHighResLoading] = useState(true);
  const [decodedDimensions, setDecodedDimensions] = useState<{ width: number; height: number } | null>(null);
  const [hasImageFailed, setHasImageFailed] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);
  const mainImgRef = useRef<HTMLImageElement | null>(null);

  // Reset zoom, loading state & resolution on navigation & center active mini thumbnail in carousel strip
  useEffect(() => {
    setZoomLevel(1);
    setIsHighResLoading(true);
    setDecodedDimensions(null);
    setHasImageFailed(false);
    setRetryNonce(0);
    if (activeThumbRef.current) {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [pic]);

  // If browser already cached the high-res image, clear spinner immediately
  useEffect(() => {
    const img = mainImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setIsHighResLoading(false);
      setDecodedDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    }
  }, [pic, retryNonce]);

  useEffect(() => {
    setBlurredInModal(nsfwMode === 'blurred' || nsfwMode === 'hidden');
  }, [pic, nsfwMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!pic) return;
      if (e.key === 'Escape') {
        if (isExpanded) setIsExpanded(false);
        else onClose();
      }
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'b' || e.key === 'B') setBlurredInModal((prev) => !prev);
      if (e.key === 'f' || e.key === 'F') setIsExpanded((prev) => !prev);
      if (e.key === '+' || e.key === '=') handleZoomIn();
      if (e.key === '-' || e.key === '_') handleZoomOut();
      if (e.key === '0') handleResetZoom();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pic, pics, isExpanded, zoomLevel]);

  if (!pic) return null;

  const currentIndex = pics.findIndex((p) => p.index === pic.index);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < pics.length - 1;

  const handlePrev = () => {
    if (hasPrev) {
      onNavigate(pics[currentIndex - 1]);
      setCopied(false);
    }
  };

  const handleNext = () => {
    if (hasNext) {
      onNavigate(pics[currentIndex + 1]);
      setCopied(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(pic.pictureUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(Number((prev + 0.25).toFixed(2)), 3));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(Number((prev - 0.25).toFixed(2)), 0.5));
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY === 0) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoomLevel((prev) => Math.min(3, Math.max(0.5, Number((prev + delta).toFixed(2)))));
  };

  const handleImageLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setIsHighResLoading(false);
    setHasImageFailed(false);
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setDecodedDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    }
    if (img.naturalWidth > img.naturalHeight * 1.1) {
      setImageRatio('landscape');
    } else if (img.naturalHeight > img.naturalWidth * 1.1) {
      setImageRatio('portrait');
    } else {
      setImageRatio('square');
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#06080D]/95 backdrop-blur-xl animate-in fade-in duration-200 ${
        isExpanded ? 'p-0' : 'p-2 sm:p-4 md:p-6'
      }`}
    >
      {/* Backdrop click */}
      {!isExpanded && <div className="absolute inset-0" onClick={onClose} />}

      {/* Main Container */}
      <div
        className={`relative z-10 flex flex-col bg-[#121521] border transition-all duration-200 ${
          isExpanded
            ? 'w-full h-full rounded-none border-none'
            : 'w-full max-w-6xl max-h-[96vh] rounded-2xl border-[#262C42] overflow-hidden shadow-2xl shadow-black/90'
        }`}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-3 sm:px-5 py-2.5 border-b border-[#262C42] bg-[#121521]/95 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="px-2 py-0.5 text-xs font-mono font-bold bg-violet-950/80 border border-violet-700/60 text-violet-200 rounded-lg shrink-0 tabular-nums">
              #{pic.index} / {pics.length}
            </span>
            <span
              className={`hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${
                pic.sourceSite === 'babesource'
                  ? 'bg-purple-950 text-purple-300 border-purple-800/50'
                  : pic.sourceSite === 'erome'
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800/50'
                  : pic.sourceSite === 'sexhd'
                  ? 'bg-amber-950 text-amber-300 border-amber-800/50'
                  : pic.sourceSite === 'imported'
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-800/50'
                  : 'bg-rose-950 text-rose-300 border-rose-800/50'
              }`}
            >
              {pic.sourceSiteName || (pic.sourceSite === 'babesource' ? 'BabeSource' : pic.sourceSite === 'erome' ? 'EroMe' : pic.sourceSite === 'sexhd' ? 'SexHD.pics' : 'PornPics')}
            </span>
            <h3 className="text-xs sm:text-sm font-semibold text-white truncate max-w-xs sm:max-w-md">
              {pic.customName || pic.title}
            </h3>
            <span
              className={`hidden md:inline-block px-1.5 py-0.5 rounded text-[10px] font-medium uppercase font-mono ${
                imageRatio === 'landscape'
                  ? 'bg-blue-950/80 text-blue-300 border border-blue-800/40'
                  : imageRatio === 'portrait'
                  ? 'bg-purple-950/80 text-purple-300 border border-purple-800/40'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {imageRatio}
            </span>
            {decodedDimensions && (
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 shrink-0"
                title="Live decoded image resolution"
              >
                {decodedDimensions.width} &times; {decodedDimensions.height} px
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Zoom Controls */}
            <div className="hidden sm:flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomLevel <= 0.5}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white disabled:opacity-40"
                title="Zoom Out (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 hover:text-white"
                title="Reset Zoom (0)"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomLevel >= 3}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white disabled:opacity-40"
                title="Zoom In (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoomLevel !== 1 && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 rounded hover:bg-zinc-800 text-fuchsia-300 hover:text-white"
                  title="Fit to Screen (0)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Expand Fullscreen Button */}
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                isExpanded
                  ? 'bg-fuchsia-600 border-fuchsia-500 text-white'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-750'
              }`}
              title="Full Window / Expand Screen (Shortcut: F)"
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{isExpanded ? 'Fit Window' : 'Expand'}</span>
            </button>

            {/* Blur toggle button */}
            <button
              type="button"
              onClick={() => setBlurredInModal(!blurredInModal)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                blurredInModal
                  ? 'bg-amber-950/80 border-amber-700/60 text-amber-300'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white'
              }`}
              title="Toggle Safe Blur (Shortcut: B)"
            >
              {blurredInModal ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{blurredInModal ? 'Reveal' : 'Safe Blur'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tags Bar */}
        {!isExpanded && (
          <div className="px-4 py-1.5 border-b border-zinc-800/80 bg-zinc-950/60 flex items-center justify-between gap-2 overflow-x-auto text-xs shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Tag className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
              <span className="text-[11px] text-zinc-400 font-medium">Tags:</span>
              {pic.tags && pic.tags.length > 0 ? (
                pic.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-fuchsia-950/80 border border-fuchsia-800/50 text-fuchsia-200"
                  >
                    <span>#{t}</span>
                    {onUpdateTags && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (pic.tags || []).filter((tag) => tag !== t);
                          onUpdateTags(pic.index, updated);
                        }}
                        className="text-fuchsia-400 hover:text-white"
                        title="Remove tag"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))
              ) : (
                <span className="text-zinc-500 text-[11px] italic">No tags assigned</span>
              )}
            </div>

            {onUpdateTags && (
              <div className="flex items-center gap-1 shrink-0">
                {isAddingTag ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTagInput.trim()) {
                          const tagClean = newTagInput.trim().toLowerCase();
                          const existing = pic.tags || [];
                          if (!existing.includes(tagClean)) {
                            onUpdateTags(pic.index, [...existing, tagClean]);
                          }
                          setNewTagInput('');
                          setIsAddingTag(false);
                        } else if (e.key === 'Escape') {
                          setIsAddingTag(false);
                        }
                      }}
                      placeholder="tag name..."
                      autoFocus
                      className="px-2 py-0.5 bg-zinc-900 border border-zinc-700 text-xs rounded text-white focus:outline-none focus:border-fuchsia-500 w-24"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newTagInput.trim()) {
                          const tagClean = newTagInput.trim().toLowerCase();
                          const existing = pic.tags || [];
                          if (!existing.includes(tagClean)) {
                            onUpdateTags(pic.index, [...existing, tagClean]);
                          }
                        }
                        setNewTagInput('');
                        setIsAddingTag(false);
                      }}
                      className="p-1 rounded bg-fuchsia-600 text-white hover:bg-fuchsia-500 text-xs"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingTag(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition-colors"
                  >
                    <Plus className="w-3 h-3 text-fuchsia-400" />
                    <span>Add Tag</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Complete Uncropped Image Display Area */}
        <div
          onWheel={handleWheelZoom}
          className={`relative flex-1 min-h-0 w-full bg-zinc-950/95 flex p-2 sm:p-4 overflow-auto select-none ${
            isExpanded ? 'h-[calc(100vh-100px)]' : 'min-h-[420px] max-h-[75vh]'
          }`}
        >
          {/* Ambient blurred backdrop for landscape photos */}
          {imageRatio === 'landscape' && !blurredInModal && (
            <img
              src={pic.thumbnailUrl || pic.pictureUrl}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover blur-3xl opacity-20 pointer-events-none"
            />
          )}

          {/* Non-blocking High-Res Loading Corner Badge */}
          {isHighResLoading && !hasImageFailed && (
            <div className="absolute top-3 right-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#121521]/90 border border-violet-500/40 text-violet-200 text-xs font-medium shadow-lg pointer-events-none">
              <div className="w-3.5 h-3.5 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
              <span>Loading high-res...</span>
            </div>
          )}

          {/* Genuine Uncropped Image (scroll-safe centering with m-auto so zoomed edges never clip) */}
          <div
            onDoubleClick={() => setZoomLevel((prev) => (prev === 1 ? 2 : 1))}
            className="relative m-auto flex items-center justify-center shrink-0 transition-transform duration-150 ease-out origin-center cursor-zoom-in"
            style={{ transform: `scale(${zoomLevel})` }}
            title="Scroll wheel to zoom · Double-click to toggle 200%"
          >
            {hasImageFailed ? (
              <div className="flex flex-col items-center justify-center p-8 rounded-2xl bg-[#121521] border border-[#262C42] text-center space-y-3">
                <p className="text-sm font-semibold text-zinc-200">High-res image failed to load</p>
                <p className="text-xs text-zinc-400 max-w-xs">
                  The remote host may have timed out or rate-limited this request.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHasImageFailed(false);
                    setIsHighResLoading(true);
                    setRetryNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors shadow"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry High-Res via Proxy</span>
                </button>
              </div>
            ) : (
              <img
                ref={mainImgRef}
                key={`${pic.index}_${pic.pictureUrl || pic.thumbnailUrl}_${retryNonce}`}
                src={
                  retryNonce > 0
                    ? `/api/proxy-image?url=${encodeURIComponent(pic.pictureUrl || pic.thumbnailUrl)}&retry=${retryNonce}`
                    : pic.pictureUrl || pic.thumbnailUrl
                }
                alt={pic.title}
                decoding="async"
                onLoad={handleImageLoaded}
                referrerPolicy="no-referrer"
                style={{
                  maxHeight: isExpanded ? 'calc(100vh - 120px)' : '70vh',
                  maxWidth: isExpanded ? '96vw' : '90vw',
                }}
                className={`w-auto h-auto object-contain rounded-lg bg-[#141722] drop-shadow-2xl transition-all duration-300 ${
                  blurredInModal ? 'blur-2xl scale-105' : ''
                }`}
                onError={(e) => {
                  const target = e.currentTarget;
                  const highRes = pic.pictureUrl || pic.thumbnailUrl;
                  const thumb = resolveStrictThumbnailUrl(pic.thumbnailUrl, pic.pictureUrl, '460');
                  if (!target.dataset.triedProxyHigh && highRes) {
                    target.dataset.triedProxyHigh = 'true';
                    target.src = `/api/proxy-image?url=${encodeURIComponent(highRes)}${retryNonce ? `&retry=${retryNonce}` : ''}`;
                  } else if (!target.dataset.triedThumb && thumb && target.src !== thumb) {
                    target.dataset.triedThumb = 'true';
                    target.src = thumb;
                  } else if (!target.dataset.triedProxyThumb && thumb) {
                    target.dataset.triedProxyThumb = 'true';
                    target.src = `/api/proxy-image?url=${encodeURIComponent(thumb)}${retryNonce ? `&retry=${retryNonce}` : ''}`;
                  } else {
                    setIsHighResLoading(false);
                    setHasImageFailed(true);
                  }
                }}
              />
            )}
          </div>

          {blurredInModal && (
            <div
              onClick={() => setBlurredInModal(false)}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md cursor-pointer z-10"
            >
              <div className="px-5 py-3 rounded-2xl bg-zinc-900/95 border border-zinc-700 text-white text-xs font-semibold shadow-2xl flex items-center gap-2.5">
                <Eye className="w-5 h-5 text-fuchsia-400" />
                <span>NSFW Blurred &bull; Click to Reveal Entire Photo</span>
              </div>
            </div>
          )}

          {/* Navigation Arrows */}
          {hasPrev && (
            <button
              onClick={handlePrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 sm:p-3 rounded-full bg-[#121521]/85 hover:bg-[#7C3AED] text-white border border-[#262C42] hover:border-violet-400 transition-all hover:scale-110 active:scale-95 z-20 shadow-2xl"
              title="Previous Photo (Left Arrow)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          {hasNext && (
            <button
              onClick={handleNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 sm:p-3 rounded-full bg-[#121521]/85 hover:bg-[#7C3AED] text-white border border-[#262C42] hover:border-violet-400 transition-all hover:scale-110 active:scale-95 z-20 shadow-2xl"
              title="Next Photo (Right Arrow)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>

        {/* Mini Thumbnail Carousel Strip Underneath Active Photo */}
        {pics.length > 1 && (
          <div className="px-3 py-2 border-t border-[#262C42] bg-[#0A0C12]/95 flex items-center gap-2 shrink-0 select-none">
            <button
              type="button"
              onClick={handlePrev}
              disabled={!hasPrev}
              className="p-1.5 rounded-lg bg-[#171B2B] hover:bg-[#7C3AED] disabled:opacity-30 text-white border border-[#262C42] transition-colors shrink-0"
              title="Previous photo in carousel"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {pics
                .slice(Math.max(0, currentIndex - 24), Math.min(pics.length, currentIndex + 25))
                .map((item) => {
                  const isActive = item.index === pic.index;
                  const thumbSrc = resolveStrictThumbnailUrl(item.thumbnailUrl, item.pictureUrl, '300');
                  return (
                    <button
                      key={item.index}
                      ref={isActive ? activeThumbRef : undefined}
                      type="button"
                      onClick={() => {
                        onNavigate(item);
                        setCopied(false);
                      }}
                      className={`relative w-11 h-14 rounded-md overflow-hidden shrink-0 border transition-all bg-[#171B2B] ${
                        isActive
                          ? 'border-violet-400 ring-2 ring-[#7C3AED] scale-105 z-10'
                          : 'border-[#262C42] opacity-80 hover:opacity-100 hover:border-violet-500/60'
                      }`}
                      title={`#${item.index} · ${item.customName || item.title}`}
                    >
                      <img
                        key={`${item.index}_${thumbSrc}`}
                        src={thumbSrc}
                        alt={item.title || ''}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => handleStrictThumbnailError(e, thumbSrc, item.pictureUrl)}
                        className={`w-full h-full object-cover ${blurredInModal ? 'blur-sm' : ''}`}
                      />
                    </button>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={handleNext}
              disabled={!hasNext}
              className="p-1.5 rounded-lg bg-[#171B2B] hover:bg-[#7C3AED] disabled:opacity-30 text-white border border-[#262C42] transition-colors shrink-0"
              title="Next photo in carousel"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Footer Meta & Copy Actions */}
        <div className="p-3 sm:p-4 border-t border-[#262C42] bg-[#121521] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
          {/* Direct URL input box */}
          <div className="w-full sm:flex-1 flex items-center gap-2 bg-[#0A0C12] border border-[#262C42] rounded-xl px-3 py-2">
            <span className="text-[#8C93A8] font-mono text-[10px] uppercase">URL:</span>
            <input
              type="text"
              readOnly
              value={pic.pictureUrl}
              className="w-full bg-transparent text-[#E6E8F0] font-mono text-xs outline-none select-all truncate"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#171B2B] hover:bg-[#1E2438] border border-[#262C42] text-[#E6E8F0] text-xs font-medium transition-colors shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#8C93A8]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Links */}
          <div className="flex items-center gap-2 shrink-0">
            {pic.galleryUrl && onInspectGallery && (
              <button
                type="button"
                onClick={() => {
                  onInspectGallery(pic.galleryUrl, pic.sourceGalleryTitle || pic.title);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#171B2B] hover:bg-[#1E2438] text-[#E6E8F0] border border-[#262C42] transition-colors"
                title="Inspect this gallery in app"
              >
                <FolderOpen className="w-3.5 h-3.5 text-violet-400" />
                <span>Inspect Gallery</span>
              </button>
            )}

            <a
              href={pic.pictureUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] border border-violet-500/60 text-white font-medium shadow-md shadow-violet-950/40 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Full Size (1280px)</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
