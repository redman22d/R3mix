import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  SplitSquareVertical,
  Columns,
  Layers,
  Eye,
  EyeOff,
  CheckSquare,
  Square,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { PicResult, NsfwMode, AiComparisonAnalysis, ThumbnailQualityTier } from '../types';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';

interface CompareModalProps {
  isOpen: boolean;
  comparePics: PicResult[];
  allPics: PicResult[];
  selectedIndices: Set<number>;
  nsfwMode: NsfwMode;
  thumbQuality?: ThumbnailQualityTier;
  onClose: () => void;
  onToggleSelect: (index: number) => void;
  onKeepOnly: (index: number) => void;
  onRemoveFromCompare: (index: number) => void;
  onReplaceComparePic: (oldIndex: number, newPic: PicResult) => void;
  onOpenLightbox: (pic: PicResult) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  isOpen,
  comparePics,
  allPics,
  selectedIndices,
  nsfwMode,
  thumbQuality = '300',
  onClose,
  onToggleSelect,
  onKeepOnly,
  onRemoveFromCompare,
  onReplaceComparePic,
  onOpenLightbox,
}) => {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [sliderPos, setSliderPos] = useState(50);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AiComparisonAnalysis | null>(null);
  const [blurOverride, setBlurOverride] = useState<Record<number, boolean>>({});

  useEffect(() => {
    // Reset AI analysis when compared images change
    setAiAnalysis(null);
  }, [comparePics]);

  if (!isOpen || comparePics.length === 0) return null;

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1800);
  };

  const handleAiCompare = async () => {
    if (comparePics.length < 2) return;
    setIsAiLoading(true);
    try {
      const res = await fetch('/api/ai/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          picA: comparePics[0],
          picB: comparePics[1],
        }),
      });
      const data = await res.json();
      if (data.analysis) {
        setAiAnalysis(data.analysis);
      }
    } catch (err) {
      console.error('AI compare error:', err);
    } finally {
      setIsAiLoading(false);
    }
  };

  const toggleItemBlur = (index: number) => {
    setBlurOverride((prev) => ({
      ...prev,
      [index]: prev[index] !== undefined ? !prev[index] : !(nsfwMode === 'blurred'),
    }));
  };

  const isItemBlurred = (pic: PicResult): boolean => {
    if (blurOverride[pic.index] !== undefined) {
      return blurOverride[pic.index];
    }
    return nsfwMode === 'blurred';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-6xl max-h-[96vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-900/95">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-indigo-600 text-white shadow-md shadow-fuchsia-600/30">
              <SplitSquareVertical className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Comparison Mode</span>
                <span className="text-[10px] uppercase font-bold text-fuchsia-400 bg-fuchsia-950/80 border border-fuchsia-800/40 px-1.5 py-0.5 rounded">
                  {comparePics.length} Pictures
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Inspect composition, dimensions, and visual fidelity side-by-side.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Switcher (only for 2 images) */}
            {comparePics.length === 2 && (
              <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    viewMode === 'side-by-side'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" />
                  <span>Side by Side</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('slider')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    viewMode === 'slider'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                  <span>Split Slider</span>
                </button>
              </div>
            )}

            {/* AI Compare Trigger */}
            {comparePics.length >= 2 && (
              <button
                type="button"
                onClick={handleAiCompare}
                disabled={isAiLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-fuchsia-600/30 disabled:opacity-50 transition-all active:scale-[0.98]"
              >
                {isAiLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Comparison</span>
                  </>
                )}
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* AI Analysis Card (if available) */}
        {aiAnalysis && (
          <div className="p-4 bg-gradient-to-r from-fuchsia-950/40 via-purple-950/30 to-zinc-950 border-b border-fuchsia-800/40 text-xs space-y-2 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="font-bold text-fuchsia-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                Gemini AI Curator Insights:
              </span>
              <button
                type="button"
                onClick={() => setAiAnalysis(null)}
                className="text-zinc-500 hover:text-zinc-300 text-xs"
              >
                &times; Dismiss
              </button>
            </div>
            <p className="text-zinc-200 leading-relaxed">{aiAnalysis.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-1">
                <span className="font-bold text-purple-300 text-[11px] block">
                  Photo A: {comparePics[0]?.title}
                </span>
                <p className="text-zinc-300">{aiAnalysis.verdictA}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-purple-950/80 text-purple-300 border border-purple-800/50">
                  {aiAnalysis.suitabilityA}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-1">
                <span className="font-bold text-indigo-300 text-[11px] block">
                  Photo B: {comparePics[1]?.title}
                </span>
                <p className="text-zinc-300">{aiAnalysis.verdictB}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-950/80 text-indigo-300 border border-indigo-800/50">
                  {aiAnalysis.suitabilityB}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400 italic pt-1 border-t border-zinc-800/60">
              💡 {aiAnalysis.recommendation}
            </p>
          </div>
        )}

        {/* Comparison Display Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* SLIDER VIEW (for 2 pictures) */}
          {viewMode === 'slider' && comparePics.length === 2 ? (
            <div className="relative w-full h-[52vh] max-h-[500px] bg-black rounded-2xl overflow-hidden select-none border border-zinc-800">
              {/* Image A (underneath) */}
              <div className="absolute inset-0 w-full h-full">
                <img
                  src={resolveStrictThumbnailUrl(
                    comparePics[0].thumbnailUrl,
                    comparePics[0].pictureUrl,
                    thumbQuality
                  )}
                  alt={comparePics[0].title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) =>
                    handleStrictThumbnailError(
                      e,
                      resolveStrictThumbnailUrl(
                        comparePics[0].thumbnailUrl,
                        comparePics[0].pictureUrl,
                        thumbQuality
                      ),
                      comparePics[0].pictureUrl
                    )
                  }
                  className={`w-full h-full object-contain ${
                    isItemBlurred(comparePics[0]) ? 'blur-md' : ''
                  }`}
                />
                <div className="absolute bottom-4 left-4 z-10 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-white/20 text-xs font-bold text-white">
                  Photo A: #{comparePics[0].index} ({comparePics[0].orientation})
                </div>
              </div>

              {/* Image B (clipped on top) */}
              <div
                className="absolute inset-0 w-full h-full overflow-hidden"
                style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
              >
                <img
                  src={resolveStrictThumbnailUrl(
                    comparePics[1].thumbnailUrl,
                    comparePics[1].pictureUrl,
                    thumbQuality
                  )}
                  alt={comparePics[1].title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) =>
                    handleStrictThumbnailError(
                      e,
                      resolveStrictThumbnailUrl(
                        comparePics[1].thumbnailUrl,
                        comparePics[1].pictureUrl,
                        thumbQuality
                      ),
                      comparePics[1].pictureUrl
                    )
                  }
                  className={`w-full h-full object-contain ${
                    isItemBlurred(comparePics[1]) ? 'blur-md' : ''
                  }`}
                />
                <div className="absolute bottom-4 right-4 z-10 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-white/20 text-xs font-bold text-white">
                  Photo B: #{comparePics[1].index} ({comparePics[1].orientation})
                </div>
              </div>

              {/* Split Line & Handle */}
              <div
                className="absolute top-0 bottom-0 w-1 bg-white shadow-2xl cursor-ew-resize z-20 pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white text-black shadow-xl flex items-center justify-center font-bold text-xs">
                  &harr;
                </div>
              </div>

              {/* Interactive Range Slider */}
              <input
                type="range"
                min="0"
                max="100"
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
              />
            </div>
          ) : (
            /* SIDE BY SIDE GRID VIEW (2 to 4 pictures) */
            <div
              className={`grid gap-4 ${
                comparePics.length === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : comparePics.length === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {comparePics.map((pic) => {
                const isSelected = selectedIndices.has(pic.index);
                const isCopied = copiedUrl === pic.pictureUrl;
                const isBlurred = isItemBlurred(pic);
                const thumbSrc = resolveStrictThumbnailUrl(
                  pic.thumbnailUrl,
                  pic.pictureUrl,
                  thumbQuality
                );

                return (
                  <div
                    key={pic.index}
                    className={`flex flex-col bg-zinc-950 rounded-2xl border overflow-hidden shadow-xl ${
                      isSelected
                        ? 'border-fuchsia-500/80 ring-2 ring-fuchsia-500/20'
                        : 'border-zinc-800'
                    }`}
                  >
                    {/* Image viewport */}
                    <div className="relative aspect-[3/4] w-full bg-black overflow-hidden group">
                      <img
                        src={thumbSrc}
                        alt={pic.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => handleStrictThumbnailError(e, thumbSrc, pic.pictureUrl)}
                        className={`w-full h-full object-contain transition-all duration-300 ${
                          isBlurred ? 'blur-lg scale-105 hover:blur-none hover:scale-100' : ''
                        }`}
                      />

                      {/* Top Overlay Badge */}
                      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-black/80 text-white backdrop-blur-sm border border-white/20">
                          #{pic.index}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold uppercase bg-zinc-900/80 text-zinc-300 border border-zinc-700 backdrop-blur-sm">
                          {pic.orientation || 'Standard'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border backdrop-blur-sm ${
                            pic.sourceSite === 'babesource'
                              ? 'bg-purple-950/80 text-purple-300 border-purple-800/40'
                              : pic.sourceSite === 'erome'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/40'
                              : pic.sourceSite === 'sexhd'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-800/40'
                              : 'bg-rose-950/80 text-rose-300 border-rose-800/40'
                          }`}
                        >
                          {pic.sourceSiteName || (pic.sourceSite === 'babesource' ? 'BabeSource' : pic.sourceSite === 'erome' ? 'EroMe' : pic.sourceSite === 'sexhd' ? 'SexHD' : 'PornPics')}
                        </span>
                      </div>

                      {/* Top Right: Blur & Close buttons */}
                      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleItemBlur(pic.index)}
                          className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-zinc-300 hover:text-white border border-white/10 backdrop-blur-sm"
                          title="Toggle blur for this photo"
                        >
                          {isBlurred ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFromCompare(pic.index)}
                          className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-zinc-400 hover:text-red-400 border border-white/10 backdrop-blur-sm"
                          title="Remove from comparison"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Center Hover Action: Open Lightbox */}
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(pic)}
                        className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/30 transition-opacity"
                      >
                        <span className="px-3 py-1.5 rounded-full bg-black/80 text-white text-xs font-semibold backdrop-blur-sm border border-white/20 shadow-xl">
                          Full View
                        </span>
                      </button>
                    </div>

                    {/* Metadata Specs Table */}
                    <div className="p-3.5 space-y-2.5 flex-1 bg-zinc-900 text-xs border-t border-zinc-800/80">
                      <p className="font-semibold text-zinc-200 line-clamp-2 leading-snug" title={pic.title}>
                        {pic.customName || pic.title}
                      </p>

                      <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-zinc-950 p-2 rounded-xl border border-zinc-800">
                        <div>
                          <span className="text-zinc-500 block">Orientation:</span>
                          <span className="font-medium text-zinc-300 capitalize">{pic.orientation}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Ratio:</span>
                          <span className="font-medium text-zinc-300">{pic.ratio || '0.67'}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Format:</span>
                          <span className="font-medium text-zinc-300 uppercase">{pic.imageType || 'JPG'}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Dimensions:</span>
                          <span className="font-medium text-zinc-300">
                            {pic.width ? `${pic.width}x${pic.height}` : '1280px High-Res'}
                          </span>
                        </div>
                      </div>

                      {/* Actions Toolbar */}
                      <div className="flex flex-col gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          {/* Toggle Select Checkbox */}
                          <button
                            type="button"
                            onClick={() => onToggleSelect(pic.index)}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-medium border text-xs transition-colors ${
                              isSelected
                                ? 'bg-fuchsia-600 border-fuchsia-500 text-white'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-750'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <CheckSquare className="w-3.5 h-3.5" />
                                <span>Selected for Sheet</span>
                              </>
                            ) : (
                              <>
                                <Square className="w-3.5 h-3.5" />
                                <span>Select for Sheet</span>
                              </>
                            )}
                          </button>

                          {/* Quick Copy Link */}
                          <button
                            type="button"
                            onClick={() => handleCopy(pic.pictureUrl)}
                            className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-colors"
                            title="Copy high-res picture URL"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <a
                            href={pic.pictureUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-colors"
                            title="Open original in new tab"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>

                        {/* Keep Only This One */}
                        <button
                          type="button"
                          onClick={() => onKeepOnly(pic.index)}
                          className="w-full py-1 text-[11px] text-zinc-400 hover:text-zinc-200 hover:underline"
                        >
                          Keep only this one & deselect others
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="p-3.5 border-t border-zinc-800 bg-zinc-900 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-zinc-400">
            <span>Comparing {comparePics.length} of {allPics.length} photos</span>
            <span aria-hidden="true">&bull;</span>
            <span className="text-zinc-300">
              {comparePics.filter((p) => selectedIndices.has(p.index)).length} marked for sheet export
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-medium transition-colors"
            >
              Done Comparing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
