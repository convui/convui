<script setup lang="ts">
/**
 * Foundations token explorer (moved from the Playground in F04 Primitives; the
 * VitePress site is the official Convui catalog).
 *
 * Token names come from the shipped CSS files of `@convui/ui` (imported as raw
 * text), and every value is read back with `getComputedStyle` from real
 * `.convui-theme` roots — light and dark side by side. Nothing here is a
 * hardcoded copy of the palette.
 */
import primitivesCss from '@convui/ui/themes/primitives.css?raw'
import lightCss from '@convui/ui/themes/default.css?raw'
import darkCss from '@convui/ui/themes/dark.css?raw'
import { Button, Skeleton, StreamingIndicator, themeClassNames, type ThemeName } from '@convui/ui'
import { computed, nextTick, onMounted, ref } from 'vue'

type Group = { id: string; title: string; match: (name: string) => boolean }

function tokenNames(...sources: string[]): string[] {
  const names = new Set<string>()
  for (const source of sources) {
    const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '')
    for (const match of withoutComments.matchAll(/(--convui-[\w-]+)\s*:/g)) {
      names.add(match[1]!)
    }
  }
  return [...names]
}

const ALL = tokenNames(primitivesCss, lightCss, darkCss)

const GROUPS: Group[] = [
  { id: 'primitives', title: 'Primitive colors', match: (n) => n.startsWith('--convui-color-') },
  {
    id: 'typography',
    title: 'Typography',
    match: (n) => /^--convui-(font|line-height)-/.test(n),
  },
  { id: 'spacing', title: 'Spacing', match: (n) => n.startsWith('--convui-space-') },
  {
    id: 'geometry',
    title: 'Geometry & sizing',
    match: (n) =>
      /^--convui-(radius|border-width|focus-ring|control-height|composer|message-max)/.test(n),
  },
  { id: 'elevation', title: 'Elevation', match: (n) => n.startsWith('--convui-shadow-') },
  {
    id: 'motion',
    title: 'Motion',
    match: (n) => /^--convui-(duration|easing)/.test(n),
  },
  { id: 'semantic', title: 'Semantic colors & states', match: () => true },
]

const grouped = computed(() => {
  const taken = new Set<string>()
  return GROUPS.map((group) => {
    const tokens = ALL.filter((name) => !taken.has(name) && group.match(name))
    for (const name of tokens) taken.add(name)
    return { ...group, tokens }
  }).sort((a, b) => order(a.id) - order(b.id))
})

function order(id: string): number {
  return [
    'semantic',
    'primitives',
    'typography',
    'spacing',
    'geometry',
    'elevation',
    'motion',
  ].indexOf(id)
}

const filter = ref('')
const roots = ref<Record<ThemeName, HTMLElement | null>>({ default: null, dark: null })
const values = ref<Record<ThemeName, Record<string, string>>>({ default: {}, dark: {} })

function setRoot(theme: ThemeName, el: unknown) {
  roots.value[theme] = el instanceof HTMLElement ? el : null
}

async function readValues() {
  await nextTick()
  for (const theme of ['default', 'dark'] as const) {
    const root = roots.value[theme]
    if (!root) continue
    const styles = getComputedStyle(root)
    values.value[theme] = Object.fromEntries(
      ALL.map((name) => [name, styles.getPropertyValue(name).trim()]),
    )
  }
}

onMounted(readValues)

