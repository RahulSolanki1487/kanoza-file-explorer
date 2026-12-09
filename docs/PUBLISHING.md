# Publishing to npm

Four packages are published, all public, all at the same version:

| Package | Source | Published from |
|---|---|---|
| `@kanoza/file-explorer-core` | `packages/core` | `packages/core` |
| `@kanoza/file-explorer-react` | `packages/react` | `packages/react` |
| `@kanoza/file-explorer-vue` | `packages/vue` | `packages/vue` |
| `@kanoza/file-explorer-angular` | `packages/angular/lib` (builds `src/lib`) | `packages/angular/lib/dist` |

`packages/angular` itself is the private demo app (`@kanoza/file-explorer-angular-demo`).

## One-time setup

1. Create the `kanoza` organisation (or use a user scope you own) on npmjs.com, so the `@kanoza` scope exists.
2. `npm login`, or create an automation token and save it as the GitHub secret `NPM_TOKEN`.

## Release

1. Bump the version in the four `package.json` files (`packages/core`, `react`, `vue`, `angular/lib`) and the `@kanoza/file-explorer-core` dependency range in the other three if the minor version changes.
2. `npm ci && npm run build:core && npm test && npm run build:libs`
3. Check what ships: `npm pack --dry-run -w @kanoza/file-explorer-core` (repeat for react and vue; for Angular run it inside `packages/angular/lib/dist`).
4. Publish by creating a GitHub release (the `Publish to npm` workflow runs), or by hand, core first:

```bash
npm publish -w @kanoza/file-explorer-core
npm publish -w @kanoza/file-explorer-react -w @kanoza/file-explorer-vue
cd packages/angular/lib/dist && npm publish
```

`prepublishOnly` rebuilds and tests core, React and Vue. Publishing straight from `packages/angular/lib` is blocked on purpose: only the built `dist` folder is a valid Angular package.
