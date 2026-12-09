import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ICON_RULES, FILE_ICON_IDS, FileExplorerStore, HttpFileProvider, IconRegistry, installFileIcons, MemoryFileProvider, breadcrumbs, formatSize,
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
  it('picks the sprite symbol by extension, case-insensitively, with folder and fallback symbols', () => {
    expect(icons.symbolId({ name: 'a.PDF', isFolder: false }, 48)).toBe('kfe-pdf');
    expect(icons.symbolId({ name: 'photo.PNG', isFolder: false }, 64)).toBe('kfe-png');
    expect(icons.symbolId({ name: 'docs', isFolder: true }, 48)).toBe('kfe-folder');
    expect(icons.symbolId({ name: 'noext', isFolder: false }, 48)).toBe('kfe-file');
    expect(icons.symbolId({ name: '.gitignore', isFolder: false }, 48)).toBe('kfe-file');
    expect(icons.kindOf({ name: 'photo.PNG', isFolder: false })).toBe('image');
    expect(icons.kindOf({ name: 'docs', isFolder: true })).toBe('folder');
    expect(icons.kindOf({ name: 'noext', isFolder: false })).toBe('other');
  });
  it('uses the simplified -sm artwork at 24px and below, detailed artwork above', () => {
    const pdf = { name: 'a.pdf', isFolder: false };
    expect(icons.symbolId(pdf, 16)).toBe('kfe-pdf-sm');
    expect(icons.symbolId(pdf, 24)).toBe('kfe-pdf-sm');
    expect(icons.symbolId(pdf, 32)).toBe('kfe-pdf');
    expect(icons.symbolId(pdf)).toBe('kfe-pdf-sm');
    expect(icons.iconHref(pdf, 64)).toBe('#kfe-pdf');
  });
  it('reuses another icon for extensions the sheet has no symbol for', () => {
    expect(icons.symbolId({ name: 'a.jpeg', isFolder: false }, 48)).toBe('kfe-jpg');
    expect(icons.symbolId({ name: 'a.yml', isFolder: false }, 48)).toBe('kfe-yaml');
    expect(icons.symbolId({ name: 'a.tar', isFolder: false }, 48)).toBe('kfe-zip');
  });
  it('every default rule extension resolves to a real symbol (no broken icons)', () => {
    const ids = new Set<string>(FILE_ICON_IDS);
    for (const rule of DEFAULT_ICON_RULES)
      for (const ext of rule.extensions)
        for (const size of [16, 64]) {
          const id = icons.symbolId({ name: `x.${ext}`, isFolder: false }, size).replace('kfe-', '');
          expect(ids.has(id), `${ext} @${size} -> ${id}`).toBe(true);
        }
  });
  it('accepts custom rules', () => {
    const custom = new IconRegistry([{ kind: 'code', extensions: ['foo'], label: 'Foo' }], { foo: 'pdf' });
    expect(custom.symbolId({ name: 'a.foo', isFolder: false }, 48)).toBe('kfe-pdf');
    expect(custom.ruleFor({ name: 'a.foo', isFolder: false }).label).toBe('Foo');
  });
  it('installs the sprite once', () => {
    const host = { id: '', innerHTML: '' } as unknown as HTMLElement;
    const calls: unknown[] = [];
    const doc = {
      getElementById: (id: string) => (calls.length ? host : null),
      createElement: () => host,
      body: { prepend: (el: unknown) => calls.push(el) },
    } as unknown as Document;
    installFileIcons(doc);
    installFileIcons(doc);
    expect(calls).toHaveLength(1);
    expect(host.id).toBe('kfe-icon-sprite');
    expect(host.innerHTML).toContain('id="kfe-pdf-sm"');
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

  it('restores the full list, and notifies subscribers, when the search text is cleared', async () => {
    const s = make();
    await s.init();
    const seen: string[][] = [];
    s.subscribe((st) => seen.push(st.visibleItems.map((i) => i.name)));
    s.setQuery('old');
    await vi.waitFor(() => expect(s.state.visibleItems.map((i) => i.path)).toEqual(['docs/archive/old.zip']));
    s.setQuery('');
    expect(s.state.visibleItems.map((i) => i.name)).toEqual(['docs', 'photo.PNG', 'readme.md']);
    // what a component renders is the last notification, so it must be the full list too
    expect(seen.at(-1)).toEqual(['docs', 'photo.PNG', 'readme.md']);
  });

  it('does not let a slow search result overwrite a cleared search box', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const mem = new MemoryFileProvider(data);
    const s = make({ list: (p, t) => mem.list(p, t), search: async (q, p) => { await gate; return mem.search(q, p); } });
    await s.init();
    s.setQuery('old');
    await new Promise((r) => setTimeout(r, 10)); // debounce fired, request in flight
    s.setQuery('');
    release();
    await new Promise((r) => setTimeout(r, 10));
    expect(s.state.visibleItems.map((i) => i.name)).toEqual(['docs', 'photo.PNG', 'readme.md']);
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
