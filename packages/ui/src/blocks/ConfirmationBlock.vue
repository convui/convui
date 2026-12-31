<script setup lang="ts">
import type { ConfirmationBlock } from '@convui/protocol'
import { computed, inject } from 'vue'

import { blockStatesKey, lookupBlockState } from '../blockStates'
import Button from '../components/Button.vue'
import type { ConfirmationHostState } from '../generative/hostState'

const props = defineProps<{
  block: ConfirmationBlock
  /**
   * Host-owned state of this confirmation. Inside `Message` it is also read from
   * `block-states` by block id. Never derived from the block payload.
   */
  hostState?: ConfirmationHostState
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const STATUSES = new Set(['pending', 'executing', 'confirmed', 'cancelled', 'error'])

const injectedStates = inject(blockStatesKey, undefined)

const host = computed((): ConfirmationHostState | undefined => {
  if (props.hostState) return props.hostState
  const state = lookupBlockState(injectedStates?.(), props.block.id)
  if (!state || !('status' in state) || !STATUSES.has(state.status)) return undefined
  return state as ConfirmationHostState
})

const open = computed(
  () => !host.value || host.value.status === 'pending' || host.value.status === 'executing',
)
const executing = computed(() => host.value?.status === 'executing')

/** Host text wins over the model's labels on the decision buttons. */
const hostText = computed(() => {
  const state = host.value
  return state?.status === 'pending' || state?.status === 'executing' ? state : undefined
})
const confirmLabel = computed(
  () => hostText.value?.confirmLabel ?? props.block.data.confirmLabel ?? 'Confirm',
)
const cancelLabel = computed(
  () => hostText.value?.cancelLabel ?? props.block.data.cancelLabel ?? 'Cancel',
)

const outcome = computed(() => {
  const state = host.value
  switch (state?.status) {
    case 'confirmed':
      return state.message ?? 'Confirmed.'
    case 'cancelled':
      return state.message ?? 'Cancelled.'
    default:
      return undefined
  }
})
const hostError = computed(() => {
  const state = host.value
  return state?.status === 'error'
    ? (state.message ?? 'The request could not be completed.')
    : undefined
})

function onConfirm() {
  if (!open.value || executing.value) return
  emit('confirm')
}

function onCancel() {
  if (!open.value || executing.value) return
  emit('cancel')
}
</script>

<template>
  <div
    class="convui-block convui-block-confirmation"
    :data-block-id="block.id"
    data-block-type="confirmation"
    :data-confirmation-state="host?.status"
    role="group"
    :aria-label="block.data.title"
  >
    <h3 class="convui-block-confirmation__title" data-confirmation-title>
      {{ block.data.title }}
    </h3>
    <p
      v-if="hostText?.summary"
      class="convui-block-confirmation__summary"
      data-confirmation-summary
    >
      {{ hostText.summary }}
    </p>
    <p
      v-if="block.data.message"
      class="convui-block-confirmation__message"
      data-confirmation-message
    >
      {{ block.data.message }}
    </p>
    <p
      v-if="outcome"
      class="convui-block-confirmation__message"
      role="status"
      data-confirmation-outcome
    >
      {{ outcome }}
    </p>
    <p
      v-if="hostError"
      class="convui-block-confirmation__error"
      role="alert"
      data-confirmation-error
    >
      {{ hostError }}
    </p>
    <div v-if="open" class="convui-block-confirmation__actions">
      <Button
        variant="primary"
        size="sm"
        data-confirmation-confirm
        :aria-label="confirmLabel"
        :state="executing ? 'loading' : 'default'"
        @click="onConfirm"
      >
        {{ confirmLabel }}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        data-confirmation-cancel
        :aria-label="cancelLabel"
        :aria-disabled="executing ? 'true' : undefined"
        @click="onCancel"
      >
        {{ cancelLabel }}
      </Button>
    </div>
  </div>
</template>
