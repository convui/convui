/**
 * F04 — design tokens and foundations.
 *
 * Parses the shipped theme files and checks: required tokens, approved values,
 * light/dark consistency, resolution, consumer customization, coexistence of
 * several themes, public CSS entrypoints, contrast and motion rules.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  computeTokens,
  contrast,
  DARK,
  LIGHT,
  parseCss,
  readUi,
  themeRules,
  toRgb,
  UI_ROOT,
  type ElementSpec,
} from './helpers/cssTokens'

const rules = themeRules()
const light = computeTokens(rules, [LIGHT])
const dark = computeTokens(rules, [DARK])

function hex(map: Map<string, string>, name: string): string {
  const value = map.get(name)
  if (value === undefined) throw new Error(`Missing token ${name}`)
  return value.toLowerCase()
}

// Approved values from the F04 specification (§3, §4, §5, §9).
const APPROVED: Record<string, [light: string, dark: string]> = {
  background: ['#f2f1eb', '#202a36'],
  surface: ['#ffffff', '#2a3645'],
  foreground: ['#202a36', '#f2f1eb'],
  muted: ['#52606d', '#b7c2cd'],
  border: ['#d9dee0', '#526273'],
  primary: ['#3c526d', '#e6d699'],
  'primary-foreground': ['#ffffff', '#202a36'],
  accent: ['#e6d699', '#8da5bf'],
  'accent-foreground': ['#202a36', '#202a36'],
  focus: ['#3c526d', '#e6d699'],
  success: ['#27624f', '#9bd8be'],
  warning: ['#785716', '#f1d18b'],
  danger: ['#9b3e39', '#f4a7a1'],
  'success-surface': ['#e7f3ec', '#243e37'],
  'warning-surface': ['#f6edd5', '#453c26'],
  'danger-surface': ['#f8e7e5', '#492d30'],
  'danger-foreground': ['#ffffff', '#202a36'],
  'success-foreground': ['#ffffff', '#202a36'],
  'warning-foreground': ['#ffffff', '#202a36'],
  // Explicit destructive steps (review T-M7): darker in light, lighter/darker in dark.
  'danger-hover': ['#87352f', '#f7bdb8'],
  'danger-pressed': ['#7a2f2a', '#e48780'],
  // Approved control outline (review T-M8).
  'control-border': ['#6f7d8c', '#8c9cad'],
  'action-subtle-hover': ['#e9edf1', '#394554'],
  'action-subtle-pressed': ['#d6dee5', '#485462'],
  'action-solid-hover': ['#30465e', '#f0e2b4'],
  'action-solid-pressed': ['#283c51', '#d4c183'],
  'action-disabled-surface': ['#e2e4e2', '#354352'],
  'disabled-surface': ['#e2e4e2', '#354352'],
  'disabled-foreground': ['#566575', '#a6b2bd'],
  'disabled-border': ['#b8c0c5', '#687686'],
  'message-outgoing-background': ['#3c526d', '#e6d699'],
  'message-outgoing-foreground': ['#ffffff', '#202a36'],
  'message-incoming-background': ['#e9edf1', '#394554'],
  'message-incoming-foreground': ['#202a36', '#f2f1eb'],
}

const STATE_TOKENS = [
  'disabled-surface',
  'disabled-foreground',
  'disabled-border',
  'selected-surface',
  'selected-foreground',
  'selected-indicator',
  'invalid-border',
  'invalid-foreground',
  'invalid-surface',
  'loading-foreground',
  'skeleton-surface',
  'danger-hover',
  'danger-pressed',
  'control-border',
]

const FOUNDATION_TOKENS: Record<string, string> = {
  '--convui-space-1': '0.25rem',
  '--convui-space-2': '0.5rem',
  '--convui-space-3': '0.75rem',
  '--convui-space-4': '1rem',
  '--convui-space-5': '1.5rem',
  '--convui-space-6': '2rem',
  '--convui-radius-sm': '0.25rem',
  '--convui-radius-md': '0.5rem',
  '--convui-radius-lg': '0.75rem',
  '--convui-radius-xl': '1.5rem',
  '--convui-border-width': '1px',
  '--convui-focus-ring-width': '2px',
  '--convui-control-height': '2.75rem',
  '--convui-duration-fast': '120ms',
  '--convui-duration-normal': '200ms',
  '--convui-duration-spinner': '900ms',
  '--convui-duration-skeleton': '1800ms',
  '--convui-duration-streaming': '1200ms',
  '--convui-easing': 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  '--convui-message-bubble-padding': '0.75rem',
  '--convui-chat-launcher-size': '3.5rem',
  '--convui-chat-launcher-z-index': '900',
}

// Figma type scale: [size px, line height px, weight].
const TYPE_SCALE: Record<string, [number, number, number]> = {
  display: [64, 70, 600],
  h2: [36, 42, 600],
  h3: [22, 28, 600],
  body: [17, 26, 400],
  small: [13, 19, 500],
  code: [14, 22, 400],
  button: [15, 20, 600],
  navigation: [15, 22, 500],
}

describe('F04 tokens — existence and approved values', () => {
  test.each(Object.entries(APPROVED))('--convui-%s matches the approved values', (name, values) => {
    expect(hex(light, `--convui-${name}`)).toBe(values[0])
    expect(hex(dark, `--convui-${name}`)).toBe(values[1])
  })

  test.each(STATE_TOKENS)('state token --convui-%s resolves in both themes', (name) => {
    expect(() => toRgb(hex(light, `--convui-${name}`))).not.toThrow()
    expect(() => toRgb(hex(dark, `--convui-${name}`))).not.toThrow()
  })

  test('spacing, geometry, sizing and motion foundations are preserved', () => {
    for (const [name, value] of Object.entries(FOUNDATION_TOKENS)) {
      expect(light.get(name), name).toBe(value)
      // Shared foundations reach dark roots through `.convui-theme`.
      expect(dark.get(name), name).toBe(value)
    }
  })

  test.each(Object.entries(TYPE_SCALE))(
    'type style %s follows the Figma scale in rem',
    (style, [size, lineHeight, weight]) => {
      const sizeToken = light.get(`--convui-font-size-${style}`)
      expect(sizeToken).toMatch(/rem$/)
      const px = Number.parseFloat(sizeToken!) * 16
      expect(px).toBeCloseTo(size, 5)
      const ratio = Number.parseFloat(light.get(`--convui-line-height-${style}`)!)
      expect(ratio * size).toBeCloseTo(lineHeight, 1)
      expect(Number(light.get(`--convui-font-weight-${style}`))).toBe(weight)
    },
  )

  test('pre-F04 public token names are preserved', () => {
    for (const name of [
      '--convui-font-sans',
      '--convui-font-mono',
      '--convui-font-size-sm',
      '--convui-font-size-md',
      '--convui-font-size-lg',
      '--convui-font-size-button',
      '--convui-line-height',
      '--convui-line-height-sm',
      '--convui-line-height-button',
      '--convui-shadow-sm',
      '--convui-shadow-md',
      '--convui-composer-min-height',
      '--convui-message-max-width',
    ]) {
      expect(light.has(name), name).toBe(true)
    }
    expect(light.get('--convui-font-size-sm')).toBe('0.8125rem')
    expect(light.get('--convui-font-size-md')).toBe('1.0625rem')
    expect(light.get('--convui-font-size-lg')).toBe('1.375rem')
    expect(light.get('--convui-font-sans')).toMatch(/^'Convui Organic', system-ui/)
    expect(light.get('--convui-font-mono')).toMatch(/^'IBM Plex Mono'/)
  })

  test('conversation elevation and launcher tokens resolve in both themes', () => {
    expect(light.get('--convui-shadow-floating')).toBe(
      '0 5px 8px color-mix(in srgb, #13171f 22%, transparent)',
    )
    expect(dark.get('--convui-shadow-floating')).toBe(
      '0 5px 8px color-mix(in srgb, #000000 45%, transparent)',
    )
    expect(light.get('--convui-chat-launcher-size')).toBe('3.5rem')
    expect(dark.get('--convui-chat-launcher-size')).toBe('3.5rem')
    expect(light.get('--convui-chat-launcher-z-index')).toBe('900')
    expect(light.get('--convui-message-bubble-padding')).toBe('0.75rem')
  })
})

describe('F04 tokens — architecture and consistency', () => {
  const primitives = parseCss(readUi('src/themes/primitives.css'))
  const lightRule = parseCss(readUi('src/themes/default.css')).find((r) => r.media === null)!
  const darkRule = parseCss(readUi('src/themes/dark.css')).find((r) => r.media === null)!

  test('every color value of the themes lives in primitives.css', () => {
    for (const rule of [lightRule, darkRule]) {
      for (const [name, value] of rule.declarations) {
        expect(value, name).not.toMatch(/#[0-9a-f]{3,8}\b/i)
        // Shadows too: no rgb()/hsl() literals outside the palette (review T-B11).
        expect(value, name).not.toMatch(/\b(rgba?|hsla?)\(/i)
      }
    }
    for (const rule of primitives) {
      for (const [name, value] of rule.declarations) {
        expect(name).toMatch(/^--convui-color-[a-z]+(-\d+)?$/)
        expect(value).toMatch(/^#[0-9a-f]{6}$/)
      }
    }
  })

  test('each primitive scale is ordered by lightness (review T-B2)', () => {
    const scales = new Map<string, [number, string][]>()
    for (const rule of primitives) {
      for (const [name, value] of rule.declarations) {
        const match = name.match(/^--convui-color-([a-z]+)-(\d+)$/)
        if (!match) continue
        const list = scales.get(match[1]!) ?? []
        list.push([Number(match[2]), value])
        scales.set(match[1]!, list)
      }
    }
    const white = '#ffffff'
    for (const [scale, steps] of scales) {
      steps.sort((a, b) => a[0] - b[0])
      for (let i = 1; i < steps.length; i += 1) {
        // Higher step = darker = more contrast against white.
        expect(
          contrast(steps[i]![1], white),
          `${scale}-${steps[i]![0]} must not be lighter than ${scale}-${steps[i - 1]![0]}`,
        ).toBeGreaterThanOrEqual(contrast(steps[i - 1]![1], white))
      }
    }
  })

  test('dark redeclares every color role of the light theme', () => {
    const colorRoles = [...lightRule.declarations.keys()].filter((name) => {
      const value = light.get(name) ?? ''
      return (
        name.startsWith('--convui-') && (value.startsWith('#') || value.startsWith('color-mix'))
      )
    })
    expect(colorRoles.length).toBeGreaterThanOrEqual(40)
    for (const name of colorRoles) {
      expect(darkRule.declarations.has(name), name).toBe(true)
    }
  })

  test('every token resolves without cycles or missing references', () => {
    for (const map of [light, dark]) {
      for (const [name, value] of map) {
        expect(value, name).not.toContain('var(')
      }
    }
  })

  test('component styles use only semantic tokens or component hooks with a fallback', () => {
    const base = readUi('src/styles/base.css')
    const declared = new Set([...light.keys(), ...dark.keys()])
    for (const match of base.matchAll(/var\((--convui-[\w-]+)(\s*,)?/g)) {
      const [, name, hasFallback] = match
      expect(name, 'components must not read primitives').not.toMatch(/^--convui-color-/)
      if (!declared.has(name!)) {
        expect(hasFallback, `${name} needs a semantic fallback`).toBeTruthy()
      }
    }
    // §9: no hardcoded white on destructive buttons.
    expect(base).not.toMatch(/#fff\b|#ffffff\b/i)
  })

  test('themes never style the host document', () => {
    for (const rule of themeRules()) {
      for (const selector of rule.selectors) {
        expect(selector).toMatch(/^\.convui-theme/)
      }
    }
  })
})

describe('F04 tokens — customization and multiple themes', () => {
  test('a consumer can override semantic tokens on the theme root', () => {
    const consumer = parseCss('.my-app.convui-theme { --convui-primary: #1f4b7a; }')
    const map = computeTokens([...rules, ...consumer], [{ classes: [...LIGHT.classes, 'my-app'] }])
    expect(map.get('--convui-primary')).toBe('#1f4b7a')
    // Aliases built on the overridden role follow it.
    expect(map.get('--convui-selected-indicator')).toBe('#1f4b7a')
  })

  test('overriding --convui-primary also moves the focus ring and the user bubble (review T-M9)', () => {
    for (const theme of [LIGHT, DARK]) {
      const map = computeTokens(rules, [{ ...theme, style: { '--convui-primary': '#1f4b7a' } }])
      expect(map.get('--convui-focus')).toBe('#1f4b7a')
      expect(map.get('--convui-message-outgoing-background')).toBe('#1f4b7a')
    }
  })

  test('a dark-theme override wins whatever order the stylesheets load in (review T-M5)', () => {
    const consumer = parseCss('.support-chat.convui-theme { --convui-primary: #1f4b7a; }')
    const chain = [{ classes: [...DARK.classes, 'support-chat'] }]
    // Consumer CSS loaded before and after the library.
    expect(computeTokens([...consumer, ...themeRules()], chain).get('--convui-primary')).toBe(
      '#1f4b7a',
    )
    expect(computeTokens([...themeRules(), ...consumer], chain).get('--convui-primary')).toBe(
      '#1f4b7a',
    )
  })

  test('a consumer can retheme from primitives', () => {
    const consumer = parseCss('.brand.convui-theme { --convui-color-ardosia-600: #4a3b6d; }')
    const map = computeTokens([...rules, ...consumer], [{ classes: [...LIGHT.classes, 'brand'] }])
    expect(map.get('--convui-primary')).toBe('#4a3b6d')
    expect(map.get('--convui-focus')).toBe('#4a3b6d')
    expect(map.get('--convui-message-outgoing-background')).toBe('#4a3b6d')
  })

  test('inline overrides on a theme root win over the theme', () => {
    const map = computeTokens(rules, [{ ...DARK, style: { '--convui-danger': '#ff8080' } }])
    expect(map.get('--convui-danger')).toBe('#ff8080')
    expect(map.get('--convui-invalid-border')).toBe('#ff8080')
  })

  test('dark nested in light and light nested in dark resolve independently', () => {
    const darkInLight = computeTokens(rules, [LIGHT, { classes: ['wrapper'] }, DARK])
    const lightInDark = computeTokens(rules, [DARK, LIGHT])
    for (const name of Object.keys(APPROVED)) {
      expect(darkInLight.get(`--convui-${name}`)).toBe(dark.get(`--convui-${name}`))
      expect(lightInDark.get(`--convui-${name}`)).toBe(light.get(`--convui-${name}`))
    }
    // A plain descendant inherits its nearest theme root.
    const child = computeTokens(rules, [LIGHT, DARK, { classes: ['convui-message'] }])
    expect(child.get('--convui-background')).toBe('#202a36')
  })

  test('an override on one theme instance does not leak to a sibling instance', () => {
    const overridden: ElementSpec = { ...LIGHT, style: { '--convui-primary': '#000000' } }
    const sibling = computeTokens(rules, [{ classes: ['page'] }, LIGHT])
    const first = computeTokens(rules, [{ classes: ['page'] }, overridden])
    expect(first.get('--convui-primary')).toBe('#000000')
    expect(sibling.get('--convui-primary')).toBe('#3c526d')
  })

  test('outside a theme root no Convui token is defined', () => {
    expect(computeTokens(rules, [{ classes: ['host-app'] }]).size).toBe(0)
  })
})

describe('F04 tokens — public CSS entrypoints', () => {
  const pkg = JSON.parse(readUi('package.json')) as {
    exports: Record<string, unknown>
    files: string[]
  }

  test('existing CSS entrypoints are preserved and primitives are added', () => {
    for (const entry of [
      './style.css',
      './fonts.css',
      './fonts-static.css',
      './themes/default.css',
      './themes/dark.css',
      './themes/primitives.css',
    ]) {
      expect(pkg.exports, entry).toHaveProperty([entry])
    }
    for (const entry of ['./themes/default.css', './themes/dark.css', './themes/primitives.css']) {
      const target = pkg.exports[entry] as string
      expect(existsSync(join(UI_ROOT, target)), target).toBe(true)
    }
    expect(pkg.files).toContain('src/themes')
  })

  test('standalone theme entrypoints are complete themes', () => {
    // default.css brings the primitives; dark.css brings default.css (foundations + light),
    // so `themes/dark.css` alone is a full theme (review T-B7).
    expect(
      readUi('src/themes/default.css').trimStart().startsWith("@import './primitives.css';"),
    ).toBe(true)
    expect(readUi('src/themes/dark.css').trimStart().startsWith("@import './default.css';")).toBe(
      true,
    )
    // The package entry imports dark.css once, so the light rules are not duplicated.
    const entry = readUi('src/index.ts')
    expect(entry).toContain("import './themes/dark.css'")
    expect(entry).not.toContain("import './themes/default.css'")
  })

  test('font files and license stay distributed', () => {
    for (const file of [
      'src/assets/fonts/ConvuiOrganic-Variable.woff2',
      'src/assets/fonts/ConvuiOrganic-Regular.woff2',
      'src/assets/fonts/ConvuiOrganic-Medium.woff2',
      'src/assets/fonts/ConvuiOrganic-SemiBold.woff2',
      'src/assets/fonts/OFL.txt',
    ]) {
      expect(existsSync(join(UI_ROOT, file)), file).toBe(true)
    }
    // Variable face covers every weight used by the type scale (400, 500, 600).
    expect(readUi('src/assets/fonts/fonts.css')).toMatch(/font-weight: 100 800;/)
  })
})

describe('F04 tokens — contrast (WCAG 2.x)', () => {
  // [foreground, background, minimum]
  const TEXT = 4.5
  const UI = 3
  const PAIRS: [string, string, number][] = [
    ['foreground', 'background', TEXT],
    ['foreground', 'surface', TEXT],
    ['muted', 'background', TEXT],
    ['muted', 'surface', TEXT],
    ['primary-foreground', 'primary', TEXT],
    ['primary-foreground', 'action-solid-hover', TEXT],
    ['primary-foreground', 'action-solid-pressed', TEXT],
    ['accent-foreground', 'accent', TEXT],
    ['danger-foreground', 'danger', TEXT],
    ['danger-foreground', 'danger-hover', TEXT],
    ['danger-foreground', 'danger-pressed', TEXT],
    ['success-foreground', 'success', TEXT],
    ['warning-foreground', 'warning', TEXT],
    ['foreground', 'action-subtle-hover', TEXT],
    ['foreground', 'action-subtle-pressed', TEXT],
    ['muted', 'action-subtle-hover', TEXT],
    ['disabled-foreground', 'disabled-surface', TEXT],
    ['primary', 'background', TEXT],
    ['primary', 'surface', TEXT],
    ['success', 'background', TEXT],
    ['success', 'surface', TEXT],
    ['success', 'success-surface', TEXT],
    ['warning', 'background', TEXT],
    ['warning', 'surface', TEXT],
    ['warning', 'warning-surface', TEXT],
    ['danger', 'background', TEXT],
    ['danger', 'surface', TEXT],
    ['danger', 'danger-surface', TEXT],
    ['foreground', 'danger-surface', TEXT],
    ['message-outgoing-foreground', 'message-outgoing-background', TEXT],
    ['message-incoming-foreground', 'message-incoming-background', TEXT],
    ['focus', 'background', UI],
    ['focus', 'surface', UI],
    ['primary', 'background', UI],
  ]

  for (const [themeName, map] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    test.each(PAIRS)(`${themeName}: %s on %s ≥ %s:1`, (fg, bg, min) => {
      const ratio = contrast(hex(map, `--convui-${fg}`), hex(map, `--convui-${bg}`))
      expect(ratio).toBeGreaterThanOrEqual(min)
    })
  }

  test('regression: dark destructive button text is no longer white on light red', () => {
    expect(contrast('#ffffff', hex(dark, '--convui-danger'))).toBeLessThan(TEXT)
    expect(hex(dark, '--convui-danger-foreground')).toBe('#202a36')
  })

  test('approved control border: ≥ 3:1 for control boundaries, decorative border unchanged', () => {
    expect(hex(light, '--convui-control-border')).toBe('#6f7d8c')
    expect(hex(dark, '--convui-control-border')).toBe('#8c9cad')
    // Surfaces a control outline sits on, including the hover fill of a Selection row
    // and (light) the pressed fill of secondary / outline buttons (review T-M8).
    const surfaces: [Map<string, string>, string[]][] = [
      [light, ['background', 'surface', 'action-subtle-hover', 'action-subtle-pressed']],
      [dark, ['background', 'surface', 'action-subtle-hover']],
    ]
    for (const [map, backgrounds] of surfaces) {
      for (const bg of backgrounds) {
        expect(
          contrast(hex(map, '--convui-control-border'), hex(map, `--convui-${bg}`)),
          bg,
        ).toBeGreaterThanOrEqual(UI)
      }
    }
    for (const map of [light, dark]) {
      // `--convui-border` stays the approved decorative value (below 3:1).
      expect(contrast(hex(map, '--convui-border'), hex(map, '--convui-background'))).toBeLessThan(
        UI,
      )
    }
    expect(hex(light, '--convui-border')).toBe('#d9dee0')
    expect(hex(dark, '--convui-border')).toBe('#526273')
  })

  test('interactive outlines read the control border, decorative ones the border', () => {
    const rules = parseCss(readUi('src/styles/base.css'))
    const borderOf = (selector: string) =>
      rules
        .filter((rule) => rule.selectors.includes(selector) && !rule.media)
        .map((rule) => rule.declarations.get('border') ?? rule.declarations.get('border-color'))
        .filter(Boolean)
        .join(' ')
    for (const selector of [
      '.convui-text-field__control',
      '.convui-selection__control',
      '.convui-icon-button--outline',
      '.convui-button--secondary',
    ]) {
      expect(borderOf(selector), selector).toContain('var(--convui-control-border)')
    }
    for (const selector of ['.convui-menu', '.convui-selection']) {
      expect(borderOf(selector), selector).toContain('var(--convui-border)')
    }
  })
})

describe('component states — focus, error and contrast (review T-A1–A3, T-M11, U-A4)', () => {
  const baseRules = parseCss(readUi('src/styles/base.css'))
  const declarations = (selector: string, media: string | null = null) => {
    const merged = new Map<string, string>()
    for (const rule of baseRules) {
      if (rule.media !== media || !rule.selectors.includes(selector)) continue
      for (const [name, value] of rule.declarations) merged.set(name, value)
    }
    return merged
  }
  const themes = [
    ['light', light],
    ['dark', dark],
  ] as const

  test.each([
    '.convui-button--primary:focus-visible',
    '.convui-button--danger:focus-visible',
    '.convui-icon-button--solid:focus-visible',
  ])('solid control %s draws an outer focus ring with a gap', (selector) => {
    const d = declarations(selector)
    expect(d.get('outline'), selector).toBe(
      'var(--convui-focus-ring-width) solid var(--convui-focus)',
    )
    expect(d.get('outline-offset'), selector).toBe('2px')
  })

  test.each(themes)(
    '%s: the outer ring contrasts with the page while the fill alone would not',
    (_, map) => {
      for (const bg of ['background', 'surface']) {
        expect(
          contrast(hex(map, '--convui-focus'), hex(map, `--convui-${bg}`)),
        ).toBeGreaterThanOrEqual(3)
      }
      // Why the ring sits outside the control: drawn on the fill it would be invisible.
      expect(contrast(hex(map, '--convui-focus'), hex(map, '--convui-primary'))).toBeLessThan(3)
      expect(contrast(hex(map, '--convui-focus'), hex(map, '--convui-danger'))).toBeLessThan(3)
    },
  )

  test('Button focus keeps its box size: no border-width change (review T-B13)', () => {
    for (const selector of [
      '.convui-button:focus-visible',
      '.convui-button--primary:focus-visible',
      '.convui-button--danger:focus-visible',
    ]) {
      expect(declarations(selector).has('border-width'), selector).toBe(false)
    }
    // Primary keeps the Figma foreground inner border (28:30).
    expect(declarations('.convui-button--primary:focus-visible').get('border-color')).toBe(
      'var(--convui-foreground)',
    )
  })

  test.each([
    '.convui-text-field--error .convui-text-field__control:focus-within',
    '.convui-composer--focused.convui-composer--error:not(.convui-composer--disabled)',
  ])('error + focus %s adds the focus ring and keeps the error border', (selector) => {
    expect(declarations(selector).get('outline')).toBe(
      'var(--convui-focus-ring-width) solid var(--convui-focus)',
    )
    expect(declarations(selector).get('outline-offset')).toBe('2px')
  })

  test.each(themes)(
    '%s: TextField focus border and error border are ≥ 3:1 on the field',
    (_, map) => {
      for (const token of ['focus', 'invalid-border', 'control-border']) {
        expect(
          contrast(hex(map, `--convui-${token}`), hex(map, '--convui-background')),
          token,
        ).toBeGreaterThanOrEqual(3)
      }
    },
  )

  test('destructive hover / pressed are explicit steps in the primary direction (review T-M7)', () => {
    const white = '#ffffff'
    const darker = (a: string, b: string) => contrast(a, white) > contrast(b, white)
    // Light: hover and pressed get darker.
    expect(darker(hex(light, '--convui-danger-hover'), hex(light, '--convui-danger'))).toBe(true)
    expect(darker(hex(light, '--convui-danger-pressed'), hex(light, '--convui-danger-hover'))).toBe(
      true,
    )
    // Dark: hover lightens, pressed darkens (like sand-200 / sand-400).
    expect(darker(hex(dark, '--convui-danger'), hex(dark, '--convui-danger-hover'))).toBe(true)
    expect(darker(hex(dark, '--convui-danger-pressed'), hex(dark, '--convui-danger'))).toBe(true)
    for (const [, map] of themes) {
      for (const state of ['danger-hover', 'danger-pressed']) {
        expect(
          contrast(hex(map, `--convui-${state}`), hex(map, '--convui-danger')),
          state,
        ).toBeGreaterThanOrEqual(1.15)
        expect(map.get(`--convui-${state}`)).not.toContain('color-mix')
      }
    }
    // A recolored danger button keeps its color on hover instead of the default red.
    expect(declarations('.convui-button--danger:hover:not(:disabled)').get('background')).toContain(
      'var(--convui-button-danger-background',
    )
    expect(
      declarations('.convui-button--danger:active:not(:disabled)').get('background'),
    ).toContain('var(--convui-button-danger-background')
  })

  test('checklist marks read the success foreground, not the primary one (review T-B10)', () => {
    expect(declarations('.convui-block-checklist__marker').get('color')).toBe(
      'var(--convui-success-foreground)',
    )
  })

  test('forced colors: focus, checked and progress states use system colors (review T-M2, U-M10)', () => {
    const media = '(forced-colors: active)'
    for (const selector of [
      '.convui-button:focus-visible',
      '.convui-icon-button:focus-visible',
      '.convui-composer__attach:focus-visible',
      '.convui-suggestions__item:focus-visible',
      '.convui-chat-launcher:focus-visible',
      '.convui-composer--focused',
      '.convui-text-field__control:focus-within',
    ]) {
      expect(declarations(selector, media).get('outline'), selector).toBe(
        'var(--convui-focus-ring-width) solid Highlight',
      )
    }
    const checked = declarations(
      '.convui-selection__input:checked + .convui-selection__control',
      media,
    )
    expect(checked.get('forced-color-adjust')).toBe('none')
    expect(checked.get('background')).toBe('Highlight')
    expect(declarations('.convui-block-progress__bar', media).get('background')).toBe('Highlight')
  })

  test('every token read with a fallback is defined or a component hook (review T-M3, U-B1)', () => {
    const base = readUi('src/styles/base.css')
    const declared = new Set([...light.keys(), ...dark.keys()])
    // Names in the shared foundation namespaces must exist; only component hooks may be
    // undeclared (they are optional by design).
    const foundation =
      /^--convui-(color|font|line-height|radius|space|focus|shadow|duration|easing|border|control)(-|$)/
    for (const [, name] of base.matchAll(/var\((--convui-[\w-]+)/g)) {
      if (declared.has(name!)) continue
      expect(name, `${name} looks like a foundation token but is not defined`).not.toMatch(
        foundation,
      )
    }
  })
})

describe('F04 motion', () => {
  const base = readUi('src/styles/base.css')
  const baseRules = parseCss(base)
  const themeReduced = parseCss(readUi('src/themes/default.css')).filter((r) => r.media)

  function rule(selector: string, media: string | null = null) {
    return baseRules.find((r) => r.media === media && r.selectors.includes(selector))
  }

  test('continuous animations use their own duration tokens', () => {
    expect(rule('.convui-button__spinner')?.declarations.get('animation')).toBe(
      'convui-spin var(--convui-duration-spinner) var(--convui-easing-linear) infinite',
    )
    expect(rule('.convui-skeleton__line')?.declarations.get('animation')).toBe(
      'convui-skeleton-pulse var(--convui-duration-skeleton) var(--convui-easing-in-out) infinite',
    )
    expect(rule('.convui-streaming__dot')?.declarations.get('animation')).toBe(
      'convui-streaming-dot var(--convui-duration-streaming) var(--convui-easing-in-out) infinite',
    )
    expect(light.get('--convui-easing-linear')).toBe('linear')
    expect(light.get('--convui-easing-in-out')).toBe('ease-in-out')
  })

  test('streaming dots are staggered evenly', () => {
    expect(rule('.convui-streaming__dot:nth-child(2)')?.declarations.get('animation-delay')).toBe(
      'calc(var(--convui-duration-streaming) / 6)',
    )
    expect(rule('.convui-streaming__dot:nth-child(3)')?.declarations.get('animation-delay')).toBe(
      'calc(var(--convui-duration-streaming) / 3)',
    )
  })

  test('skeleton pulse changes opacity only, without aggressive flashes', () => {
    const keyframes = base.match(/@keyframes convui-skeleton-pulse \{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(keyframes).not.toMatch(/transform|width|height|scale/)
    const opacities = [...keyframes.matchAll(/opacity: ([\d.]+)/g)].map((m) => Number(m[1]))
    expect(Math.min(...opacities)).toBeGreaterThanOrEqual(0.5)
  })

  test('reduced motion stops continuous animations instead of zeroing their duration', () => {
    const reduced = baseRules.filter((r) => r.media?.includes('prefers-reduced-motion'))
    // Every infinite animation in base.css, not a hand-kept list (review U-B1).
    const infinite = baseRules
      .filter(
        (r) => r.media === null && (r.declarations.get('animation') ?? '').includes('infinite'),
      )
      .flatMap((r) => r.selectors)
    expect(infinite.length).toBeGreaterThanOrEqual(4)
    for (const selector of infinite) {
      const match = reduced.find((r) => r.selectors.includes(selector))
      expect(match?.declarations.get('animation'), selector).toBe('none')
    }
    for (const r of themeReduced) {
      for (const name of [
        '--convui-duration-spinner',
        '--convui-duration-skeleton',
        '--convui-duration-streaming',
      ]) {
        expect(r.declarations.has(name), name).toBe(false)
      }
    }
    const reducedMap = computeTokens(rules, [LIGHT], {
      media: ['(prefers-reduced-motion: reduce)'],
    })
    expect(reducedMap.get('--convui-duration-fast')).toBe('0ms')
    expect(reducedMap.get('--convui-duration-spinner')).toBe('900ms')
  })

  test('no infinite animation is bound to a transition duration token', () => {
    for (const r of baseRules) {
      const animation = r.declarations.get('animation') ?? ''
      if (animation.includes('infinite')) {
        expect(animation, r.selectors.join(',')).not.toMatch(/duration-(fast|normal)/)
        // Durations always come from motion tokens, never literals (review U-B1).
        expect(animation, r.selectors.join(',')).toMatch(/var\(--convui-duration-/)
      }
    }
  })
})

describe('F04 docs stay in sync with the shipped tokens', () => {
  const docsRoot = join(UI_ROOT, '..', '..', 'apps', 'docs')
  const readDocs = (path: string) => readFileSync(join(docsRoot, path), 'utf8')

  test('the reference takes both bundled themes and component fallbacks from the UI sources', () => {
    const explorer = readDocs('.vitepress/theme/FoundationsExplorer.vue')
    expect(readDocs('design-system/design-tokens.md')).toContain('<FoundationsExplorer />')
    for (const theme of ['primitives', 'default', 'dark']) {
      expect(explorer).toContain(`@convui/ui/themes/${theme}.css?raw`)
    }
    expect(explorer).toContain('@convui/ui/styles/base.css?raw')
    expect(explorer).toContain('getComputedStyle(pane)')
    expect(explorer).toContain('styles.getPropertyValue(name)')
  })

  test('the palette is live and every semantic swatch references a token in both themes', () => {
    const colors = readDocs('design-system/colors.md')
    expect(colors).toContain('<FoundationsExplorer palette-only />')
    const swatches = [...colors.matchAll(/<TokenSwatches :tokens="([^"]+)"/g)]
    const names = swatches.flatMap(([, list]) => [...list!.matchAll(/'([\w-]+)'/g)])
    expect(names.length).toBeGreaterThanOrEqual(20)
    for (const [, name] of names) {
      expect(light.has(`--convui-${name}`), name).toBe(true)
      expect(dark.has(`--convui-${name}`), name).toBe(true)
    }
    for (const page of ['foundations', 'colors', 'design-tokens']) {
      expect(readDocs(`design-system/${page}.md`)).not.toMatch(
        /^\| `--convui-[\w-]+` +\| `#[0-9a-f]{6}`/im,
      )
    }
  })

  test('no docs page keeps a hand-copied token value table (review T-M6, I-9)', () => {
    const pages: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(join(docsRoot, dir), { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'public')
          continue
        const path = join(dir, entry.name)
        if (entry.isDirectory()) walk(path)
        else if (entry.name.endsWith('.md')) pages.push(path)
      }
    }
    walk('.')
    expect(pages.length).toBeGreaterThan(40)
    for (const page of pages) {
      expect(readDocs(page), page).not.toMatch(/^\| `--convui-[\w-]+` +\| `#[0-9a-f]{6}`/im)
    }
  })

  test('the theming guide states how the fonts are loaded (review I-9)', () => {
    const theming = readDocs('guide/theming.md')
    expect(theming).not.toMatch(/import '@convui\/ui' \/\/ includes fonts/)
    expect(theming).toContain("import '@convui/ui/fonts.css'")
    expect(theming).toContain('design-system/design-tokens')
  })
})
