import { describe, expect, it, vi } from 'vitest';
import {
  FileExplorerStore, HttpFileProvider, IconRegistry, MemoryFileProvider, breadcrumbs, formatSize,
  matchesFilters, sortItems, type FileItem,
} from '../src';

const f = (path: string, extra: Partial<FileItem> = {}): FileItem =>
  ({ name: path.split('/').pop()!, path, isFolder: false, size: 100, ...extra });

const data: FileItem[] = [
  f('readme.md', { modified: '2026-11-26T10:00:00Z' }),
  f('docs/report.pdf', { size: 5000, modified: '2026-01-01T00:00:00Z' }),
  f('docs/budget.xlsx', { size: 2_000_000, modified: '2026-11-20T00:00:00Z' }),
  f('docs/archive/old.zip', { size: 10 }),
  f('photo.PNG', { size: 300 }),
];
const now = () => new Date('2026-11-27T00:00:00Z');

describe('icons', () => {
  const icons = new IconRegistry();
  it('maps by extension, case-insensitively, with folder and fallback rules', () => {
    expect(icons.ruleFor({ name: 'a.PDF', isFolder: false }).icon).toBe('bi-file-earmark-pdf');
    expect(icons.kindOf({ name: 'photo.PNG', isFolder: false })).toBe('image');
    expect(icons.kindOf({ name: 'docs', isFolder: true })).toBe('folder');
    expect(icons.kindOf({ name: 'noext', isFolder: false })).toBe('other');
    expect(icons.kindOf({ name: '.gitignore', isFolder: false })).toBe('other');
  });
  it('accepts custom rules', () => {
    const custom = new IconRegistry([{ kind: 'code', extensions: ['foo'], icon: 'x', color: 'y', label: 'Foo' }]);
    expect(custom.ruleFor({ name: 'a.foo', isFolder: false }).icon).toBe('x');
  });
});

describe('query helpers', () => {
  const icons = new IconRegistry();
  it('filters by kind, size and date but never hides folders', () => {
    const folder: FileItem = { name: 'd', path: 'd', isFolder: true };
    const filters = { kinds: ['pdf' as const], modifiedWithin: '30d' as const, minSize: 1 };
    expect(matchesFilters(folder, filters, icons, now())).toBe(true);
    expect(matchesFilters(data[1], filters, icons, now())).toBe(false); // too old
    expect(matchesFilters(data[2], filters, icons, now())).toBe(false); // wrong kind
    expect(matchesFilters(data[1], { kinds: ['pdf'], modifiedWithin: 'any' }, icons, now())).toBe(true);
  });
  it('sorts folders first and honours direction', () => {
    const items = [f('b.txt'), { name: 'z', path: 'z', isFolder: true }, f('a.txt')];
    expect(sortItems(items, 'name', 'asc', icons).map((i) => i.name)).toEqual(['z', 'a.txt', 'b.txt']);
    expect(sortItems(items, 'name', 'desc', icons).map((i) => i.name)).toEqual(['z', 'b.txt', 'a.txt']);
  });
  it('formats sizes and breadcrumbs', () => {
    expect(formatSize(512)).toBe('512 B');
    expect(formatSize(1536)).toBe('1.5 KB');
    expect(breadcrumbs('a/b').map((c) => c.path)).toEqual(['', 'a', 'a/b']);
  });
});

describe('FileExplorerStore', () => {
  const make = (provider = new MemoryFileProvider(data)) =>
    new FileExplorerStore({ provider, now, searchDebounceMs: 0 });

  it('lists the root with derived folders and navigates', async () => {
    const s = make();
    await s.init();
    expect(s.state.visibleItems.map((i) => i.name)).toEqual(['docs', 'photo.PNG', 'readme.md']);
    await s.navigate('docs');
    expect(s.state.visibleItems.map((i) => i.name)).toEqual(['archive', 'budget.xlsx', 'report.pdf']);
  });

  it('filters locally and clears filters', async () => {
    const s = make();
    await s.init();
    s.setFilters({ kinds: ['image'] });
    expect(s.state.visibleItems.map((i) => i.name)).toEqual(['docs', 'photo.PNG']);
    s.clearFilters();
    expect(s.state.visibleItems).toHaveLength(3);
  });

  it('uses provider search recursively, and falls back to local filtering', async () => {
    const s = make();
    await s.init();
    s.setQuery('old');
    await vi.waitFor(() => expect(s.state.visibleItems.map((i) => i.path)).toEqual(['docs/archive/old.zip']));

    const noSearch = make({ list: (p) => new MemoryFileProvider(data).list(p) });
    await noSearch.init();
    noSearch.setQuery('read');
    expect(noSearch.state.visibleItems.map((i) => i.name)).toEqual(['readme.md']);
  });

  it('ignores stale responses from a slower earlier navigation', async () => {
    let release!: () => void;
    const slow = new Promise<void>((r) => (release = r));
    const mem = new MemoryFileProvider(data);
    const s = make({
      list: async (p, tok) => { if (p === 'docs') await slow; return mem.list(p, tok); },
    });
    const first = s.navigate('docs');
    await s.navigate('');
    release();
    await first;
    expect(s.state.path).toBe('');
    expect(s.state.items.map((i) => i.name)).toContain('readme.md');
  });

  it('surfaces provider errors', async () => {
    const s = make({ list: () => Promise.reject(new Error('boom')) });
    await s.navigate('');
    expect(s.state.error).toBe('boom');
  });

  it('loads metadata for the selected file and lazily loads tree nodes', async () => {
    const s = make();
    await s.init();
    await s.select(data[4]);
    expect(s.state.selected?.name).toBe('photo.PNG');
    await s.toggleExpand('docs');
    expect(s.state.treeChildren['docs'].map((i) => i.name)).toEqual(['archive']);
  });
});

describe('pagination', () => {
  it('loads further pages and appends them', async () => {
    const s = new FileExplorerStore({ provider: new MemoryFileProvider(data, 2), now, searchDebounceMs: 0 });
    await s.init();
    expect(s.state.items).toHaveLength(2);
    expect(s.state.nextToken).toBe('2');
    await s.loadMore();
    expect(s.state.items).toHaveLength(3);
    expect(s.state.nextToken).toBeNull();
    await s.loadMore(); // no-op when finished
    expect(s.state.items).toHaveLength(3);
  });
});

describe('HttpFileProvider', () => {
  it('calls the documented endpoints and reports HTTP errors', async () => {
    const calls: string[] = [];
    const fetch = vi.fn(async (url: string) => {
      calls.push(url);
      return { ok: true, status: 200, statusText: 'OK', json: async () => ({ items: [], name: 'x' }) };
    });
    const p = new HttpFileProvider({ baseUrl: 'http://h/api/files/', fetch });
    await p.list('a b');
    await p.list('a', 'tok1');
    await p.search('q', '');
    await p.getMetadata('a/x.pdf');
    expect(calls).toEqual([
      'http://h/api/files?path=a+b', 'http://h/api/files?path=a&token=tok1', 'http://h/api/files/search?q=q&path=', 'http://h/api/files/metadata?path=a%2Fx.pdf',
    ]);
    const bad = new HttpFileProvider({ baseUrl: 'http://h', fetch: async () => ({ ok: false, status: 500, statusText: 'Err', json: async () => ({}) }) });
    await expect(bad.list('')).rejects.toThrow('500');
  });
});
