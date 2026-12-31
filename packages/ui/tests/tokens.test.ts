/**
 * F04 — design tokens and foundations.
 *
 * Parses the shipped theme files and checks: required tokens, approved values,
 * light/dark consistency, resolution, consumer customization, coexistence of
 * several themes, public CSS entrypoints, contrast and motion rules.
 */
import { existsSync, readFileSync } from 'node:fs'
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
    expect(light.get('--convui-shadow-floating')).toBe('0 5px 8px rgb(19 23 31 / 0.22)')
    expect(dark.get('--convui-shadow-floating')).toBe('0 5px 8px rgb(0 0 0 / 0.45)')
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

  test('every hex value of the themes lives in primitives.css', () => {
    for (const rule of [lightRule, darkRule]) {
      for (const [name, value] of rule.declarations) {
        expect(value, name).not.toMatch(/#[0-9a-f]{3,8}\b/i)
      }
    }
    for (const rule of primitives) {
      for (const [name, value] of rule.declarations) {
        expect(name).toMatch(/^--convui-color-[a-z]+(-\d+)?$/)
        expect(value).toMatch(/^#[0-9a-f]{6}$/)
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

  test('standalone theme entrypoints bring their primitives', () => {
    for (const file of ['src/themes/default.css', 'src/themes/dark.css']) {
      expect(readUi(file).trimStart().startsWith("@import './primitives.css';"), file).toBe(true)
    }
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

  test('control border proposal (F04 Primitives): ≥ 3:1 for control boundaries, decorative border unchanged', () => {
    // Proposed values under maintainer review: Light #7a8794, Dark #7d8e9f.
    expect(hex(light, '--convui-control-border')).toBe('#7a8794')
    expect(hex(dark, '--convui-control-border')).toBe('#7d8e9f')
    for (const map of [light, dark]) {
      for (const bg of ['background', 'surface']) {
        expect(
          contrast(hex(map, '--convui-control-border'), hex(map, `--convui-${bg}`)),
        ).toBeGreaterThanOrEqual(UI)
      }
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
    for (const selector of [
      '.convui-button__spinner',
      '.convui-skeleton__line',
      '.convui-streaming__dot',
      '.convui-block-progress__bar--indeterminate',
    ]) {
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
})
