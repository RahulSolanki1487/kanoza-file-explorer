# Kinora File Explorer

A **read-only** file explorer component for **Angular, React and Vue**, styled with Bootstrap 5 and an Outlook-style light/dark theme. It browses Azure Blob Storage, AWS S3 or a local disk through a small HTTP API, with reference backends in **Python, C# and Java**.

You can browse, search, filter and inspect files. There is no upload, create, rename or delete anywhere in the UI or the API.

```
Angular / React / Vue component  ->  @kinora/file-explorer-core  ->  HTTP API (Python | C# | Java)  ->  Local | Azure Blob | S3
```

| Folder | What it is |
|---|---|
| `packages/core` | Framework-neutral logic: state, search, filters, sort, paging, icons, theme CSS, HTTP provider |
| `packages/react`, `packages/vue`, `packages/angular` | The three components, each with a demo app |
| `backend/python`, `backend/dotnet`, `backend/java` | Equivalent read-only APIs. See [backend/README.md](backend/README.md) |
| `docs/screenshots` | The images below, one folder per framework |

## Scenarios

The images below are from the React demo. The Vue and Angular demos look the same; the same file names exist in `docs/screenshots/vue` and `docs/screenshots/angular`.

### Browse and see metadata
Pick a file to see its type, size, dates and provider extras such as the Azure access tier or S3 storage class. File types get their own icon.

![Details panel](docs/screenshots/react/details.png)

### Filter by type, date and size
Type chips can be combined. Folders always stay visible so you can keep navigating. The Filters button turns blue while a filter is active.

![Filters](docs/screenshots/react/filters.png)

### Grid view
![Grid view](docs/screenshots/react/grid-view.png)

### Search
Searches recursively when the backend supports it (capped at 200 results), otherwise filters the open folder.

![Search](docs/screenshots/react/search.png)

### Dark theme and large folders
`mode="dark"` (or `auto` to follow the operating system). Folders with many items load in pages; a "Load more" row appears at the end.

![Dark theme](docs/screenshots/react/dark-paging.png)

### Phone
The folder tree and details panel open from toolbar buttons, and the modified column is hidden to keep names readable.

| List | Folders | Details |
|---|---|---|
| ![Phone list](docs/screenshots/react/phone.png) | ![Phone folders](docs/screenshots/react/phone-folders.png) | ![Phone details](docs/screenshots/react/phone-details.png) |

### Same component, three frameworks

| React | Vue | Angular |
|---|---|---|
| ![React](docs/screenshots/react/filters.png) | ![Vue](docs/screenshots/vue/filters.png) | ![Angular](docs/screenshots/angular/filters.png) |

## Try it

Requires Node 20+.

```bash
npm install
npm run build:core

npm run dev -w @kinora/file-explorer-react          # http://localhost:5173
npm run dev -w @kinora/file-explorer-vue -- --port 5174   # http://localhost:5174
cd packages/angular && npx ng serve                 # http://localhost:4200
```

The demos use built-in sample data. To browse a real backend, start one from [backend/README.md](backend/README.md) and add `?api=` to the URL:

```
http://localhost:5173/?api=http://localhost:8081/api/files
http://localhost:5173/?mode=dark
```

## Use it in your app

The components are not published to npm yet: copy `packages/<framework>/src/lib` into your app (it depends on `@kinora/file-explorer-core`, bootstrap and bootstrap-icons).

```tsx
// React
import { HttpFileProvider } from '@kinora/file-explorer-core';
import { FileExplorer } from './lib';

const provider = new HttpFileProvider({ baseUrl: '/api/files', headers: { Authorization: `Bearer ${token}` } });
<FileExplorer provider={provider} mode="auto" />
```

```vue
<!-- Vue 3 -->
<FileExplorer :provider="provider" mode="auto" @select="onSelect" />
```

```html
<!-- Angular (standalone) -->
<kfe-file-explorer [provider]="provider" mode="auto" (selected)="onSelect($event)" />
```

Load the styles once: Bootstrap 5.3, `@kinora/file-explorer-core/file-explorer.css` (Bootstrap Icons are used for toolbar buttons).

| Prop | Default | Meaning |
|---|---|---|
| `provider` | required | Where the data comes from (`HttpFileProvider`, or your own `FileProvider`) |
| `themeClass` | `kfe-theme-outlook` | CSS class that sets the `--kfe-*` theme tokens |
| `mode` | `light` | `light`, `dark` or `auto` |
| `initialPath`, `rootName`, `height` | `""`, `Root`, `600px` | Start folder, root label, component height |
| `icons` | built in | An `IconRegistry` for custom extension groups or icon aliases |

### Branding

Every colour, the font and the corner radius are tokens. Write a class that sets the ones you want to change:

```css
.acme-theme { --kfe-brand: #7a1fa2; --kfe-selected: #f3e8fa; --kfe-radius: 8px; }
.acme-theme[data-kfe-mode="dark"] { --kfe-bg: #14101a; --kfe-surface: #1c1624; --kfe-brand: #c58df0; }
```

Then pass `themeClass="acme-theme"`. The full token list is at the top of [file-explorer.css](packages/core/src/file-explorer.css).

### Your own data source

Implement three methods (only `list` is required). There are no write methods by design.

```ts
interface FileProvider {
  list(path: string, token?: string): Promise<{ items: FileItem[]; nextToken?: string }>;
  search?(query: string, path: string): Promise<FileItem[]>;
  getMetadata?(path: string): Promise<FileItem>;
}
```

## File type icons

Icons come from the SVG sheet in [packages/core/src/icons/file-icons.svg](packages/core/src/icons/file-icons.svg): detailed artwork above 24px, simplified `-sm` artwork at 24px and below. To add or replace an icon, edit the sheet and run `npm run generate:icons -w @kinora/file-explorer-core`. Symbol ids are prefixed with `kfe-` so they cannot clash with your page.

## Tests

```bash
npm test                                   # core + React + Vue + Angular
cd backend/python && pytest                # needs: pip install -r requirements-dev.txt
cd backend/dotnet && dotnet test
cd backend/java && mvn test
```

## Regenerating the screenshots

With a demo running:

```bash
OUT=docs/screenshots/react node tools/capture-screenshots.mjs http://localhost:5173/ react
```

This writes `details.png`, `filters.png`, `grid-view.png`, `search.png`, `dark-paging.png`, `phone.png`, `phone-folders.png` and `phone-details.png` into the folder. Needs Chrome (`npm i` installs `puppeteer-core`); set `CHROME_PATH` if it is not in the default Windows location.

## Known limits

- Cloud search scans keys under the folder (stops after 50,000 keys or 200 hits). For very large buckets, add a search index behind the same route.
- The sample backends have no authentication. Add it where marked in each backend.
- Azure Blob and S3 providers are tested with mocks, not against real accounts.
