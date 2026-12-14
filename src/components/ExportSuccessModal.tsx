import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Copy, Check, X, FileSpreadsheet } from 'lucide-react';

interface ExportSuccessModalProps {
  isOpen: boolean;
  spreadsheetUrl: string;
  sheetTitle: string;
  rowCount: number;
  onClose: () => void;
}

export const ExportSuccessModal: React.FC<ExportSuccessModalProps> = ({
  isOpen,
  spreadsheetUrl,
  sheetTitle,
  rowCount,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(spreadsheetUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Icon */}
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-950/80 border border-emerald-600/50 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950/50">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        {/* Title */}
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white">Exported to Google Sheets!</h3>
          <p className="text-xs text-zinc-400">
            Successfully created spreadsheet with{' '}
            <span className="font-semibold text-emerald-400">{rowCount} picture URLs</span> and visual
            preview formulas.
          </p>
        </div>

        {/* Spreadsheet Card */}
        <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-left space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span className="truncate">{sheetTitle}</span>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              readOnly
              value={spreadsheetUrl}
              className="w-full bg-zinc-900 border border-zinc-700/80 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-zinc-300 outline-none select-all truncate"
            />
            <button
              onClick={handleCopy}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-850 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-medium flex items-center gap-1 transition-colors flex-shrink-0"
              title="Copy link"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl transition-colors"
          >
            Done
          </button>

          <a
            href={spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-700/25 transition-all"
          >
            <span>Open in Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
