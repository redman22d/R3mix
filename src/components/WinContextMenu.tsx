import React, { useEffect, useRef } from 'react';
import {
  Maximize2,
  CheckSquare,
  Square,
  FolderOpen,
  FolderDown,
  SplitSquareVertical,
  Copy,
  ExternalLink,
  Search,
} from 'lucide-react';
import { PicResult, GalleryItem } from '../types';

export interface DesktopContextMenuState {
  x: number;
  y: number;
  type: 'pic' | 'gallery';
  pic?: PicResult;
  gallery?: GalleryItem;
}

interface WinContextMenuProps {
  menu: DesktopContextMenuState | null;
  isSelected: boolean;
  isInCompare?: boolean;
  onClose: () => void;
  onOpenLightbox?: (pic: PicResult) => void;
  onToggleSelect: () => void;
  onInspectGallery: (url: string, title?: string) => void;
  onDownloadSingleToPc?: (pic: PicResult) => void;
  onToggleCompare?: (pic: PicResult) => void;
  onCopyUrl: (url: string, label: string) => void;
  onSearchSimilar?: (keyword: string) => void;
}

export const WinContextMenu: React.FC<WinContextMenuProps> = ({
  menu,
  isSelected,
  isInCompare = false,
  onClose,
  onOpenLightbox,
  onToggleSelect,
  onInspectGallery,
  onDownloadSingleToPc,
  onToggleCompare,
  onCopyUrl,
  onSearchSimilar,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  // Clamp coordinates so menu stays inside viewport
  const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.min(menu.x, winW - 265);
  const top = Math.min(menu.y, winH - 310);

  const run = (fn: () => void) => {
    onClose();
    fn();
  };

  if (menu.type === 'pic' && menu.pic) {
    const pic = menu.pic;
    return (
      <div
        ref={menuRef}
        style={{ left, top }}
        className="fixed z-50 w-64 bg-zinc-900/98 border border-zinc-700 rounded-lg shadow-2xl py-1.5 text-xs text-zinc-200 backdrop-blur-xl select-none animate-in fade-in zoom-in-95 duration-100"
      >
        <div className="px-3 py-1 border-b border-zinc-800 mb-1 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold text-fuchsia-400">
            Photo #{pic.index}
          </span>
          <span className="text-[10px] text-zinc-400 truncate max-w-[140px]">
            {pic.customName || pic.title}
          </span>
        </div>

        {onOpenLightbox && (
          <button
            type="button"
            onClick={() => run(() => onOpenLightbox(pic))}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2 font-medium">
              <Maximize2 className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>Preview Fullscreen Lightbox</span>
            </span>
            <span className="font-mono text-[10px] opacity-75">Enter</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => run(onToggleSelect)}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            {isSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Square className="w-3.5 h-3.5 text-zinc-400" />
            )}
            <span>{isSelected ? 'Deselect Photo' : 'Select Photo for Export'}</span>
          </span>
          <span className="font-mono text-[10px] opacity-75">Space</span>
        </button>

        {onDownloadSingleToPc && (
          <button
            type="button"
            onClick={() => run(() => onDownloadSingleToPc(pic))}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-emerald-600 text-emerald-300 hover:text-white font-semibold transition-colors"
          >
            <span className="flex items-center gap-2">
              <FolderDown className="w-3.5 h-3.5" />
              <span>Save High-Res to PC Folder...</span>
            </span>
            <span className="font-mono text-[10px] opacity-80">Ctrl+D</span>
          </button>
        )}

        {onToggleCompare && (
          <button
            type="button"
            onClick={() => run(() => onToggleCompare(pic))}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              <SplitSquareVertical className="w-3.5 h-3.5 text-indigo-400" />
              <span>{isInCompare ? 'Remove from Compare' : 'Add to Side-by-Side Compare'}</span>
            </span>
          </button>
        )}

        {pic.galleryUrl && (
          <>
            <div className="my-1 border-t border-zinc-800" />
            <button
              type="button"
              onClick={() =>
                run(() => onInspectGallery(pic.galleryUrl, pic.sourceGalleryTitle || pic.title))
              }
              className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>Inspect Full Source Gallery</span>
              </span>
            </button>
          </>
        )}

        <div className="my-1 border-t border-zinc-800" />

        <button
          type="button"
          onClick={() => run(() => onCopyUrl(pic.pictureUrl, 'Copied high-res picture URL'))}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <Copy className="w-3.5 h-3.5 text-zinc-400" />
            <span>Copy Direct High-Res Image URL</span>
          </span>
        </button>

        {pic.galleryUrl && (
          <button
            type="button"
            onClick={() => run(() => onCopyUrl(pic.galleryUrl, 'Copied source gallery URL'))}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              <span>Copy Source Gallery URL</span>
            </span>
          </button>
        )}

        <a
          href={pic.pictureUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onClose()}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            <span>Open Original in External Browser</span>
          </span>
        </a>
      </div>
    );
  }

  if (menu.type === 'gallery' && menu.gallery) {
    const gal = menu.gallery;
    return (
      <div
        ref={menuRef}
        style={{ left, top }}
        className="fixed z-50 w-64 bg-zinc-900/98 border border-zinc-700 rounded-lg shadow-2xl py-1.5 text-xs text-zinc-200 backdrop-blur-xl select-none animate-in fade-in zoom-in-95 duration-100"
      >
        <div className="px-3 py-1 border-b border-zinc-800 mb-1 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold text-amber-400">
            {gal.sourceSiteName} Album
          </span>
          <span className="text-[10px] text-zinc-400 truncate max-w-[140px]">
            {gal.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => run(() => onInspectGallery(gal.url, gal.title))}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white font-medium transition-colors"
        >
          <span className="flex items-center gap-2">
            <FolderOpen className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>Inspect &amp; Pick Album Photos</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => run(onToggleSelect)}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            {isSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Square className="w-3.5 h-3.5 text-zinc-400" />
            )}
            <span>{isSelected ? 'Deselect Album' : 'Select Album for Bulk Load'}</span>
          </span>
        </button>

        {gal.modelName && onSearchSimilar && (
          <button
            type="button"
            onClick={() => run(() => onSearchSimilar(gal.modelName!))}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-pink-400" />
              <span>Search Model: {gal.modelName}</span>
            </span>
          </button>
        )}

        <div className="my-1 border-t border-zinc-800" />

        <button
          type="button"
          onClick={() => run(() => onCopyUrl(gal.url, 'Copied gallery URL'))}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <Copy className="w-3.5 h-3.5 text-zinc-400" />
            <span>Copy Gallery Link</span>
          </span>
        </button>

        <a
          href={gal.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onClose()}
          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-fuchsia-600 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            <span>Open Gallery in External Browser</span>
          </span>
        </a>
      </div>
    );
  }

  return null;
};
