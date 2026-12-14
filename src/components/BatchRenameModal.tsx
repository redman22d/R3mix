import React, { useState, useMemo } from 'react';
import {
  X,
  FileSignature,
  Sparkles,
  RefreshCw,
  Check,
  Sliders,
  RotateCcw,
  ArrowRight,
  Hash,
  Type,
} from 'lucide-react';
import { PicResult } from '../types';

interface BatchRenameModalProps {
  isOpen: boolean;
  query: string;
  pics: PicResult[];
  selectedIndices: Set<number>;
  onClose: () => void;
  onApplyNames: (updatedNames: Record<number, string>) => void;
  onResetNames: () => void;
}

const PRESET_PATTERNS = [
  { label: 'Cleaned Title', pattern: '{clean_title}' },
  { label: 'Query + Number', pattern: '{query} #{index}' },
  { label: 'Query + Padded # + Title', pattern: '{query} #{00index} - {clean_title}' },
  { label: 'Title with Orientation', pattern: '{clean_title} ({orientation})' },
  { label: 'Catalog SKU', pattern: 'PORN_{query}_{00index}' },
];

export const BatchRenameModal: React.FC<BatchRenameModalProps> = ({
  isOpen,
  query,
  pics,
  selectedIndices,
  onClose,
  onApplyNames,
  onResetNames,
}) => {
  // Config state
  const [pattern, setPattern] = useState('{clean_title}');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [caseStyle, setCaseStyle] = useState<'original' | 'title' | 'upper' | 'lower' | 'capitalized'>(
    'title'
  );
  const [removeNumericIds, setRemoveNumericIds] = useState(true);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  // AI batch renaming state
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiCustomInstruction, setAiCustomInstruction] = useState('');

  // Target pics: if some are selected, target only selected; else target all
  const targetPics = useMemo(() => {
    if (selectedIndices.size > 0) {
      return pics.filter((p) => selectedIndices.has(p.index));
    }
    return pics;
  }, [pics, selectedIndices]);

  // Clean a title helper
  const cleanTitle = (raw: string, stripNums: boolean): string => {
    let t = raw;
    if (stripNums) {
      // Remove 6-10 digit IDs often attached at the end of PornPics descriptions
      t = t.replace(/\b\d{6,10}\b/g, '');
    }
    return t.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  };

  // Format case style helper
  const applyCase = (
    str: string,
    style: 'original' | 'title' | 'upper' | 'lower' | 'capitalized'
  ): string => {
    if (style === 'upper') return str.toUpperCase();
    if (style === 'lower') return str.toLowerCase();
    if (style === 'capitalized') {
      return str.charAt(0).toUpperCase() + str.slice(1);
    }
    if (style === 'title') {
      return str
        .split(' ')
        .map((w) => (w.length > 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
        .join(' ');
    }
    return str;
  };

  // Computed preview of batch names
  const previewMap = useMemo(() => {
    const map: Record<number, string> = {};

    targetPics.forEach((pic, i) => {
      const idx = i + 1;
      const padded00 = String(idx).padStart(3, '0');
      const padded0 = String(idx).padStart(2, '0');
      const cleaned = cleanTitle(pic.title, removeNumericIds) || `${query} ${idx}`;

      let result = pattern
        .replace(/{clean_title}/gi, cleaned)
        .replace(/{title}/gi, pic.title)
        .replace(/{query}/gi, query || 'Photo')
        .replace(/{index}/gi, String(idx))
        .replace(/{00index}/gi, padded00)
        .replace(/{0index}/gi, padded0)
        .replace(/{orientation}/gi, pic.orientation || 'photo')
        .replace(/{type}/gi, pic.imageType || 'jpg')
        .replace(/{gid}/gi, pic.gid || '');

      // Find & replace
      if (findText) {
        result = result.split(findText).join(replaceText);
      }

      // Case style
      result = applyCase(result, caseStyle);

      // Prefix & Suffix
      if (prefix) result = `${prefix} ${result}`;
      if (suffix) result = `${result} ${suffix}`;

      map[pic.index] = result.trim();
    });

    return map;
  }, [
    targetPics,
    pattern,
    prefix,
    suffix,
    caseStyle,
    removeNumericIds,
    findText,
    replaceText,
    query,
  ]);

  if (!isOpen) return null;

  // Execute AI Clean & Rename
  const handleAiBatchRename = async () => {
    setIsAiLoading(true);
    setAiError(null);

    try {
      const titles = targetPics.map((p) => p.title);
      const res = await fetch('/api/ai/batch-rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titles,
          instruction: aiCustomInstruction || undefined,
          query,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.renamedTitles) {
        throw new Error(data.error || 'Failed to rename with AI');
      }

      const newMap: Record<number, string> = {};
      targetPics.forEach((p, i) => {
        if (data.renamedTitles[i]) {
          newMap[p.index] = data.renamedTitles[i];
        }
      });

      onApplyNames(newMap);
      onClose();
    } catch (err: any) {
      setAiError(err.message || 'AI Batch Rename failed');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleApply = () => {
    onApplyNames(previewMap);
    onClose();
  };

  const handleInsertTag = (tag: string) => {
    setPattern((prev) => `${prev} ${tag}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/95">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-pink-600 text-white shadow-md shadow-fuchsia-600/30">
              <FileSignature className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Batch Image Renamer & Title Formatter</span>
                <span className="text-[10px] uppercase font-bold text-fuchsia-400 bg-fuchsia-950/80 border border-fuchsia-800/40 px-1.5 py-0.5 rounded">
                  {targetPics.length} items
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Standardize picture names before exporting to Google Sheets, CSV, or copying links.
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

        {/* Configuration Tabs & Controls */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* AI Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-fuchsia-950/60 via-purple-950/40 to-zinc-900 border border-fuchsia-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-fuchsia-300">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                <span>One-Click AI Editorial Renaming</span>
              </div>
              <p className="text-xs text-zinc-300">
                Gemini automatically strips random gallery IDs, corrects typos, and crafts concise,
                SEO-friendly titles.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAiBatchRename}
              disabled={isAiLoading}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-fuchsia-600/30 disabled:opacity-50 transition-all shrink-0 active:scale-[0.98]"
            >
              {isAiLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Renaming with AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Clean Titles with AI</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-800 text-red-200 text-xs">
              {aiError}
            </div>
          )}

          {/* Preset Buttons */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>Pattern Presets:</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_PATTERNS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setPattern(p.pattern)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    pattern === p.pattern
                      ? 'bg-fuchsia-950/80 border-fuchsia-600 text-fuchsia-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pattern Template Input & Insertable Tokens */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300">
              Custom Pattern Template:
            </label>
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="{query} #{00index} - {clean_title}"
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-fuchsia-500 rounded-xl px-3.5 py-2 text-sm text-zinc-200 font-mono outline-none"
            />
            {/* Quick token insertion tags */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-zinc-400">
              <span className="text-zinc-500 text-[10px] font-semibold">Click to insert:</span>
              {[
                '{clean_title}',
                '{query}',
                '{index}',
                '{00index}',
                '{orientation}',
                '{type}',
                '{gid}',
              ].map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => handleInsertTag(token)}
                  className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-mono text-[10px] rounded border border-zinc-700 transition-colors"
                >
                  +{token}
                </button>
              ))}
            </div>
          </div>

          {/* Modifiers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-zinc-800/80">
            {/* Case Style */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1">
                <Type className="w-3 h-3 text-zinc-400" />
                <span>Casing Style:</span>
              </label>
              <select
                value={caseStyle}
                onChange={(e) => setCaseStyle(e.target.value as any)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none"
              >
                <option value="title">Title Case (e.g. Blonde Bikini Model)</option>
                <option value="original">Original Casing</option>
                <option value="capitalized">Capitalize First Letter Only</option>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
              </select>
            </div>

            {/* Prefix & Suffix */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Prefix / Suffix:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Prefix..."
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-1/2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none"
                />
                <input
                  type="text"
                  placeholder="Suffix..."
                  value={suffix}
                  onChange={(e) => setSuffix(e.target.value)}
                  className="w-1/2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none"
                />
              </div>
            </div>

            {/* Clean numeric IDs toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Numeric Cleanup:</label>
              <label className="flex items-center gap-2 p-2 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={removeNumericIds}
                  onChange={(e) => setRemoveNumericIds(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
                <span>Strip gallery numeric IDs (e.g. 67633414)</span>
              </label>
            </div>
          </div>

          {/* Find and Replace */}
          <div className="p-3.5 bg-zinc-950/70 border border-zinc-800/80 rounded-xl space-y-2">
            <span className="text-xs font-semibold text-zinc-300">Find & Replace:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Text to find..."
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-200 outline-none"
              />
              <input
                type="text"
                placeholder="Replace with..."
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-200 outline-none"
              />
            </div>
          </div>

          {/* Live Preview Table */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">Live Batch Name Preview:</span>
              <span className="text-zinc-500">Showing first {Math.min(targetPics.length, 6)} samples</span>
            </div>

            <div className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950 text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400 font-semibold text-[11px]">
                    <th className="py-2 px-3 w-12">#</th>
                    <th className="py-2 px-3 w-1/2">Original Title</th>
                    <th className="py-2 px-3 w-1/2 text-fuchsia-400">New Batch Name</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-850">
                  {targetPics.slice(0, 6).map((pic) => (
                    <tr key={pic.index}>
                      <td className="py-2 px-3 font-mono text-zinc-500">{pic.index}</td>
                      <td className="py-2 px-3 text-zinc-400 truncate max-w-xs">{pic.title}</td>
                      <td className="py-2 px-3 font-semibold text-zinc-100 truncate max-w-xs">
                        {previewMap[pic.index] || pic.title}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-900 flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              onResetNames();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Originals</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-medium transition-colors"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleApply}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold shadow-lg shadow-fuchsia-700/25 transition-all active:scale-[0.98]"
            >
              <Check className="w-4 h-4" />
              <span>Apply Names to {targetPics.length} Items</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
