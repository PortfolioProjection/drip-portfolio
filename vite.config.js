import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration for the DRIP Portfolio project.  This is
// intentionally minimal: it enables the React plugin and specifies
// that builds should output to the dist/ directory.  The emptyOutDir
// option ensures the directory is cleared before each build.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});