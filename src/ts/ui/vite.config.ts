import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { sharedModules } from './vite.plugins';

// The development server port can be imposed by Aspire through PORT; 5173 otherwise.
const DEFAULT_DEV_PORT = 5173;
// MapLibre alone is over 1 MB.
const CHUNK_SIZE_WARNING_LIMIT_KB = 1280;

export default defineConfig({
  // Relative paths: the packaged desktop app serves the built files through its own protocol.
  base: './',
  plugins: [react(), sharedModules()],
  server: {
    port: Number(process.env.PORT ?? DEFAULT_DEV_PORT),
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // One bundle read from the local disk by the desktop app: its size matters less than on the web.
    chunkSizeWarningLimit: CHUNK_SIZE_WARNING_LIMIT_KB,
  },
});
