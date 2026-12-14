import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  Sparkles,
  SlidersHorizontal,
  Layers,
  History,
  Clock,
  Globe,
  ArrowDownUp,
  Check,
  Flame,
  ExternalLink,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { SourceSite, SitePriority, AppWorkflowMode } from '../types';

interface SearchBarProps {
  currentQuery: string;
  galleriesCount?: number;
  limit?: number;
  picsPerGallery: number;
  mode: 'galleries' | 'deep';
  workflowMode?: AppWorkflowMode;
  onWorkflowModeChange?: (mode: AppWorkflowMode) => void;
  isLoading: boolean;
  selectedSites: SourceSite[];
  onSitesChange: (sites: SourceSite[]) => void;
  sitePriority: SitePriority;
  onSitePriorityChange: (priority: SitePriority) => void;
  onGalleriesCountChange?: (count: number) => void;
  onPicsPerGalleryChange?: (count: number) => void;
  customTags?: string[];
  onClearCustomTags?: () => void;
  onOpenAiSuggestions?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  compactDesktop?: boolean;
  onReset?: () => void;
  onSearch: (
    query: string,
    galleriesCount: number,
    picsPerGallery: number,
    mode: 'galleries' | 'deep',
    sites: SourceSite[],
    sitePriority: SitePriority,
    forceRefresh?: boolean
  ) => void;
}

const POPULAR_TAGS = [
  'Naked',
  'Nude',
  'Pussy',
  'Blowjob',
  'Hardcore',
  'Anal',
  'MILF',
  'Lesbian',
  'Tits',
  'Threesome',
  'Masturbation',
  'Solo',
  'Mature',
  'Latina',
  'Blonde',
  'Brunette',
  'Asian',
  'Lingerie',
  'Bikini',
];

const GALLERIES_PRESETS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
const PICS_PER_GALLERY_PRESETS = [1, 3, 5, 10, 20, 50, 100, 250, 999];

