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

import CopyValue from './CopyValue.vue'
import { provideCopyAnnouncer } from './copyAnnouncer'

const props = defineProps<{
  /** Token names without the `--convui-` prefix, e.g. `primary`. */
  tokens: string[]
  /** Optional token painted as text on top of each swatch, e.g. `primary-foreground`. */
  pairs?: Record<string, string>
}>()

const lightRoot = ref<HTMLElement | null>(null)
const darkRoot = ref<HTMLElement | null>(null)
const values = ref<Record<string, { light: string; dark: string }>>({})
const copyMessage = provideCopyAnnouncer()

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
  <div class="convui-tokens vp-raw">
    <p class="convui-sr-only" role="status">{{ copyMessage }}</p>
    <section
      ref="lightRoot"
      class="convui-tokens__theme"
      :class="themeClassNames('default')"
      aria-label="Light theme"
    >
      <p class="convui-tokens__label">Light</p>
      <div v-for="name in tokens" :key="name" class="convui-tokens__row">
        <div class="convui-tokens__name">
          <code>--convui-{{ name }}</code>
          <CopyValue :value="`--convui-${name}`" :label="`Copy token name --convui-${name}`" />
        </div>
        <span class="convui-tokens__swatch" :style="swatchStyle(name)">
          <span v-if="pairs?.[name]">Aa</span>
        </span>
        <div class="convui-tokens__value">
          <code>{{ values[name]?.light ?? '' }}</code>
          <CopyValue
            v-if="values[name]?.light"
            :value="values[name]!.light"
            :label="`Copy Light value for --convui-${name}`"
          />
        </div>
      </div>
    </section>
    <section
      ref="darkRoot"
      class="convui-tokens__theme"
      :class="themeClassNames('dark')"
      aria-label="Dark theme"
    >
      <p class="convui-tokens__label">Dark</p>
      <div v-for="name in tokens" :key="name" class="convui-tokens__row">
        <div class="convui-tokens__name">
          <code>--convui-{{ name }}</code>
          <CopyValue :value="`--convui-${name}`" :label="`Copy token name --convui-${name}`" />
        </div>
        <span class="convui-tokens__swatch" :style="swatchStyle(name)">
          <span v-if="pairs?.[name]">Aa</span>
        </span>
        <div class="convui-tokens__value">
          <code>{{ values[name]?.dark ?? '' }}</code>
          <CopyValue
            v-if="values[name]?.dark"
            :value="values[name]!.dark"
            :label="`Copy Dark value for --convui-${name}`"
          />
        </div>
      </div>
    </section>
  </div>
</template>
