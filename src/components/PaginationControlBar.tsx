import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowDown,
  CheckSquare,
  Square,
  Check,
} from 'lucide-react';
import { PageSizeOption, PAGE_SIZE_OPTIONS } from '../types';

interface PaginationControlBarProps {
  position: 'top' | 'bottom';
  currentPage: number;
  totalPages: number;
  pageSize: PageSizeOption;
  totalItems: number;
  startIndex: number; // 1-based start index
  endIndex: number; // 1-based inclusive end index
  itemLabel?: string; // e.g. 'photos' or 'galleries'
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
  // Optional current-page bulk selection
  pageSelectedCount?: number;
  pageItemCount?: number;
  onToggleSelectPage?: () => void;
  // Optional Site Load More controls
  hasMoreFromSites?: boolean;
  isLoadingMore?: boolean;
  loadMoreBatchSize?: number;
  infiniteScroll?: boolean;
  onToggleInfiniteScroll?: () => void;
  onChangeLoadMoreBatchSize?: (size: number) => void;
  onLoadMoreFromSites?: () => void;
}

/**
 * Generates a compact list of page numbers and ellipsis markers ('...')
 * so even 20+ pages fit cleanly on a single line.
 */
function getPageNumbersWindow(currentPage: number, totalPages: number): (number | 'ellipsis-left' | 'ellipsis-right')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];

  const leftSibling = Math.max(2, currentPage - 1);
  const rightSibling = Math.min(totalPages - 1, currentPage + 1);

  if (leftSibling > 2) {
    pages.push('ellipsis-left');
  }

  const start = currentPage <= 3 ? 2 : currentPage >= totalPages - 2 ? totalPages - 4 : leftSibling;
  const end = currentPage <= 3 ? 5 : currentPage >= totalPages - 2 ? totalPages - 1 : rightSibling;

  for (let p = Math.max(2, start); p <= Math.min(totalPages - 1, end); p++) {
    if (!pages.includes(p)) {
      pages.push(p);
    }
  }

  if (end < totalPages - 1) {
    pages.push('ellipsis-right');
  }

  if (!pages.includes(totalPages)) {
    pages.push(totalPages);
  }

  return pages;
}

