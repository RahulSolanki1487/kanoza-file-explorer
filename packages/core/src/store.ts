import { defaultIcons, type IconRegistry } from './icons.js';
import { EMPTY_FILTERS, matchesFilters, matchesQuery, sortItems } from './query.js';
import type {
  ExplorerState, FileFilters, FileItem, FileProvider, SortKey, ViewMode,
} from './types.js';

export interface StoreOptions {
  provider: FileProvider;
  initialPath?: string;
  icons?: IconRegistry;
  /** Injected so tests control time. */
  now?: () => Date;
  searchDebounceMs?: number;
}

type Listener = (state: ExplorerState) => void;

/**
 * Framework-agnostic view-model. React, Vue and Angular adapters only subscribe to it
 * and render `state`; all behaviour lives here. It exposes no write operations on files.
 */
export class FileExplorerStore {
  readonly icons: IconRegistry;
  private readonly provider: FileProvider;
  private readonly now: () => Date;
  private readonly debounceMs: number;
  private readonly listeners = new Set<Listener>();
  private searchResults: FileItem[] | null = null;
  private listRequest = 0;
  private searchRequest = 0;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private current: ExplorerState;

  constructor(options: StoreOptions) {
    this.provider = options.provider;
    this.icons = options.icons ?? defaultIcons;
    this.now = options.now ?? (() => new Date());
    this.debounceMs = options.searchDebounceMs ?? 250;
    this.current = {
      path: options.initialPath ?? '', items: [], visibleItems: [], loading: false, nextToken: null, error: null,
      query: '', filters: { ...EMPTY_FILTERS }, sort: { key: 'name', direction: 'asc' },
      view: 'details', selected: null, treeChildren: {}, expanded: [''],
    };
  }

  get state(): ExplorerState { return this.current; }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Load the initial folder and the root of the tree. */
  async init(): Promise<void> {
    await Promise.all([this.navigate(this.current.path), this.loadTreeNode('')]);
  }

  async navigate(path: string): Promise<void> {
    const request = ++this.listRequest;
    this.clearSearch();
    this.searchResults = null;
    this.patch({ path, loading: true, error: null, selected: null, query: '' });
    try {
      const page = await this.provider.list(path);
      if (request !== this.listRequest) return; // a newer navigation won
      this.patch({ items: page.items, nextToken: page.nextToken ?? null, loading: false });
      this.cacheTree(path, page.items);
    } catch (e) {
      if (request !== this.listRequest) return;
      this.patch({ items: [], nextToken: null, loading: false, error: message(e) });
    }
  }

  /** Fetch the next page of the open folder and append it. */
  async loadMore(): Promise<void> {
    const { nextToken, path, loading } = this.current;
    if (!nextToken || loading) return;
    const request = ++this.listRequest;
    this.patch({ loading: true });
    try {
      const page = await this.provider.list(path, nextToken);
      if (request !== this.listRequest) return;
      this.patch({ items: [...this.current.items, ...page.items], nextToken: page.nextToken ?? null, loading: false });
    } catch (e) {
      if (request !== this.listRequest) return;
      this.patch({ loading: false, error: message(e) });
    }
  }

  refresh(): Promise<void> { return this.navigate(this.current.path); }

  /** Double-click / Enter: open folders, select files. */
  open(item: FileItem): Promise<void> | void {
    return item.isFolder ? this.navigate(item.path) : this.select(item);
  }

  async select(item: FileItem | null): Promise<void> {
    this.patch({ selected: item });
    if (!item || !this.provider.getMetadata) return;
    try {
      const full = await this.provider.getMetadata(item.path);
      if (this.current.selected?.path === item.path) this.patch({ selected: { ...item, ...full } });
    } catch { /* the listing entry is already shown; metadata is best-effort */ }
  }

  setQuery(query: string): void {
    this.clearSearch();
    const serverSearch = query.trim() !== '' && this.provider.search !== undefined;
    // Drop earlier results before publishing, so subscribers see the reset (empty box or local filtering).
    if (!serverSearch) this.searchResults = null;
    this.patch({ query });
    if (serverSearch) this.searchTimer = setTimeout(() => void this.runSearch(query), this.debounceMs);
  }

  setFilters(filters: Partial<FileFilters>): void {
    this.patch({ filters: { ...this.current.filters, ...filters } });
  }

  clearFilters(): void { this.patch({ filters: { ...EMPTY_FILTERS } }); }

  setSort(key: SortKey): void {
    const { sort } = this.current;
    this.patch({ sort: { key, direction: sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc' } });
  }

  setView(view: ViewMode): void { this.patch({ view }); }

  async toggleExpand(path: string): Promise<void> {
    const open = this.current.expanded.includes(path);
    this.patch({ expanded: open ? this.current.expanded.filter((p) => p !== path) : [...this.current.expanded, path] });
    if (!open) await this.loadTreeNode(path);
  }

  async loadTreeNode(path: string): Promise<void> {
    if (this.current.treeChildren[path]) return;
    try { this.cacheTree(path, (await this.provider.list(path)).items); } catch { /* tree is best-effort */ }
  }

  dispose(): void {
    this.clearSearch();
    this.listeners.clear();
  }

  private async runSearch(query: string): Promise<void> {
    const request = ++this.searchRequest;
    this.patch({ loading: true });
    try {
      const results = await this.provider.search!(query, this.current.path);
      if (request !== this.searchRequest) return;
      this.searchResults = results;
      this.patch({ loading: false, error: null });
    } catch (e) {
      if (request !== this.searchRequest) return;
      this.searchResults = null;
      this.patch({ loading: false, error: message(e) });
    }
  }

  private clearSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchRequest++; // invalidates any in-flight search
  }

  private cacheTree(path: string, items: FileItem[]): void {
    this.patch({ treeChildren: { ...this.current.treeChildren, [path]: items.filter((i) => i.isFolder) } });
  }

  private recompute(): void {
    const { items, query, filters, sort } = this.current;
    const base = this.searchResults ?? items.filter((i) => matchesQuery(i, query));
    const now = this.now();
    const visible = base.filter((i) => matchesFilters(i, filters, this.icons, now));
    this.current = { ...this.current, visibleItems: sortItems(visible, sort.key, sort.direction, this.icons) };
  }

  private patch(change: Partial<ExplorerState>): void {
    this.current = { ...this.current, ...change };
    this.recompute();
    for (const l of this.listeners) l(this.current);
  }
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
