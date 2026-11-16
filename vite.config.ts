import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { contentPlugin } from './scripts/content/vite-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [contentPlugin(), react(), tailwindcss(), cloudflare()],
  worker: { format: 'es' },
})
