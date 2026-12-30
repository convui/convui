import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'ConvuiUI',
      formats: ['es'],
      fileName: 'index',
    },
    rollupOptions: {
      external: ['vue', '@convui/vue', '@convui/protocol', '@convui/core'],
      output: {
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] ?? assetInfo.name ?? ''
          if (name.endsWith('.css')) return 'style.css'
          if (/\.(woff2?|ttf|otf)$/i.test(name)) return 'fonts/[name][extname]'
          return 'assets/[name]-[hash][extname]'
        },
      },
    },
    cssCodeSplit: false,
    sourcemap: true,
  },
})
