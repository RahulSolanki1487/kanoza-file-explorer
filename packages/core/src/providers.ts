import type { FileItem, FileProvider, ListPage } from './types.js';

export type FetchLike = (input: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) =>
  Promise<{ ok: boolean; status: number; statusText: string; json(): Promise<unknown> }>;

export interface HttpProviderOptions {
  /** e.g. "https://api.example.com/api/files" (see /backend for C#, Java and Python implementations). */
  baseUrl: string;
  /** Extra headers, e.g. Authorization. */
  headers?: Record<string, string>;
  /** Injectable for tests or custom auth; defaults to global fetch. */
  fetch?: FetchLike;
}

/**
 * Talks to the reference backends. Contract:
 *   GET {base}?path=a/b&token=t         -> { path, items: FileItem[], nextToken? }
 *   GET {base}/search?q=text&path=a/b   -> { path, items: FileItem[] }
 *   GET {base}/metadata?path=a/b/c.pdf  -> FileItem
 */
export class HttpFileProvider implements FileProvider {
  private readonly doFetch: FetchLike;

  constructor(private readonly options: HttpProviderOptions) {
    this.doFetch = options.fetch ?? ((url, init) => fetch(url, init as RequestInit));
  }

  list(path: string, token?: string): Promise<ListPage> {
    return this.get<ListPage>('', token ? { path, token } : { path });
  }

  async search(query: string, path: string): Promise<FileItem[]> {
    return (await this.get<{ items: FileItem[] }>('/search', { q: query, path })).items;
  }

  getMetadata(path: string): Promise<FileItem> {
    return this.get<FileItem>('/metadata', { path });
  }

  private async get<T>(suffix: string, params: Record<string, string>): Promise<T> {
    const qs = new URLSearchParams(params).toString();
    const res = await this.doFetch(`${this.options.baseUrl.replace(/\/$/, '')}${suffix}?${qs}`, {
      headers: { Accept: 'application/json', ...this.options.headers },
    });
    if (!res.ok) throw new Error(`File API error ${res.status} ${res.statusText}`);
    return (await res.json()) as T;
  }
}

/** In-memory provider for demos and tests. Takes a flat list of items; folders are derived from paths if missing. */
export class MemoryFileProvider implements FileProvider {
  private readonly items: FileItem[];

  constructor(items: FileItem[], private readonly pageSize = Number.MAX_SAFE_INTEGER) {
    const known = new Set(items.map((i) => i.path));
    const derived: FileItem[] = [];
    for (const item of items) {
      const parts = item.path.split('/');
      for (let n = 1; n < parts.length; n++) {
        const p = parts.slice(0, n).join('/');
        if (!known.has(p)) { known.add(p); derived.push({ name: parts[n - 1], path: p, isFolder: true }); }
      }
    }
    this.items = [...items, ...derived];
  }

  /** Pages of `pageSize` items so the "Load more" flow can be demoed. Token = offset. */
  async list(path: string, token?: string): Promise<ListPage> {
    const all = this.items.filter((i) => parentOf(i.path) === path);
    const start = token ? Number(token) : 0;
    const end = start + this.pageSize;
    return { items: all.slice(start, end), nextToken: end < all.length ? String(end) : undefined };
  }

  async search(query: string, path: string): Promise<FileItem[]> {
    const q = query.toLowerCase();
    const prefix = path ? `${path}/` : '';
    return this.items.filter((i) => i.path.startsWith(prefix) && i.name.toLowerCase().includes(q));
  }

  async getMetadata(path: string): Promise<FileItem> {
    const found = this.items.find((i) => i.path === path);
    if (!found) throw new Error(`Not found: ${path}`);
    return found;
  }
}

function parentOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}
