import React, { useState, useEffect } from 'react';
import {
  X,
  FolderDown,
  FolderOpen,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  RefreshCw,
  Check,
  Download,
} from 'lucide-react';
import { PicResult } from '../types';

interface LocalFolderDownloadModalProps {
  isOpen: boolean;
  query: string;
  selectedPics: PicResult[];
  allPics: PicResult[];
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

interface BatchDownloadResult {
  success: boolean;
  folderPath: string;
  totalRequested: number;
  savedCount: number;
  skippedCount: number;
  failedCount: number;
  totalBytesSaved: number;
}

export const LocalFolderDownloadModal: React.FC<LocalFolderDownloadModalProps> = ({
  isOpen,
  query,
  selectedPics,
  allPics,
  onClose,
  onShowToast,
}) => {
  const [targetFolder, setTargetFolder] = useState<string>('');
  const [subfolderName, setSubfolderName] = useState<string>(query || 'collection');
  const [scope, setScope] = useState<'selected' | 'all'>('selected');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [result, setResult] = useState<BatchDownloadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isElectron =
    typeof window !== 'undefined' && Boolean((window as any).electronDesktop?.isElectron);

  useEffect(() => {
    if (isOpen) {
      setSubfolderName((query || 'collection').replace(/[<>:"/\\|?*]/g, '_'));
      setScope(selectedPics.length > 0 ? 'selected' : 'all');
      setResult(null);
      setError(null);

      fetch(`/api/local/default-path?q=${encodeURIComponent(query || 'collection')}`)
        .then((r) => r.json())
        .then((data) => {
          if (data && data.baseDir && !targetFolder) {
            setTargetFolder(data.baseDir);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, query, selectedPics.length]);

  if (!isOpen) return null;

  const itemsToSave = scope === 'selected' && selectedPics.length > 0 ? selectedPics : allPics;

  const handleBrowseNativeFolder = async () => {
    if (isElectron && (window as any).electronDesktop?.selectFolder) {
      const picked = await (window as any).electronDesktop.selectFolder();
      if (picked && !picked.canceled && picked.folderPath) {
        setTargetFolder(picked.folderPath);
      }
    }
  };

  const handleOpenSavedFolder = async (folderPath: string) => {
    if (isElectron && (window as any).electronDesktop?.openFolder) {
      await (window as any).electronDesktop.openFolder(folderPath);
    } else {
      navigator.clipboard.writeText(folderPath);
      onShowToast?.(`Copied folder path: ${folderPath}`);
    }
  };

  const handleStartBatchDownload = async () => {
    if (itemsToSave.length === 0) return;
    setIsDownloading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/local/download-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsToSave.map((p) => ({
            index: p.index,
            pictureUrl: p.pictureUrl,
            thumbnailUrl: p.thumbnailUrl,
            title: p.title,
            customName: p.customName,
          })),
          targetFolder,
          subfolderName,
          overwriteExisting,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Batch download failed');
      }

      setResult(data);
      const savedMb = (data.totalBytesSaved / (1024 * 1024)).toFixed(2);
      onShowToast?.(
        `Saved ${data.savedCount} high-res photos (${savedMb} MB) to ${data.folderPath}`
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to save images to local folder');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-xl bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-950 border border-emerald-700/60 text-emerald-400">
              <FolderDown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Local PC Folder High-Res Batch Image Downloader
              </h3>
              <p className="text-[11px] text-zinc-400">
                Downloads original 1280p+ high-resolution photos directly to your local disk using 64 Keep-Alive sockets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Scope Selector */}
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-200 block">
              1. Choose Photos to Save to Disk
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScope('selected')}
                className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between ${
                  scope === 'selected'
                    ? 'bg-emerald-950/40 border-emerald-500 text-white font-semibold'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div>
                  <p className="text-xs font-bold">Selected Photos Only</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {selectedPics.length} photos checked
                  </p>
                </div>
                {scope === 'selected' && <Check className="w-4 h-4 text-emerald-400" />}
              </button>

              <button
                type="button"
                onClick={() => setScope('all')}
                className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between ${
                  scope === 'all'
                    ? 'bg-emerald-950/40 border-emerald-500 text-white font-semibold'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div>
                  <p className="text-xs font-bold">All Loaded Workspace Photos</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {allPics.length} total photos in workspace
                  </p>
                </div>
                {scope === 'all' && <Check className="w-4 h-4 text-emerald-400" />}
              </button>
            </div>
          </div>

          {/* Destination Folder Path */}
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-200 flex items-center justify-between">
              <span>2. Destination Base Directory on PC</span>
              <span className="text-[10px] font-mono text-emerald-400">
                {isElectron ? 'Native Windows Picker Active' : 'Local Server Disk Path'}
              </span>
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <HardDrive className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={targetFolder}
                  onChange={(e) => setTargetFolder(e.target.value)}
                  placeholder="C:\Users\You\Pictures\R4_Desktop_Exports"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-emerald-500 text-zinc-200 font-mono text-xs outline-none"
                />
              </div>
              {isElectron && (
                <button
                  type="button"
                  onClick={handleBrowseNativeFolder}
                  className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>Browse...</span>
                </button>
              )}
            </div>
          </div>

          {/* Subfolder & Overwrite Option */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-zinc-300 block">
                Collection Subfolder Name
              </label>
              <input
                type="text"
                value={subfolderName}
                onChange={(e) => setSubfolderName(e.target.value)}
                placeholder="e.g. blonde_glamour"
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-emerald-500 text-zinc-200 font-mono text-xs outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-zinc-300 block">
                Duplicate File Handling
              </label>
              <button
                type="button"
                onClick={() => setOverwriteExisting(!overwriteExisting)}
                className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between transition-colors ${
                  overwriteExisting
                    ? 'bg-amber-950/40 border-amber-600/60 text-amber-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                }`}
              >
                <span>{overwriteExisting ? 'Overwrite Existing Files' : 'Skip Existing Files'}</span>
                <span className="font-mono text-[10px] font-bold">
                  {overwriteExisting ? 'OVERWRITE' : 'FAST SKIP'}
                </span>
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3 rounded-lg bg-red-950/50 border border-red-800 text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Result Summary */}
          {result && (
            <div className="p-3.5 rounded-lg bg-emerald-950/40 border border-emerald-700/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    Batch Download Complete — {(result.totalBytesSaved / (1024 * 1024)).toFixed(2)} MB Saved
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenSavedFolder(result.folderPath)}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1"
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>{isElectron ? 'Open in Explorer' : 'Copy Path'}</span>
                </button>
              </div>
              <p className="text-[11px] text-zinc-300 font-mono truncate">
                Saved to: {result.folderPath}
              </p>
              <div className="flex items-center gap-4 text-[11px] font-mono">
                <span className="text-emerald-400">{result.savedCount} saved</span>
                <span className="text-amber-300">{result.skippedCount} skipped</span>
                {result.failedCount > 0 && (
                  <span className="text-rose-400">{result.failedCount} failed</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-800 bg-zinc-950 flex items-center justify-between">
          <span className="text-[11px] text-zinc-400 font-mono">
            Uses custom Batch Renamer titles if configured
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleStartBatchDownload}
              disabled={isDownloading || itemsToSave.length === 0}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-950/60 transition-all"
            >
              {isDownloading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Downloading {itemsToSave.length} Photos...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Save {itemsToSave.length} High-Res Photos Now</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
