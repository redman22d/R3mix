import React, { useState } from 'react';
import {
  FileSpreadsheet,
  AlertCircle,
  X,
  CheckCircle2,
  TableProperties,
} from 'lucide-react';
import { PicResult } from '../types';

interface ExportConfirmModalProps {
  isOpen: boolean;
  query: string;
  selectedPics: PicResult[];
  siteAmountOfPics: number;
  maxAmount: number;
  onConfirm: (customTitle: string, existingId?: string) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export const ExportConfirmModal: React.FC<ExportConfirmModalProps> = ({
  isOpen,
  query,
  selectedPics,
  siteAmountOfPics,
  maxAmount,
  onConfirm,
  onCancel,
  isLoading,
}) => {
  const defaultTitle = `PornPics - ${query || 'Search'} (${selectedPics.length} of ${maxAmount})`;
  const [title, setTitle] = useState(defaultTitle);
  const [spreadsheetMode, setSpreadsheetMode] = useState<'new' | 'existing'>('new');
  const [existingId, setExistingId] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(title.trim() || defaultTitle, spreadsheetMode === 'existing' ? existingId.trim() : undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={!isLoading ? onCancel : undefined} />

      <div className="relative z-10 w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-800/50 text-emerald-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Confirm Google Sheets Export</h3>
              <p className="text-xs text-zinc-400">Create & populate spreadsheet in your Google Drive</p>
            </div>
          </div>

          {!isLoading && (
            <button
              onClick={onCancel}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Summary Box */}
          <div className="p-3.5 bg-zinc-950/80 border border-zinc-800/80 rounded-xl space-y-2 text-xs">
            <div className="flex justify-between items-center text-zinc-300">
              <span className="text-zinc-400">Search Query:</span>
              <span className="font-semibold text-white">"{query}"</span>
            </div>
            <div className="flex justify-between items-center text-zinc-300">
              <span className="text-zinc-400">Site Amount of Pics:</span>
              <span className="font-mono font-bold text-fuchsia-400">
                {selectedPics.length} out of {maxAmount} selected
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-300">
              <span className="text-zinc-400">Source:</span>
              <span className="text-zinc-300">https://www.pornpics.com/</span>
            </div>
            <div className="flex justify-between items-center text-zinc-300">
              <span className="text-zinc-400">Columns Included:</span>
              <span className="text-zinc-300 font-mono text-[11px]">
                Index, Image Preview (=IMAGE), Picture URL, Thumbnail, Title, Gallery URL
              </span>
            </div>
          </div>

          {/* Mode Switcher: New vs Existing */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Export Destination:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSpreadsheetMode('new')}
                className={`py-2 px-3 text-xs font-medium rounded-xl border transition-all ${
                  spreadsheetMode === 'new'
                    ? 'bg-zinc-800 border-emerald-500 text-white shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                Create New Sheet
              </button>
              <button
                type="button"
                onClick={() => setSpreadsheetMode('existing')}
                className={`py-2 px-3 text-xs font-medium rounded-xl border transition-all ${
                  spreadsheetMode === 'existing'
                    ? 'bg-zinc-800 border-emerald-500 text-white shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                Update Existing Sheet ID
              </button>
            </div>
          </div>

          {spreadsheetMode === 'new' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Spreadsheet Name:</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={defaultTitle}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Existing Spreadsheet ID or URL:</label>
              <input
                type="text"
                value={existingId}
                onChange={(e) => {
                  let val = e.target.value;
                  // If user pastes full Google Sheets URL, extract ID
                  const match = val.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
                  if (match) val = match[1];
                  setExistingId(val);
                }}
                placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
                required
              />
            </div>
          )}

          {/* Safety Notice */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400">
            <AlertCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              This operation will write {selectedPics.length} image rows into your Google Sheet with
              permission from your account. The spreadsheet will be saved directly in your Google
              Drive.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || (spreadsheetMode === 'existing' && !existingId.trim())}
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl shadow-lg shadow-emerald-700/30 transition-all active:scale-[0.98]"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Creating Spreadsheet...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm & Create Sheet</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
