import React, { useState, useMemo } from 'react';
import {
  X,
  Tag,
  Sparkles,
  Plus,
  Trash2,
  Check,
  RotateCcw,
  Sliders,
  Filter,
  CheckSquare,
  Square,
  Eye,
  Layers,
} from 'lucide-react';
import { PicResult } from '../types';

interface BulkTagModalProps {
  isOpen: boolean;
  pics: PicResult[];
  selectedIndices: Set<number>;
  query: string;
  onClose: () => void;
  onApplyTags: (tagsMap: Record<number, string[]>) => void;
  onClearAllTags?: () => void;
  existingTagsMap: Record<number, string[]>;
}

const PRESET_TAG_CATEGORIES = [
  {
    category: 'Hair & Look',
    tags: ['Blonde', 'Brunette', 'Latina', 'Asian', 'Redhead', 'Ebony', 'Milf', 'Teen', 'Busty', 'Petite'],
  },
  {
    category: 'Attire & Setting',
    tags: ['Bikini', 'Lingerie', 'Swimsuit', 'Dress', 'Outdoors', 'Studio', 'Beach', 'Bedroom', 'Pool'],
  },
  {
    category: 'Style & Quality',
    tags: ['HD', '4K', 'Solo', 'Duo', 'Glamour', 'Erotic', 'Artistic', 'Hardcore', 'Softcore', 'Favorite', 'Verified'],
  },
];

