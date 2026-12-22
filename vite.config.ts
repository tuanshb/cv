import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './sw/plugin.ts'

export default defineConfig({
  // Đường dẫn tương đối để cùng một bản build chạy được trên Cloudflare Pages lẫn GitHub Pages.
  base: './',
  plugins: [react(), tailwindcss(), serviceWorker()],
  test: { include: ['tests/**/*.test.ts'] },
})
