/**
 * Publish-readiness checks for the public packages, run against the built `dist`.
 *
 * - Every `exports` target (JS, types, CSS, fonts) and `main` / `module` / `types` exists.
 * - Internal `@convui/*` packages are peers (one copy per application), never `dependencies`.
 * - Every bare import left in a built JS entry is a declared peer (nothing bundled by accident,
 *   nothing imported that the consumer is not asked to install).
 * - README, LICENSE and repository metadata are present.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, test } from 'vitest'

const require = createRequire(import.meta.url)

const PUBLIC_PACKAGES = ['@convui/protocol', '@convui/core', '@convui/vue', '@convui/ui'] as const

/** Bare imports each built entry is expected to keep external. */
const EXPECTED_RUNTIME_IMPORTS: Record<(typeof PUBLIC_PACKAGES)[number], string[]> = {
  '@convui/protocol': ['zod'],
  // core only uses zod types (`import type`), so no runtime zod import.
  '@convui/core': ['@convui/protocol'],
  '@convui/vue': ['@convui/core', '@convui/protocol', 'vue'],
  '@convui/ui': ['@convui/core', '@convui/protocol', '@convui/vue', 'vue', 'zod'],
}

type ExportEntry = string | null | { [condition: string]: ExportEntry }

interface Manifest {
  name: string
  version: string
  license?: string
  main?: string
  module?: string
  types?: string
  files?: string[]
  exports?: Record<string, ExportEntry>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  engines?: Record<string, string>
  repository?: { type?: string; url?: string; directory?: string }
  homepage?: string
  bugs?: { url?: string }
}

function packageDir(pkg: string): string {
  return dirname(require.resolve(`${pkg}/package.json`))
}

function manifest(pkg: string): Manifest {
  return JSON.parse(readFileSync(join(packageDir(pkg), 'package.json'), 'utf8')) as Manifest
}

function exportTargets(entry: ExportEntry): string[] {
  if (entry === null) return []
  if (typeof entry === 'string') return [entry]
  return Object.values(entry).flatMap(exportTargets)
}

/** Package name of a bare import specifier (`zod/v4` → `zod`, `@scope/a/b` → `@scope/a`). */
function packageNameOf(specifier: string): string {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier)
}

function bareImports(code: string): string[] {
  const specifiers = new Set<string>()
  const patterns = [
    /\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g,
    /\bexport\s*[\w*{}\s,$]+?\s*from\s*["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      const specifier = match[1]
      if (specifier && !specifier.startsWith('.') && !specifier.startsWith('node:')) {
        specifiers.add(packageNameOf(specifier))
      }
    }
  }
  return [...specifiers].sort()
}

describe.each(PUBLIC_PACKAGES)('%s package manifest', (pkg) => {
  const dir = packageDir(pkg)
  const json = manifest(pkg)

  test('every exports target exists in the package', () => {
    const targets = Object.entries(json.exports ?? {}).flatMap(([subpath, entry]) =>
      exportTargets(entry).map((target) => ({ subpath, target })),
    )
    expect(targets.length).toBeGreaterThan(0)
    const missing = targets.filter(({ target }) => !existsSync(join(dir, target)))
    expect(missing).toEqual([])
  })

  test('main / module / types exist', () => {
    for (const field of [json.main, json.module, json.types]) {
      expect(field).toBeTypeOf('string')
      expect(existsSync(join(dir, field as string))).toBe(true)
    }
  })

  test('ESM exports expose a "default" condition after "import"', () => {
    const root = json.exports?.['.']
    expect(root && typeof root === 'object').toBe(true)
    const conditions = Object.keys(root as object)
    expect(conditions[0]).toBe('types')
    expect(conditions).toContain('import')
    expect(conditions.at(-1)).toBe('default')
  })

  test('internal @convui/* packages are peers, not dependencies', () => {
    const dependencies = Object.keys(json.dependencies ?? {})
    expect(dependencies.filter((name) => name.startsWith('@convui/'))).toEqual([])
    for (const [name, range] of Object.entries(json.peerDependencies ?? {})) {
      if (name.startsWith('@convui/')) {
        expect(range, `${name} peer range`).toBe('workspace:^')
        expect(json.devDependencies?.[name], `${name} devDependency`).toBe('workspace:^')
      }
    }
  })

  test('zod is a peer (single copy shared with the host), kept in devDependencies', () => {
    if (pkg === '@convui/vue') {
      expect(json.peerDependencies?.zod).toBeUndefined()
      return
    }
    expect(json.dependencies?.zod).toBeUndefined()
    expect(json.peerDependencies?.zod).toMatch(/^\^4\./)
    expect(json.devDependencies?.zod).toBe(json.peerDependencies?.zod)
  })

  test('built JS only imports declared peers (nothing bundled or undeclared)', () => {
    const entry = join(dir, json.module ?? 'dist/index.js')
    const imports = bareImports(readFileSync(entry, 'utf8'))
    const declared = new Set([
      ...Object.keys(json.dependencies ?? {}),
      ...Object.keys(json.peerDependencies ?? {}),
    ])
    expect(imports.filter((name) => !declared.has(name))).toEqual([])
    // Runtime peers must stay external imports, not be inlined into dist (e.g. zod in ui).
    expect(imports).toEqual(EXPECTED_RUNTIME_IMPORTS[pkg])
  })

  test('README, LICENSE, engines and repository metadata are published', () => {
    expect(existsSync(join(dir, 'README.md'))).toBe(true)
    expect(readFileSync(join(dir, 'LICENSE'), 'utf8')).toMatch(/^MIT License/)
    expect(json.files).toEqual(expect.arrayContaining(['dist', 'README.md', 'LICENSE']))
    expect(json.engines?.node).toBe('>=22')
    expect(json.repository).toEqual({
      type: 'git',
      url: 'git+https://github.com/convui/convui.git',
      directory: `packages/${pkg.replace('@convui/', '')}`,
    })
    expect(json.homepage).toMatch(/^https:\/\/github\.com\/convui\/convui\//)
    expect(json.bugs?.url).toBe('https://github.com/convui/convui/issues')
  })
})

describe('@convui/ui assets and licensing', () => {
  const dir = packageDir('@convui/ui')
  const json = manifest('@convui/ui')

  test('declares both the code (MIT) and the bundled font (OFL-1.1) licenses', () => {
    expect(json.license).toBe('MIT AND OFL-1.1')
    expect(readFileSync(join(dir, 'dist/fonts/OFL.txt'), 'utf8')).toMatch(
      /SIL Open Font License, Version 1\.1/,
    )
  })

  test('font stylesheets reference font files that exist next to them', () => {
    for (const subpath of ['./fonts.css', './fonts-static.css']) {
      const target = exportTargets(json.exports?.[subpath] ?? null)[0]
      expect(target, subpath).toBeTypeOf('string')
      const cssPath = join(dir, target as string)
      const urls = [...readFileSync(cssPath, 'utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map(
        (match) => match[1] as string,
      )
      expect(urls.length, subpath).toBeGreaterThan(0)
      for (const url of urls) {
        expect(existsSync(join(dirname(cssPath), url)), `${subpath} → ${url}`).toBe(true)
      }
    }
  })

  test('dist ships the hand-written declarations', () => {
    expect(readFileSync(join(dir, 'dist/index.d.ts'), 'utf8')).toBe(
      readFileSync(join(dir, 'src/public.d.ts'), 'utf8'),
    )
  })
})
