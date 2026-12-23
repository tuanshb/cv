import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './sw/plugin.ts'

export default defineConfig({
  // Đường dẫn tương đối để cùng một bản build chạy được trên Cloudflare Pages lẫn GitHub Pages.
  base: './',
  plugins: [react(), tailwindcss(), serviceWorker()],
  // Vài bài kiểm tra quét toàn bộ bài học, máy bận có thể vượt mức mặc định 5 giây.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
})
