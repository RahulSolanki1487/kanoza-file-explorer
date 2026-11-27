import type { FileItem, FileKind } from './types.js';

export interface IconRule {
  kind: FileKind;
  /** Lower-case extensions without the dot. */
  extensions: string[];
  /** Bootstrap Icons class (https://icons.getbootstrap.com). */
  icon: string;
  /** Bootstrap contextual colour name, used as `text-<color>`. */
  color: string;
  label: string;
}

/** Order is irrelevant; add a rule here to support a new type, nothing else changes. */
export const DEFAULT_ICON_RULES: IconRule[] = [
  { kind: 'image', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico', 'tif', 'tiff', 'heic'], icon: 'bi-file-earmark-image', color: 'info', label: 'Image' },
  { kind: 'pdf', extensions: ['pdf'], icon: 'bi-file-earmark-pdf', color: 'danger', label: 'PDF' },
  { kind: 'word', extensions: ['doc', 'docx', 'odt', 'rtf'], icon: 'bi-file-earmark-word', color: 'primary', label: 'Word document' },
  { kind: 'excel', extensions: ['xls', 'xlsx', 'csv', 'ods'], icon: 'bi-file-earmark-excel', color: 'success', label: 'Spreadsheet' },
  { kind: 'powerpoint', extensions: ['ppt', 'pptx', 'odp'], icon: 'bi-file-earmark-slides', color: 'warning', label: 'Presentation' },
  { kind: 'text', extensions: ['txt', 'md', 'log', 'ini'], icon: 'bi-file-earmark-text', color: 'secondary', label: 'Text' },
  { kind: 'code', extensions: ['js', 'ts', 'jsx', 'tsx', 'json', 'xml', 'yml', 'yaml', 'html', 'css', 'cs', 'java', 'py', 'go', 'rs', 'sql', 'sh'], icon: 'bi-file-earmark-code', color: 'purple', label: 'Source code' },
  { kind: 'archive', extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2'], icon: 'bi-file-earmark-zip', color: 'brown', label: 'Archive' },
  { kind: 'audio', extensions: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'], icon: 'bi-file-earmark-music', color: 'pink', label: 'Audio' },
  { kind: 'video', extensions: ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm'], icon: 'bi-file-earmark-play', color: 'orange', label: 'Video' },
];

const FOLDER_RULE: IconRule = { kind: 'folder', extensions: [], icon: 'bi-folder-fill', color: 'warning', label: 'Folder' };
const OTHER_RULE: IconRule = { kind: 'other', extensions: [], icon: 'bi-file-earmark', color: 'secondary', label: 'File' };

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export class IconRegistry {
  private readonly byExtension = new Map<string, IconRule>();
  private readonly byKind = new Map<FileKind, IconRule>();

  constructor(rules: IconRule[] = DEFAULT_ICON_RULES) {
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

  /** Kinds offered in the filter UI (folders excluded: they always stay visible). */
  filterableRules(): IconRule[] {
    return [...this.byKind.values()].filter((r) => r.kind !== 'folder');
  }
}

export const defaultIcons = new IconRegistry();
