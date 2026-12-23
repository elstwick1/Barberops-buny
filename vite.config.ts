import build from '@hono/vite-build/cloudflare-pages'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [build()],
  build: {
    // Worker bundle: keep a readable size but minify for the edge.
    minify: false
  }
})
