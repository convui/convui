import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@convui/protocol': resolve(__dirname, '../../packages/protocol/src'),
      '@convui/core': resolve(__dirname, '../../packages/core/src'),
      '@convui/vue': resolve(__dirname, '../../packages/vue/src'),
      '@convui/ui/fonts.css': resolve(__dirname, '../../packages/ui/src/assets/fonts/fonts.css'),
      '@convui/ui': resolve(__dirname, '../../packages/ui/src'),
    },
  },
  server: {
    port: 5173,
  },
})
