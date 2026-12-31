/**
 * Checks for the VitePress docs shell (`apps/docs/.vitepress`).
 *
 * `apps/docs` has no test runner of its own, so these checks live with the
 * playground tests, which already run in `pnpm test`. They read the real files.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { themeDeclarations } from '../../docs/.vitepress/theme/themeDeclarations'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const read = (relative: string) => readFileSync(join(REPO, relative), 'utf8')

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Declarations of the first top-level rule whose prelude is exactly `selector`. */
function block(css: string, selector: string): Map<string, string> {
  const source = stripComments(css)
  const escaped = selector
    .split(',')
    .map((part) => part.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s*,\\s*')
  const pattern = new RegExp(`(^|[};])\\s*${escaped}\\s*\\{`)
  const match = pattern.exec(source)
  if (!match) throw new Error(`Rule ${selector} not found`)
  const open = source.indexOf('{', match.index + match[0].length - 1)
  const close = source.indexOf('}', open)
  const map = new Map<string, string>()
  for (const raw of source.slice(open + 1, close).split(';')) {
    const index = raw.indexOf(':')
    if (index === -1) continue
    map.set(
      raw.slice(0, index).trim(),
      raw
        .slice(index + 1)
        .trim()
        .replace(/\s+/g, ' '),
    )
  }
  return map
}

type Rgba = [number, number, number, number]

const NAMED: Record<string, Rgba> = {
  black: [0, 0, 0, 1],
  white: [255, 255, 255, 1],
  transparent: [0, 0, 0, 0],
}

function parseHex(value: string): Rgba {
  const hex = value.slice(1)
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).concat(1) as Rgba
}

function splitTopLevel(value: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const char of value) {
    if (char === '(') depth += 1
    if (char === ')') depth -= 1
    if (char === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else current += char
  }
  parts.push(current.trim())
  return parts
}

function resolveColor(value: string, scope: Map<string, string>, depth = 0): Rgba {
  if (depth > 20) throw new Error(`var() cycle at ${value}`)
  const v = value.trim()
  if (v.startsWith('#')) return parseHex(v)
  const named = NAMED[v]
  if (named) return named
  const variable = /^var\((--[\w-]+)\)$/.exec(v)
  if (variable) {
    const next = scope.get(variable[1]!)
    if (!next) throw new Error(`Undefined ${variable[1]}`)
    return resolveColor(next, scope, depth + 1)
  }
  const mix = /^color-mix\((.*)\)$/.exec(v)
  if (mix) {
    const [space, first, second] = splitTopLevel(mix[1]!)
    expect(space).toBe('in srgb')
    const parse = (part: string): [Rgba, number | null] => {
      const m = /^(.*?)(?:\s+([\d.]+)%)?$/.exec(part)!
      return [resolveColor(m[1]!, scope, depth + 1), m[2] ? Number(m[2]) / 100 : null]
    }
    const [a, pa] = parse(first!)
    const [b, pb] = parse(second!)
    const wa = pa ?? 1 - (pb ?? 0.5)
    const wb = pb ?? 1 - wa
    // Premultiplied alpha, as in CSS Color 5.
    const alpha = a[3] * wa + b[3] * wb
    const channel = (i: number) =>
      alpha === 0 ? 0 : (a[i]! * a[3] * wa + b[i]! * b[3] * wb) / alpha
    return [channel(0), channel(1), channel(2), alpha]
  }
  throw new Error(`Unsupported color ${v}`)
}

function luminance([r, g, b]: Rgba): number {
  const f = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const customCss = read('apps/docs/.vitepress/theme/custom.css')
const primitives = block(
  read('packages/ui/src/themes/primitives.css'),
  '.convui-theme, .convui-theme--default, .convui-theme--dark',
)
// Light semantic roles of the default theme (`.convui-theme` sits on <html>).
const semantic = block(
  read('packages/ui/src/themes/default.css'),
  '.convui-theme, .convui-theme--default',
)
const light = block(customCss, ':root')
const darkOverrides = block(customCss, '.dark')

const scopes = {
  light: new Map([...primitives, ...semantic, ...light]),
  dark: new Map([...primitives, ...semantic, ...light, ...darkOverrides]),
}

describe('docs shell palette (custom.css)', () => {
  it('reads the @convui/ui palette instead of duplicating hex values', () => {
    for (const declarations of [light, darkOverrides]) {
      for (const [name, value] of declarations) {
        expect(value, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
      }
    }
  })

  for (const [mode, scope] of Object.entries(scopes)) {
    const color = (name: string) => resolveColor(`var(${name})`, scope)

    it(`brand buttons reach 4.5:1 in ${mode} (default, hover, active)`, () => {
      const pairs = [
        ['--vp-button-brand-text', '--vp-c-brand-3'],
        ['--vp-button-brand-hover-text', '--vp-c-brand-2'],
        ['--vp-button-brand-active-text', '--vp-c-brand-1'],
      ] as const
      for (const [text, fill] of pairs) {
        expect(contrast(color(text), color(fill)), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`text roles reach 4.5:1 on every ${mode} background`, () => {
      for (const text of ['--vp-c-text-1', '--vp-c-text-2', '--vp-c-text-3']) {
        for (const bg of ['--vp-c-bg', '--vp-c-bg-alt', '--vp-c-bg-soft', '--vp-c-bg-elv']) {
          expect(contrast(color(text), color(bg)), `${text} on ${bg}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }
})

describe('docs and playground brand assets', () => {
  const brand = 'packages/ui/src/assets/brand'
  const sources = new Map(
    readdirSync(join(REPO, brand)).map((name) => [read(`${brand}/${name}`), name]),
  )
  const copies = [
    'apps/docs/public/favicon.svg',
    'apps/docs/public/favicon-dark.svg',
    'apps/playground/public/favicon.svg',
    'apps/playground/public/favicon-dark.svg',
    ...['apps/docs/public/brand', 'apps/playground/public/brand'].flatMap((dir) =>
      readdirSync(join(REPO, dir)).map((name) => `${dir}/${name}`),
    ),
  ]

  it.each(copies)('%s is an unmodified copy of a @convui/ui brand asset', (copy) => {
    expect(sources.has(read(copy))).toBe(true)
  })
})

describe('FoundationsExplorer theme parser', () => {
  it('skips at-rule blocks but keeps rules that follow them', () => {
    const css = `
      .convui-theme { --convui-a: 1px; /* --convui-commented: x; */ }
      @media (prefers-reduced-motion: reduce) { .convui-theme { --convui-a: 0ms; --convui-b: 2; } }
      .convui-theme { --convui-c: var(--convui-a) }
    `
    expect([...themeDeclarations(css)]).toEqual([
      ['--convui-a', '1px'],
      ['--convui-c', 'var(--convui-a)'],
    ])
  })

  it('reads the real default theme without reduced-motion overrides', () => {
    const tokens = themeDeclarations(read('packages/ui/src/themes/default.css'))
    expect(tokens.get('--convui-duration-fast')).not.toBe('0ms')
    expect(tokens.get('--convui-primary')).toBe('var(--convui-color-ardosia-600)')
  })
})
