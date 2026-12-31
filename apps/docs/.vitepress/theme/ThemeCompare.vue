<script setup lang="ts">
/**
 * Renders the same live demo in a Light and a Dark `.convui-theme` root, side by
 * side (stacked on narrow screens). The slot is rendered once per theme, so both
 * copies are real, independent, interactive components.
 */
import { themeClassNames, type ThemeName } from '@convui/ui'
import type { VNodeChild } from 'vue'

withDefaults(
  defineProps<{
    /** Caption above the comparison. */
    title?: string
    /** Vertical stacking of the demo content inside each pane. */
    direction?: 'row' | 'column'
  }>(),
  {
    title: undefined,
    direction: 'row',
  },
)

defineSlots<{
  default?: (props: { theme: ThemeName }) => VNodeChild
}>()

const THEMES: readonly { name: ThemeName; label: string }[] = [
  { name: 'default', label: 'Light' },
  { name: 'dark', label: 'Dark' },
]
</script>

<template>
  <figure class="convui-compare vp-raw">
    <figcaption v-if="title" class="convui-compare__title">{{ title }}</figcaption>
    <div class="convui-compare__panes">
      <section
        v-for="theme in THEMES"
        :key="theme.name"
        class="convui-compare__pane"
        :class="themeClassNames(theme.name)"
        :data-theme="theme.name"
        :aria-label="`${theme.label} theme`"
      >
        <p class="convui-compare__label">{{ theme.label }}</p>
        <div class="convui-compare__body" :class="`convui-compare__body--${direction}`">
          <slot :theme="theme.name" />
        </div>
      </section>
    </div>
  </figure>
</template>
