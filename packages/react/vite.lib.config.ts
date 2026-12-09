import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Library build: ESM bundle of src/lib. Declarations come from `tsc -p tsconfig.build.json`.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: 'src/lib/index.ts', formats: ['es'], fileName: () => 'index.js' },
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', '@kanoza/file-explorer-core'] },
    sourcemap: true,
  },
});
