/**
 * Minimal CSS custom-property cascade used by the F04 token tests.
 *
 * jsdom does not resolve `var()` or inherit custom properties, so the tests parse
 * the real theme files and simulate the parts of the cascade the themes rely on:
 * compound class selectors, specificity, source order, inheritance and `var()`
 * substitution (including fallbacks). `color-mix(in srgb, …)` is evaluated for
 * contrast checks.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const UI_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

export function readUi(relative: string): string {
  return readFileSync(join(UI_ROOT, relative), 'utf8')
}

export type CssRule = {
  selectors: string[]
  media: string | null
  declarations: Map<string, string>
  order: number
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function parseDeclarations(body: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const raw of body.split(';')) {
    const index = raw.indexOf(':')
    if (index === -1) continue
    const name = raw.slice(0, index).trim()
    const value = raw
      .slice(index + 1)
      .trim()
      .replace(/\s+/g, ' ')
    if (name) map.set(name, value)
  }
  return map
}

let ruleOrder = 0

/** Parses top-level rules and rules nested in one level of `@media`. */
export function parseCss(css: string): CssRule[] {
  const source = stripComments(css)
  const rules: CssRule[] = []
  const walk = (text: string, media: string | null) => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open === -1) break
      let prelude = text.slice(i, open).trim()
      // Drop statements such as `@import …;` that precede the block.
      if (prelude.includes(';')) prelude = prelude.slice(prelude.lastIndexOf(';') + 1).trim()
      let depth = 1
      let j = open + 1
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth += 1
        else if (text[j] === '}') depth -= 1
        j += 1
      }
      const body = text.slice(open + 1, j - 1)
      if (prelude.startsWith('@media')) {
        walk(body, prelude.slice('@media'.length).trim())
      } else if (!prelude.startsWith('@')) {
        rules.push({
          selectors: prelude.split(',').map((s) => s.trim()),
          media,
          declarations: parseDeclarations(body),
          order: ruleOrder++,
        })
      }
      i = j
    }
  }
  walk(source, null)
  return rules
}

/** Bundle order used by `@convui/ui` (`index.ts`): primitives, light, dark. */
export function themeRules(): CssRule[] {
  return [
    ...parseCss(readUi('src/themes/primitives.css')),
    ...parseCss(readUi('src/themes/default.css')),
    ...parseCss(readUi('src/themes/dark.css')),
  ]
}

function classesOf(selector: string): string[] | null {
  if (!/^(\.[\w-]+)+$/.test(selector)) return null
  return selector.slice(1).split('.')
}

export type ElementSpec = { classes: string[]; style?: Record<string, string> }

export type ResolveOptions = { media?: string[] }

/**
 * Computes custom properties for the last element of `chain` (outermost first),
 * applying inheritance from each ancestor.
 */
export function computeTokens(
  rules: CssRule[],
  chain: ElementSpec[],
  options: ResolveOptions = {},
): Map<string, string> {
  let inherited = new Map<string, string>()
  for (const element of chain) {
    const declared = new Map<string, { value: string; specificity: number; order: number }>()
    for (const rule of rules) {
      if (rule.media && !(options.media ?? []).includes(rule.media)) continue
      let best = -1
      for (const selector of rule.selectors) {
        const classes = classesOf(selector)
        if (!classes) continue
        if (classes.every((c) => element.classes.includes(c))) {
          best = Math.max(best, classes.length)
        }
      }
      if (best < 0) continue
      for (const [name, value] of rule.declarations) {
        if (!name.startsWith('--')) continue
        const previous = declared.get(name)
        if (
          !previous ||
          best > previous.specificity ||
          (best === previous.specificity && rule.order >= previous.order)
        ) {
          declared.set(name, { value, specificity: best, order: rule.order })
        }
      }
    }
    for (const [name, value] of Object.entries(element.style ?? {})) {
      declared.set(name, { value, specificity: 1000, order: Number.MAX_SAFE_INTEGER })
    }

    const computed = new Map(inherited)
    const resolving = new Set<string>()
    const resolveName = (name: string): string | undefined => {
      const own = declared.get(name)
      if (!own) return inherited.get(name)
      if (computed.has(name) && !resolving.has(name) && resolvedHere.has(name)) {
        return computed.get(name)
      }
      if (resolving.has(name)) throw new Error(`Cyclic custom property: ${name}`)
      resolving.add(name)
      const value = substitute(own.value, resolveName)
      resolving.delete(name)
      computed.set(name, value)
      resolvedHere.add(name)
      return value
    }
    const resolvedHere = new Set<string>()
    for (const name of declared.keys()) resolveName(name)
    inherited = computed
  }
  return inherited
}

/** Substitutes `var(--x, fallback)` references (nested fallbacks supported). */
export function substitute(value: string, lookup: (name: string) => string | undefined): string {
  let out = ''
  let i = 0
  while (i < value.length) {
    const start = value.indexOf('var(', i)
    if (start === -1) {
      out += value.slice(i)
      break
    }
    out += value.slice(i, start)
    let depth = 1
    let j = start + 4
    while (j < value.length && depth > 0) {
      if (value[j] === '(') depth += 1
      else if (value[j] === ')') depth -= 1
      j += 1
    }
    const inner = value.slice(start + 4, j - 1)
    const comma = topLevelComma(inner)
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim()
    const fallback = comma === -1 ? undefined : inner.slice(comma + 1).trim()
    const resolved = lookup(name)
    if (resolved !== undefined) out += resolved
    else if (fallback !== undefined) out += substitute(fallback, lookup)
    else throw new Error(`Unresolved custom property: ${name}`)
    i = j
  }
  return out
}

function topLevelComma(text: string): number {
  let depth = 0
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1
    else if (text[i] === ')') depth -= 1
    else if (text[i] === ',' && depth === 0) return i
  }
  return -1
}

/** Light / dark theme roots as applied by `themeClassNames()`. */
export const LIGHT: ElementSpec = { classes: ['convui-theme', 'convui-theme--default'] }
export const DARK: ElementSpec = { classes: ['convui-theme', 'convui-theme--dark'] }

// ── Color math ─────────────────────────────────────────────────────────────

type Rgb = [number, number, number]

function parseHex(value: string): Rgb {
  const hex = value.trim().replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a 6-digit hex color: ${value}`)
  const n = Number.parseInt(hex, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Evaluates a hex color or `color-mix(in srgb, A p%, B)` to sRGB. */
export function toRgb(value: string): Rgb {
  const v = value.trim()
  if (v.startsWith('#')) return parseHex(v)
  const mix = v.match(
    /^color-mix\(in srgb,\s*(#[0-9a-f]{6})\s+(\d+(?:\.\d+)?)%,\s*(#[0-9a-f]{6})\)$/i,
  )
  if (mix) {
    const a = parseHex(mix[1]!)
    const p = Number(mix[2]) / 100
    const b = parseHex(mix[3]!)
    return [0, 1, 2].map((k) => a[k]! * p + b[k]! * (1 - p)) as Rgb
  }
  throw new Error(`Unsupported color: ${value}`)
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG 2.x contrast ratio. */
export function contrast(a: string, b: string): number {
  const la = luminance(toRgb(a))
  const lb = luminance(toRgb(b))
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