export const SearchBar: React.FC<SearchBarProps> = ({
  currentQuery,
  galleriesCount,
  limit = 100,
  picsPerGallery,
  mode,
  workflowMode = 'direct-images',
  onWorkflowModeChange,
  isLoading,
  selectedSites,
  onSitesChange,
  sitePriority,
  onSitePriorityChange,
  onGalleriesCountChange,
  onPicsPerGalleryChange,
  customTags: _customTags = [],
  onClearCustomTags: _onClearCustomTags,
  onOpenAiSuggestions: _onOpenAiSuggestions,
  searchInputRef,
  compactDesktop = false,
  onReset,
  onSearch,
}) => {
  const [inputVal, setInputVal] = useState(currentQuery);
  const [selectedGalleries, setSelectedGalleries] = useState(galleriesCount || limit || 100);
  const [galleriesDraft, setGalleriesDraft] = useState(String(galleriesCount || limit || 100));
  const [selectedPicsPerGallery, setSelectedPicsPerGallery] = useState(picsPerGallery);
  const [picsDraft, setPicsDraft] = useState(picsPerGallery === 999 ? '999' : String(picsPerGallery));
  const [selectedMode, setSelectedMode] = useState<'galleries' | 'deep'>(mode);
  const [showSettings, setShowSettings] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    setInputVal(currentQuery);
  }, [currentQuery]);

  useEffect(() => {
    if (galleriesCount && galleriesCount !== selectedGalleries) {
      setSelectedGalleries(galleriesCount);
      setGalleriesDraft(String(galleriesCount));
    }
  }, [galleriesCount]);

  useEffect(() => {
    if (picsPerGallery && picsPerGallery !== selectedPicsPerGallery) {
      setSelectedPicsPerGallery(picsPerGallery);
      setPicsDraft(String(picsPerGallery));
    }
  }, [picsPerGallery]);

  const applyGalleriesValue = (val: number) => {
    const clamped = Math.min(Math.max(Math.round(val) || 1, 1), 5000);
    setSelectedGalleries(clamped);
    setGalleriesDraft(String(clamped));
    onGalleriesCountChange?.(clamped);
    return clamped;
  };

  const handleGalleriesDraftChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9]/g, '');
    setGalleriesDraft(cleaned);
    if (cleaned.length > 0) {
      const parsed = parseInt(cleaned, 10);
      if (!isNaN(parsed) && parsed >= 1) {
        const clamped = Math.min(parsed, 5000);
        setSelectedGalleries(clamped);
        onGalleriesCountChange?.(clamped);
      }
    }
  };

  const commitGalleriesDraft = (): number => {
    const parsed = parseInt(galleriesDraft, 10);
    if (isNaN(parsed) || parsed < 1) {
      return applyGalleriesValue(selectedGalleries || 100);
    }
    return applyGalleriesValue(parsed);
  };

  const applyPicsPerGalleryValue = (val: number) => {
    const clamped = Math.min(Math.max(Math.round(val) || 1, 1), 999);
    setSelectedPicsPerGallery(clamped);
    setPicsDraft(String(clamped));
    setSelectedMode(clamped > 1 ? 'deep' : 'galleries');
    onPicsPerGalleryChange?.(clamped);
    return clamped;
  };

  const handlePicsDraftChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9]/g, '');
    setPicsDraft(cleaned);
    if (cleaned.length > 0) {
      const parsed = parseInt(cleaned, 10);
      if (!isNaN(parsed) && parsed >= 1) {
        const clamped = Math.min(parsed, 999);
        setSelectedPicsPerGallery(clamped);
        setSelectedMode(clamped > 1 ? 'deep' : 'galleries');
        onPicsPerGalleryChange?.(clamped);
      }
    }
  };

  const commitPicsDraft = (): number => {
    const parsed = parseInt(picsDraft, 10);
    if (isNaN(parsed) || parsed < 1) {
      return applyPicsPerGalleryValue(selectedPicsPerGallery || 1);
    }
    return applyPicsPerGalleryValue(parsed);
  };

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pornpics_recent_searches');
      if (saved) {
        setRecentSearches(JSON.parse(saved).slice(0, 6));
      }
    } catch {
      // ignore
    }
  }, []);

  const saveRecentSearch = (term: string) => {
    try {
      const updated = [
        term,
        ...recentSearches.filter((t) => t.toLowerCase() !== term.toLowerCase()),
      ].slice(0, 8);
      setRecentSearches(updated);
      localStorage.setItem('pornpics_recent_searches', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e?: React.FormEvent, forceRefresh: boolean = false) => {
    if (e) e.preventDefault();
    const clean = inputVal.trim();
    if (!clean) return;
    const finalGalleries = commitGalleriesDraft();
    const finalPics = commitPicsDraft();
    const finalMode = finalPics > 1 ? 'deep' : selectedMode;
    saveRecentSearch(clean);
    onSearch(
      clean,
      finalGalleries,
      finalPics,
      finalMode,
      selectedSites,
      sitePriority,
      forceRefresh
    );
  };

  const handleTagClick = (tag: string) => {
    setInputVal(tag);
    const finalGalleries = commitGalleriesDraft();
    const finalPics = commitPicsDraft();
    const finalMode = finalPics > 1 ? 'deep' : selectedMode;
    saveRecentSearch(tag);
    onSearch(tag, finalGalleries, finalPics, finalMode, selectedSites, sitePriority);
  };

  // Toggle single site on/off (keeping at least one active)
  const toggleSite = (site: SourceSite) => {
    if (selectedSites.includes(site)) {
      if (selectedSites.length > 1) {
        onSitesChange(selectedSites.filter((s) => s !== site));
      }
    } else {
      onSitesChange([...selectedSites, site]);
    }
  };

  // Set exclusively to one site
  const selectOnlySite = (site: SourceSite) => {
    onSitesChange([site]);
  };

  // Select all sites
  const selectAllSites = () => {
    onSitesChange(['pornpics', 'babesource', 'erome', 'sexhd']);
  };

  const isAllSites =
    selectedSites.includes('pornpics') &&
    selectedSites.includes('babesource') &&
    selectedSites.includes('erome') &&
    selectedSites.includes('sexhd');

  return (
    <div className={`w-full ${compactDesktop ? 'space-y-1.5' : 'max-w-4xl mx-auto space-y-3'}`}>
      {/* Workflow Mode Switcher Bar (Only shown outside compactDesktop where WinDesktopTitleBar owns mode tabs) */}
      {!compactDesktop && onWorkflowModeChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#121521]/95 border border-[#262C42] rounded-xl p-1 shadow-md">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onWorkflowModeChange('direct-images')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                workflowMode === 'direct-images'
                  ? 'bg-[#7C3AED] text-white shadow-md shadow-violet-950/60 border border-violet-500'
                  : 'bg-[#171B2B] border border-[#262C42] text-[#8C93A8] hover:text-[#E6E8F0]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Direct Photos Search</span>
            </button>

            <button
              type="button"
              onClick={() => onWorkflowModeChange('gallery-explorer')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                workflowMode === 'gallery-explorer'
                  ? 'bg-[#7C3AED] text-white shadow-md shadow-violet-950/60 border border-violet-500'
                  : 'bg-[#171B2B] border border-[#262C42] text-[#8C93A8] hover:text-[#E6E8F0]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-200" />
              <span>Search Galleries First</span>
              <span className="hidden sm:inline text-[10px] px-1.5 py-0.2 rounded bg-white/20 font-normal">
                Browse &amp; Select
              </span>
            </button>
          </div>

          <span className="text-[11px] text-[#8C93A8] px-2 font-medium hidden md:inline">
            {workflowMode === 'gallery-explorer'
              ? 'Find galleries · Select desired sets · Load selected photos'
              : 'Search & collect photos across up to 5,000 galleries'}
          </span>
        </div>
      )}

      {/* Primary Search Form with Inline Editable Number Fields (Galleries 1-5000 & Pics/Gal 1-999/All) */}
      <form
        onSubmit={handleSubmit}
        className={`relative flex flex-wrap lg:flex-nowrap items-center gap-1.5 bg-[#171B2B]/90 border border-[#262C42] ${
          compactDesktop ? 'rounded-xl p-1 shadow-md' : 'rounded-2xl shadow-xl shadow-black/50 p-1.5'
        } focus-within:border-violet-500 focus-within:ring-1 focus-within:ring-violet-500/30 transition-all`}
      >
        <div className="flex items-center flex-1 min-w-[180px]">
          <div className="pl-2 pr-1.5 text-zinc-400">
            <Search className="w-4 h-4 text-zinc-400" />
          </div>

          <input
            ref={searchInputRef}
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={`Search ${
              isAllSites
                ? 'PornPics, BabeSource, EroMe & SexHD'
                : selectedSites
                    .map((s) =>
                      s === 'babesource'
                        ? 'BabeSource'
                        : s === 'erome'
                        ? 'EroMe'
                        : s === 'sexhd'
                        ? 'SexHD'
                        : 'PornPics'
                    )
                    .join(' + ')
            } (Ctrl+F)...`}
            className={`w-full bg-transparent text-white placeholder-zinc-500 ${
              compactDesktop ? 'text-xs sm:text-sm py-1' : 'text-sm sm:text-base py-1.5'
            } outline-none px-1 font-medium`}
          />

          {inputVal && (
            <button
              type="button"
              onClick={() => setInputVal('')}
              className="p-1 text-zinc-400 hover:text-zinc-200 transition-colors mr-1"
              title="Clear search field"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Direct Inline Galleries Input (1 to 5000) */}
        <div
          className="flex items-center gap-1 bg-zinc-950 border border-zinc-700/90 rounded-lg px-2 py-0.5 shrink-0"
          title="Number of galleries to search (type 1 to 5000)"
        >
          <span className="text-[11px] font-medium text-zinc-400 whitespace-nowrap">
            Galleries:
          </span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={galleriesDraft}
            onChange={(e) => handleGalleriesDraftChange(e.target.value)}
            onBlur={commitGalleriesDraft}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Number of galleries to search (1 to 5000)"
            placeholder="100"
            className="w-14 h-6 px-1 rounded bg-zinc-900 border border-zinc-700 focus:border-fuchsia-400 text-xs font-mono font-bold text-white text-center tabular-nums focus:outline-none"
          />
        </div>

        {/* Direct Inline Pics / Gallery Input (1 to 999 or All) */}
        <div
          className="flex items-center gap-1 bg-zinc-950 border border-zinc-700/90 rounded-lg px-2 py-0.5 shrink-0"
          title="Pictures per gallery (type 1 to 999, or click All)"
        >
          <span className="text-[11px] font-medium text-zinc-400 whitespace-nowrap">
            Pics/Gal:
          </span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={picsDraft}
            onChange={(e) => handlePicsDraftChange(e.target.value)}
            onBlur={commitPicsDraft}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Pictures per gallery (1 to 999)"
            placeholder="1"
            className="w-12 h-6 px-1 rounded bg-zinc-900 border border-zinc-700 focus:border-pink-400 text-xs font-mono font-bold text-white text-center tabular-nums focus:outline-none"
          />
          <button
            type="button"
            onClick={() => applyPicsPerGalleryValue(selectedPicsPerGallery === 999 ? 1 : 999)}
            className={`px-1.5 h-6 rounded text-[11px] font-mono font-bold transition-colors ${
              selectedPicsPerGallery === 999
                ? 'bg-pink-600 text-white border border-pink-400'
                : 'bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700'
            }`}
            title="Toggle All Photos per Gallery (999)"
          >
            All
          </button>
        </div>

        {/* Presets, Tags & Priority Drawer Toggle Button */}
        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            showSettings
              ? 'bg-violet-950/80 border-violet-500 text-violet-200'
              : 'bg-[#121521] border-[#262C42] text-[#C7CCDC] hover:text-white'
          }`}
          title="Open presets (up to 5,000 galleries), popular tags & multi-site priority"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
          <span className="hidden xl:inline">Presets &amp; Tags</span>
        </button>

        {/* Force Refresh (Bypass Cache) Button */}
        <button
          type="button"
          disabled={isLoading || !inputVal.trim()}
          onClick={() => handleSubmit(undefined, true)}
          className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg bg-[#121521] hover:bg-[#1E2438] disabled:opacity-40 text-[#C7CCDC] hover:text-white border border-[#262C42] transition-colors whitespace-nowrap shrink-0"
          title="Force fresh live scrape from providers (bypasses IndexedDB & local disk cache)"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isLoading ? 'animate-spin' : ''}`} />
          <span className="hidden lg:inline">Fresh</span>
        </button>

        {/* Reset Search & Filters Button */}
        {onReset && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              setInputVal('');
              onReset();
            }}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#121521] hover:bg-[#1E2438] disabled:opacity-40 text-[#C7CCDC] hover:text-white border border-[#262C42] transition-colors whitespace-nowrap shrink-0"
            title="Reset search query, clear grid results & restore default site filters"
          >
            <RotateCcw className="w-3.5 h-3.5 text-violet-400" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}

        {/* Search Submit Button */}
        <button
          type="submit"
          disabled={isLoading || !inputVal.trim()}
          className="flex items-center gap-1.5 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs sm:text-sm px-3.5 py-1 rounded-lg border border-violet-500/60 transition-all whitespace-nowrap shrink-0"
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{workflowMode === 'gallery-explorer' ? 'Finding...' : 'Fetching...'}</span>
            </>
          ) : (
            <span>{workflowMode === 'gallery-explorer' ? 'Search Galleries' : 'Search'}</span>
          )}
        </button>
      </form>

      {/* Compact Single-Line Site Target Strip (Filters Active Grid Immediately + Applies on Next Search) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-[11px] text-[#8C93A8]">
          <Globe className="w-3 h-3 text-violet-400" />
          <span className="font-medium">Sites:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={selectAllSites}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
              isAllSites
                ? 'bg-[#7C3AED] text-white border-violet-500 shadow-sm'
                : 'bg-[#171B2B] border-[#262C42] text-[#8C93A8] hover:text-[#E6E8F0]'
            }`}
            title="Enable all 4 sites (PornPics + BabeSource + EroMe + SexHD)"
          >
            {isAllSites && <Check className="w-3 h-3 text-white" />}
            <span>All 4 Sites</span>
          </button>

          {/* PornPics.com Toggle */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => toggleSite('pornpics')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold transition-all ${
                selectedSites.includes('pornpics')
                  ? 'bg-rose-950 text-rose-300 border border-rose-700/60'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Toggle PornPics.com (filters current results immediately and applies on next search)"
            >
              {selectedSites.includes('pornpics') && <Check className="w-3 h-3 text-rose-400" />}
              <span>PornPics</span>
            </button>
            <button
              type="button"
              onClick={() => selectOnlySite('pornpics')}
              className="px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-rose-300 hover:bg-zinc-800 rounded transition-colors"
              title="Show & search ONLY PornPics.com"
            >
              Only
            </button>
          </div>

          {/* BabeSource.com Toggle */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => toggleSite('babesource')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold transition-all ${
                selectedSites.includes('babesource')
                  ? 'bg-purple-950 text-purple-300 border border-purple-700/60'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Toggle BabeSource.com (filters current results immediately and applies on next search)"
            >
              {selectedSites.includes('babesource') && <Check className="w-3 h-3 text-purple-400" />}
              <span>BabeSource</span>
            </button>
            <button
              type="button"
              onClick={() => selectOnlySite('babesource')}
              className="px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-purple-300 hover:bg-zinc-800 rounded transition-colors"
              title="Show & search ONLY BabeSource.com"
            >
              Only
            </button>
          </div>

          {/* EroMe.com Toggle */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => toggleSite('erome')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold transition-all ${
                selectedSites.includes('erome')
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Toggle EroMe.com (filters current results immediately and applies on next search)"
            >
              {selectedSites.includes('erome') && <Check className="w-3 h-3 text-emerald-400" />}
              <span>EroMe</span>
            </button>
            <button
              type="button"
              onClick={() => selectOnlySite('erome')}
              className="px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-emerald-300 hover:bg-zinc-800 rounded transition-colors"
              title="Show & search ONLY EroMe.com"
            >
              Only
            </button>
          </div>

          {/* SexHD.pics Toggle */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => toggleSite('sexhd')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold transition-all ${
                selectedSites.includes('sexhd')
                  ? 'bg-amber-950 text-amber-300 border border-amber-700/60'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Toggle SexHD.pics (filters current results immediately and applies on next search)"
            >
              {selectedSites.includes('sexhd') && <Check className="w-3 h-3 text-amber-400" />}
              <span>SexHD</span>
            </button>
            <button
              type="button"
              onClick={() => selectOnlySite('sexhd')}
              className="px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded transition-colors"
              title="Show & search ONLY SexHD.pics"
            >
              Only
            </button>
          </div>
        </div>
      </div>

      {/* Extended Settings Panel */}
      {showSettings && (
        <div className="p-4 sm:p-5 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl space-y-5 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-fuchsia-400" />
              Galleries Count (Up to 5,000) &amp; Pics Per Gallery (Up to All / 999)
            </span>
            <button
              type="button"
              onClick={() => {
                applyGalleriesValue(100);
                applyPicsPerGalleryValue(1);
                setSelectedMode('galleries');
                onSitePriorityChange('balanced');
                selectAllSites();
              }}
              className="text-zinc-400 hover:text-zinc-200 text-[11px] underline"
            >
              Reset to Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Setting 1: Number of Galleries (Up to 5000) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                  Number of Galleries to Search (1 - 5000):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-fuchsia-400 bg-fuchsia-950/80 border border-fuchsia-800/40 px-2 py-0.5 rounded text-xs tabular-nums">
                    {selectedGalleries} galleries
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={galleriesDraft}
                    onChange={(e) => handleGalleriesDraftChange(e.target.value)}
                    onBlur={commitGalleriesDraft}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-20 h-7 px-2 rounded bg-zinc-950 border border-fuchsia-500/70 text-xs text-white font-mono font-bold text-center tabular-nums focus:outline-none focus:border-fuchsia-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 pt-1">
                {GALLERIES_PRESETS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => applyGalleriesValue(num)}
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-all font-mono tabular-nums ${
                      selectedGalleries === num
                        ? 'bg-fuchsia-600 border-fuchsia-500 text-white shadow-md'
                        : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <div className="pt-1 flex items-center gap-3">
                <input
                  type="range"
                  min="1"
                  max="5000"
                  step="5"
                  value={selectedGalleries}
                  onChange={(e) => applyGalleriesValue(Number(e.target.value))}
                  className="w-full accent-fuchsia-500 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
                />
                <span className="text-[11px] text-zinc-400 font-mono w-20 text-right tabular-nums">
                  {selectedGalleries} gal
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Paginates in parallel chunks across active providers to extract up to 5,000 distinct galleries.
              </p>
            </div>

            {/* Setting 2: Number of Pics from Each Gallery (1 to 999 / All) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-pink-400" />
                  Pics from Each Gallery (1 - 999 / All):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-pink-400 bg-pink-950/80 border border-pink-800/40 px-2 py-0.5 rounded text-xs tabular-nums">
                    {selectedPicsPerGallery === 999
                      ? 'All Pics (999)'
                      : selectedPicsPerGallery === 1
                      ? '1 (Top Pic)'
                      : `${selectedPicsPerGallery} pics / gal`}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={picsDraft}
                    onChange={(e) => handlePicsDraftChange(e.target.value)}
                    onBlur={commitPicsDraft}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-20 h-7 px-2 rounded bg-zinc-950 border border-pink-500/70 text-xs text-white font-mono font-bold text-center tabular-nums focus:outline-none focus:border-pink-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 pt-1">
                {PICS_PER_GALLERY_PRESETS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => applyPicsPerGalleryValue(num)}
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-all font-mono tabular-nums ${
                      selectedPicsPerGallery === num
                        ? 'bg-pink-600 border-pink-500 text-white shadow-md'
                        : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {num === 999 ? 'All' : num === 1 ? '1 (Fast)' : `${num}`}
                  </button>
                ))}
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-xs mt-1">
                <span className="text-zinc-400">Total Yield Estimate:</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  ~{selectedGalleries * (selectedPicsPerGallery === 999 ? 20 : selectedPicsPerGallery)} pictures max
                </span>
              </div>

              <p className="text-[11px] text-zinc-500 pt-0.5">
                {selectedPicsPerGallery === 1
                  ? 'Extracts top photo from each gallery (maximum variety across up to 5,000 sets).'
                  : selectedPicsPerGallery === 999
                  ? 'Scrapes inside each matching gallery and extracts ALL photos from that set.'
                  : `Scrapes inside each matching gallery and extracts up to ${selectedPicsPerGallery} high-res pictures.`}
              </p>
            </div>

            {/* Setting 3: Sorting Priority across websites */}
            <div className="space-y-2 md:col-span-2 pt-2 border-t border-zinc-800/60">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <ArrowDownUp className="w-3.5 h-3.5 text-indigo-400" />
                  Multi-Site Sorting Priority:
                </span>
                <span className="font-mono font-bold text-indigo-300 bg-indigo-950/80 border border-indigo-800/40 px-2 py-0.5 rounded text-xs capitalize">
                  {sitePriority}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => onSitePriorityChange('balanced')}
                  className={`p-2 text-left rounded-xl border text-xs transition-all ${
                    sitePriority === 'balanced'
                      ? 'bg-indigo-950/80 border-indigo-500 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1 text-indigo-300">
                    <span>🔀 Balanced</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Equal 1:1:1 mix
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSitePriorityChange('pornpics')}
                  className={`p-2 text-left rounded-xl border text-xs transition-all ${
                    sitePriority === 'pornpics'
                      ? 'bg-rose-950/80 border-rose-500 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1 text-rose-300">
                    <span>🌶️ PornPics First</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    PornPics first
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSitePriorityChange('babesource')}
                  className={`p-2 text-left rounded-xl border text-xs transition-all ${
                    sitePriority === 'babesource'
                      ? 'bg-purple-950/80 border-purple-500 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1 text-purple-300">
                    <span>🌸 BabeSource First</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    BabeSource first
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSitePriorityChange('erome')}
                  className={`p-2 text-left rounded-xl border text-xs transition-all ${
                    sitePriority === 'erome'
                      ? 'bg-emerald-950/80 border-emerald-500 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1 text-emerald-300">
                    <span>💎 EroMe First</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    EroMe first
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSitePriorityChange('sexhd')}
                  className={`p-2 text-left rounded-xl border text-xs transition-all ${
                    sitePriority === 'sexhd'
                      ? 'bg-amber-950/80 border-amber-500 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-750 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1 text-amber-300">
                    <span>📱 SexHD.pics First</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    SexHD first
                  </p>
                </button>
              </div>

              <p className="text-[11px] text-zinc-500 pt-1">
                Controls priority order of pictures retrieved across PornPics, BabeSource, EroMe, and SexHD.pics.
              </p>
            </div>

            {/* Popular & Recent Tags (tucked inside Presets drawer to keep grid spacious) */}
            <div className="md:col-span-2 pt-2 border-t border-zinc-800/60 space-y-2">
              {recentSearches.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap text-xs text-zinc-400">
                  <span className="flex items-center gap-1 text-[11px] font-medium shrink-0">
                    <History className="w-3 h-3" />
                    <span>Recent:</span>
                  </span>
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleTagClick(term)}
                      className="text-[11px] text-zinc-300 hover:text-white hover:underline transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium text-zinc-400 mr-1">Popular:</span>
                {POPULAR_TAGS.map((tag) => {
                  const isActive = inputVal.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagClick(tag)}
                      className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                        isActive
                          ? 'bg-fuchsia-600/30 border-fuchsia-500 text-fuchsia-200 font-semibold'
                          : 'bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

