<script setup lang="ts">
import type { ThemeName } from '@convui/ui'

import ThemeTokenEditor from '../ThemeTokenEditor.vue'

defineProps<{
  theme: ThemeName
  target: HTMLElement | null
}>()

const emit = defineEmits<{
  'update:theme': [value: ThemeName]
}>()
</script>

<template>
  <div class="pg-theme">
    <h3 class="pg-section-title">Appearance</h3>
    <div class="pg-theme__row">
      <button
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': theme !== 'dark' }"
        :aria-pressed="theme !== 'dark'"
        @click="emit('update:theme', 'default')"
      >
        Light
      </button>
      <button
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': theme === 'dark' }"
        :aria-pressed="theme === 'dark'"
        @click="emit('update:theme', 'dark')"
      >
        Dark
      </button>
    </div>

    <div class="pg-inspector-divider" aria-hidden="true" />

    <h3 class="pg-section-title">Semantic tokens</h3>
    <ThemeTokenEditor :key="theme" :target="target" />
  </div>
</template>

<style scoped>
.pg-theme {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.pg-section-title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.5rem;
}

.pg-theme__row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.pg-inspector-divider {
  height: 1px;
  background: var(--convui-border, #d9dee0);
}
</style>
