import { defineConfig } from 'vite'
import { stage06 } from './tools/stage06-plugin.mjs'

export default defineConfig({
  plugins: [stage06()],
  build: {
    rollupOptions: { input: { game: 'index.html', classic: 'classic.html' } }
  }
})
