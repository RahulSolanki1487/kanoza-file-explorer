import { FILE_ICON_IDS, FILE_ICON_SPRITE } from './icons/sprite.generated.js';
import type { FileItem, FileKind } from './types.js';

/** Groups extensions into a kind (for the type filter and the "Type" label). Icons are chosen separately, by extension. */
export interface IconRule {
  kind: FileKind;
  /** Lower-case extensions without the dot. */
  extensions: string[];
  label: string;
}

/** Order is irrelevant; add a rule here to support a new type, nothing else changes. */
export const DEFAULT_ICON_RULES: IconRule[] = [
  { kind: 'image', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico', 'tif', 'tiff', 'heic', 'avif', 'psd', 'ai', 'cdr', 'eps', 'ps'], label: 'Image' },
  { kind: 'pdf', extensions: ['pdf'], label: 'PDF' },
  { kind: 'word', extensions: ['doc', 'docx', 'docm', 'odt', 'rtf'], label: 'Word document' },
  { kind: 'excel', extensions: ['xls', 'xlsx', 'xlsm', 'csv', 'ods'], label: 'Spreadsheet' },
  { kind: 'powerpoint', extensions: ['ppt', 'pptx', 'ppsx', 'odp'], label: 'Presentation' },
  { kind: 'text', extensions: ['txt', 'md', 'markdown', 'log', 'ini'], label: 'Text' },
  {
    kind: 'code',
    extensions: ['js', 'ts', 'jsx', 'tsx', 'json', 'xml', 'rss', 'yml', 'yaml', 'toml', 'html', 'htm', 'css', 'scss', 'less', 'cs', 'csproj', 'sln', 'cshtml', 'razor', 'vb',
      'java', 'kt', 'scala', 'py', 'rb', 'php', 'go', 'rs', 'swift', 'dart', 'c', 'h', 'cpp', 'r', 'lua', 'vue', 'svelte', 'sql', 'sh', 'ps1', 'bat'],
    label: 'Source code',
  },
  { kind: 'archive', extensions: ['zip', 'rar', '7z', 'ace', 'dmg', 'tar', 'gz', 'tgz', 'bz2'], label: 'Archive' },
  { kind: 'audio', extensions: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'], label: 'Audio' },
  { kind: 'video', extensions: ['mp4', 'mpg', 'mov', 'mkv', 'avi', 'wmv', 'webm'], label: 'Video' },
];

/** Extensions that reuse another extension's icon because the sheet has no dedicated one. */
export const DEFAULT_ICON_ALIASES: Record<string, string> = {
  jpeg: 'jpg', tif: 'png', tiff: 'png', ico: 'png', heic: 'png', avif: 'png',
  docm: 'docx', odt: 'doc', xlsm: 'xlsx', ods: 'xls', ppsx: 'pptx', odp: 'ppt',
  markdown: 'md', log: 'txt', yml: 'yaml', h: 'c', m4a: 'mp3', flac: 'mp3', aac: 'mp3', ogg: 'mp3',
  mkv: 'mp4', avi: 'mp4', wmv: 'mov', webm: 'mp4',
  tar: 'zip', gz: 'zip', tgz: 'zip', bz2: 'zip',
};

const FOLDER_RULE: IconRule = { kind: 'folder', extensions: [], label: 'Folder' };
const OTHER_RULE: IconRule = { kind: 'other', extensions: [], label: 'Other file' };

/** Sizes at or below this use the simplified "-sm" artwork (label only, thicker outline). */
export const SMALL_ICON_MAX_PX = 24;

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export class IconRegistry {
  private readonly byExtension = new Map<string, IconRule>();
  private readonly byKind = new Map<FileKind, IconRule>();
  private readonly aliases: Record<string, string>;

  constructor(rules: IconRule[] = DEFAULT_ICON_RULES, aliases: Record<string, string> = DEFAULT_ICON_ALIASES) {
    this.aliases = aliases;
    for (const rule of [FOLDER_RULE, OTHER_RULE, ...rules]) {
      this.byKind.set(rule.kind, rule);
      for (const ext of rule.extensions) this.byExtension.set(ext, rule);
    }
  }

  ruleFor(item: Pick<FileItem, 'name' | 'isFolder'>): IconRule {
    if (item.isFolder) return FOLDER_RULE;
    return this.byExtension.get(extensionOf(item.name)) ?? OTHER_RULE;
  }

  kindOf(item: Pick<FileItem, 'name' | 'isFolder'>): FileKind {
    return this.ruleFor(item).kind;
  }

  /**
   * Symbol id for the item at a given pixel size, e.g. "kfe-pdf" (detailed) or "kfe-pdf-sm" (24px and below).
   * Unknown extensions fall back to the plain "file" symbol.
   */
  symbolId(item: Pick<FileItem, 'name' | 'isFolder'>, sizePx: number = SMALL_ICON_MAX_PX): string {
    const base = item.isFolder ? 'folder' : this.baseSymbol(extensionOf(item.name));
    return `kfe-${base}${sizePx <= SMALL_ICON_MAX_PX ? '-sm' : ''}`;
  }

  /** Value for `<use href>`. */
  iconHref(item: Pick<FileItem, 'name' | 'isFolder'>, sizePx?: number): string {
    return `#${this.symbolId(item, sizePx)}`;
  }

  /** Kinds offered in the filter UI (folders excluded: they always stay visible). */
  filterableRules(): IconRule[] {
    return [...this.byKind.values()].filter((r) => r.kind !== 'folder');
  }

  private baseSymbol(ext: string): string {
    if (ext && FILE_ICON_IDS.has(ext)) return ext;
    const alias = this.aliases[ext];
    return alias && FILE_ICON_IDS.has(alias) ? alias : 'file';
  }
}

export const defaultIcons = new IconRegistry();

const SPRITE_HOST_ID = 'kfe-icon-sprite';

/**
 * Puts the icon sprite into the page once so `<svg><use href="#kfe-pdf-sm"/></svg>` resolves.
 * Safe to call from every component instance; does nothing outside a browser.
 */
export function installFileIcons(doc: Document | undefined = typeof document === 'undefined' ? undefined : document): void {
  if (!doc || doc.getElementById(SPRITE_HOST_ID)) return;
  const host = doc.createElement('div');
  host.id = SPRITE_HOST_ID;
  host.innerHTML = FILE_ICON_SPRITE;
  doc.body.prepend(host);
}
