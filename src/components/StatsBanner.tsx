import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Copy,
  Download,
  CheckSquare,
  Square,
  ExternalLink,
  ChevronDown,
  Code,
  FileText,
  Check,
} from 'lucide-react';

interface StatsBannerProps {
  query: string;
  totalPics: number;
  maxTarget: number;
  selectedCount: number;
  uniqueGalleriesCount: number;
  activeSources?: string[];
  sourceCounts?: Record<string, number>;
  sitePriority?: string;
  isAllSelected: boolean;
  onToggleSelectAll: () => void;
  onExportSheets: () => void;
  onCopyUrls: () => void;
  onCopyMarkdown: () => void;
  onCopyHtml: () => void;
  onCopyJson: () => void;
  onDownloadCsv: () => void;
  onDownloadTxt: () => void;
  isExportingSheets: boolean;
  userSignedIn: boolean;
  lastSpreadsheetUrl?: string | null;
  cacheSource?: 'idb' | 'memory' | 'disk' | 'live' | null;
  cacheLatencyMs?: number | null;
  onOpenCacheSettings?: () => void;
}

export const StatsBanner: React.FC<StatsBannerProps> = ({
  query,
  totalPics,
  maxTarget,
  selectedCount,
  uniqueGalleriesCount,
  activeSources = [],
  sourceCounts = {},
  sitePriority = 'balanced',
  isAllSelected,
  onToggleSelectAll,
  onExportSheets,
  onCopyUrls,
  onCopyMarkdown,
  onCopyHtml,
  onCopyJson,
  onDownloadCsv,
  onDownloadTxt,
  isExportingSheets,
  userSignedIn,
  lastSpreadsheetUrl,
  cacheSource,
  cacheLatencyMs,
  onOpenCacheSettings,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);

  return (
    <div className="w-full bg-[#121521]/90 border border-[#262C42] rounded-xl px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left Side: Clean unboxed tabular summary */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8C93A8]">
          <span className="font-semibold text-[#F3F4F8] tabular-nums font-mono">
            {totalPics} photos
          </span>
          {uniqueGalleriesCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#3A4362]">·</span>
              <span className="tabular-nums">
                <strong className="font-mono text-[#E6E8F0]">{uniqueGalleriesCount}</strong> galleries
                <span className="text-[#6E768D]"> (target {maxTarget})</span>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-[#3A4362]">·</span>
          <span className="text-violet-300 font-mono font-semibold tabular-nums">
            {selectedCount} selected
          </span>

          {activeSources.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#3A4362] hidden md:inline">·</span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-[#8C93A8]">
                {activeSources.map((s, idx) => (
                  <React.Fragment key={s}>
                    {idx > 0 && <span className="text-[#3A4362]">/</span>}
                    <span className="text-[#C7CCDC] font-medium">
                      {s === 'babesource' ? 'BabeSource' : s === 'erome' ? 'EroMe' : s === 'sexhd' ? 'SexHD' : 'PornPics'}
                      {sourceCounts[s] !== undefined ? ` ${sourceCounts[s]}` : ''}
                    </span>
                  </React.Fragment>
                ))}
              </span>
            </>
          )}

          {query && (
            <>
              <span aria-hidden="true" className="text-[#3A4362] hidden xl:inline">·</span>
              <span className="hidden xl:inline text-[#8C93A8] truncate max-w-[160px]">
                "{query}"
              </span>
            </>
          )}

          {cacheSource && (
            <>
              <span aria-hidden="true" className="text-[#3A4362]">·</span>
              <button
                type="button"
                onClick={onOpenCacheSettings}
                className="text-emerald-400 hover:text-emerald-300 font-mono text-[11px] tabular-nums underline decoration-emerald-700/60 underline-offset-2 transition-colors whitespace-nowrap"
                title="Click to configure Disk & IndexedDB Cache settings"
              >
                {cacheSource === 'idb'
                  ? `IndexedDB${cacheLatencyMs !== undefined && cacheLatencyMs !== null ? ` ${cacheLatencyMs}ms` : ''}`
                  : cacheSource === 'disk'
                  ? `Disk Cache${cacheLatencyMs !== undefined && cacheLatencyMs !== null ? ` ${cacheLatencyMs}ms` : ''}`
                  : cacheSource === 'memory'
                  ? `RAM Cache${cacheLatencyMs !== undefined && cacheLatencyMs !== null ? ` ${cacheLatencyMs}ms` : ''}`
                  : `Live${cacheLatencyMs !== undefined && cacheLatencyMs !== null ? ` ${cacheLatencyMs}ms` : ''}`}
              </button>
            </>
          )}
        </div>

        {/* Right Side: Compact Export & Selection Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSelectAll}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#E6E8F0] bg-[#171B2B] hover:bg-[#1E2438] border border-[#262C42] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isAllSelected ? (
              <>
                <CheckSquare className="w-3.5 h-3.5 text-violet-400" />
                <span>Deselect All</span>
              </>
            ) : (
              <>
                <Square className="w-3.5 h-3.5 text-[#8C93A8]" />
                <span>Select All ({totalPics})</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCopyUrls}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Copy plain URLs (one per line)"
          >
            <Copy className="w-3.5 h-3.5 text-zinc-400" />
            <span>Copy URLs</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-300 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Formats</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>

            {showExportMenu && (
              <div
                className="absolute right-0 top-full mt-1 w-48 bg-zinc-900 border border-zinc-700/90 rounded-lg shadow-2xl p-1 z-30 space-y-0.5 text-xs"
                onClick={() => setShowExportMenu(false)}
              >
                <button
                  type="button"
                  onClick={onDownloadCsv}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download CSV (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadTxt}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  <span>Download Text (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={onCopyMarkdown}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <Code className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>Copy Markdown Images</span>
                </button>
                <button
                  type="button"
                  onClick={onCopyHtml}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <Code className="w-3.5 h-3.5 text-amber-400" />
                  <span>Copy HTML Image Tags</span>
                </button>
                <button
                  type="button"
                  onClick={onCopyJson}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <Code className="w-3.5 h-3.5 text-purple-400" />
                  <span>Copy JSON Array</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadCsv}
            disabled={selectedCount === 0}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Export selected items directly to a CSV spreadsheet (Ctrl+E)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
            <span className="font-mono tabular-nums opacity-90">({selectedCount})</span>
          </button>

          {lastSpreadsheetUrl && (
            <a
              href={lastSpreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-400 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-700/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>View Sheet</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
