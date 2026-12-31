<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

import StreamingIndicator from './StreamingIndicator.vue'

const props = withDefaults(
  defineProps<{
    variant?: 'user' | 'assistant' | 'system' | 'tool'
    /** Defaults from `variant`: user → outgoing, otherwise incoming. */
    side?: 'incoming' | 'outgoing'
    appearance?: 'filled' | 'outline' | 'plain'
    /** `single` flattens the origin corner; `continued` keeps full radii. */
    group?: 'single' | 'continued'
    status?: 'default' | 'streaming' | 'completed' | 'error' | 'cancelled'
    author?: string
    /** Host-preformatted display string (rendered as a span). */
    timestamp?: string
    /** CSS length applied as `--convui-message-bubble-max-width`. */
    maxWidth?: string
  }>(),
  {
    variant: 'assistant',
    side: undefined,
    appearance: 'filled',
    group: 'single',
    status: 'default',
    author: undefined,
    timestamp: undefined,
    maxWidth: undefined,
  },
)

const slots = defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
  meta?: (props: Record<string, never>) => VNodeChild
  actions?: (props: Record<string, never>) => VNodeChild
  status?: (props: Record<string, never>) => VNodeChild
  header?: (props: Record<string, never>) => VNodeChild
}>()

const resolvedSide = computed(() => {
  if (props.side) return props.side
  return props.variant === 'user' ? 'outgoing' : 'incoming'
})

const rootStyle = computed((): Record<string, string> | undefined => {
  if (!props.maxWidth) return undefined
  return { '--convui-message-bubble-max-width': props.maxWidth }
})

const showDefaultMeta = computed(() => Boolean(props.author || props.timestamp) && !slots.meta)

const statusFallback = computed(() => {
  if (props.status === 'error') return 'Error'
  if (props.status === 'cancelled') return 'Cancelled'
  return null
})
</script>

<template>
  <article
    class="convui-message-bubble"
    :class="[`convui-message-bubble--${resolvedSide}`]"
    :data-variant="variant"
    :data-side="resolvedSide"
    :data-appearance="appearance"
    :data-group="group"
    :data-status="status"
    :style="rootStyle"
  >
    <div v-if="$slots.header" class="convui-message-bubble__header">
      <slot name="header" />
    </div>

    <div v-if="showDefaultMeta || $slots.meta" class="convui-message-bubble__meta">
      <slot name="meta">
        <span v-if="author" class="convui-message-bubble__author">{{ author }}</span>
        <span v-if="timestamp" class="convui-message-bubble__time">{{ timestamp }}</span>
      </slot>
    </div>

    <div class="convui-message-bubble__body">
      <slot />
    </div>

    <div
      v-if="$slots.status || status === 'streaming' || statusFallback"
      class="convui-message-bubble__status"
    >
      <slot name="status">
        <StreamingIndicator v-if="status === 'streaming'" />
        <span
          v-else-if="statusFallback"
          class="convui-message-bubble__status-text"
          :data-tone="status"
        >
          {{ statusFallback }}
        </span>
      </slot>
    </div>

    <div v-if="$slots.actions" class="convui-message-bubble__actions">
      <slot name="actions" />
    </div>
  </article>
</template>
