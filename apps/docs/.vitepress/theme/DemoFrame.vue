<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { VNodeChild } from 'vue'
import { themeClassNames, type ThemeName } from '@convui/ui'

const props = withDefaults(
  defineProps<{
    title?: string
    theme?: ThemeName
  }>(),
  {
    title: 'Preview',
    theme: 'default',
  },
)

defineSlots<{
  default?: (props: { theme: ThemeName }) => VNodeChild
}>()

const localTheme = ref<ThemeName>(props.theme)

watch(
  () => props.theme,
  (value) => {
    localTheme.value = value
  },
)

const frameClass = computed(() => themeClassNames(localTheme.value))

function toggleTheme() {
  localTheme.value = localTheme.value === 'dark' ? 'default' : 'dark'
}
</script>

<template>
  <div class="convui-demo vp-raw" :class="frameClass">
    <div class="convui-demo__toolbar">
      <strong>{{ title }}</strong>
      <button
        type="button"
        class="convui-button convui-button--secondary convui-button--sm"
        @click="toggleTheme"
      >
        {{ localTheme === 'dark' ? 'Light' : 'Dark' }}
      </button>
      <p class="convui-demo__meta">Theme: {{ localTheme }}</p>
    </div>
    <slot :theme="localTheme" />
  </div>
</template>
