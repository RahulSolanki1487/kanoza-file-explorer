# @kanoza/file-explorer-vue

Read-only file explorer for **Vue 3**. Bootstrap 5, Outlook light/dark theme (rebrandable with one CSS class), file-type icons, search, filters, grid/list views and a metadata panel. Browses Azure Blob Storage, AWS S3 or a local disk through a small HTTP API.

```bash
npm install @kanoza/file-explorer-vue bootstrap bootstrap-icons
```

```vue
<script setup lang="ts">
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@kanoza/file-explorer-core/file-explorer.css';
import { HttpFileProvider } from '@kanoza/file-explorer-core';
import { FileExplorer } from '@kanoza/file-explorer-vue';

const provider = new HttpFileProvider({ baseUrl: '/api/files' });
</script>

<template>
  <FileExplorer :provider="provider" mode="auto" height="600px" @select="(item) => console.log(item)" />
</template>
```

Props: `provider` (required), `themeClass`, `mode` (`light` | `dark` | `auto`), `initialPath`, `rootName`, `icons`, `height`. Event: `select`.

## Docs, screenshots and backends

Full documentation, screenshots and reference backends (Python, C# and Java) are in the [repository](https://github.com/RahulSolanki1487/kanoza-file-explorer#readme).

## License

MIT
