import React, { useState, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Sparkles,
  ExternalLink,
  Filter,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { PicResult, UrlValidationResult, BulkUrlValidationSummary } from '../types';

interface BulkUrlValidatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  pics: PicResult[];
  selectedIndices: Set<number>;
  onPurgeUrls: (urlsToRemove: Set<string>) => void;
  onReplaceUrl: (originalUrl: string, replacementUrl: string) => void;
  onSelectOnlyValid: (validIndices: number[]) => void;
  showToast: (msg: string) => void;
}

type ScopeMode = 'current' | 'selected' | 'custom';
type ResultFilter = 'all' | 'valid' | 'age-gated' | 'broken';

export const BulkUrlValidatorModal: React.FC<BulkUrlValidatorModalProps> = ({
  isOpen,
  onClose,
  pics,
  selectedIndices,
  onPurgeUrls,
  onReplaceUrl,
  onSelectOnlyValid,
  showToast,
}) => {
  const [scopeMode, setScopeMode] = useState<ScopeMode>('current');
  const [customUrlsText, setCustomUrlsText] = useState('');
  const [checkAgeGate, setCheckAgeGate] = useState(true);

  const [isValidating, setIsValidating] = useState(false);
  const [validationProgress, setValidationProgress] = useState(0);
  const [results, setResults] = useState<UrlValidationResult[]>([]);
  const [summary, setSummary] = useState<BulkUrlValidationSummary | null>(null);

  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen) return null;

  // Selected pics array
  const selectedPics = useMemo(
    () => pics.filter((p) => selectedIndices.has(p.index)),
    [pics, selectedIndices]
  );

  const handleStartValidation = async () => {
    let targetItems: Array<{ url: string; index?: number; title?: string; galleryUrl?: string }> = [];

    if (scopeMode === 'current') {
      targetItems = pics.map((p) => ({
        url: p.pictureUrl,
        index: p.index,
        title: p.customName || p.title,
        galleryUrl: p.galleryUrl,
      }));
    } else if (scopeMode === 'selected') {
      targetItems = selectedPics.map((p) => ({
        url: p.pictureUrl,
        index: p.index,
        title: p.customName || p.title,
        galleryUrl: p.galleryUrl,
      }));
    } else {
      // Parse custom URLs text
      const raw = customUrlsText
        .split(/[\r\n,]+/)
        .map((u) => u.trim())
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

      if (raw.length === 0) {
        showToast('Please paste at least one valid HTTP/HTTPS URL');
        return;
      }
      targetItems = raw.map((u, i) => ({ url: u, index: i + 1 }));
    }

    if (targetItems.length === 0) {
      showToast('No URLs available to validate');
      return;
    }

    setIsValidating(true);
    setValidationProgress(10);
    setResults([]);
    setSummary(null);

    try {
      // Send to validator in chunks if large, or single request
      const CHUNK_SIZE = 100;
      const allResults: UrlValidationResult[] = [];

      for (let i = 0; i < targetItems.length; i += CHUNK_SIZE) {
        const chunk = targetItems.slice(i, i + CHUNK_SIZE);
        const res = await fetch('/api/validate-urls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            urls: chunk,
            checkAgeGate,
          }),
        });

        if (!res.ok) {
          throw new Error(`Validation API responded with ${res.status}`);
        }

        const data = await res.json();
        if (data.results) {
          allResults.push(...data.results);
        }

        const progressPercent = Math.min(
          95,
          Math.round(((i + chunk.length) / targetItems.length) * 100)
        );
        setValidationProgress(progressPercent);
      }

      setResults(allResults);

      const total = allResults.length;
      const valid = allResults.filter((r) => r.isValidImage).length;
      const ageGated = allResults.filter((r) => r.isAgeGated).length;
      const broken = allResults.filter((r) => r.isBroken).length;
      const totalLatency = allResults.reduce((acc, r) => acc + r.responseTimeMs, 0);
      const avgLatencyMs = total > 0 ? Math.round(totalLatency / total) : 0;

      setSummary({
        total,
        valid,
        ageGated,
        broken,
        avgLatencyMs,
      });

      setValidationProgress(100);
      showToast(`Validated ${total} URLs (${valid} valid, ${ageGated} age-gated, ${broken} broken)`);
    } catch (err: any) {
      showToast(`Validation error: ${err.message || 'Failed to validate'}`);
    } finally {
      setIsValidating(false);
    }
  };

  // Filtered results
  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (resultFilter === 'valid' && !r.isValidImage) return false;
      if (resultFilter === 'age-gated' && !r.isAgeGated) return false;
      if (resultFilter === 'broken' && !r.isBroken) return false;

      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase();
        const matchesUrl = r.url.toLowerCase().includes(q);
        const matchesTitle = r.title?.toLowerCase().includes(q) ?? false;
        if (!matchesUrl && !matchesTitle) return false;
      }
      return true;
    });
  }, [results, resultFilter, searchFilter]);

  // Copy URL
  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
    showToast('Copied URL to clipboard');
  };

  // Copy all valid URLs
  const handleCopyAllValid = () => {
    const validUrls = results.filter((r) => r.isValidImage).map((r) => r.url);
    if (validUrls.length === 0) {
      showToast('No valid URLs to copy');
      return;
    }
    navigator.clipboard.writeText(validUrls.join('\n'));
    showToast(`Copied ${validUrls.length} valid URLs to clipboard`);
  };

  // Purge age-gated and broken from grid
  const handlePurgeInvalidFromGrid = () => {
    const invalidUrls = new Set(
      results.filter((r) => r.isAgeGated || r.isBroken).map((r) => r.url)
    );
    if (invalidUrls.size === 0) {
      showToast('No age-gated or broken URLs found in validation results');
      return;
    }
    onPurgeUrls(invalidUrls);
    showToast(`Purged ${invalidUrls.size} invalid/age-gated URLs from your grid`);
  };

  // Replace all age-gated with resolved real photos
  const handleReplaceAgeGatedInGrid = () => {
    const replacements = results.filter((r) => r.isAgeGated && r.replacementUrl);
    if (replacements.length === 0) {
      showToast('No resolved replacement photos available');
      return;
    }
    replacements.forEach((r) => {
      if (r.replacementUrl) {
        onReplaceUrl(r.url, r.replacementUrl);
      }
    });
    showToast(`Replaced ${replacements.length} placeholders with real photos`);
  };

  // Select only working pictures in grid
  const handleSelectOnlyWorking = () => {
    const validIndices = results
      .filter((r) => r.isValidImage && r.originalIndex !== undefined)
      .map((r) => r.originalIndex as number);

    if (validIndices.length === 0) {
      showToast('No valid pictures found to select');
      return;
    }
    onSelectOnlyValid(validIndices);
    showToast(`Selected ${validIndices.length} verified valid pictures in grid`);
  };

  // Export report to CSV
  const handleExportCsv = () => {
    if (results.length === 0) return;
    const headers = ['Original Index', 'Title', 'URL', 'Status', 'Status Text', 'Content-Type', 'Size (Bytes)', 'Latency (ms)', 'Is Valid Image', 'Is Age Gated', 'Is Broken', 'Replacement URL'];
    const rows = results.map((r) => [
      r.originalIndex ?? '',
      `"${(r.title || '').replace(/"/g, '""')}"`,
      `"${r.url}"`,
      r.status,
      `"${r.statusText}"`,
      `"${r.contentType || ''}"`,
      r.contentLength || '',
      r.responseTimeMs,
      r.isValidImage ? 'YES' : 'NO',
      r.isAgeGated ? 'YES' : 'NO',
      r.isBroken ? 'YES' : 'NO',
      `"${r.replacementUrl || ''}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `url_validation_report_${Date.now()}.csv`;
    link.click();
    showToast('Downloaded URL validation report CSV');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl shadow-black overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-fuchsia-600/15 border border-fuchsia-500/30 flex items-center justify-center text-fuchsia-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>Bulk URL & Image Validator</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium bg-fuchsia-950 text-fuchsia-300 border border-fuchsia-800/60">
                  HTTP & Age-Gate Audit
                </span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Detect 404 broken links, verify response latency, identify "hot content verify your age" placeholders, and sanitize your grid.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
            title="Close validator modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Scope Selector Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl">
            <div className="flex items-center gap-1.5 p-1 bg-zinc-900 rounded-lg border border-zinc-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setScopeMode('current')}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  scopeMode === 'current'
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Current Grid ({pics.length})
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('selected')}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  scopeMode === 'selected'
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Selected Only ({selectedPics.length})
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('custom')}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  scopeMode === 'custom'
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Custom URLs
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={checkAgeGate}
                  onChange={(e) => setCheckAgeGate(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500 rounded cursor-pointer"
                />
                <span>Detect & Auto-Resolve Age-Gate</span>
              </label>

              <button
                type="button"
                onClick={handleStartValidation}
                disabled={isValidating}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 shadow-md shadow-fuchsia-950/40 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isValidating ? 'animate-spin' : ''}`} />
                <span>{isValidating ? 'Validating...' : 'Run Bulk Validation'}</span>
              </button>
            </div>
          </div>

          {/* Custom URLs Textarea (only if scopeMode === 'custom') */}
          {scopeMode === 'custom' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Paste URLs to validate (one per line):</span>
                <span>Supports PornPics, CDNi, direct image links</span>
              </div>
              <textarea
                value={customUrlsText}
                onChange={(e) => setCustomUrlsText(e.target.value)}
                placeholder="https://cdni.pornpics.com/1280/...&#10;https://cdni.pornpics.com/av/...&#10;https://..."
                rows={4}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs font-mono text-zinc-200 placeholder-zinc-600 outline-none focus:border-fuchsia-500 transition-colors"
              />
            </div>
          )}

          {/* Progress Bar when validating */}
          {isValidating && (
            <div className="space-y-2 p-4 bg-zinc-950 border border-fuchsia-800/40 rounded-xl animate-pulse">
              <div className="flex justify-between items-center text-xs text-fuchsia-300 font-medium">
                <span>Testing URLs in parallel (concurrency: 12)...</span>
                <span>{validationProgress}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-fuchsia-500 to-pink-500 transition-all duration-300"
                  style={{ width: `${validationProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Summary Stat Cards */}
          {summary && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Tested</span>
                <p className="text-xl font-bold font-mono text-white mt-0.5">{summary.total}</p>
                <span className="text-[10px] text-zinc-500">Total requested</span>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">Valid Images</span>
                <p className="text-xl font-bold font-mono text-emerald-300 mt-0.5">{summary.valid}</p>
                <span className="text-[10px] text-emerald-400/70">200 OK & Pure image</span>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400">Age-Gated / Placeholders</span>
                <p className="text-xl font-bold font-mono text-amber-300 mt-0.5">{summary.ageGated}</p>
                <span className="text-[10px] text-amber-400/70">"Verify Age" /av/ detected</span>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-800/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-400">Broken / Error</span>
                <p className="text-xl font-bold font-mono text-rose-300 mt-0.5">{summary.broken}</p>
                <span className="text-[10px] text-rose-400/70">404, 403, or timeout</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Avg Latency</span>
                <p className="text-xl font-bold font-mono text-white mt-0.5">{summary.avgLatencyMs}ms</p>
                <span className="text-[10px] text-zinc-500">Response speed</span>
              </div>
            </div>
          )}

          {/* Quick Action Bar when results exist */}
          {results.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-zinc-950/90 border border-zinc-800 rounded-xl">
              {/* Filter tabs */}
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setResultFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    resultFilter === 'all'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All ({results.length})
                </button>

                <button
                  type="button"
                  onClick={() => setResultFilter('valid')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    resultFilter === 'valid'
                      ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-700/60'
                      : 'text-emerald-400/80 hover:text-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Valid ({results.filter((r) => r.isValidImage).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setResultFilter('age-gated')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    resultFilter === 'age-gated'
                      ? 'bg-amber-900/60 text-amber-300 border border-amber-700/60'
                      : 'text-amber-400/80 hover:text-amber-300'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>Age-Gated ({results.filter((r) => r.isAgeGated).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setResultFilter('broken')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    resultFilter === 'broken'
                      ? 'bg-rose-900/60 text-rose-300 border border-rose-700/60'
                      : 'text-rose-400/80 hover:text-rose-300'
                  }`}
                >
                  <XCircle className="w-3 h-3" />
                  <span>Broken ({results.filter((r) => r.isBroken).length})</span>
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Purge invalid button */}
                {summary && (summary.ageGated > 0 || summary.broken > 0) && scopeMode !== 'custom' && (
                  <button
                    type="button"
                    onClick={handlePurgeInvalidFromGrid}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800 transition-colors"
                    title="Remove all age-gated and broken pictures from your current grid view"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Purge Placeholders ({summary.ageGated + summary.broken})</span>
                  </button>
                )}

                {/* Auto Replace button */}
                {results.some((r) => r.isAgeGated && r.replacementUrl) && scopeMode !== 'custom' && (
                  <button
                    type="button"
                    onClick={handleReplaceAgeGatedInGrid}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-800 transition-colors"
                    title="Swap age-gated placeholders for genuine photos scraped from galleries"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Auto-Replace with Real Photos</span>
                  </button>
                )}

                {/* Select only working */}
                {scopeMode !== 'custom' && (
                  <button
                    type="button"
                    onClick={handleSelectOnlyWorking}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors"
                    title="Set selection to only confirmed working pictures for sheets export"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Select Valid</span>
                  </button>
                )}

                {/* Copy valid */}
                <button
                  type="button"
                  onClick={handleCopyAllValid}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors"
                  title="Copy list of all working image URLs"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Clean URLs</span>
                </button>

                {/* Export CSV */}
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors"
                  title="Download full CSV report"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
          )}

          {/* Results Table */}
          {results.length > 0 ? (
            <div className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950">
              <div className="max-h-[380px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-zinc-900 text-zinc-400 text-[11px] font-mono uppercase tracking-wider border-b border-zinc-800 z-10">
                    <tr>
                      <th className="py-2.5 px-3">Preview</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Direct URL</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Size</th>
                      <th className="py-2.5 px-3">Latency</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs">
                    {filteredResults.map((item, idx) => {
                      const isCopied = copiedUrl === item.url;
                      return (
                        <tr
                          key={`${item.url}-${idx}`}
                          className="hover:bg-zinc-900/60 transition-colors"
                        >
                          {/* Miniature preview */}
                          <td className="py-2 px-3 w-12">
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 relative">
                              <img
                                src={item.url.replace('/1280/', '/460/')}
                                alt="thumb"
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            </div>
                          </td>

                          {/* Status Badge */}
                          <td className="py-2 px-3 whitespace-nowrap">
                            {item.isValidImage ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800/60 font-mono">
                                <Check className="w-3 h-3 text-emerald-400" />
                                200 OK
                              </span>
                            ) : item.isAgeGated ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800/60 font-mono">
                                <ShieldAlert className="w-3 h-3 text-amber-400" />
                                Age-Gated /av/
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800/60 font-mono">
                                <XCircle className="w-3 h-3 text-rose-400" />
                                {item.status > 0 ? `${item.status} ${item.statusText}` : 'Failed'}
                              </span>
                            )}
                          </td>

                          {/* Direct URL */}
                          <td className="py-2 px-3 max-w-[280px]">
                            <div className="flex flex-col">
                              {item.title && (
                                <span className="font-semibold text-zinc-200 truncate text-[11px]">
                                  {item.title}
                                </span>
                              )}
                              <span
                                className="font-mono text-[10px] text-zinc-400 truncate hover:text-zinc-200"
                                title={item.url}
                              >
                                {item.url}
                              </span>
                              {item.replacementUrl && (
                                <span className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  Real photo available
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Content Type */}
                          <td className="py-2 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                            {item.contentType ? item.contentType.split('/')[1]?.toUpperCase() || item.contentType : '-'}
                          </td>

                          {/* File Size */}
                          <td className="py-2 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                            {item.contentLength && item.contentLength > 0
                              ? `${Math.round(item.contentLength / 1024)} KB`
                              : '-'}
                          </td>

                          {/* Latency */}
                          <td className="py-2 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                            {item.responseTimeMs}ms
                          </td>

                          {/* Actions */}
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {item.replacementUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (item.replacementUrl) {
                                      onReplaceUrl(item.url, item.replacementUrl);
                                      showToast('Replaced placeholder with genuine photo');
                                    }
                                  }}
                                  className="p-1 rounded bg-indigo-900/60 hover:bg-indigo-800 text-indigo-300 border border-indigo-700/60 text-[10px] px-1.5"
                                  title="Replace placeholder with real photo in grid"
                                >
                                  Replace
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleCopyUrl(item.url)}
                                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-colors"
                                title="Copy picture URL"
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-colors"
                                title="Open in new tab"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : !isValidating ? (
            <div className="py-12 flex flex-col items-center justify-center text-center p-6 border border-dashed border-zinc-800 rounded-xl bg-zinc-950/40">
              <CheckCircle2 className="w-10 h-10 text-zinc-600 mb-3" />
              <h3 className="text-sm font-bold text-zinc-300">Ready to audit URLs</h3>
              <p className="text-xs text-zinc-500 max-w-md mt-1">
                Select your validation scope above and click "Run Bulk Validation". The validator checks all URLs, measures response times, flags 404 errors, and identifies any "hot content verify your age" placeholders.
              </p>
            </div>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-zinc-950/80 border-t border-zinc-800 flex items-center justify-between">
          <span className="text-xs text-zinc-500">
            {results.length > 0
              ? `${filteredResults.length} of ${results.length} URLs shown`
              : 'Bulk Validator handles up to 500 URLs per run'}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
