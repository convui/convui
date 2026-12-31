<script setup lang="ts">
import { Button, TextField, themeClassNames } from '@convui/ui'
import primitivesCss from '@convui/ui/themes/primitives.css?raw'
import lightCss from '@convui/ui/themes/default.css?raw'
import darkCss from '@convui/ui/themes/dark.css?raw'
import componentCss from '@convui/ui/styles/base.css?raw'
import { useData } from 'vitepress'
import { computed, onMounted, ref } from 'vue'

import CopyValue from './CopyValue.vue'
import { provideCopyAnnouncer } from './copyAnnouncer'
import { themeDeclarations } from './themeDeclarations'

const props = defineProps<{ paletteOnly?: boolean }>()
const themes = [
  { name: 'default', label: 'Light' },
  { name: 'dark', label: 'Dark' },
] as const

const primitives = themeDeclarations(primitivesCss)
const light = themeDeclarations(lightCss)
const definitions = {
  default: new Map([...primitives, ...light]),
  dark: new Map([...primitives, ...light, ...themeDeclarations(darkCss)]),
}
const copyMessage = provideCopyAnnouncer()

const fallbacks = new Map<string, Set<string>>()
for (const match of componentCss.matchAll(/var\((--convui-[\w-]+),\s*/g)) {
  const name = match[1]!
  const start = match.index + match[0].length
  let depth = 1
  let end = start
  while (depth && end < componentCss.length) {
    if (componentCss[end] === '(') depth++
    else if (componentCss[end] === ')') depth--
    end++
  }
  const values = fallbacks.get(name) ?? new Set<string>()
  values.add(componentCss.slice(start, end - 1).trim())
  fallbacks.set(name, values)
}

const groups = [
  { label: 'Palette', match: /^--convui-color-/ },
  { label: 'Typography', match: /^--convui-(font|line-height)-/ },
  {
    label: 'Spacing & sizing',
    match:
      /^--convui-(space|control-height|composer-min-height|message-max-width|message-bubble-padding|chat-launcher-size)/,
  },
  { label: 'Borders & radius', match: /^--convui-(radius|border-width|focus-ring)/ },
  { label: 'Elevation', match: /^--convui-(shadow-|chat-launcher-z-index)/ },
  { label: 'Motion', match: /^--convui-(duration|easing)/ },
]
const all = [
  ...new Set([...definitions.default.keys(), ...definitions.dark.keys(), ...fallbacks.keys()]),
].map((name) => ({
  name,
  category:
    groups.find((group) => group.match.test(name))?.label ??
    (definitions.default.has(name) ? 'Semantic roles' : 'Component hooks'),
}))
const categories = ['Semantic roles', ...groups.map((group) => group.label), 'Component hooks']
const filter = ref('')
const category = ref('')
const root = ref<HTMLElement | null>(null)
const values = ref<Record<string, Record<string, string>>>({})
const { isDark } = useData()
const query = computed(() => filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean))
const visible = computed(() =>
  all.filter(
    (token) =>
      (!props.paletteOnly || token.category === 'Palette') &&
      (!category.value || token.category === category.value) &&
      query.value.every((term) => token.name.includes(term)),
  ),
)
const sections = computed(() =>
  categories
    .map((label) => ({ label, tokens: visible.value.filter((token) => token.category === label) }))
    .filter(({ tokens }) => tokens.length),
)

function reset() {
  filter.value = ''
  category.value = ''
  root.value?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
}

function readValues() {
  for (const theme of themes) {
    const pane = root.value?.querySelector<HTMLElement>(`[data-token-theme="${theme.name}"]`)
    if (!pane) continue
    const styles = getComputedStyle(pane)
    values.value[theme.name] = Object.fromEntries(
      all.map(({ name }) => {
        const defined = styles.getPropertyValue(name).trim()
        const candidates = fallbacks.get(name)
        if (defined || candidates?.size !== 1) return [name, defined]
        pane.style.setProperty('--docs-token-preview', `var(${name}, ${[...candidates][0]})`)
        return [name, styles.getPropertyValue('--docs-token-preview').trim()]
      }),
    )
    pane.style.removeProperty('--docs-token-preview')
  }
}