export const PaginationControlBar: React.FC<PaginationControlBarProps> = React.memo(
  ({
    position,
    currentPage,
    totalPages,
    pageSize,
    totalItems,
    startIndex,
    endIndex,
    itemLabel = 'photos',
    onPageChange,
    onPageSizeChange,
    pageSelectedCount = 0,
    pageItemCount = 0,
    onToggleSelectPage,
    hasMoreFromSites = false,
    isLoadingMore = false,
    loadMoreBatchSize = 100,
    infiniteScroll = false,
    onToggleInfiniteScroll,
    onChangeLoadMoreBatchSize,
    onLoadMoreFromSites,
  }) => {
    const [jumpInput, setJumpInput] = useState(String(currentPage));
    const [batchDraft, setBatchDraft] = useState(String(loadMoreBatchSize));

    useEffect(() => {
      setJumpInput(String(currentPage));
    }, [currentPage]);

    useEffect(() => {
      setBatchDraft(String(loadMoreBatchSize));
    }, [loadMoreBatchSize]);

    if (totalItems === 0) return null;

    const pageWindow = getPageNumbersWindow(currentPage, totalPages);
    const isAllPageSelected = pageItemCount > 0 && pageSelectedCount >= pageItemCount;

    const handleJumpSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseInt(jumpInput.trim(), 10);
      if (!isNaN(parsed)) {
        const target = Math.min(Math.max(1, parsed), totalPages);
        onPageChange(target);
        setJumpInput(String(target));
      } else {
        setJumpInput(String(currentPage));
      }
    };

    const commitBatchSize = (raw: string) => {
      if (!onChangeLoadMoreBatchSize) return;
      const parsed = parseInt(raw.trim(), 10);
      if (isNaN(parsed) || parsed < 1) {
        setBatchDraft(String(loadMoreBatchSize));
        return;
      }
      const clamped = Math.min(5000, Math.max(1, parsed));
      onChangeLoadMoreBatchSize(clamped);
      setBatchDraft(String(clamped));
    };

    return (
      <div
        className={`w-full bg-zinc-900/95 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex flex-col gap-2.5 ${
          position === 'top' ? 'mb-3' : 'mt-5'
        }`}
      >
        {/* Main Row: Left Range Info & Page Size | Center Numbered Pages | Right Page Select & Site Load More */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Zone: Range Summary + Per-Page Capacity (100 / 500 / 1000) */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 text-zinc-400 whitespace-nowrap">
              <span>Showing</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {startIndex}–{endIndex}
              </span>
              <span>of</span>
              <span className="font-mono font-semibold text-fuchsia-300 tabular-nums">
                {totalItems}
              </span>
              <span>{itemLabel}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-mono text-zinc-300 tabular-nums">
                Page {currentPage} of {totalPages}
              </span>
            </div>

            {/* Page Size Switcher: 100 - 500 - 1000 */}
            <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
              <span className="text-[11px] text-zinc-400 px-2 font-medium whitespace-nowrap">
                Per page:
              </span>
              {PAGE_SIZE_OPTIONS.map((sizeOpt) => {
                const active = pageSize === sizeOpt;
                return (
                  <button
                    key={sizeOpt}
                    type="button"
                    onClick={() => onPageSizeChange(sizeOpt)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-fuchsia-600 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80'
                    }`}
                    title={`Show ${sizeOpt} ${itemLabel} per page`}
                  >
                    {sizeOpt}
                  </button>
                );
              })}
            </div>

            {/* Select Current Page Button */}
            {onToggleSelectPage && pageItemCount > 0 && (
              <button
                type="button"
                onClick={onToggleSelectPage}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isAllPageSelected
                    ? 'bg-fuchsia-950/70 border-fuchsia-500/70 text-fuchsia-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
                }`}
                title={
                  isAllPageSelected
                    ? `Deselect all ${pageItemCount} ${itemLabel} on page ${currentPage}`
                    : `Select all ${pageItemCount} ${itemLabel} on page ${currentPage}`
                }
              >
                {isAllPageSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-fuchsia-400" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span className="font-mono tabular-nums">
                  {isAllPageSelected
                    ? `Page Selected (${pageItemCount})`
                    : `Select Page (${pageItemCount})`}
                </span>
              </button>
            )}
          </div>

          {/* Center Zone: Numbered Page Navigation */}
          <div className="flex flex-wrap items-center gap-1">
            {/* First Page */}
            <button
              type="button"
              onClick={() => onPageChange(1)}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title="First Page (Page 1)"
              aria-label="First Page"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            {/* Previous Page */}
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              title="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Prev</span>
            </button>

            {/* Numbered Page Buttons */}
            <div className="flex items-center gap-1">
              {pageWindow.map((item) => {
                if (item === 'ellipsis-left' || item === 'ellipsis-right') {
                  return (
                    <span
                      key={item}
                      className="px-1.5 text-xs font-mono text-zinc-500 select-none"
                    >
                      …
                    </span>
                  );
                }

                const isCurrent = item === currentPage;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onPageChange(item)}
                    className={`min-w-[30px] h-7 px-2 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
                    }`}
                    aria-current={isCurrent ? 'page' : undefined}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            {/* Next Page */}
            <button
              type="button"
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              title="Next Page"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            {/* Last Page */}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              disabled={currentPage >= totalPages}
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title={`Last Page (Page ${totalPages})`}
              aria-label="Last Page"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>

            {/* Direct Page Jump Input when multiple pages exist */}
            {totalPages > 1 && (
              <form onSubmit={handleJumpSubmit} className="flex items-center gap-1 ml-1">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value.replace(/[^0-9]/g, ''))}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-16 h-7 px-2 rounded-lg bg-zinc-950 border border-zinc-700 text-center font-mono text-xs font-bold text-white tabular-nums focus:outline-none focus:border-fuchsia-500"
                  title={`Jump to page (1–${totalPages})`}
                  aria-label="Jump to page number"
                />
                <button
                  type="submit"
                  className="h-7 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0"
                >
                  Go
                </button>
              </form>
            )}
          </div>

          {/* Right Zone: Load More from Sites Controls */}
          {onLoadMoreFromSites && (
            <div className="flex flex-wrap items-center gap-2">
              {hasMoreFromSites ? (
                <>
                  {/* Batch fetch size selector (+50 / +100 / +250 / +500 / custom) */}
                  {onChangeLoadMoreBatchSize && (
                    <div className="hidden sm:flex items-center gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-xs">
                      <span className="text-[11px] text-zinc-400 px-1.5 font-medium whitespace-nowrap">
                        Fetch:
                      </span>
                      {[50, 100, 250, 500].map((bSize) => (
                        <button
                          key={bSize}
                          type="button"
                          onClick={() => {
                            onChangeLoadMoreBatchSize(bSize);
                            setBatchDraft(String(bSize));
                          }}
                          className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                            loadMoreBatchSize === bSize
                              ? 'bg-zinc-800 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                          title={`Fetch +${bSize} more ${itemLabel} per click`}
                        >
                          +{bSize}
                        </button>
                      ))}
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={batchDraft}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9]/g, '');
                          setBatchDraft(raw);
                          const num = parseInt(raw, 10);
                          if (!isNaN(num) && num >= 1 && num <= 5000) {
                            onChangeLoadMoreBatchSize(num);
                          }
                        }}
                        onBlur={() => commitBatchSize(batchDraft)}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-16 h-6 px-1.5 ml-0.5 rounded bg-zinc-900 border border-zinc-700 text-center font-mono text-[11px] font-bold text-white tabular-nums focus:outline-none focus:border-fuchsia-500"
                        title="Type custom batch fetch size (1–5000)"
                      />
                    </div>
                  )}

                  {/* Scroll-to-Load toggle on bottom bar */}
                  {position === 'bottom' && onToggleInfiniteScroll && (
                    <button
                      type="button"
                      onClick={onToggleInfiniteScroll}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        infiniteScroll
                          ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                      title="Automatically fetch more from sites when scrolling to the bottom of the last page"
                    >
                      Auto-Fetch: {infiniteScroll ? 'ON' : 'OFF'}
                    </button>
                  )}

                  {/* Primary Load More from Sites Button */}
                  <button
                    type="button"
                    onClick={onLoadMoreFromSites}
                    disabled={isLoadingMore}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                    title={`Fetch +${loadMoreBatchSize} more ${itemLabel} from active sites`}
                  >
                    {isLoadingMore ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Loading...</span>
                      </>
                    ) : (
                      <>
                        <span className="font-mono tabular-nums">
                          Load More (+{loadMoreBatchSize})
                        </span>
                        <ArrowDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium whitespace-nowrap">
                  <Check className="w-3.5 h-3.5" />
                  <span>All site results loaded</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
