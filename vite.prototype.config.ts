import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'

// PROTOTYPE build: the look test page as one self-contained HTML file (assets inlined as data URIs).
export default defineConfig({
  plugins: [viteSingleFile()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2022',
    outDir: 'dist-prototype',
    assetsInlineLimit: 100_000_000,
    rollupOptions: { input: 'prototype-look.html' },
    reportCompressedSize: false,
  },
})
