<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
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

const localTheme = ref<ThemeName>(props.theme)

watch(
  () => props.theme,
  (value) => {
    localTheme.value = value
  },
)

const frameClass = computed(() => themeClassNames(localTheme.value))

onMounted(() => {
  localTheme.value = props.theme
})

function toggleTheme() {
  localTheme.value = localTheme.value === 'dark' ? 'default' : 'dark'
}
</script>

<template>
  <div class="convui-demo" :class="frameClass">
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
    <slot />
  </div>
</template>