export const BulkTagModal: React.FC<BulkTagModalProps> = ({
  isOpen,
  pics,
  selectedIndices,
  query,
  onClose,
  onApplyTags,
  onClearAllTags,
  existingTagsMap,
}) => {
  const [tagInput, setTagInput] = useState('');
  const [tagsToApply, setTagsToApply] = useState<string[]>([]);
  const [applyMode, setApplyMode] = useState<'append' | 'replace' | 'remove'>('append');
  const [targetScope, setTargetScope] = useState<'selected' | 'all'>(
    selectedIndices.size > 0 ? 'selected' : 'all'
  );
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Target photos
  const targetPics = useMemo(() => {
    if (targetScope === 'selected' && selectedIndices.size > 0) {
      return pics.filter((p) => selectedIndices.has(p.index));
    }
    return pics;
  }, [pics, selectedIndices, targetScope]);

  // Existing tags already used across target pictures
  const existingUniqueTags = useMemo(() => {
    const set = new Set<string>();
    targetPics.forEach((p) => {
      const tags = existingTagsMap[p.index] || p.tags || [];
      tags.forEach((t) => set.add(t));
    });
    return Array.from(set);
  }, [targetPics, existingTagsMap]);

  if (!isOpen) return null;

  const handleAddTag = (tagToAdd?: string) => {
    const raw = tagToAdd || tagInput;
    if (!raw.trim()) return;

    // Support comma-separated tags
    const newTags = raw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0 && !tagsToApply.includes(t));

    if (newTags.length > 0) {
      setTagsToApply((prev) => [...prev, ...newTags]);
    }
    if (!tagToAdd) {
      setTagInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTagsToApply((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleTogglePresetTag = (tag: string) => {
    const normalized = tag.toLowerCase();
    if (tagsToApply.includes(normalized)) {
      setTagsToApply((prev) => prev.filter((t) => t !== normalized));
    } else {
      setTagsToApply((prev) => [...prev, normalized]);
    }
  };

  // AI Smart Suggestion Handler
  const handleGenerateAiTags = async () => {
    setIsAiLoading(true);
    try {
      const res = await fetch(`/api/ai-suggestions?query=${encodeURIComponent(query || 'glamour')}`);
      if (res.ok) {
        const data = await res.json();
        const suggested = [
          ...(data.popularTags || []),
          ...(data.relatedCategories || []),
        ]
          .map((t: string) => t.trim().toLowerCase())
          .filter((t: string) => t.length > 0 && !tagsToApply.includes(t));

        if (suggested.length > 0) {
          setTagsToApply((prev) => Array.from(new Set([...prev, ...suggested.slice(0, 6)])));
        }
      }
    } catch {
      // Fallback local query tag
      if (query.trim()) {
        const words = query
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 2);
        setTagsToApply((prev) => Array.from(new Set([...prev, ...words, 'curated'])));
      }
    } finally {
      setIsAiLoading(false);
    }
  };

  // Compute resulting tags preview
  const previewUpdatedMap = useMemo(() => {
    const map: Record<number, string[]> = {};

    targetPics.forEach((pic) => {
      const currentTags = existingTagsMap[pic.index] || pic.tags || [];

      if (applyMode === 'replace') {
        map[pic.index] = [...tagsToApply];
      } else if (applyMode === 'remove') {
        const toRemoveSet = new Set(tagsToApply.map((t) => t.toLowerCase()));
        map[pic.index] = currentTags.filter((t) => !toRemoveSet.has(t.toLowerCase()));
      } else {
        // 'append'
        const mergedSet = new Set([...currentTags.map((t) => t.toLowerCase()), ...tagsToApply.map((t) => t.toLowerCase())]);
        map[pic.index] = Array.from(mergedSet);
      }
    });

    return map;
  }, [targetPics, existingTagsMap, tagsToApply, applyMode]);

  const handleApply = () => {
    onApplyTags(previewUpdatedMap);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-3xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-pink-600 text-white shadow-md shadow-fuchsia-950/40">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Bulk Image Tagging</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-fuchsia-950 border border-fuchsia-800/60 text-fuchsia-300 font-mono">
                  {targetPics.length} Photos Targeted
                </span>
              </h2>
              <p className="text-xs text-zinc-400">
                Organize, categorize, and label your photos in bulk for filtering and Google Sheets export.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Target Scope Switcher */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
            <span className="text-xs font-semibold text-zinc-300">Target Photos:</span>
            <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setTargetScope('selected')}
                disabled={selectedIndices.size === 0}
                className={`px-3 py-1 rounded-md font-medium transition-all ${
                  targetScope === 'selected'
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                Selected Only ({selectedIndices.size})
              </button>
              <button
                type="button"
                onClick={() => setTargetScope('all')}
                className={`px-3 py-1 rounded-md font-medium transition-all ${
                  targetScope === 'all'
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                All Grid Photos ({pics.length})
              </button>
            </div>
          </div>

          {/* Action Mode (Append / Replace / Remove) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">Action Mode:</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setApplyMode('append')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  applyMode === 'append'
                    ? 'bg-fuchsia-950/60 border-fuchsia-500 text-fuchsia-200 ring-1 ring-fuchsia-500/30'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Plus className="w-4 h-4 text-fuchsia-400" />
                <span>Add / Append</span>
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('replace')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  applyMode === 'replace'
                    ? 'bg-purple-950/60 border-purple-500 text-purple-200 ring-1 ring-purple-500/30'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Sliders className="w-4 h-4 text-purple-400" />
                <span>Replace All</span>
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('remove')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  applyMode === 'remove'
                    ? 'bg-rose-950/60 border-rose-500 text-rose-200 ring-1 ring-rose-500/30'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>Remove Specified</span>
              </button>
            </div>
          </div>

          {/* Tag Input Field & AI Generation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">
                {applyMode === 'remove' ? 'Tags to Remove:' : 'Tags to Apply:'}
              </label>
              <button
                type="button"
                onClick={handleGenerateAiTags}
                disabled={isAiLoading}
                className="flex items-center gap-1 text-[11px] font-semibold text-fuchsia-400 hover:text-fuchsia-300 transition-colors"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
                <span>{isAiLoading ? 'Suggesting...' : 'Suggest AI Tags'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type tag name and press Enter or comma (e.g. bikini, blonde, hd)..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
              </div>
              <button
                type="button"
                onClick={() => handleAddTag()}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold rounded-xl border border-zinc-700 transition-colors shrink-0"
              >
                Add Tag
              </button>
            </div>

            {/* Active Tags Chips */}
            {tagsToApply.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {tagsToApply.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-fuchsia-950/80 border border-fuchsia-800/60 text-fuchsia-200"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="text-fuchsia-400 hover:text-white ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setTagsToApply([])}
                  className="text-[11px] text-zinc-500 hover:text-zinc-300 ml-1 underline"
                >
                  Clear tags
                </button>
              </div>
            )}
          </div>

          {/* Quick Categories Presets */}
          <div className="space-y-2.5 pt-1">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Quick Preset Tags:
            </span>
            <div className="space-y-2">
              {PRESET_TAG_CATEGORIES.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <span className="text-[10px] text-zinc-500 font-medium">{cat.category}:</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cat.tags.map((tag) => {
                      const isSelected = tagsToApply.includes(tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleTogglePresetTag(tag)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-all ${
                            isSelected
                              ? 'bg-fuchsia-600 text-white border-fuchsia-400 shadow-sm'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                          }`}
                        >
                          +{tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Existing Unique Tags on Target Photos */}
          {existingUniqueTags.length > 0 && (
            <div className="space-y-1.5 p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60">
              <span className="text-[11px] font-semibold text-zinc-400">
                Existing Tags on Target Photos:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {existingUniqueTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleAddTag(t)}
                    className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200"
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Preview Sample */}
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <span className="text-xs font-semibold text-zinc-300">
              Result Preview (First 5 Photos):
            </span>
            <div className="space-y-1.5">
              {targetPics.slice(0, 5).map((pic) => {
                const resultingTags = previewUpdatedMap[pic.index] || [];
                return (
                  <div
                    key={pic.index}
                    className="flex items-center justify-between p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="font-mono text-zinc-500 text-[10px] w-8">
                        #{pic.index}
                      </span>
                      <span className="text-zinc-300 font-medium truncate max-w-[200px]">
                        {pic.customName || pic.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap justify-end max-w-[300px]">
                      {resultingTags.length > 0 ? (
                        resultingTags.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.2 rounded text-[10px] bg-fuchsia-950/70 text-fuchsia-300 border border-fuchsia-800/40"
                          >
                            #{t}
                          </span>
                        ))
                      ) : (
                        <span className="text-zinc-600 text-[11px]">No tags</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-800 bg-zinc-900/95">
          {onClearAllTags ? (
            <button
              type="button"
              onClick={() => {
                if (targetScope === 'selected' && selectedIndices.size > 0) {
                  const clearedMap: Record<number, string[]> = {};
                  targetPics.forEach((p) => {
                    clearedMap[p.index] = [];
                  });
                  onApplyTags(clearedMap);
                } else {
                  onClearAllTags();
                }
                onClose();
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors"
            >
              Clear Tags ({targetPics.length})
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={tagsToApply.length === 0 && applyMode !== 'remove'}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 shadow-md shadow-fuchsia-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Tags to {targetPics.length} Photos</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