function isColor(value: string): boolean {
  return /^(#|rgb|hsl|color-mix|oklch)/i.test(value)
}

function visible(tokens: string[]): string[] {
  const query = filter.value.trim().toLowerCase()
  return query ? tokens.filter((name) => name.includes(query)) : tokens
}

const TYPE_STYLES = [
  'display',
  'h2',
  'h3',
  'body',
  'small',
  'code',
  'button',
  'navigation',
] as const

function typeStyle(style: (typeof TYPE_STYLES)[number]) {
  return {
    fontFamily: style === 'code' ? 'var(--convui-font-mono)' : 'var(--convui-font-sans)',
    fontSize: `var(--convui-font-size-${style})`,
    lineHeight: `var(--convui-line-height-${style})`,
    fontWeight: `var(--convui-font-weight-${style})`,
  }
}

const loading = ref(true)
</script>

<template>
  <div class="foundations vp-raw">
    <header class="foundations__header">
      <div>
        <p class="foundations__eyebrow">Convui / foundations</p>
        <p class="foundations__title">Design tokens</p>
        <p class="foundations__note">
          {{ ALL.length }} tokens read from <code>@convui/ui</code> theme files; values are computed
          from live <code>.convui-theme</code> roots.
        </p>
      </div>
      <div class="foundations__tools">
        <input
          v-model="filter"
          class="foundations__filter"
          type="search"
          placeholder="filter tokens…"
          aria-label="Filter tokens"
        />
        <button type="button" class="foundations__refresh" @click="readValues">re-read</button>
      </div>
    </header>

    <div class="foundations__themes">
      <section
        v-for="theme in ['default', 'dark'] as const"
        :key="theme"
        :ref="(el) => setRoot(theme, el)"
        class="foundations__theme"
        :class="themeClassNames(theme)"
        :data-theme="theme"
        :aria-label="theme === 'dark' ? 'Dark theme' : 'Light theme'"
      >
        <p class="foundations__theme-title">{{ theme === 'dark' ? 'Dark' : 'Light' }}</p>

        <div class="foundations__demo">
          <p class="foundations__group-title">Motion</p>
          <div class="foundations__demo-row">
            <Button :state="loading ? 'loading' : 'default'" loading-label="Saving">
              Save changes
            </Button>
            <Button variant="secondary" @click="loading = !loading">
              {{ loading ? 'stop loading' : 'start loading' }}
            </Button>
            <Button variant="danger">Delete</Button>
          </div>
          <StreamingIndicator />
          <Skeleton :lines="2" />
        </div>

        <div class="foundations__demo">
          <p class="foundations__group-title">Typography</p>
          <p
            v-for="style in TYPE_STYLES"
            :key="style"
            class="foundations__type"
            :style="typeStyle(style)"
          >
            {{ style }} · ação · conexão
          </p>
        </div>

        <div v-for="group in grouped" :key="group.id" class="foundations__group">
          <p class="foundations__group-title">{{ group.title }}</p>
          <ul class="foundations__list">
            <li v-for="name in visible(group.tokens)" :key="name" class="foundations__row">
              <span
                v-if="isColor(values[theme][name] ?? '')"
                class="foundations__swatch"
                :style="{ background: `var(${name})` }"
              />
              <span v-else class="foundations__swatch foundations__swatch--empty" />
              <code class="foundations__name">{{ name }}</code>
              <code class="foundations__value">{{ values[theme][name] }}</code>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.foundations {
  margin: 1.5rem 0;
}

.foundations__header {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.foundations__title,
.foundations__eyebrow,
.foundations__note {
  margin: 0;
}

.foundations__title {
  margin-top: 0.25rem;
  font-size: 1.5rem;
  font-weight: 600;
}

.foundations__eyebrow {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  opacity: 0.75;
}

.foundations__note {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  opacity: 0.8;
}

.foundations__tools {
  display: flex;
  gap: 0.5rem;
}

.foundations__filter,
.foundations__refresh {
  min-height: 2.25rem;
  border: 1px solid currentColor;
  border-radius: 0.5rem;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.8125rem;
  padding: 0 0.75rem;
}

.foundations__refresh {
  cursor: pointer;
}

.foundations__themes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.foundations__theme {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-5);
  min-width: 0;
  box-sizing: border-box;
  border: var(--convui-border-width) solid var(--convui-border);
  border-radius: var(--convui-radius-lg);
  padding: var(--convui-space-5);
}

.foundations__theme-title {
  margin: 0;
  font-weight: var(--convui-font-weight-h3);
  font-size: var(--convui-font-size-h3);
  line-height: var(--convui-line-height-h3);
}

.foundations__demo {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-3);
  padding: var(--convui-space-4);
  border: var(--convui-border-width) solid var(--convui-border);
  border-radius: var(--convui-radius-md);
  background: var(--convui-surface);
}

.foundations__demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--convui-space-2);
}

.foundations__type {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.foundations__group-title {
  margin: 0 0 var(--convui-space-2);
  color: var(--convui-muted);
  font-size: var(--convui-font-size-small);
  font-weight: var(--convui-font-weight-small);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.foundations__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.foundations__row {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--convui-space-3);
  min-height: 2rem;
  border-bottom: var(--convui-border-width) solid var(--convui-border);
  font-size: var(--convui-font-size-small);
}

.foundations__swatch {
  width: 2rem;
  height: 1.25rem;
  border: var(--convui-border-width) solid var(--convui-border);
  border-radius: var(--convui-radius-sm);
}

.foundations__swatch--empty {
  border-style: dashed;
  opacity: 0.4;
}

.foundations__name,
.foundations__value {
  overflow-wrap: anywhere;
  font-family: var(--convui-font-mono);
  font-size: 0.75rem;
}

.foundations__value {
  max-width: 16rem;
  color: var(--convui-muted);
  text-align: end;
}

@media (max-width: 960px) {
  .foundations__themes {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
