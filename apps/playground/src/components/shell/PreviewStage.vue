<script setup lang="ts">
import { computed } from 'vue'
import { VIEWPORT_OPTIONS, type CompositionMode, type ViewportPreset } from '../../playgroundTypes'

const props = defineProps<{
  composition: CompositionMode
  viewport: ViewportPreset
  floatingOpen?: boolean
}>()

const viewportWidth = computed(() => {
  const match = VIEWPORT_OPTIONS.find((option) => option.id === props.viewport)
  return match?.width ?? 1060
})

const stageStyle = computed(() => {
  if (props.viewport === 'desktop') return undefined
  return {
    width: `min(100%, ${viewportWidth.value}px)`,
    marginInline: 'auto',
  }
})
</script>

<template>
  <div
    class="pg-stage"
    :data-composition="composition"
    :data-viewport="viewport"
    :data-floating-open="floatingOpen ? 'true' : undefined"
  >
    <div class="pg-stage__frame" :style="stageStyle">
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* Figma Live preview — conversation fills the column; no nested padding. */
.pg-stage {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: stretch;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  overflow: hidden;
}

.pg-stage__frame {
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  max-width: 100%;
}

.pg-stage[data-viewport='tablet'] .pg-stage__frame,
.pg-stage[data-viewport='mobile'] .pg-stage__frame {
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-lg, 0.75rem);
  background: var(--convui-background, #f2f1eb);
  overflow: hidden;
}
</style>
