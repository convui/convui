<script setup lang="ts">
import type { ActionItem, Block, Message } from '@convui/protocol'
import {
  Button,
  ErrorState,
  Message as MessageView,
  MessageActions,
  type MessageActionItem,
} from '@convui/ui'

defineProps<{
  message: Message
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
  confirm: [block: Block]
  cancel: [block: Block]
  'message-action': [item: MessageActionItem]
  retry: []
}>()
</script>

<template>
  <div
    class="pg-preview__turn"
    :class="{ 'pg-preview__message-selected': selected }"
    @click="emit('select')"
  >
    <MessageView
      :message="message"
      :show-role="false"
      @action="(item, block) => emit('action', item, block)"
      @confirm="(block) => emit('confirm', block)"
      @cancel="(block) => emit('cancel', block)"
    >
      <template #header>
        <div class="pg-msg-meta" :data-role="message.role">
          {{ meta }}
        </div>
      </template>
    </MessageView>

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
