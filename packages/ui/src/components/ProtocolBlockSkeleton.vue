<script setup lang="ts">
import { computed } from 'vue'

import Skeleton from './Skeleton.vue'

/**
 * Host-controlled fetch-loading placeholder shaped for protocol blocks.
 * Does not add schema fields — compose in the shell while waiting for blocks.
 */
export type ProtocolBlockSkeletonKind =
  | 'text'
  | 'markdown'
  | 'stats'
  | 'list'
  | 'table'
  | 'progress'
  | 'checklist'
  | 'actions'
  | 'confirmation'
  | 'fallback'
  | 'custom'
  | 'mixed'

const props = withDefaults(
  defineProps<{
    /** Approximate geometry for the block that will replace this placeholder. */
    kind?: ProtocolBlockSkeletonKind
    /** Opacity pulse (1800ms). Off under prefers-reduced-motion via Skeleton. */
    animated?: boolean
    /** Accessible name of the loading region. */
    label?: string
  }>(),
  {
    kind: 'mixed',
    animated: true,
    label: 'Loading blocks',
  },
)

/** Recommended Skeleton props per protocol block shape (Figma Protocol Blocks skeletons). */
const GEOMETRY: Record<ProtocolBlockSkeletonKind, { lines: number; title: boolean }> = {
  text: { lines: 3, title: false },
  markdown: { lines: 4, title: true },
  stats: { lines: 2, title: true },
  list: { lines: 4, title: false },
  table: { lines: 5, title: true },
  progress: { lines: 2, title: false },
  checklist: { lines: 4, title: false },
  actions: { lines: 1, title: false },
  confirmation: { lines: 3, title: true },
  fallback: { lines: 2, title: true },
  custom: { lines: 3, title: true },
  mixed: { lines: 4, title: true },
}

const geometry = computed(() => GEOMETRY[props.kind] ?? GEOMETRY.mixed)
</script>

<template>
  <div class="convui-protocol-block-skeleton" :data-kind="kind" data-convui-protocol-block-skeleton>
    <Skeleton :lines="geometry.lines" :title="geometry.title" :animated="animated" :label="label" />
  </div>
</template>
