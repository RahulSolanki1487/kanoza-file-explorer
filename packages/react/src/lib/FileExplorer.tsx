import { useEffect, useMemo, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import {
  FileExplorerStore, breadcrumbs, formatDate, formatSize, hasActiveFilters, installFileIcons, parentPath,
  type FileItem, type FileProvider, type IconRegistry, type ModifiedWithin, type SortKey,
} from '@kinora/file-explorer-core';

export interface FileExplorerProps {
  provider: FileProvider;
  /** CSS class that supplies the --kfe-* tokens. Default: the built-in Outlook theme. */
  themeClass?: string;
  /** light, dark, or auto (follows the operating system). */
  mode?: 'light' | 'dark' | 'auto';
  initialPath?: string;
  rootName?: string;
  icons?: IconRegistry;
  /** CSS height of the explorer, e.g. "600px". */
  height?: string;
  onSelect?: (item: FileItem | null) => void;
}

const MODIFIED: { value: ModifiedWithin; label: string }[] = [
  { value: 'any', label: 'Any time' }, { value: 'today', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }, { value: '1y', label: 'Last year' },
];
const SIZES: { label: string; min?: number; max?: number }[] = [
  { label: 'Any size' }, { label: 'Under 1 MB', max: 1048576 },
  { label: '1 – 10 MB', min: 1048576, max: 10485760 }, { label: 'Over 10 MB', min: 10485760 },
];

export function FileExplorer({
  provider, themeClass = 'kfe-theme-outlook', mode = 'light', initialPath = '', rootName = 'Root',
  icons, height = '600px', onSelect,
}: FileExplorerProps) {
  const store = useMemo(() => new FileExplorerStore({ provider, initialPath, icons }), [provider, initialPath, icons]);
  const state = useSyncExternalStore((cb) => store.subscribe(cb), () => store.state);
  const [showFilters, setShowFilters] = useState(false);
  const [showTree, setShowTree] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => { installFileIcons(); void store.init(); return () => store.dispose(); }, [store]);
  useEffect(() => { onSelect?.(state.selected); }, [state.selected, onSelect]);

  const crumbs = breadcrumbs(state.path, rootName);
  const sizeIndex = SIZES.findIndex((s) => s.min === state.filters.minSize && s.max === state.filters.maxSize);
  const pick = (item: FileItem) => { void store.select(item); setShowDetails(true); };
  const open = (item: FileItem) => { void store.open(item); if (!item.isFolder) setShowDetails(true); };
  const rowKeys = (item: FileItem) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') open(item);
    else if (e.key === ' ') { e.preventDefault(); pick(item); }
    else if (e.key === 'Backspace') void store.navigate(parentPath(state.path));
  };
  const sortMark = (key: SortKey) => state.sort.key === key ? (state.sort.direction === 'asc' ? ' ▲' : ' ▼') : '';
  const icon = (item: FileItem, size: number) => <FileIcon store={store} item={item} size={size} />;

  return (
    <div className={`kfe ${themeClass}`} data-kfe-mode={mode} style={{ height }} role="application" aria-label="File explorer">
      <div className="kfe-toolbar">
        <button className="btn btn-sm btn-outline-secondary" aria-label="Up one level" disabled={state.path === ''} onClick={() => void store.navigate(parentPath(state.path))}><i className="bi bi-arrow-up" /></button>
        <button className="btn btn-sm btn-outline-secondary" aria-label="Refresh" onClick={() => void store.refresh()}><i className="bi bi-arrow-clockwise" /></button>
        <button className="btn btn-sm btn-outline-secondary kfe-panel-toggle" aria-label="Folders" aria-pressed={showTree} onClick={() => setShowTree(!showTree)}><i className="bi bi-diagram-3" /></button>
        <nav className="kfe-breadcrumbs" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <span key={c.path}>{i > 0 && ' / '}
              {i < crumbs.length - 1 ? <a href="#" onClick={(e) => { e.preventDefault(); void store.navigate(c.path); }}>{c.name}</a> : <strong>{c.name}</strong>}
            </span>
          ))}
        </nav>
        <input className="form-control form-control-sm" style={{ maxWidth: 220 }} type="search" placeholder="Search files" aria-label="Search files" value={state.query} onChange={(e) => store.setQuery(e.target.value)} />
        <button className={`btn btn-sm ${hasActiveFilters(state.filters) ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={showFilters} onClick={() => setShowFilters(!showFilters)}><i className="bi bi-funnel" /> Filters</button>
        <div className="btn-group btn-group-sm" role="group" aria-label="View">
          <button className={`btn btn-outline-secondary ${state.view === 'details' ? 'active' : ''}`} aria-label="Details view" onClick={() => store.setView('details')}><i className="bi bi-list-ul" /></button>
          <button className={`btn btn-outline-secondary ${state.view === 'grid' ? 'active' : ''}`} aria-label="Grid view" onClick={() => store.setView('grid')}><i className="bi bi-grid" /></button>
        </div>
        <button className="btn btn-sm btn-outline-secondary kfe-panel-toggle" aria-label="Details" aria-pressed={showDetails} onClick={() => setShowDetails(!showDetails)}><i className="bi bi-info-circle" /></button>
      </div>

      {showFilters && (
        <div className="kfe-filters" role="group" aria-label="Filters">
          {store.icons.filterableRules().map((r) => {
            const on = state.filters.kinds.includes(r.kind);
            return <button key={r.kind} className="kfe-chip" aria-pressed={on}
              onClick={() => store.setFilters({ kinds: on ? state.filters.kinds.filter((k) => k !== r.kind) : [...state.filters.kinds, r.kind] })}>{r.label}</button>;
          })}
          <select className="form-select form-select-sm w-auto" aria-label="Modified" value={state.filters.modifiedWithin} onChange={(e) => store.setFilters({ modifiedWithin: e.target.value as ModifiedWithin })}>
            {MODIFIED.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" aria-label="Size" value={Math.max(sizeIndex, 0)} onChange={(e) => { const s = SIZES[Number(e.target.value)]; store.setFilters({ minSize: s.min, maxSize: s.max }); }}>
            {SIZES.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
          </select>
          <button className="btn btn-sm btn-link" onClick={() => store.clearFilters()}>Clear</button>
        </div>
      )}

      <div className="kfe-body">
        <div className={`kfe-tree ${showTree ? 'kfe-open' : ''}`} role="tree" aria-label="Folders">
          <TreeNode store={store} path="" name={rootName} depth={0} />
        </div>

        <div className="kfe-list" aria-busy={state.loading}>
          {state.error && <div className="kfe-error" role="alert">{state.error} <button className="btn btn-sm btn-link" onClick={() => void store.refresh()}>Retry</button></div>}
          {!state.error && !state.loading && state.visibleItems.length === 0 && (
            <div className="p-4 text-center" style={{ color: 'var(--kfe-text-muted)' }}>
              {state.query || hasActiveFilters(state.filters) ? <>No matching files. <button className="btn btn-link btn-sm" onClick={() => { store.setQuery(''); store.clearFilters(); }}>Clear search and filters</button></> : 'This folder is empty.'}
            </div>
          )}
          {state.view === 'details' ? (
            <div role="grid">
              {state.visibleItems.length > 0 && (
                <div className="kfe-row kfe-row-head" role="row">
                  <button className="btn btn-link btn-sm p-0 text-start text-reset" onClick={() => store.setSort('name')}>Name{sortMark('name')}</button>
                  <button className="btn btn-link btn-sm p-0 text-start text-reset" onClick={() => store.setSort('size')}>Size{sortMark('size')}</button>
                  <button className="btn btn-link btn-sm p-0 text-start text-reset" onClick={() => store.setSort('modified')}>Modified{sortMark('modified')}</button>
                </div>
              )}
              {state.visibleItems.map((item) => (
                <div key={item.path} className="kfe-row" role="row" tabIndex={0} aria-selected={state.selected?.path === item.path}
                  onClick={() => pick(item)} onDoubleClick={() => open(item)} onKeyDown={rowKeys(item)}>
                  <span className="kfe-name" title={item.path}>{icon(item, 24)}{item.name}</span>
                  <span>{formatSize(item.size)}</span>
                  <span>{formatDate(item.modified)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="kfe-grid">
              {state.visibleItems.map((item) => (
                <div key={item.path} className="kfe-tile" tabIndex={0} role="button" aria-selected={state.selected?.path === item.path}
                  style={state.selected?.path === item.path ? { background: 'var(--kfe-selected)' } : undefined}
                  onClick={() => pick(item)} onDoubleClick={() => open(item)} onKeyDown={rowKeys(item)}>
                  {icon(item, 48)}<div className="text-truncate" title={item.name}>{item.name}</div>
                </div>
              ))}
            </div>
          )}
          {state.loading && <div className="p-3 text-center"><span className="spinner-border spinner-border-sm" role="status" aria-label="Loading" /></div>}
          {state.nextToken && !state.loading && <div className="p-3 text-center"><button className="btn btn-sm btn-outline-primary" onClick={() => void store.loadMore()}>Load more</button></div>}
        </div>

        <aside className={`kfe-details ${showDetails ? 'kfe-open' : ''}`} aria-label="Details">
          {state.selected ? <Details item={state.selected} store={store} /> : <p style={{ color: 'var(--kfe-text-muted)' }}>Select a file to see its details.</p>}
        </aside>
      </div>
    </div>
  );
}

function TreeNode({ store, path, name, depth }: { store: FileExplorerStore; path: string; name: string; depth: number }) {
  const state = useSyncExternalStore((cb) => store.subscribe(cb), () => store.state);
  const expanded = state.expanded.includes(path);
  const children = state.treeChildren[path] ?? [];
  return (
    <div role="treeitem" aria-expanded={expanded}>
      <div className="kfe-tree-node" style={{ paddingLeft: depth * 14 + 4 }} aria-selected={state.path === path}>
        <button className="btn btn-sm p-0 border-0" aria-label={expanded ? 'Collapse' : 'Expand'} onClick={() => void store.toggleExpand(path)}>
          <i className={`bi ${expanded ? 'bi-chevron-down' : 'bi-chevron-right'}`} />
        </button>
        <span className="text-truncate" onClick={() => void store.navigate(path)}>
          <svg className="kfe-icon" width={16} height={16} aria-hidden="true"><use href="#kfe-folder-sm" /></svg> {name}
        </span>
      </div>
      {expanded && children.map((c) => <TreeNode key={c.path} store={store} path={c.path} name={c.name} depth={depth + 1} />)}
    </div>
  );
}

function Details({ item, store }: { item: FileItem; store: FileExplorerStore }) {
  const rule = store.icons.ruleFor(item);
  const rows: [string, string | undefined][] = [
    ['Path', item.path], ['Type', item.isFolder ? 'Folder' : rule.label], ['Content type', item.contentType],
    ['Size', formatSize(item.size)], ['Modified', formatDate(item.modified)], ['Created', formatDate(item.created)],
    ...Object.entries(item.metadata ?? {}),
  ];
  return (
    <div>
      <div className="d-flex align-items-center gap-2"><FileIcon store={store} item={item} size={40} /><strong className="text-break">{item.name}</strong></div>
      <dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </div>
  );
}

function FileIcon({ store, item, size }: { store: FileExplorerStore; item: FileItem; size: number }) {
  return <svg className="kfe-icon" width={size} height={size} aria-hidden="true" focusable="false"><use href={store.icons.iconHref(item, size)} /></svg>;
}
