import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Library build: ESM bundle of src/lib. Declarations come from `vue-tsc -p tsconfig.build.json`.
export default defineConfig({
  plugins: [vue()],
  build: {
    lib: { entry: 'src/lib/index.ts', formats: ['es'], fileName: () => 'index.js' },
    rollupOptions: { external: ['vue', '@kanoza/file-explorer-core'] },
    sourcemap: true,
  },
});
