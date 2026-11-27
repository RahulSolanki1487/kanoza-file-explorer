import type { IconRegistry } from './icons.js';
import type { FileFilters, FileItem, ModifiedWithin, SortDirection, SortKey } from './types.js';

export const EMPTY_FILTERS: FileFilters = { kinds: [], modifiedWithin: 'any' };

const DAY_MS = 86_400_000;
const WINDOWS: Record<Exclude<ModifiedWithin, 'any'>, number> = {
  today: DAY_MS,
  '7d': 7 * DAY_MS,
  '30d': 30 * DAY_MS,
  '1y': 365 * DAY_MS,
};

export function hasActiveFilters(f: FileFilters): boolean {
  return f.kinds.length > 0 || f.modifiedWithin !== 'any' || f.minSize != null || f.maxSize != null;
}

/** Case-insensitive match on name. Folders are matched too. */
export function matchesQuery(item: FileItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === '' || item.name.toLowerCase().includes(q);
}

/** Filters never hide folders, so the user can always keep navigating. */
export function matchesFilters(item: FileItem, f: FileFilters, icons: IconRegistry, now: Date): boolean {
  if (item.isFolder) return true;
  if (f.kinds.length > 0 && !f.kinds.includes(icons.kindOf(item))) return false;
  if (f.minSize != null && (item.size ?? 0) < f.minSize) return false;
  if (f.maxSize != null && (item.size ?? 0) > f.maxSize) return false;
  if (f.modifiedWithin !== 'any') {
    if (!item.modified) return false;
    const age = now.getTime() - new Date(item.modified).getTime();
    if (age > WINDOWS[f.modifiedWithin]) return false;
  }
  return true;
}

export function sortItems(
  items: FileItem[], key: SortKey, direction: SortDirection, icons: IconRegistry,
): FileItem[] {
  const sign = direction === 'asc' ? 1 : -1;
  const value = (i: FileItem): string | number => {
    switch (key) {
      case 'size': return i.size ?? -1;
      case 'modified': return i.modified ? new Date(i.modified).getTime() : -1;
      case 'kind': return icons.ruleFor(i).label;
      default: return i.name.toLowerCase();
    }
  };
  return [...items].sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1; // folders first, always
    const av = value(a), bv = value(b);
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return cmp !== 0 ? cmp * sign : a.name.localeCompare(b.name);
  });
}

export function formatSize(bytes?: number): string {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = bytes / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

export function parentPath(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

export interface Crumb { name: string; path: string }

export function breadcrumbs(path: string, rootName = 'Root'): Crumb[] {
  const crumbs: Crumb[] = [{ name: rootName, path: '' }];
  let acc = '';
  for (const part of path.split('/').filter(Boolean)) {
    acc = acc ? `${acc}/${part}` : part;
    crumbs.push({ name: part, path: acc });
  }
  return crumbs;
}
