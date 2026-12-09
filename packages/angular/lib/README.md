# @kanoza/file-explorer-angular

Read-only file explorer for **Angular 22** (standalone component, signals, zoneless-friendly). Bootstrap 5, Outlook light/dark theme (rebrandable with one CSS class), file-type icons, search, filters, grid/list views and a metadata panel. Browses Azure Blob Storage, AWS S3 or a local disk through a small HTTP API.

```bash
npm install @kanoza/file-explorer-angular bootstrap bootstrap-icons
```

Add the styles (for example in `styles.css`):

```css
@import 'bootstrap/dist/css/bootstrap.min.css';
@import 'bootstrap-icons/font/bootstrap-icons.css';
@import '@kanoza/file-explorer-core/file-explorer.css';
```

```ts
import { Component } from '@angular/core';
import { HttpFileProvider } from '@kanoza/file-explorer-core';
import { FileExplorerComponent } from '@kanoza/file-explorer-angular';

@Component({
  selector: 'app-files',
  imports: [FileExplorerComponent],
  template: `<kfe-file-explorer [provider]="provider" mode="auto" height="600px" (selected)="onSelect($event)" />`,
})
export class FilesComponent {
  provider = new HttpFileProvider({ baseUrl: '/api/files' });
  onSelect(item: unknown) { console.log(item); }
}
```

Inputs: `provider` (required), `themeClass`, `mode` (`light` | `dark` | `auto`), `initialPath`, `rootName`, `icons`, `height`. Output: `selected`.

## Docs, screenshots and backends

Full documentation, screenshots and reference backends (Python, C# and Java) are in the [repository](https://github.com/RahulSolanki1487/kanoza-file-explorer#readme).

## License

MIT
