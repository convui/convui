<script setup lang="ts">
import type { ActionItem, ActionsBlock, ActionVariant } from '@convui/protocol'
import { computed, inject } from 'vue'

import { blockStatesKey, lookupBlockState } from '../blockStates'
import Button from '../components/Button.vue'
import type { ActionsHostState } from '../generative/hostState'

const props = defineProps<{
  block: ActionsBlock
  /**
   * Host-owned state of these actions. Inside `Message` it is also read from
   * `block-states` by block id. Never derived from the block payload.
   */
  hostState?: ActionsHostState
}>()

const emit = defineEmits<{
  action: [item: ActionItem]
}>()

const STATUSES = new Set(['ready', 'executing', 'done', 'error'])

const injectedStates = inject(blockStatesKey, undefined)

const host = computed((): ActionsHostState | undefined => {
  if (props.hostState) return props.hostState
  const state = lookupBlockState(injectedStates?.(), props.block.id)
  if (!state || !('status' in state) || !STATUSES.has(state.status)) return undefined
  return state as ActionsHostState
})

const executing = computed(() => host.value?.status === 'executing')
const done = computed(() => host.value?.status === 'done')

const outcome = computed(() =>
  host.value?.status === 'done' ? (host.value.message ?? 'Done.') : undefined,
)
const hostError = computed(() =>
  host.value?.status === 'error'
    ? (host.value.message ?? 'The action could not be completed.')
    : undefined,
)

function buttonVariant(variant: ActionVariant | undefined): ActionVariant {
  switch (variant) {
    case 'primary':
    case 'danger':
    case 'ghost':
    case 'secondary':
      return variant
    default:
      return 'secondary'
  }
}

function onAction(item: ActionItem) {
  // A running or finished action cannot be triggered again from this block.
  if (executing.value || done.value) return
  emit('action', item)
}
</script>

<template>
  <div
    class="convui-block convui-block-actions"
    :data-block-id="block.id"
    data-block-type="actions"
    :data-actions-state="host?.status"
  >
    <template v-if="!done">
      <Button
        v-for="item in block.data.items"
        :key="item.id"
        :variant="buttonVariant(item.variant)"
        size="sm"
        :data-action-id="item.id"
        :data-variant="item.variant"
        :aria-label="item.label"
        :state="executing && host?.actionId === item.id ? 'loading' : 'default'"
        :aria-disabled="executing && host?.actionId !== item.id ? 'true' : undefined"
        @click="onAction(item)"
      >
        {{ item.label }}
      </Button>
    </template>
    <p v-if="outcome" class="convui-block-actions__status" role="status" data-actions-outcome>
      {{ outcome }}
    </p>
    <p v-if="hostError" class="convui-block-actions__error" role="alert" data-actions-error>
      {{ hostError }}
    </p>
  </div>
</template>
