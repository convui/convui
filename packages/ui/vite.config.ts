import vue from '@vitejs/plugin-vue'
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const fontsDir = resolve(__dirname, 'src/assets/fonts')
const fontFilePattern = /\.woff2$|^OFL\.txt$|^fonts(-static)?\.css$/

/**
 * Copies the hand-written public declarations and the font entrypoints into `dist`.
 * Runs after every bundle write, so `vite build --watch` (which empties `outDir`)
 * also keeps `dist/index.d.ts` and `dist/fonts/`. Uses Node APIs only (no POSIX `cp`).
 */
function copyPublicFiles(): Plugin {
  let outDir = resolve(__dirname, 'dist')
  return {
    name: 'convui-ui-copy-public-files',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    writeBundle() {
      mkdirSync(join(outDir, 'fonts'), { recursive: true })
      copyFileSync(resolve(__dirname, 'src/public.d.ts'), join(outDir, 'index.d.ts'))
      for (const file of readdirSync(fontsDir)) {
        if (fontFilePattern.test(file)) {
          copyFileSync(join(fontsDir, file), join(outDir, 'fonts', file))
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [vue(), copyPublicFiles()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'ConvuiUI',
      formats: ['es'],
      fileName: 'index',
      // Explicit name of the extracted stylesheet (`exports["./style.css"]`).
      cssFileName: 'style',
    },
    rollupOptions: {
      // Peer dependencies stay external so the consumer's single copy is used
      // (provide/inject keys and registries in @convui/vue, Zod schemas and metadata).
      external: [/^vue($|\/)/, /^@convui\//, /^zod($|\/)/],
      output: {
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] ?? assetInfo.name ?? ''
          if (name.endsWith('.css')) return '[name][extname]'
          if (/\.(woff2?|ttf|otf)$/i.test(name)) return 'fonts/[name][extname]'
          return 'assets/[name]-[hash][extname]'
        },
      },
    },
    cssCodeSplit: false,
    sourcemap: true,
  },
})
