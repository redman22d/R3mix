import React, { useState, useMemo } from 'react';
import { X, Link2, PlusCircle, CheckCircle2, Download, Layers, FileImage } from 'lucide-react';
import { PicResult } from '../types';

interface ImportCdnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (pics: PicResult[], mode: 'append' | 'replace') => void;
  showToast: (msg: string) => void;
}

function extractImageType(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
}

function normalizeCdnUrl(url: string): {
  highRes: string;
  thumb: string;
  sourceSite: 'pornpics' | 'babesource' | 'sexhd' | 'imported';
  sourceSiteName: string;
} {
  let clean = url.trim().replace(/^["'`(\[]+|["'`)\]]+$/g, '');
  if (clean.startsWith('//')) clean = 'https:' + clean;

  if (clean.includes('media.babesource.com') || clean.includes('babesource.com')) {
    const highRes = clean.replace(/\/thumbs(\/\d+x\d+)?\//, '/');
    return {
      highRes,
      thumb: clean,
      sourceSite: 'babesource',
      sourceSiteName: 'BabeSource',
    };
  }

  if (clean.includes('sexhd.pics')) {
    const match = clean.match(/https:\/\/(www\.)?sexhd\.pics[^\s"']*/);
    const resolved = match ? match[0] : clean;
    return {
      highRes: resolved,
      thumb: resolved,
      sourceSite: 'sexhd',
      sourceSiteName: 'SexHD.pics',
    };
  }

  if (clean.includes('cdni.pornpics.com')) {
    let highRes = clean;
    if (highRes.includes('/460/')) {
      highRes = highRes.replace('/460/', '/1280/');
    } else if (highRes.includes('/300/')) {
      highRes = highRes.replace('/300/', '/1280/');
    }
    const thumb = highRes.includes('/1280/') ? highRes.replace('/1280/', '/460/') : clean;
    return {
      highRes,
      thumb,
      sourceSite: 'pornpics',
      sourceSiteName: 'PornPics',
    };
  }

  return {
    highRes: clean,
    thumb: clean,
    sourceSite: 'imported',
    sourceSiteName: 'Direct CDN',
  };
}

export const ImportCdnModal: React.FC<ImportCdnModalProps> = ({
  isOpen,
  onClose,
  onImport,
  showToast,
}) => {
  const [text, setText] = useState('');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');

  const detectedUrls = useMemo(() => {
    if (!text.trim()) return [];
    return text
      .split(/[\r\n, \t]+/)
      .map((l) => l.trim().replace(/^["'`(\[]+|["'`)\]]+$/g, ''))
      .filter((l) => l.startsWith('http://') || l.startsWith('https://'));
  }, [text]);

  if (!isOpen) return null;

  const handleImport = () => {
    if (detectedUrls.length === 0) {
      showToast('Please paste at least one valid HTTP/HTTPS image URL');
      return;
    }

    const validPics: PicResult[] = detectedUrls.map((rawUrl, idx) => {
      const { highRes, thumb, sourceSite, sourceSiteName } = normalizeCdnUrl(rawUrl);

      // Extract filename / title
      const filename =
        rawUrl.split('/').pop()?.split('?')[0]?.replace(/[-_]+/g, ' ') ||
        `Direct ${sourceSiteName} Photo #${idx + 1}`;

      return {
        index: idx + 1,
        pictureUrl: highRes,
        thumbnailUrl: thumb,
        title: filename,
        galleryUrl: '',
        ratio: '0.67',
        orientation: 'portrait',
        imageType: extractImageType(highRes),
        sourceSite,
        sourceSiteName,
      };
    });

    onImport(validPics, importMode);
    showToast(`Successfully imported ${validPics.length} direct CDN photo(s)`);
    setText('');
    onClose();
  };

  const handlePasteSample = () => {
    setText(
      'https://cdni.pornpics.com/1280/1/173/46358877/46358877_009_12ea.jpg\nhttps://cdni.pornpics.com/1280/1/173/46358877/46358877_002_838c.jpg\nhttps://cdni.pornpics.com/460/1/173/46358877/46358877_005_7b19.jpg'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl p-6 space-y-4 z-10">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-fuchsia-950/80 border border-fuchsia-700/60 text-fuchsia-400">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Import Direct CDN Image Links</h3>
              <p className="text-xs text-zinc-400">
                Load masked, unlisted, or external PornPics CDN photos directly into your grid
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Textarea */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <label className="font-semibold flex items-center gap-1.5">
              <span>Paste CDN Image URLs:</span>
              {detectedUrls.length > 0 && (
                <span className="text-[11px] font-mono text-fuchsia-400 bg-fuchsia-950/80 px-1.5 py-0.2 rounded border border-fuchsia-800/40">
                  {detectedUrls.length} detected
                </span>
              )}
            </label>
            <button
              type="button"
              onClick={handlePasteSample}
              className="text-fuchsia-400 hover:text-fuchsia-300 font-medium underline"
            >
              Paste Example Links
            </button>
          </div>
          <textarea
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="https://cdni.pornpics.com/1280/1/173/46358877/46358877_009_12ea.jpg&#10;https://cdni.pornpics.com/1280/1/173/46358877/46358877_002_838c.jpg"
            className="w-full p-3 rounded-xl bg-black border border-zinc-700 text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-fuchsia-500 focus:ring-1 focus:ring-fuchsia-500"
          />
          <p className="text-[11px] text-zinc-500">
            Supports both 1280px high-res and 460px/300px thumbnail URLs (automatically upgraded to 1280px high-res). Separated by lines, commas, or spaces.
          </p>
        </div>

        {/* Import Mode Options */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-4 text-xs">
            <span className="text-zinc-400 font-medium">Import Action:</span>
            <label className="flex items-center gap-1.5 cursor-pointer text-zinc-200">
              <input
                type="radio"
                name="importMode"
                value="append"
                checked={importMode === 'append'}
                onChange={() => setImportMode('append')}
                className="accent-fuchsia-600 focus:ring-fuchsia-500 cursor-pointer"
              />
              <span>Add to current grid</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-zinc-200">
              <input
                type="radio"
                name="importMode"
                value="replace"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="accent-fuchsia-600 focus:ring-fuchsia-500 cursor-pointer"
              />
              <span>Replace current grid</span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={detectedUrls.length === 0}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-fuchsia-900/30 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Import {detectedUrls.length > 0 ? `${detectedUrls.length} Photos` : 'Photos'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
