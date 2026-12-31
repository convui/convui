<script setup lang="ts">
/**
 * Live token specimen for the Foundations page.
 *
 * Swatches paint `var(--token)` inside real `.convui-theme` roots (light and dark),
 * and the hex values are read back with `getComputedStyle` after mount, so the
 * page always shows what `@convui/ui` actually ships — no hardcoded copy.
 */
import { onMounted, ref } from 'vue'
import { themeClassNames } from '@convui/ui'

const props = defineProps<{
  /** Token names without the `--convui-` prefix, e.g. `primary`. */
  tokens: string[]
  /** Optional token painted as text on top of each swatch, e.g. `primary-foreground`. */
  pairs?: Record<string, string>
}>()

const lightRoot = ref<HTMLElement | null>(null)
const darkRoot = ref<HTMLElement | null>(null)
const values = ref<Record<string, { light: string; dark: string }>>({})

function read(root: HTMLElement | null, name: string): string {
  if (!root) return ''
  return getComputedStyle(root).getPropertyValue(`--convui-${name}`).trim()
}

onMounted(() => {
  const next: Record<string, { light: string; dark: string }> = {}
  for (const name of props.tokens) {
    next[name] = { light: read(lightRoot.value, name), dark: read(darkRoot.value, name) }
  }
  values.value = next
})

function swatchStyle(name: string) {
  const text = props.pairs?.[name]
  return {
    background: `var(--convui-${name})`,
    color: text ? `var(--convui-${text})` : undefined,
  }
}
</script>

<template>
  <div class="convui-tokens">
    <div class="convui-tokens__head" aria-hidden="true">
      <span>Token</span>
      <span>Light</span>
      <span>Dark</span>
    </div>
    <div class="convui-tokens__columns">
      <div ref="lightRoot" class="convui-tokens__theme" :class="themeClassNames('default')">
        <div v-for="name in tokens" :key="name" class="convui-tokens__row">
          <code class="convui-tokens__name">--convui-{{ name }}</code>
          <span class="convui-tokens__swatch" :style="swatchStyle(name)">
            <span v-if="pairs?.[name]">Aa</span>
          </span>
          <code class="convui-tokens__value">{{ values[name]?.light ?? '' }}</code>
        </div>
      </div>
      <div ref="darkRoot" class="convui-tokens__theme" :class="themeClassNames('dark')">
        <div v-for="name in tokens" :key="name" class="convui-tokens__row">
          <span class="convui-tokens__swatch" :style="swatchStyle(name)">
            <span v-if="pairs?.[name]">Aa</span>
          </span>
          <code class="convui-tokens__value">{{ values[name]?.dark ?? '' }}</code>
        </div>
      </div>
    </div>
  </div>
</template>
