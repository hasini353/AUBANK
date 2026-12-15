import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'AUCompassWidget',
      formats: ['es', 'umd'],
      fileName: (format) => `au-compass-widget.${format}.js`,
    },
    sourcemap: true,
    minify: 'esbuild',
  },
});
