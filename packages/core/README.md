# @kanoza/file-explorer-core

Framework-neutral logic behind the Kanoza read-only file explorer: view-model store, search, filters, sort, paging, file-type icons, Outlook light/dark theme CSS and an HTTP provider. Most apps install a framework package instead: [React](https://www.npmjs.com/package/@kanoza/file-explorer-react), [Vue](https://www.npmjs.com/package/@kanoza/file-explorer-vue) or [Angular](https://www.npmjs.com/package/@kanoza/file-explorer-angular).

```bash
npm install @kanoza/file-explorer-core
```

```ts
import { HttpFileProvider, FileExplorerStore } from '@kanoza/file-explorer-core';
import '@kanoza/file-explorer-core/file-explorer.css';

const provider = new HttpFileProvider({ baseUrl: '/api/files', headers: { Authorization: `Bearer ${token}` } });
const store = new FileExplorerStore({ provider });
store.subscribe(() => console.log(store.state.visibleItems));
await store.init();
```

The provider contract is read-only: `list(path, token?)`, optional `search(query, path)` and `getMetadata(path)`. There are no write methods.

## Docs, screenshots and backends

Full documentation, screenshots and reference backends (Python, C# and Java) are in the [repository](https://github.com/RahulSolanki1487/kanoza-file-explorer#readme).

## License

MIT
