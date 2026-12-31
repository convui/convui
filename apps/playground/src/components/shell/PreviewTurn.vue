<script setup lang="ts">
import type { ActionItem, Block, Message } from '@convui/protocol'
import {
  Button,
  ErrorState,
  Message as MessageView,
  MessageActions,
  type GenerativeHostState,
  type MessageActionItem,
} from '@convui/ui'
import type { MessageInteraction } from '@convui/vue'

defineProps<{
  message: Message
  blockStates?: Readonly<Record<string, GenerativeHostState>>
  /** Latest host answer to an interaction in this turn. */
  hostNote?: string
  selected: boolean
  meta: string
  showActions: boolean
  actions: MessageActionItem[]
  actionsDisabled: boolean
  showResponseError: boolean
  responseError: Error | null
}>()

const emit = defineEmits<{
  select: []
  action: [item: ActionItem, block: Block]
  interaction: [interaction: MessageInteraction]
  confirm: [block: Block]
  cancel: [block: Block]
  'message-action': [item: MessageActionItem]
  retry: []
}>()

const CONTROLS =
  'button, input, select, textarea, label, a, summary, [role="option"], [role="button"], ' +
  '[role="menuitem"], [role="checkbox"], [role="radio"], [contenteditable="true"]'

/**
 * Clicking the turn selects it for the Inspector; using any control inside it
 * (protocol and generative blocks, MessageActions, Retry) does not, so the
 * Inspector stays on the tab where the user follows the result.
 * `composedPath` still works when the click already replaced the control.
 */
function onTurnClick(event: MouseEvent) {
  const turn = event.currentTarget
  const path = event.composedPath()
  const end = turn instanceof Element ? path.indexOf(turn) : path.length
  const usedControl = path
    .slice(0, end === -1 ? path.length : end)
    .some((node) => node instanceof Element && node.matches(CONTROLS))
  if (!usedControl) emit('select')
}
</script>

<template>
  <!-- Pointer shortcut; keyboard users inspect with the "Inspect" message action. -->
  <div
    class="pg-preview__turn"
    :class="{ 'pg-preview__message-selected': selected }"
    :aria-current="selected ? 'true' : undefined"
    @click="onTurnClick"
  >
    <MessageView
      :message="message"
      :show-role="false"
      :block-states="blockStates"
      @action="(item, block) => emit('action', item, block)"
      @interaction="(interaction) => emit('interaction', interaction)"
      @confirm="(block) => emit('confirm', block)"
      @cancel="(block) => emit('cancel', block)"
    >
      <template #header>
        <div class="pg-msg-meta" :data-role="message.role">
          {{ meta }}
        </div>
      </template>
    </MessageView>

    <!-- Always present, so assistive technology announces the first answer too. -->
    <div v-if="message.role === 'assistant'" role="status">
      <p v-if="hostNote" class="pg-preview__host-note">{{ hostNote }}</p>
    </div>

    <MessageActions
      v-if="showActions"
      class="pg-preview__message-actions"
      density="icon"
      :actions="actions"
      :disabled="actionsDisabled"
      @action="(item) => emit('message-action', item)"
    />

    <!-- Response failure: associate ErrorState + Retry with this assistant turn. -->
    <ErrorState
      v-if="showResponseError && responseError"
      class="pg-preview__response-error"
      title="Response failed"
      :error="responseError"
    >
      <template #retry>
        <Button size="sm" variant="secondary" @click.stop="emit('retry')">Retry</Button>
      </template>
    </ErrorState>
  </div>
</template>

<style scoped>
.pg-preview__host-note {
  margin: var(--convui-space-2, 0.5rem) 0 0;
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}
</style>
