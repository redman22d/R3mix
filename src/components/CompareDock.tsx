import React from 'react';
import { SplitSquareVertical, X, Sparkles, ArrowRight } from 'lucide-react';
import { PicResult, ThumbnailQualityTier } from '../types';
import { resolveStrictThumbnailUrl, handleStrictThumbnailError } from '../utils/thumbnailUrl';

interface CompareDockProps {
  comparePics: PicResult[];
  thumbQuality?: ThumbnailQualityTier;
  onOpenCompareModal: () => void;
  onRemoveFromCompare: (index: number) => void;
  onClearCompare: () => void;
}

export const CompareDock: React.FC<CompareDockProps> = ({
  comparePics,
  thumbQuality = '460',
  onOpenCompareModal,
  onRemoveFromCompare,
  onClearCompare,
}) => {
  if (comparePics.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl bg-zinc-900/95 backdrop-blur-md border border-fuchsia-600/50 rounded-2xl p-2.5 sm:p-3 shadow-2xl shadow-black/80 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4">
      {/* Left thumbnails */}
      <div className="flex items-center gap-2 overflow-x-auto py-0.5">
        <div className="p-1.5 rounded-lg bg-fuchsia-950/80 border border-fuchsia-700/50 text-fuchsia-300 shrink-0">
          <SplitSquareVertical className="w-4 h-4" />
        </div>

        <div className="flex items-center gap-1.5">
          {comparePics.map((pic) => {
            const thumbSrc = resolveStrictThumbnailUrl(pic.thumbnailUrl, pic.pictureUrl, thumbQuality);
            return (
              <div
                key={pic.index}
                className="relative w-9 h-11 bg-zinc-950 rounded-lg overflow-hidden border border-zinc-700 shrink-0 group"
              >
                <img
                  src={thumbSrc}
                  alt={pic.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => handleStrictThumbnailError(e, thumbSrc, pic.pictureUrl)}
                />
              <button
                type="button"
                onClick={() => onRemoveFromCompare(pic.index)}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                title="Remove from compare"
              >
                <X className="w-3 h-3 text-red-400" />
              </button>
            </div>
            );
          })}

          {comparePics.length < 4 && (
            <div className="w-9 h-11 rounded-lg border border-dashed border-zinc-700 flex items-center justify-center text-zinc-500 text-[10px] font-mono shrink-0">
              +{4 - comparePics.length}
            </div>
          )}
        </div>
      </div>

      {/* Right Action buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onClearCompare}
          className="text-[11px] text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded transition-colors"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={onOpenCompareModal}
          disabled={comparePics.length < 2}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-fuchsia-600/30 transition-all active:scale-[0.98]"
        >
          <span>Compare ({comparePics.length})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
