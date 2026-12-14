import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Search,
  ArrowRight,
  RefreshCw,
  Compass,
  Tag,
  Palette,
  Camera,
} from 'lucide-react';
import { AiSuggestionsResponse } from '../types';

interface AiSuggestionsModalProps {
  isOpen: boolean;
  currentQuery: string;
  onClose: () => void;
  onSelectQuery: (query: string) => void;
  onAddSuggestions?: (suggestions: string[]) => void;
}

export const AiSuggestionsModal: React.FC<AiSuggestionsModalProps> = ({
  isOpen,
  currentQuery,
  onClose,
  onSelectQuery,
  onAddSuggestions,
}) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AiSuggestionsResponse | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [activeQuery, setActiveQuery] = useState(currentQuery);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const fetchSuggestions = (queryToFetch: string) => {
    setLoading(true);
    setActiveQuery(queryToFetch);
    setAddedSuccess(false);
    fetch(`/api/ai/suggestions?q=${encodeURIComponent(queryToFetch)}`)
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          setData(resData);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch AI suggestions:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    if (isOpen) {
      fetchSuggestions(currentQuery || 'bikini');
    }
  }, [isOpen, currentQuery]);

  if (!isOpen) return null;

  const handleCustomSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (customPrompt.trim()) {
      fetchSuggestions(customPrompt.trim());
    }
  };

  // Extract all unique suggestions
  const getAllSuggestions = (): string[] => {
    if (!data) return [];
    const list: string[] = [
      ...data.querySuggestions,
      ...data.popularTags,
      ...data.recommendedAngles.map((a) => a.split(' ')[0]),
    ];
    return Array.from(new Set(list.map((s) => s.trim()))).filter(Boolean);
  };

  const handleAddAll = () => {
    const all = getAllSuggestions();
    if (onAddSuggestions && all.length > 0) {
      onAddSuggestions(all);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3000);
    }
  };

  const handleAddSpecificList = (list: string[]) => {
    if (onAddSuggestions && list.length > 0) {
      onAddSuggestions(list);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/95">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-pink-600 text-white shadow-md shadow-fuchsia-600/30">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>AI Search Suggestions & Idea Expander</span>
                <span className="text-[10px] uppercase font-bold text-fuchsia-400 bg-fuchsia-950/80 border border-fuchsia-800/40 px-1.5 py-0.5 rounded">
                  Gemini 3.8
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Context-aware queries, modeling niches, and visual aesthetics for "{activeQuery}"
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Custom Query Refinement Input */}
        <div className="p-4 border-b border-zinc-800/80 bg-zinc-950/60 flex flex-col gap-3">
          <form onSubmit={handleCustomSearch} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={`Ask AI for ideas related to another topic or style...`}
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-fuchsia-500 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !customPrompt.trim()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold border border-zinc-700 disabled:opacity-50 transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Ask AI</span>
            </button>
          </form>

          {/* Quick "Add All Suggestions" Banner */}
          {!loading && data && onAddSuggestions && (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-fuchsia-950/40 border border-fuchsia-800/40">
              <div className="flex items-center gap-2 text-xs text-fuchsia-200 font-medium">
                <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
                <span>
                  {addedSuccess
                    ? 'Added all suggestions to your Search Bar quick tags!'
                    : `Found ${getAllSuggestions().length} unique AI suggestions for "${activeQuery}"`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 text-white text-xs font-bold shadow-md shadow-fuchsia-950/50 transition-all shrink-0"
              >
                <span>+ Add All Suggestions</span>
              </button>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loading && (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-2 border-fuchsia-500/20 border-t-fuchsia-500 rounded-full animate-spin" />
              <p className="text-xs font-medium text-zinc-300">
                Generating smart recommendations with Gemini...
              </p>
            </div>
          )}

          {!loading && data && (
            <>
              {/* Section 1: Query Suggestions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                    <Compass className="w-4 h-4 text-fuchsia-400" />
                    <span>High-Intent Search Queries</span>
                  </div>
                  {onAddSuggestions && (
                    <button
                      type="button"
                      onClick={() => handleAddSpecificList(data.querySuggestions)}
                      className="text-[11px] text-fuchsia-400 hover:text-fuchsia-300 font-semibold hover:underline"
                    >
                      + Add All Queries ({data.querySuggestions.length})
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {data.querySuggestions.map((queryText, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        onSelectQuery(queryText);
                        onClose();
                      }}
                      className="group flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/80 hover:bg-fuchsia-950/40 border border-zinc-800 hover:border-fuchsia-600/60 text-left transition-all"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-5 h-5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400 flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span className="text-xs font-medium text-zinc-200 group-hover:text-white truncate">
                          {queryText}
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-fuchsia-400 shrink-0 ml-2 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Section 2: Creative Angles & Visual Styles */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                    <Camera className="w-4 h-4 text-pink-400" />
                    <span>Recommended Aesthetics & Angles</span>
                  </div>
                  {onAddSuggestions && (
                    <button
                      type="button"
                      onClick={() => handleAddSpecificList(data.recommendedAngles.map(a => a.split(' ')[0]))}
                      className="text-[11px] text-pink-400 hover:text-pink-300 font-semibold hover:underline"
                    >
                      + Add All Aesthetics
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {data.recommendedAngles.map((angle, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 text-xs text-zinc-300 flex items-start gap-2.5"
                    >
                      <div className="w-2 h-2 rounded-full bg-pink-500 shrink-0 mt-1.5" />
                      <div>
                        <p className="font-medium text-zinc-200">{angle}</p>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectQuery(`${activeQuery} ${angle.split(' ')[0]}`);
                            onClose();
                          }}
                          className="mt-1 text-[11px] text-fuchsia-400 hover:text-fuchsia-300 underline block"
                        >
                          Search with this aesthetic &rarr;
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Related Categories & Tags */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                    <Tag className="w-4 h-4 text-amber-400" />
                    <span>Explore Related Tags</span>
                  </div>
                  {onAddSuggestions && (
                    <button
                      type="button"
                      onClick={() => handleAddSpecificList(data.popularTags)}
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold hover:underline"
                    >
                      + Add All Tags ({data.popularTags.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {data.popularTags.map((tag, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        onSelectQuery(tag);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-zinc-800 bg-zinc-900/90 flex items-center justify-between text-xs text-zinc-500">
          <span>Clicking any suggestion immediately launches a PornPics search</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
