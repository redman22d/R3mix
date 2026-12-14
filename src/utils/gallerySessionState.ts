export type GalleryFolderGroupMode = 'provider' | 'category' | 'none';

export interface GalleryExpandedPanelsState {
  toolbarFilters: boolean;
  categoryDirectory: boolean;
  bulkSelectionBar: boolean;
}

export interface GalleryExplorerSessionSnapshot {
  queryKey: string;
  /** Map of folderId -> true when collapsed, false/omitted when expanded */
  collapsedFolderIds: Record<string, boolean>;
  /** Expanded/collapsed state of top-level explorer panels & category drawers */
  expandedPanels: GalleryExpandedPanelsState;
  /** Active folder grouping mode ('provider' | 'category' | 'none') */
  folderGroupMode: GalleryFolderGroupMode;
  /** Active in-session text filter */
  filterText: string;
  /** Active in-session sort option */
  sortBy: string;
  /** Active page number for this search session */
  currentPage: number;
  /** Timestamp of last update */
  updatedAt: number;
}

const STORAGE_KEY = 'pornpics_gallery_explorer_sessions_v1';
const MAX_SAVED_SESSIONS = 35;

// Fast in-memory session cache so unmount/remount within the same tab is zero-latency
const memorySessionStore = new Map<string, GalleryExplorerSessionSnapshot>();
let isHydratedFromStorage = false;

export function normalizeGalleryQueryKey(query: string): string {
  const trimmed = (query || '').trim().toLowerCase();
  return trimmed || '__default_session__';
}

export function createDefaultGallerySessionSnapshot(
  query: string
): GalleryExplorerSessionSnapshot {
  return {
    queryKey: normalizeGalleryQueryKey(query),
    collapsedFolderIds: {},
    expandedPanels: {
      toolbarFilters: true,
      categoryDirectory: true,
      bulkSelectionBar: true,
    },
    folderGroupMode: 'provider',
    filterText: '',
    sortBy: 'priority',
    currentPage: 1,
    updatedAt: Date.now(),
  };
}

function hydrateSessionStoreFromStorage(): void {
  if (isHydratedFromStorage) return;
  isHydratedFromStorage = true;

  try {
    const raw =
      sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, GalleryExplorerSessionSnapshot>;
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([k, val]) => {
        if (val && typeof val === 'object' && val.queryKey) {
          memorySessionStore.set(k, {
            ...createDefaultGallerySessionSnapshot(k),
            ...val,
            collapsedFolderIds:
              val.collapsedFolderIds && typeof val.collapsedFolderIds === 'object'
                ? val.collapsedFolderIds
                : {},
            expandedPanels: {
              ...createDefaultGallerySessionSnapshot(k).expandedPanels,
              ...(val.expandedPanels || {}),
            },
          });
        }
      });
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistSessionStoreToStorage(): void {
  try {
    // Enforce max sessions limit (evict oldest by updatedAt)
    if (memorySessionStore.size > MAX_SAVED_SESSIONS) {
      const entries = Array.from(memorySessionStore.entries()).sort(
        (a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)
      );
      memorySessionStore.clear();
      entries.slice(0, MAX_SAVED_SESSIONS).forEach(([k, v]) => {
        memorySessionStore.set(k, v);
      });
    }

    const serializedObj: Record<string, GalleryExplorerSessionSnapshot> = {};
    memorySessionStore.forEach((v, k) => {
      serializedObj[k] = v;
    });
    const json = JSON.stringify(serializedObj);
    sessionStorage.setItem(STORAGE_KEY, json);
    localStorage.setItem(STORAGE_KEY, json);
  } catch {
    // Ignore quota or storage errors
  }
}

/**
 * Retrieves the saved Gallery Explorer session snapshot for a given search query,
 * or returns a fresh default snapshot if none exists yet.
 */
export function getGallerySessionSnapshot(
  query: string
): GalleryExplorerSessionSnapshot {
  hydrateSessionStoreFromStorage();
  const key = normalizeGalleryQueryKey(query);
  const existing = memorySessionStore.get(key);
  if (existing) {
    return {
      ...existing,
      collapsedFolderIds: { ...existing.collapsedFolderIds },
      expandedPanels: { ...existing.expandedPanels },
    };
  }
  return createDefaultGallerySessionSnapshot(query);
}

/**
 * Saves or updates the Gallery Explorer session snapshot for a given search query.
 */
export function saveGallerySessionSnapshot(
  query: string,
  partial: Partial<Omit<GalleryExplorerSessionSnapshot, 'queryKey' | 'updatedAt'>>
): GalleryExplorerSessionSnapshot {
  hydrateSessionStoreFromStorage();
  const key = normalizeGalleryQueryKey(query);
  const current =
    memorySessionStore.get(key) || createDefaultGallerySessionSnapshot(query);

  const next: GalleryExplorerSessionSnapshot = {
    ...current,
    ...partial,
    queryKey: key,
    collapsedFolderIds:
      partial.collapsedFolderIds !== undefined
        ? { ...partial.collapsedFolderIds }
        : { ...current.collapsedFolderIds },
    expandedPanels:
      partial.expandedPanels !== undefined
        ? { ...current.expandedPanels, ...partial.expandedPanels }
        : { ...current.expandedPanels },
    updatedAt: Date.now(),
  };

  memorySessionStore.set(key, next);
  persistSessionStoreToStorage();
  return next;
}

/**
 * Clears the saved session snapshot for a specific query or all queries on reset.
 */
export function clearGallerySessionSnapshot(query?: string): void {
  hydrateSessionStoreFromStorage();
  if (query !== undefined) {
    const key = normalizeGalleryQueryKey(query);
    memorySessionStore.delete(key);
  } else {
    memorySessionStore.clear();
  }
  persistSessionStoreToStorage();
}
