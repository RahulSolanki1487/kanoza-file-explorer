import {
  ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked,
} from '@angular/core';
import {
  FileExplorerStore, breadcrumbs, formatDate, formatSize, hasActiveFilters, installFileIcons, parentPath,
  type ExplorerState, type FileItem, type FileKind, type FileProvider, type IconRegistry, type ModifiedWithin, type SortKey,
} from '@kinora/file-explorer-core';
import { TreeNodeComponent } from './tree-node';

const MODIFIED: { value: ModifiedWithin; label: string }[] = [
  { value: 'any', label: 'Any time' }, { value: 'today', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }, { value: '1y', label: 'Last year' },
];
const SIZES: { label: string; min?: number; max?: number }[] = [
  { label: 'Any size' }, { label: 'Under 1 MB', max: 1048576 },
  { label: '1 – 10 MB', min: 1048576, max: 10485760 }, { label: 'Over 10 MB', min: 10485760 },
];

/** Read-only file explorer. Theme it with `themeClass` (CSS class that sets --kfe-* tokens) and `mode`. */
@Component({
  selector: 'kfe-file-explorer',
  imports: [TreeNodeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'd-block' },
  templateUrl: './file-explorer.component.html',
})
export class FileExplorerComponent {
  readonly provider = input.required<FileProvider>();
  readonly themeClass = input('kfe-theme-outlook');
  readonly mode = input<'light' | 'dark' | 'auto'>('light');
  readonly initialPath = input('');
  readonly rootName = input('Root');
  readonly icons = input<IconRegistry>();
  readonly height = input('600px');
  readonly selected = output<FileItem | null>();

  protected readonly modified = MODIFIED;
  protected readonly sizes = SIZES;
  protected readonly showFilters = signal(false);
  protected readonly showTree = signal(false);
  protected readonly showDetails = signal(false);

  protected readonly store = computed(() =>
    new FileExplorerStore({ provider: this.provider(), initialPath: this.initialPath(), icons: this.icons() }));
  /** Latest pushed snapshot; falls back to the store's current state until the first push (inputs are not readable in field initialisers). */
  private readonly snapshot = signal<ExplorerState | undefined>(undefined);
  protected readonly state = computed(() => this.snapshot() ?? this.store().state);
  protected readonly crumbs = computed(() => breadcrumbs(this.state().path, this.rootName()));
  protected readonly filtersActive = computed(() => hasActiveFilters(this.state().filters));
  protected readonly filterRules = computed(() => this.store().icons.filterableRules());
  protected readonly sizeIndex = computed(() => Math.max(SIZES.findIndex((s) => s.min === this.state().filters.minSize && s.max === this.state().filters.maxSize), 0));
  protected readonly detailRows = computed<[string, string][]>(() => {
    const item = this.state().selected;
    if (!item) return [];
    const rule = this.store().icons.ruleFor(item);
    const rows: [string, string | undefined][] = [
      ['Path', item.path], ['Type', item.isFolder ? 'Folder' : rule.label], ['Content type', item.contentType],
      ['Size', formatSize(item.size)], ['Modified', formatDate(item.modified)], ['Created', formatDate(item.created)],
      ...Object.entries(item.metadata ?? {}),
    ];
    return rows.filter((r): r is [string, string] => !!r[1]);
  });

  protected readonly formatSize = formatSize;
  protected readonly formatDate = formatDate;

  constructor() {
    installFileIcons();
    let unsubscribe: (() => void) | undefined;
    effect(() => {
      const store = this.store();
      untracked(() => {
        unsubscribe?.();
        this.snapshot.set(store.state);
        unsubscribe = store.subscribe((s) => this.snapshot.set(s));
        void store.init();
      });
    });
    effect(() => { const s = this.state().selected; untracked(() => this.selected.emit(s)); });
    inject(DestroyRef).onDestroy(() => { unsubscribe?.(); this.store().dispose(); });
  }

  protected iconHref(item: FileItem, size: number): string {
    return this.store().icons.iconHref(item, size);
  }
  protected sortMark(key: SortKey): string {
    const { sort } = this.state();
    return sort.key === key ? (sort.direction === 'asc' ? ' ▲' : ' ▼') : '';
  }
  protected pick(item: FileItem): void {
    void this.store().select(item);
    this.showDetails.set(true);
  }
  protected open(item: FileItem): void {
    void this.store().open(item);
    if (!item.isFolder) this.showDetails.set(true);
  }
  protected rowKey(e: KeyboardEvent, item: FileItem): void {
    if (e.key === 'Enter') this.open(item);
    else if (e.key === ' ') { e.preventDefault(); this.pick(item); }
    else if (e.key === 'Backspace') void this.store().navigate(parentPath(this.state().path));
  }
  protected up(): void { void this.store().navigate(parentPath(this.state().path)); }
  protected toggleKind(kind: FileKind): void {
    const kinds = this.state().filters.kinds;
    this.store().setFilters({ kinds: kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind] });
  }
  protected setSize(index: string): void {
    const s = SIZES[Number(index)];
    this.store().setFilters({ minSize: s.min, maxSize: s.max });
  }
  protected clearAll(): void { this.store().setQuery(''); this.store().clearFilters(); }
  protected value(e: Event): string { return (e.target as HTMLInputElement | HTMLSelectElement).value; }
}