function expression(theme: 'default' | 'dark', name: string) {
  const definition = definitions[theme].get(name)
  if (definition?.includes('var(')) return definition
  if (!definition && fallbacks.has(name)) return [...fallbacks.get(name)!].join(' / ')
  return ''
}

function isColor(value?: string) {
  return /^(#|rgb|hsl|color-mix|oklch)/i.test(value ?? '')
}

onMounted(readValues)
</script>

<template>
  <div
    ref="root"
    class="convui-token-reference vp-raw"
    :class="themeClassNames(isDark ? 'dark' : 'default')"
  >
    <p class="convui-sr-only" role="status">{{ copyMessage }}</p>
    <div class="convui-token-reference__toolbar">
      <div class="convui-token-reference__tools">
        <TextField
          v-model="filter"
          label="Search tokens"
          type="search"
          placeholder="e.g. primary foreground"
        />
        <label v-if="!paletteOnly" class="convui-props-playground__control">
          Category
          <select v-model="category">
            <option value="">All categories</option>
            <option v-for="item in categories" :key="item">{{ item }}</option>
          </select>
        </label>
      </div>
      <div class="convui-token-reference__actions">
        <p class="convui-token-reference__count" aria-live="polite">
          {{ visible.length }} {{ visible.length === 1 ? 'token' : 'tokens' }}
        </p>
        <Button v-if="query.length || category" variant="ghost" size="sm" @click="reset"
          >Clear filters</Button
        >
        <Button v-if="!paletteOnly" variant="secondary" size="sm" @click="readValues"
          >Refresh values</Button
        >
      </div>
    </div>
    <div
      v-for="theme in themes"
      :key="theme.name"
      hidden
      :data-token-theme="theme.name"
      :class="themeClassNames(theme.name)"
    />
    <p v-if="!visible.length" class="convui-token-reference__empty">
      No tokens match your search. Try part of a CSS variable name or choose another category.
    </p>
    <section
      v-for="{ label, tokens } in sections"
      :key="label"
      class="convui-token-reference__section"
      :aria-label="label"
    >
      <h2 class="convui-token-reference__heading">{{ label }}</h2>
      <div class="convui-token-reference__header" aria-hidden="true">
        <span>CSS variable</span><span>Light</span><span>Dark</span>
      </div>
      <ul class="convui-token-reference__list">
        <li v-for="{ name } in tokens" :key="name" class="convui-token-reference__entry">
          <div class="convui-token-reference__row">
            <div class="convui-token-reference__name">
              <code>{{ name }}</code>
              <CopyValue :value="name" :label="`Copy token name ${name}`" />
            </div>
            <div
              v-for="theme in themes"
              :key="theme.name"
              class="convui-token-reference__value"
              :class="themeClassNames(theme.name)"
            >
              <strong class="convui-token-reference__theme">{{ theme.label }}</strong>
              <div class="convui-token-reference__resolved">
                <span
                  v-if="isColor(values[theme.name]?.[name])"
                  class="convui-token-reference__swatch"
                  :style="{ background: values[theme.name]?.[name] }"
                  aria-hidden="true"
                />
                <code v-if="values[theme.name]?.[name]">{{ values[theme.name]?.[name] }}</code>
                <span v-else-if="values[theme.name]" class="convui-token-reference__category"
                  >Depends on usage</span
                >
                <CopyValue
                  v-if="values[theme.name]?.[name]"
                  :value="values[theme.name]![name]!"
                  :label="`Copy ${theme.label} value for ${name}`"
                />
              </div>
            </div>
          </div>
          <details
            v-if="expression('default', name) || expression('dark', name)"
            class="convui-token-reference__source"
          >
            <summary>
              {{ definitions.default.has(name) ? 'Token source' : 'Component fallback' }}
            </summary>
            <template v-for="theme in themes" :key="theme.name">
              <p v-if="expression(theme.name, name)">
                {{ theme.label }} · <code>{{ expression(theme.name, name) }}</code>
              </p>
            </template>
          </details>
        </li>
      </ul>
    </section>
  </div>
</template>
