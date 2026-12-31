<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

import type { ExecutionStateValue } from '../conversationTypes'
import Button from './Button.vue'
import Icon, { type IconName } from './Icon.vue'

export type { ExecutionStateValue }

const DEFAULT_LABELS: Record<ExecutionStateValue, string> = {
  queued: 'Queued',
  processing: 'Processing',
  streaming: 'Streaming',
  'awaiting-confirmation': 'Awaiting confirmation',
  success: 'Complete',
  error: 'Could not complete',
  cancelled: 'Cancelled',
}

const props = withDefaults(
  defineProps<{
    state: ExecutionStateValue
    label?: string
    description?: string
    /** Determinate progress 0–100; omit or null for no bar fill value. */
    progress?: number | null
    /** Show an indeterminate bar (do not invent percentages). */
    indeterminate?: boolean
    showCancel?: boolean
    showRetry?: boolean
    cancelLabel?: string
    retryLabel?: string
  }>(),
  {
    label: undefined,
    description: undefined,
    progress: null,
    indeterminate: false,
    showCancel: false,
    showRetry: false,
    cancelLabel: 'Cancel',
    retryLabel: 'Try again',
  },
)

const emit = defineEmits<{
  cancel: []
  retry: []
}>()

defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
  icon?: (props: Record<string, never>) => VNodeChild
  actions?: (props: Record<string, never>) => VNodeChild
}>()

const resolvedLabel = computed(() => props.label ?? DEFAULT_LABELS[props.state])

const iconName = computed((): IconName | null => {
  switch (props.state) {
    case 'queued':
      return 'info'
    case 'processing':
      return 'retry'
    case 'streaming':
      return null
    case 'awaiting-confirmation':
      return 'alert'
    case 'success':
      return 'check'
    case 'error':
      return 'alert'
    case 'cancelled':
      return 'stop'
    default:
      return 'info'
  }
})

const showProgress = computed(
  () =>
    props.indeterminate ||
    (props.progress !== null && props.progress !== undefined && Number.isFinite(props.progress)),
)

const progressWidth = computed(() => {
  if (props.indeterminate) return undefined
  const value = props.progress ?? 0
  return `${Math.min(100, Math.max(0, value))}%`
})

const liveMode = computed(() => (props.state === 'streaming' ? 'off' : 'polite'))
</script>

<template>
  <div
    class="convui-execution-state"
    :class="`convui-execution-state--${state}`"
    :data-state="state"
    role="status"
    :aria-live="liveMode"
    :aria-busy="state === 'processing' || state === 'streaming' ? 'true' : undefined"
  >
    <div class="convui-execution-state__header">
      <span class="convui-execution-state__icon" aria-hidden="true">
        <slot name="icon">
          <span
            v-if="state === 'streaming'"
            class="convui-streaming__dots convui-execution-state__streaming-dots"
          >
            <span class="convui-streaming__dot" />
            <span class="convui-streaming__dot" />
            <span class="convui-streaming__dot" />
          </span>
          <span v-else-if="state === 'processing'" class="convui-execution-state__spinner-icon">
            <Icon name="retry" size="sm" />
          </span>
          <Icon v-else-if="iconName" :name="iconName" size="sm" />
        </slot>
      </span>
      <div class="convui-execution-state__titles">
        <p class="convui-execution-state__label">{{ resolvedLabel }}</p>
        <p
          v-if="description"
          class="convui-execution-state__description"
          :aria-hidden="state === 'streaming' ? 'true' : undefined"
        >
          {{ description }}
        </p>
      </div>
    </div>

    <div v-if="showProgress" class="convui-execution-state__progress">
      <div class="convui-execution-state__track" aria-hidden="true">
        <div
          class="convui-execution-state__bar"
          :class="{ 'convui-execution-state__bar--indeterminate': indeterminate }"
          :style="indeterminate ? undefined : { width: progressWidth }"
        />
      </div>
      <span
        v-if="!indeterminate && progress !== null && progress !== undefined"
        class="convui-execution-state__progress-value"
      >
        {{ Math.round(Math.min(100, Math.max(0, progress))) }}%
      </span>
    </div>

    <div v-if="$slots.default" class="convui-execution-state__body">
      <slot />
    </div>

    <div v-if="showCancel || showRetry || $slots.actions" class="convui-execution-state__actions">
      <slot name="actions">
        <Button v-if="showCancel" variant="secondary" size="sm" @click="emit('cancel')">
          {{ cancelLabel }}
        </Button>
        <Button
          v-if="showRetry"
          variant="secondary"
          size="sm"
          icon-start="retry"
          @click="emit('retry')"
        >
          {{ retryLabel }}
        </Button>
      </slot>
    </div>
  </div>
</template>
