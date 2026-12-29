import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '^/webhook/': { target: 'http://localhost:8002', changeOrigin: true },
      '^/notification/': { target: 'http://localhost:8002', changeOrigin: true },
      '^/task/': { target: 'http://localhost:8002', changeOrigin: true },
      '^/dashboard/summary$': { target: 'http://localhost:8002', changeOrigin: true },
      '/auth': {
        target: 'http://localhost:8002',
        changeOrigin: true,
      },
      '^/workspace(/|$)': {
        target: 'http://localhost:8002',
        changeOrigin: true,
      },
    },
  },
})