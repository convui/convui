import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, test } from 'vitest'

const require = createRequire(import.meta.url)

type ConditionalEntry = { types?: string; import?: string }

function readPackage(pkg: string): {
  dir: string
  json: { exports?: Record<string, string | ConditionalEntry> }
} {
  const pkgJsonPath = require.resolve(`${pkg}/package.json`)
  return { dir: dirname(pkgJsonPath), json: require(pkgJsonPath) }
}

function resolveExport(pkg: string, subpath = '.'): string {
  const pkgJsonPath = require.resolve(`${pkg}/package.json`)
  const pkgDir = dirname(pkgJsonPath)
  const pkgJson = require(pkgJsonPath) as {
    exports?: Record<string, string | { import?: string; types?: string }>
    main?: string
  }
  const entry = pkgJson.exports?.[subpath]
  if (typeof entry === 'string') {
    return join(pkgDir, entry)
  }
  if (entry && typeof entry === 'object' && entry.import) {
    return join(pkgDir, entry.import)
  }
  if (subpath === '.' && pkgJson.main) {
    return join(pkgDir, pkgJson.main)
  }
  throw new Error(`Cannot resolve export ${pkg}${subpath === '.' ? '' : subpath}`)
}

describe('package entrypoint resolution (dist)', () => {
  test.each([['@convui/protocol'], ['@convui/core'], ['@convui/vue'], ['@convui/ui']] as const)(
    '%s resolves to dist/index.js',
    (pkg) => {
      const resolved = resolveExport(pkg)
      expect(resolved.replace(/\\/g, '/')).toMatch(/\/dist\/index\.js$/)
      expect(existsSync(resolved)).toBe(true)
    },
  )

  test.each([['@convui/protocol'], ['@convui/core'], ['@convui/vue'], ['@convui/ui']] as const)(
    '%s root export lists `types` first and both files exist',
    (pkg) => {
      const { dir, json } = readPackage(pkg)
      const entry = json.exports?.['.']
      expect(typeof entry).toBe('object')
      const conditions = entry as ConditionalEntry
      expect(Object.keys(conditions)[0]).toBe('types')
      expect(conditions.types).toMatch(/\.d\.ts$/)
      expect(existsSync(join(dir, conditions.types!))).toBe(true)
      expect(existsSync(join(dir, conditions.import!))).toBe(true)
    },
  )

  test('bare specifiers resolve through `exports` to the same dist modules', async () => {
    const byName = await import('@convui/vue')
    const byPath = await import(pathToFileURL(resolveExport('@convui/vue')).href)
    expect(byName.useConversation).toBe(byPath.useConversation)
  })

  test.each([['@convui/vue/src/index'], ['@convui/vue/dist/index.js'], ['@convui/core/src/index']])(
    'deep import %s is blocked by the exports map',
    async (specifier) => {
      await expect(import(/* @vite-ignore */ specifier)).rejects.toThrow()
    },
  )

  test('@convui/ui CSS entrypoints resolve', () => {
    expect(resolveExport('@convui/ui', './style.css')).toMatch(/style\.css$/)
    expect(resolveExport('@convui/ui', './fonts.css')).toMatch(/fonts\.css$/)
    expect(resolveExport('@convui/ui', './themes/default.css')).toMatch(/default\.css$/)
    expect(resolveExport('@convui/ui', './themes/dark.css')).toMatch(/dark\.css$/)
  })

  test('runtime imports load from compiled entrypoints', async () => {
    const protocol = await import(pathToFileURL(resolveExport('@convui/protocol')).href)
    const core = await import(pathToFileURL(resolveExport('@convui/core')).href)
    const vue = await import(pathToFileURL(resolveExport('@convui/vue')).href)
    const ui = await import(pathToFileURL(resolveExport('@convui/ui')).href)

    expect(protocol.PROTOCOL_VERSION).toBe(1)
    expect(core.CORE_PACKAGE).toBe('@convui/core')
    expect(vue.VUE_PACKAGE).toBe('@convui/vue')
    expect(ui.UI_PACKAGE).toBe('@convui/ui')
  })
})
