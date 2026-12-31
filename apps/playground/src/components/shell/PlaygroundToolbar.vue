<script setup lang="ts">
import {
  COMPOSITION_OPTIONS,
  VIEWPORT_OPTIONS,
  type CompositionMode,
  type ViewportPreset,
} from '../../playgroundTypes'

defineProps<{
  composition: CompositionMode
  viewport: ViewportPreset
  inspectorOpen: boolean
}>()

const emit = defineEmits<{
  'update:composition': [value: CompositionMode]
  'update:viewport': [value: ViewportPreset]
  'update:inspectorOpen': [value: boolean]
}>()
</script>

<template>
  <!-- A labelled region (landmark), not role="toolbar": the chips use plain Tab navigation. -->
  <section class="pg-toolbar" aria-label="Preview controls">
    <span id="pg-composition-label" class="pg-toolbar__label">Composition</span>
    <div class="pg-toolbar__chips" role="group" aria-labelledby="pg-composition-label">
      <button
        v-for="option in COMPOSITION_OPTIONS"
        :key="option.id"
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': composition === option.id }"
        :aria-pressed="composition === option.id"
        @click="emit('update:composition', option.id)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="pg-toolbar__spacer" aria-hidden="true" />

    <div class="pg-toolbar__chips" role="group" aria-label="Viewport preset">
      <button
        v-for="option in VIEWPORT_OPTIONS"
        :key="option.id"
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': viewport === option.id }"
        :aria-pressed="viewport === option.id"
        @click="emit('update:viewport', option.id)"
      >
        {{ option.label }}
      </button>
    </div>
    <!-- Toggle: fixed label, pressed state and active style both mean "shown". -->
    <button
      type="button"
      class="pg-chip"
      :class="{ 'pg-chip--active': inspectorOpen }"
      :aria-pressed="inspectorOpen"
      :aria-controls="inspectorOpen ? 'pg-inspector' : undefined"
      @click="emit('update:inspectorOpen', !inspectorOpen)"
    >
      Inspector
    </button>
  </section>
</template>

<style scoped>
/* Figma 140:244 — h 64, padding 16, gap 8, surface */
.pg-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  box-sizing: border-box;
  height: 4rem;
  min-height: 4rem;
  padding: 0 1rem;
  background: var(--convui-surface, #fff);
}

.pg-toolbar__label {
  color: var(--convui-muted, #52606d);
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.1875rem;
  white-space: nowrap;
}

.pg-toolbar__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.pg-toolbar__spacer {
  flex: 1;
  min-width: 0.5rem;
}

@media (max-width: 1023px) {
  .pg-toolbar {
    height: auto;
    min-height: 4rem;
    padding: 0.75rem 1rem;
  }

  .pg-toolbar__spacer {
    flex-basis: 100%;
    height: 0;
    min-width: 0;
  }
}
</style>
