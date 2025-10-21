import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true
  },
  server: {
    port: 3000,
    open: true,
    host: true
  },
  optimizeDeps: {
    include: ['matter-js', 'pixi.js', 'konva', 'd3', 'animejs', 'mathjs']
  },
  resolve: {
    alias: {
      '@': '/src'
    }
  }
});
