# Getting started

This guide has two routes. Both end with the same component on screen.

- **Route A: use our sample backend** (Python, C# or Java). Fastest way to see it working.
- **Route B: bring your own API.** Use it with an API you already have.

Contents: [How it fits together](#how-it-fits-together) · [Route A](#route-a-use-the-sample-backend) · [Route B](#route-b-bring-your-own-api) · [Authentication](#authentication) · [CORS](#cors) · [Troubleshooting](#troubleshooting)

## How it fits together

```
Your app (React / Vue / Angular)
   |  <FileExplorer provider={...} />
   v
FileProvider  ── HttpFileProvider (calls an HTTP API)  or  your own object
   v
HTTP API  ── our sample (Python / C# / Java)  or  yours
   v
Storage   ── local disk / Azure Blob / AWS S3 / anything
```

The component only ever calls a **`FileProvider`**: an object with up to three read-only methods. `HttpFileProvider` is a ready-made one that calls three GET routes. If your API has those routes, use it as is (Route A, or B1). If not, write a small provider that translates (B2). Nothing in the component can create, upload, rename or delete files.

---

## Route A: use the sample backend

### A1. Run a backend

Pick one. All three serve the same routes on port 8081 and browse `backend/sample-files` by default.

```bash
git clone https://github.com/RahulSolanki1487/kanoza-file-explorer.git
cd kanoza-file-explorer/backend
```

**Python** (3.11+)
```bash
cd python
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
set LOCAL_ROOT=../sample-files    # macOS/Linux: export LOCAL_ROOT=../sample-files
uvicorn app.main:app_factory --factory --port 8081
```

**C#** (.NET 10 SDK)
```bash
cd dotnet
dotnet run --project FileExplorer.Api --urls http://localhost:8081
```

**Java** (17+, Maven)
```bash
cd java
mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8081
```

> When a backend starts from its own folder, point it at the sample files with `LOCAL_ROOT` (Python), `Storage__LocalRoot` (.NET) or `STORAGE_LOCALROOT` (Java), for example `../sample-files`.

Check it:

```bash
curl "http://localhost:8081/api/files?path="
```

You should get JSON like `{"path":"","items":[{"name":"Documents","path":"Documents","isFolder":true}, ...]}`.

### A2. Show the component in your app

Install the package for your framework (Bootstrap and Bootstrap Icons are peer dependencies):

```bash
npm install @kanoza/file-explorer-react bootstrap bootstrap-icons     # React 19
npm install @kanoza/file-explorer-vue bootstrap bootstrap-icons       # Vue 3.5
npm install @kanoza/file-explorer-angular bootstrap bootstrap-icons   # Angular 22
```

Load the three stylesheets **once** in your app (Angular: use `@import` lines in `src/styles.css` instead):

```ts
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@kanoza/file-explorer-core/file-explorer.css';
```

Then add the component. Create the provider **once** (module level, or `useMemo`/`ref`), not on every render.

**React**
```tsx
import { HttpFileProvider } from '@kanoza/file-explorer-core';
import { FileExplorer } from '@kanoza/file-explorer-react';

const provider = new HttpFileProvider({ baseUrl: 'http://localhost:8081/api/files' });

export function Files() {
  return <FileExplorer provider={provider} mode="auto" height="600px" onSelect={(item) => console.log(item)} />;
}
```

**Vue 3**
```vue
<script setup lang="ts">
import { HttpFileProvider } from '@kanoza/file-explorer-core';
import { FileExplorer } from '@kanoza/file-explorer-vue';

const provider = new HttpFileProvider({ baseUrl: 'http://localhost:8081/api/files' });
</script>

<template>
  <FileExplorer :provider="provider" mode="auto" height="600px" @select="(item) => console.log(item)" />
</template>
```

**Angular** (standalone component)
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
  provider = new HttpFileProvider({ baseUrl: 'http://localhost:8081/api/files' });
  onSelect(item: unknown) { console.log(item); }
}
```

Open your page. You should see the folder tree, the file list, a search box, filters and a details panel. If the list stays empty or shows an error, see [Troubleshooting](#troubleshooting).

### A3. Browse Azure Blob or S3 instead of local disk

Only the backend's settings change. The component code stays the same. Use read-only credentials.

| Storage | Python | .NET | Java |
|---|---|---|---|
| Azure Blob | `STORAGE_PROVIDER=azure` `AZURE_STORAGE_CONNECTION_STRING=...` `AZURE_CONTAINER=files` | `Storage__Provider=azure` `Storage__AzureConnectionString=...` `Storage__AzureContainer=files` | `STORAGE_PROVIDER=azure` `STORAGE_AZURECONNECTIONSTRING=...` `STORAGE_AZURECONTAINER=files` |
| AWS S3 | `STORAGE_PROVIDER=s3` `S3_BUCKET=my-bucket` `S3_REGION=eu-west-1` | `Storage__Provider=s3` `Storage__S3Bucket=...` `Storage__S3Region=...` | `STORAGE_PROVIDER=s3` `STORAGE_S3BUCKET=...` `STORAGE_S3REGION=...` |

S3 credentials come from the normal AWS credential chain (environment, profile, role). More options and the safety notes are in [backend/README.md](../backend/README.md).

### A4. Try the demo apps from this repository

```bash
npm install && npm run build:core
npm run dev -w @kanoza/file-explorer-react            # http://localhost:5173
npm run dev -w @kanoza/file-explorer-vue -- --port 5174
cd packages/angular && npx ng serve                   # http://localhost:4200
```

They use built-in sample data. Add `?api=http://localhost:8081/api/files` to the URL to use a running backend, and `&mode=dark` for the dark theme.

---

## Route B: bring your own API

First decide which case you are in.

| Your API | Use |
|---|---|
| Already returns our JSON shape on three GET routes (or you can add them) | [B1: `HttpFileProvider`](#b1-your-api-matches-our-contract) |
| Different routes, field names or paging style | [B2: write a provider](#b2-your-api-is-different-write-a-provider) |
| Not HTTP at all (SDK call, GraphQL, local store) | [B2](#b2-your-api-is-different-write-a-provider), same idea |

### The contract (B1)

All requests are `GET`. All responses are JSON. Paths use `/`, have no leading slash, and `""` is the root.

| Request | Response | Required? |
|---|---|---|
| `GET {base}?path=a/b&token=t` | `{ "path": "a/b", "items": [FileItem], "nextToken": "..." }` | **Yes** |
| `GET {base}/search?q=text&path=a/b` | `{ "path": "a/b", "items": [FileItem] }` | No |
| `GET {base}/metadata?path=a/b/c.pdf` | one `FileItem` | No |

`{base}` is the `baseUrl` you give to `HttpFileProvider`, for example `https://api.example.com/api/files`.

A **`FileItem`**:

```json
{
  "name": "Report.pdf",
  "path": "Documents/Report.pdf",
  "isFolder": false,
  "size": 482113,
  "modified": "2026-03-14T09:30:00Z",
  "created": "2026-03-01T08:00:00Z",
  "contentType": "application/pdf",
  "metadata": { "Storage class": "STANDARD", "ETag": "9b2c..." }
}
```

| Field | Required | Notes |
|---|---|---|
| `name` | yes | Shown in the list. |
| `path` | yes | Full path from the root; this is what the component sends back to you. |
| `isFolder` | yes | `true` for folders. |
| `size` | no | Bytes. Leave out for folders. |
| `modified`, `created` | no | ISO-8601 strings. |
| `contentType` | no | Helps pick the icon and shows in details. |
| `metadata` | no | String-to-string map. Every entry appears in the details panel (Azure tier, S3 storage class, owner, and so on). |

Rules your API should follow:

- **Folders first, sorted by name** is nice but not required; the component sorts for you.
- **Paging:** return `nextToken` when there is more. The component shows a "Load more" row and sends the token back as `token`. Leave `nextToken` out on the last page.
- **Search:** `search` should be recursive under `path` and cap its results (we use 200). If you do not provide it, the search box filters only the open folder.
- **Errors:** return a non-2xx status (`400` bad path, `404` missing). The component shows `File API error <status>`.
- **Read-only:** do not add write routes for this component. Give the storage credential read-only access too.

Then use it exactly as in [A2](#a2-show-the-component-in-your-app), with your own `baseUrl`:

```ts
const provider = new HttpFileProvider({ baseUrl: 'https://api.example.com/api/files' });
```

To see how a finished server looks, read one of the samples: [Python](../backend/python/app/main.py), [C#](../backend/dotnet/FileExplorer.Api/FileEndpoints.cs), [Java](../backend/java/src/main/java/com/kanoza/fileexplorer/web/FileController.java).

### B2: your API is different, write a provider

A provider is any object with this shape (only `list` is required):

```ts
import type { FileProvider, FileItem } from '@kanoza/file-explorer-core';

interface FileProvider {
  list(path: string, token?: string): Promise<{ items: FileItem[]; nextToken?: string }>;
  search?(query: string, path: string): Promise<FileItem[]>;
  getMetadata?(path: string): Promise<FileItem>;
}
```

#### Step 1: map one listing

Suppose your API is `GET /v2/folders/{id}/entries?cursor=...` and returns:

```json
{ "entries": [ { "id": "7", "title": "Report.pdf", "kind": "file", "bytes": 482113, "updatedAt": "2026-03-14T09:30:00Z" } ],
  "cursor": "abc" }
```

```ts
import type { FileProvider, FileItem } from '@kanoza/file-explorer-core';

const toItem = (e: any, parent: string): FileItem => ({
  name: e.title,
  path: parent ? `${parent}/${e.title}` : e.title,   // must be the full path from the root
  isFolder: e.kind === 'folder',
  size: e.kind === 'folder' ? undefined : e.bytes,
  modified: e.updatedAt,
});

export const myProvider: FileProvider = {
  async list(path, token) {
    const url = `/v2/folders/${encodeURIComponent(path || 'root')}/entries` + (token ? `?cursor=${token}` : '');
    const res = await fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new Error(`Listing failed: ${res.status}`);   // shown in the component
    const body = await res.json();
    return { items: body.entries.map((e: any) => toItem(e, path)), nextToken: body.cursor };
  },
};
```

Pass it as the `provider`, same as in A2. It already works for browsing, paging and filters.

#### Step 2 (optional): search

```ts
  async search(query, path) {
    const res = await fetch(`/v2/search?q=${encodeURIComponent(query)}&under=${encodeURIComponent(path)}`);
    if (!res.ok) throw new Error(`Search failed: ${res.status}`);
    return (await res.json()).hits.map((h: any) => toItem(h, h.parentPath));
  },
```

When `search` exists, typing in the search box calls it after a short pause. Clearing the box brings the full list back.

#### Step 3 (optional): richer details

```ts
  async getMetadata(path) {
    const res = await fetch(`/v2/items?path=${encodeURIComponent(path)}`);
    const e = await res.json();
    return { ...toItem(e, path.split('/').slice(0, -1).join('/')), metadata: { Owner: e.owner, Version: String(e.version) } };
  },
```

Called when the user picks a file. Without it the details panel shows what `list` returned.

#### Not an HTTP API?

The component does not care how you get the data. Return the same objects from an SDK call, a GraphQL query or an in-memory list. For tests and prototypes, `MemoryFileProvider` takes a flat array of `FileItem` and derives folders from the paths:

```ts
import { MemoryFileProvider } from '@kanoza/file-explorer-core';
const provider = new MemoryFileProvider([
  { name: 'a.txt', path: 'docs/a.txt', isFolder: false, size: 12 },
  { name: 'b.png', path: 'docs/b.png', isFolder: false, size: 340 },
]);
```

### Check your API before wiring the UI

```bash
curl "https://api.example.com/api/files?path="                  # root listing
curl "https://api.example.com/api/files?path=Documents"          # a folder
curl "https://api.example.com/api/files/search?q=report&path="   # search (if provided)
curl "https://api.example.com/api/files/metadata?path=Documents/Report.pdf"
```

Checklist:

- [ ] Root listing works with `path=` (empty).
- [ ] Every item has `name`, `path`, `isFolder`.
- [ ] `path` of a folder item, sent back as `?path=`, lists that folder.
- [ ] Dates are ISO-8601.
- [ ] With more than one page, `nextToken` is returned and works as `token`.
- [ ] A missing folder returns `404`, not `200` with an empty list.
- [ ] Browser calls are allowed by CORS (see below).

---

## Authentication

The samples have none, so add it to your API. The component sends whatever headers you configure:

```ts
// Static token
new HttpFileProvider({ baseUrl, headers: { Authorization: `Bearer ${token}` } });

// Token that changes: pass your own fetch
new HttpFileProvider({
  baseUrl,
  fetch: async (url, init) => fetch(url, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${await getFreshToken()}` }, credentials: 'include' }),
});
```

In a custom provider (B2) you control the request, so use your normal API client or interceptors.

Where to enforce it on the sample backends: a FastAPI dependency (`app/main.py`), `.RequireAuthorization()` on the route group (`FileEndpoints.cs`), or Spring Security on `/api/**`.

## CORS

If the page and the API are on different origins, the API must allow the page's origin. The samples allow the Vite and Angular dev servers by default. Change it with `CORS_ORIGINS` (Python, Java: comma separated) or `Storage:CorsOrigins` (.NET). Serving the API under the same origin as your app (a reverse proxy at `/api`) avoids CORS entirely.

## Theme and customization

- `mode`: `light`, `dark` or `auto` (follows the operating system).
- Brand colours: write a CSS class that sets the `--kfe-*` tokens and pass it as `themeClass`. See [Branding](../README.md#branding).
- File type icons and filter groups: pass an `IconRegistry`, see [File type icons](../README.md#file-type-icons).

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Empty list, red error text | The API call failed. Open the browser Network tab and look at the `files?path=` request. |
| Console shows a CORS error | Allow your page's origin on the API ([CORS](#cors)). |
| `File API error 401/403` | Missing or expired credentials. Check the `headers` or custom `fetch`. |
| `File API error 404` on the first load | Wrong `baseUrl`, or the `path=` root request is not handled. Check it with `curl`. |
| Folder opens but shows the same files | Item `path` is not the full path from the root (for example only the name). |
| Click on a folder does nothing | `isFolder` is missing or `false` for folders. |
| Dates show as blank or "Invalid" | Use ISO-8601 strings such as `2026-03-14T09:30:00Z`. |
| No icons, plain squares | The icon sprite is injected when the component mounts; make sure `file-explorer.css` is loaded and nothing strips inline SVG (strict CSP). |
| Looks unstyled | Load Bootstrap, Bootstrap Icons and `file-explorer.css` (all three). |
| Search box only filters the open folder | The provider has no `search`, or the API has no `/search` route. That is the intended fallback. |
| Angular: component does not render | Add `FileExplorerComponent` to the component's `imports`, and give it a `provider` input. |
| The list refreshes every render (React/Vue) | The provider is created inside the render. Create it once. |

If you are still stuck, [open an issue](https://github.com/RahulSolanki1487/kanoza-file-explorer/issues) with the failing request and response.
