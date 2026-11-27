/** Broad category used for icons and the "type" filter. */
export type FileKind =
  | 'folder' | 'image' | 'pdf' | 'word' | 'excel' | 'powerpoint' | 'text'
  | 'code' | 'archive' | 'audio' | 'video' | 'other';

/** One file or folder, as returned by any backend. Paths use "/" and have no leading slash ("" is the root). */
export interface FileItem {
  name: string;
  path: string;
  isFolder: boolean;
  /** Size in bytes. Absent for folders. */
  size?: number;
  /** ISO-8601 timestamps. */
  modified?: string;
  created?: string;
  contentType?: string;
  /** Provider-specific extras (blob tier, S3 storage class, ETag, owner ...), shown in the details panel. */
  metadata?: Record<string, string>;
}

/** One page of a folder listing. `nextToken` is absent on the last page. */
export interface ListPage {
  items: FileItem[];
  nextToken?: string;
}

/**
 * Read-only data source. There is deliberately no create/upload/rename/delete here:
 * the explorer can only browse, search and inspect.
 */
export interface FileProvider {
  /** Direct children of a folder, one page at a time. Pass the previous page's `nextToken` to continue. */
  list(path: string, token?: string): Promise<ListPage>;
  /** Optional server-side search under `path` (recursive). Without it the explorer filters the current folder locally. */
  search?(query: string, path: string): Promise<FileItem[]>;
  /** Optional full metadata for one item. Without it the listing entry is shown. */
  getMetadata?(path: string): Promise<FileItem>;
}

export type SortKey = 'name' | 'size' | 'modified' | 'kind';
export type SortDirection = 'asc' | 'desc';
export type ViewMode = 'details' | 'grid';

/** Preset for the "modified" filter. */
export type ModifiedWithin = 'any' | 'today' | '7d' | '30d' | '1y';

export interface FileFilters {
  /** Empty = all kinds. */
  kinds: FileKind[];
  modifiedWithin: ModifiedWithin;
  /** Bytes; undefined = no bound. Folders are never excluded by size. */
  minSize?: number;
  maxSize?: number;
}

export interface ExplorerState {
  path: string;
  items: FileItem[];
  /** `items` after search, filters and sort: what the UI renders. */
  visibleItems: FileItem[];
  loading: boolean;
  /** Token for the next page of the open folder; null when everything is loaded. */
  nextToken: string | null;
  error: string | null;
  query: string;
  filters: FileFilters;
  sort: { key: SortKey; direction: SortDirection };
  view: ViewMode;
  selected: FileItem | null;
  /** Folder tree: children (folders only) per loaded path, and expanded paths. */
  treeChildren: Record<string, FileItem[]>;
  expanded: string[];
}
