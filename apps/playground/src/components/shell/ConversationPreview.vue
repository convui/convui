<script setup lang="ts">
import type { ActionItem, ActionResult, Block, Message } from '@convui/protocol'
import {
  AttachmentComposer,
  Button,
  Composer,
  Conversation,
  EmptyState,
  ErrorState,
  ExecutionState,
  FloatingConversation,
  Icon,
  MessageList,
  Suggestions,
  type AttachmentItem,
  type MessageActionItem,
  type SuggestionItem,
  type ThemeName,
} from '@convui/ui'
import type { MessageInteraction } from '@convui/vue'
import { computed, ref } from 'vue'

import type { CompositionMode } from '../../playgroundTypes'
import {
  failedAssistantMessageId,
  resolveAssistantResponsePhase,
  resolveMessageActionsForPhase,
  shouldShowFollowUpSuggestions,
} from '../../previewMessage'
import type { GenerativeHost } from '../../generativeHost'
import BlockFetchLoading from './BlockFetchLoading.vue'
import HostWorkspaceContext from './HostWorkspaceContext.vue'
import PreviewTurn from './PreviewTurn.vue'

export type ConversationApi = {
  clear: () => void
  reset: () => void
  send: (input: string | Message) => Promise<void>
  stop: () => void
  retry: () => Promise<void>
  runAction: (request: {
    actionId: string
    messageId: string
    blockId?: string
    payload?: unknown
    confirmed?: boolean
    invocationId?: string
  }) => Promise<ActionResult>
  confirmAction: (invocationId: string) => Promise<ActionResult>
  cancelAction: (invocationId: string) => ActionResult | null
  isStreaming: { value: boolean }
  status: { value: string }
  error: { value: Error | null }
  messages: { value: readonly Message[] }
}

const props = withDefaults(
  defineProps<{
    theme: ThemeName
    composition: CompositionMode
    scenario: string
    conversation: ConversationApi
    /** Answers to generative interactions, kept outside the transcript. */
    generativeHost: GenerativeHost
    draft: string
    attachments: AttachmentItem[]
    suggestions: SuggestionItem[]
    selectedMessageId: string | null
    floatingOpen: boolean
    floatingUnread: number
    /** Host fetch-loading skeleton in the messages area (loading scenario). */
    blockFetchLoading?: boolean
    /** Assistant message ids that received `message.complete`. */
    completedMessageIds: ReadonlySet<string>
    /** Assistant message ids stopped without complete (host cancel). */
    cancelledMessageIds: ReadonlySet<string>
  }>(),
  {
    blockFetchLoading: false,
  },
)

const emit = defineEmits<{
  'update:draft': [value: string]
  'update:floatingOpen': [value: boolean]
  'update:attachments': [value: AttachmentItem[]]
  'select-message': [message: Message]
  submit: [value: string]
  stop: []
  attach: []
  'attachment-reject': [
    payload: {
      code: 'type' | 'size' | 'count' | 'disabled'
      message: string
    },
  ]
  action: [item: ActionItem, block: Block, message: Message]
  interaction: [interaction: MessageInteraction, message: Message]
  confirm: [block: Block, message: Message]
  cancel: [block: Block, message: Message]
  'run-demo': []
  'suggestion-select': [item: SuggestionItem]
  'message-action': [item: MessageActionItem, message: Message]
  retry: []
}>()

const conversationHost = ref<HTMLElement | null>(null)
const attachmentComposerRef = ref<{ openPicker: () => void } | null>(null)

/** Figma MessageActions 85:72 — four icon actions under assistant turns. */
const specimenMessageActions: MessageActionItem[] = [
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'feedback-positive', label: 'Helpful', icon: 'check' },
  { id: 'feedback-negative', label: 'Not helpful', icon: 'alert' },
  { id: 'inspect', label: 'Inspect', icon: 'code' },
]

function formatClock(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatMessageMeta(message: Message): string {
  const role =
    message.role === 'user' ? 'You' : message.role === 'assistant' ? 'Assistant' : 'System'
  if (message.createdAt) {
    const date = new Date(message.createdAt)
    if (!Number.isNaN(date.getTime())) return `${role} · ${formatClock(date)}`
  }
  // Streamed assistant turns omit createdAt in the engine; pair the host clock for Figma meta.
  if (message.role === 'assistant') {
    const peers = props.conversation.messages.value
    const index = peers.findIndex((entry) => entry.id === message.id)
    for (let i = index - 1; i >= 0; i -= 1) {
      const peer = peers[i]
      if (peer?.role === 'user' && peer.createdAt) {
        const date = new Date(peer.createdAt)
        if (!Number.isNaN(date.getTime())) return `${role} · ${formatClock(date)}`
      }
    }
    return `${role} · ${formatClock(new Date())}`
  }
  return role
}

const statusLabel = computed(() => {
  if (props.conversation.error.value && !props.conversation.isStreaming.value) return 'Error'
  if (props.conversation.isStreaming.value) return 'Streaming'
  if (props.blockFetchLoading) return 'Loading'
  return 'Ready'
})

/** Composer Stop cancels fetch-loading or streaming; states stay distinct in the Inspector. */
const composerBusy = computed(
  () => props.conversation.isStreaming.value || Boolean(props.blockFetchLoading),
)

const showHost = computed(() => props.composition === 'floating' || props.composition === 'split')

/** Assistant message that owns the active stream/response error, when any. */
const responseErrorMessageId = computed(() =>
  failedAssistantMessageId(
    props.conversation.messages.value,
    props.conversation.error.value,
    props.conversation.isStreaming.value,
    {
      completedMessageIds: props.completedMessageIds,
      cancelledMessageIds: props.cancelledMessageIds,
    },
  ),
)

/** Conversation-level errors (no assistant turn to attach Retry to). */
const showConversationError = computed(
  () =>
    Boolean(props.conversation.error.value) &&
    !props.conversation.isStreaming.value &&
    responseErrorMessageId.value === null,
)

const followUpSuggestions = computed(() => {
  if (
    !shouldShowFollowUpSuggestions({
      isStreaming: props.conversation.isStreaming.value,
      error: props.conversation.error.value,
      messages: props.conversation.messages.value,
      completedMessageIds: props.completedMessageIds,
      cancelledMessageIds: props.cancelledMessageIds,
    })
  ) {
    return []
  }
  // One contextual chip — avoid listing every scenario on wide previews (R5).
  if (props.scenario === 'suggestions') return props.suggestions.slice(0, 2)
  return [
    {
      id: 'follow-up',
      label: 'Review upcoming tasks',
    },
  ]
})

function actionsFor(message: Message): MessageActionItem[] {
  const phase = resolveAssistantResponsePhase(message, {
    isStreaming: props.conversation.isStreaming.value,
    error: props.conversation.error.value,
    completedMessageIds: props.completedMessageIds,
    cancelledMessageIds: props.cancelledMessageIds,
    failedMessageId: responseErrorMessageId.value,
  })
  return resolveMessageActionsForPhase(specimenMessageActions, phase)
}

function showActionsFor(message: Message): boolean {
  return actionsFor(message).length > 0
}

function showResponseErrorFor(message: Message): boolean {
  return responseErrorMessageId.value === message.id
}

/** Fullscreen Playground specimen fills the stage as one surface card (Figma 141:776). */
const conversationComposition = computed(() =>
  props.composition === 'fullscreen' ? 'embedded' : props.composition,
)

function openPicker() {
  attachmentComposerRef.value?.openPicker()
}

defineExpose({
  conversationHost,
  openPicker,
})
</script>

<template>
  <div
    ref="conversationHost"
    class="pg-preview"
    :data-composition="composition"
    :data-floating-open="floatingOpen ? 'true' : undefined"
  >
    <!-- Inline: Conversation lives inside the contextual page (Figma 141:996). -->
    <HostWorkspaceContext v-if="composition === 'inline'" class="pg-preview__host" variant="inline">
      <Conversation :theme="theme" composition="inline" class="pg-preview__conversation">
        <template #header>
          <div class="pg-conv-header">
            <Icon name="conversation" size="md" />
            <div class="pg-conv-header__text">
              <strong>Project assistant</strong>
              <span>Mock transport</span>
            </div>
            <span class="pg-conv-header__status">{{ statusLabel }}</span>
          </div>
        </template>
        <template #messages>
          <MessageList :messages="conversation.messages.value">
            <template #empty>
              <BlockFetchLoading v-if="blockFetchLoading" :scenario="scenario" />
              <EmptyState
                v-else
                title="Start a conversation"
                description="Run a scenario from the Inspector or send a message."
              >
                <template #action>
                  <Button
                    size="sm"
                    variant="secondary"
                    :disabled="composerBusy"
                    @click="emit('run-demo')"
                  >
                    Run Project overview
                  </Button>
                </template>
              </EmptyState>
            </template>
            <template #message="{ message }">
              <PreviewTurn
                :message="generativeHost.present(message)"
                :block-states="generativeHost.blockStates(message.id)"
                :host-note="generativeHost.note(message.id)"
                :selected="selectedMessageId === message.id"
                :meta="formatMessageMeta(message)"
                :show-actions="showActionsFor(message)"
                :actions="actionsFor(message)"
                :actions-disabled="conversation.isStreaming.value"
                :show-response-error="showResponseErrorFor(message)"
                :response-error="conversation.error.value"
                @select="emit('select-message', message)"
                @action="(item, block) => emit('action', item, block, message)"
                @interaction="(interaction) => emit('interaction', interaction, message)"
                @confirm="(block) => emit('confirm', block, message)"
                @cancel="(block) => emit('cancel', block, message)"
                @message-action="(item) => emit('message-action', item, message)"
                @retry="emit('retry')"
              />
            </template>
          </MessageList>
          <ExecutionState
            v-if="conversation.isStreaming.value"
            state="streaming"
            description="Tokens are still arriving."
          />
          <ErrorState
            v-if="showConversationError"
            class="pg-preview__conversation-error"
            title="Connection error"
            :error="conversation.error.value"
          >
            <template #retry>
              <Button size="sm" variant="secondary" @click="emit('retry')">Retry</Button>
            </template>
          </ErrorState>
        </template>
        <template #composer>
          <Suggestions
            v-if="followUpSuggestions.length"
            variant="chips"
            :items="followUpSuggestions"
            :disabled="composerBusy"
            @select="(item) => emit('suggestion-select', item)"
          />
          <Composer
            :model-value="draft"
            :streaming="composerBusy"
            placeholder="Ask anything…"
            @update:model-value="(value) => emit('update:draft', value)"
            @submit="(value) => emit('submit', value)"
            @stop="emit('stop')"
            @attach="emit('attach')"
          >
            <template #attachments>
              <AttachmentComposer
                ref="attachmentComposerRef"
                :model-value="attachments"
                embedded
                hide-trigger
                :disabled="composerBusy"
                @update:model-value="(items) => emit('update:attachments', items)"
                @reject="(payload) => emit('attachment-reject', payload)"
              />
            </template>
          </Composer>
        </template>
      </Conversation>
    </HostWorkspaceContext>

    <template v-else>
      <HostWorkspaceContext
        v-if="showHost"
        class="pg-preview__host"
        :variant="composition === 'floating' ? 'page' : 'panel'"
      />

      <FloatingConversation
        v-if="composition === 'floating'"
        class="pg-preview__floating"
        :model-value="floatingOpen"
        placement="contained"
        :theme="theme"
        :unread-count="floatingUnread"
        launcher-label="Open project assistant"
        close-label="Close project assistant"
        @update:model-value="(value) => emit('update:floatingOpen', value)"
      >
        <template #header>
          <div class="pg-conv-header">
            <Icon name="conversation" size="md" />
            <div class="pg-conv-header__text">
              <strong>Project assistant</strong>
              <span>Mock transport</span>
            </div>
            <span class="pg-conv-header__status">{{ statusLabel }}</span>
          </div>
        </template>
        <template #messages>
          <MessageList :messages="conversation.messages.value">
            <template #empty>
              <BlockFetchLoading v-if="blockFetchLoading" :scenario="scenario" />
              <EmptyState
                v-else
                title="Start a conversation"
                description="Run a scenario from the Inspector or type a message."
              >
                <template #action>
                  <Button
                    size="sm"
                    variant="secondary"
                    :disabled="composerBusy"
                    @click="emit('run-demo')"
                  >
                    Run Project overview
                  </Button>
                </template>
              </EmptyState>
            </template>
            <template #message="{ message }">
              <PreviewTurn
                :message="generativeHost.present(message)"
                :block-states="generativeHost.blockStates(message.id)"
                :host-note="generativeHost.note(message.id)"
                :selected="selectedMessageId === message.id"
                :meta="formatMessageMeta(message)"
                :show-actions="showActionsFor(message)"
                :actions="actionsFor(message)"
                :actions-disabled="conversation.isStreaming.value"
                :show-response-error="showResponseErrorFor(message)"
                :response-error="conversation.error.value"
                @select="emit('select-message', message)"
                @action="(item, block) => emit('action', item, block, message)"
                @interaction="(interaction) => emit('interaction', interaction, message)"
                @confirm="(block) => emit('confirm', block, message)"
                @cancel="(block) => emit('cancel', block, message)"
                @message-action="(item) => emit('message-action', item, message)"
                @retry="emit('retry')"
              />
            </template>
          </MessageList>
          <ExecutionState
            v-if="conversation.isStreaming.value"
            state="streaming"
            description="Tokens are still arriving."
          />
          <ErrorState
            v-if="showConversationError"
            class="pg-preview__conversation-error"
            title="Connection error"
            :error="conversation.error.value"
          >
            <template #retry>
              <Button size="sm" variant="secondary" @click="emit('retry')">Retry</Button>
            </template>
          </ErrorState>
        </template>
        <template #composer>
          <Suggestions
            v-if="followUpSuggestions.length"
            variant="chips"
            :items="followUpSuggestions"
            :disabled="composerBusy"
            @select="(item) => emit('suggestion-select', item)"
          />
          <Composer
            :model-value="draft"
            :streaming="composerBusy"
            placeholder="Ask anything…"
            @update:model-value="(value) => emit('update:draft', value)"
            @submit="(value) => emit('submit', value)"
            @stop="emit('stop')"
            @attach="emit('attach')"
          >
            <template #attachments>
              <AttachmentComposer
                ref="attachmentComposerRef"
                :model-value="attachments"
                embedded
                hide-trigger
                :disabled="composerBusy"
                @update:model-value="(items) => emit('update:attachments', items)"
                @reject="(payload) => emit('attachment-reject', payload)"
              />
            </template>
          </Composer>
        </template>
      </FloatingConversation>

      <Conversation
        v-else
        :theme="theme"
        :composition="conversationComposition"
        class="pg-preview__conversation"
      >
        <template #header>
          <div class="pg-conv-header">
            <Icon name="conversation" size="md" />
            <div class="pg-conv-header__text">
              <strong>Project assistant</strong>
              <span>Mock transport</span>
            </div>
            <span class="pg-conv-header__status">{{ statusLabel }}</span>
          </div>
        </template>

        <template #messages>
          <MessageList :messages="conversation.messages.value">
            <template #empty>
              <BlockFetchLoading v-if="blockFetchLoading" :scenario="scenario" />
              <EmptyState
                v-else
                title="Start a conversation"
                description="Run a scenario from the Inspector or type a message to stream from MockTransport."
              >
                <template #action>
                  <Button
                    size="sm"
                    variant="secondary"
                    :disabled="composerBusy"
                    @click="emit('run-demo')"
                  >
                    Run Project overview
                  </Button>
                </template>
              </EmptyState>
            </template>
            <template #message="{ message }">
              <PreviewTurn
                :message="generativeHost.present(message)"
                :block-states="generativeHost.blockStates(message.id)"
                :host-note="generativeHost.note(message.id)"
                :selected="selectedMessageId === message.id"
                :meta="formatMessageMeta(message)"
                :show-actions="showActionsFor(message)"
                :actions="actionsFor(message)"
                :actions-disabled="conversation.isStreaming.value"
                :show-response-error="showResponseErrorFor(message)"
                :response-error="conversation.error.value"
                @select="emit('select-message', message)"
                @action="(item, block) => emit('action', item, block, message)"
                @interaction="(interaction) => emit('interaction', interaction, message)"
                @confirm="(block) => emit('confirm', block, message)"
                @cancel="(block) => emit('cancel', block, message)"
                @message-action="(item) => emit('message-action', item, message)"
                @retry="emit('retry')"
              />
            </template>
          </MessageList>

          <ExecutionState
            v-if="conversation.isStreaming.value"
            state="streaming"
            description="Tokens are still arriving."
          />

          <ErrorState
            v-if="showConversationError"
            class="pg-preview__conversation-error"
            title="Connection error"
            :error="conversation.error.value"
          >
            <template #retry>
              <Button size="sm" variant="secondary" @click="emit('retry')">Retry</Button>
            </template>
          </ErrorState>
        </template>

        <template #composer>
          <Suggestions
            v-if="followUpSuggestions.length"
            variant="chips"
            :items="followUpSuggestions"
            :disabled="composerBusy"
            @select="(item) => emit('suggestion-select', item)"
          />
          <Composer
            :model-value="draft"
            :streaming="composerBusy"
            placeholder="Ask anything…"
            @update:model-value="(value) => emit('update:draft', value)"
            @submit="(value) => emit('submit', value)"
            @stop="emit('stop')"
            @attach="emit('attach')"
          >
            <template #attachments>
              <AttachmentComposer
                ref="attachmentComposerRef"
                :model-value="attachments"
                embedded
                hide-trigger
                :disabled="composerBusy"
                @update:model-value="(items) => emit('update:attachments', items)"
                @reject="(payload) => emit('attachment-reject', payload)"
              />
            </template>
          </Composer>
        </template>
      </Conversation>
    </template>
  </div>
</template>

<style scoped>
.pg-preview {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.pg-preview[data-composition='floating'] {
  position: relative;
  display: grid;
  grid-template: 1fr / 1fr;
}

.pg-preview[data-composition='floating'] > .pg-preview__host,
.pg-preview[data-composition='floating'] > .pg-preview__floating {
  grid-area: 1 / 1;
}

.pg-preview[data-composition='floating'] > .pg-preview__floating {
  z-index: 2;
  /* Contained mode anchors to the preview stage (position:relative on .pg-preview). */
}

/* Figma Split 141:865 — context ~37%, conversation ~63%, gap 16 */
.pg-preview[data-composition='split'] {
  display: grid;
  grid-template-columns: minmax(12rem, 0.37fr) minmax(18rem, 0.63fr);
  gap: var(--convui-space-4, 1rem);
  align-items: stretch;
}

.pg-preview[data-composition='split'] > .pg-preview__host,
.pg-preview[data-composition='split'] > .pg-preview__conversation {
  min-height: 0;
  height: 100%;
}

/* Inline page scrolls as a document; Conversation is in-flow (not viewport-fixed). */
.pg-preview[data-composition='inline'] {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pg-preview[data-composition='inline'] > .pg-preview__host {
  flex: 1;
  min-height: 0;
}

.pg-preview[data-composition='inline'] .pg-preview__conversation {
  flex: 1;
  min-height: 22rem;
  height: auto;
  max-height: none;
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-12, 0.75rem);
  background: var(--convui-surface, #fff);
  overflow: hidden;
}

.pg-preview__conversation {
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
}

.pg-preview[data-composition='embedded'] > .pg-preview__conversation,
.pg-preview[data-composition='fullscreen'] > .pg-preview__conversation {
  border-radius: var(--convui-radius-12, 0.75rem);
}

/* Fullscreen specimen: one coherent surface filling the stage (no footer band). */
.pg-preview[data-composition='fullscreen'] > .pg-preview__conversation {
  border: 1px solid var(--convui-border, #d9dee0);
  background: var(--convui-surface, #fff);
}

.pg-preview[data-composition='fullscreen'] :deep(.convui-conversation__composer) {
  background: var(--convui-surface, #fff);
}

.pg-conv-header {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--convui-space-3, 0.75rem);
  min-width: 0;
  height: 100%;
}

.pg-conv-header__text {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
  /* Figma 140:273 — 44px stack inside 64px header */
  height: 2.75rem;
  justify-content: center;
}

.pg-conv-header__text strong {
  color: var(--convui-foreground);
  /* Figma Playground title: 17 / 24 semibold */
  font-size: var(--convui-font-size-body, 1.0625rem);
  font-weight: var(--convui-font-weight-semibold, 600);
  line-height: 1.5rem;
}

.pg-conv-header__text span {
  color: var(--convui-muted);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
  line-height: 1.1875rem;
}

.pg-conv-header__status {
  margin-inline-start: auto;
  color: var(--convui-muted);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
  line-height: 1.1875rem;
  white-space: nowrap;
}

.pg-preview__turn {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-2, 0.5rem);
  min-width: 0;
  width: 100%;
}

.pg-preview :deep(.convui-message-list__item:has(.convui-message--user)) {
  display: flex;
  justify-content: flex-end;
}

.pg-preview :deep(.convui-message-list__item:has(.convui-message--assistant)),
.pg-preview :deep(.convui-message-list__item:has(.convui-message--system)) {
  display: flex;
  justify-content: flex-start;
}

.pg-preview__turn:has(.convui-message--assistant),
.pg-preview__turn:has(.convui-message--system) {
  width: min(100%, 30rem);
}

.pg-preview__turn:has(.convui-message--user) {
  width: auto;
  max-width: min(100%, 22rem);
}

.pg-preview__message-selected {
  outline: 2px solid var(--convui-accent, #e6d699);
  outline-offset: 2px;
  border-radius: var(--convui-radius-md, 0.5rem);
}

/* Figma message meta: "You · 10:42" / "Assistant · 10:42" — no role icon */
.pg-msg-meta {
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
  line-height: 1.1875rem;
}

.pg-msg-meta[data-role='user'] {
  text-align: end;
}

.pg-preview__message-actions {
  align-self: flex-start;
}

.pg-preview :deep(.convui-message-list) {
  box-sizing: border-box;
  width: 100%;
  max-width: 42.5rem;
  margin-inline: auto;
}

.pg-preview :deep(.convui-message--assistant) {
  width: min(100%, 30rem);
  max-width: min(100%, 30rem);
  align-items: stretch;
}

.pg-preview :deep(.convui-message--assistant .convui-message__bubble),
.pg-preview :deep(.convui-message--assistant .convui-message__blocks),
.pg-preview :deep(.convui-message--assistant .convui-block-stats) {
  width: 100%;
  max-width: 100%;
}

.pg-preview :deep(.convui-conversation__composer) {
  align-items: center;
}

.pg-preview :deep(.convui-conversation__composer > *) {
  box-sizing: border-box;
  width: 100%;
  max-width: 42.5rem;
}

/* Figma SuggestionChip 85:103 — pad 8, radius 8, label 15 semibold; sits on 680 rail */
.pg-preview :deep(.convui-suggestions--chips .convui-suggestions__item) {
  min-height: 2.25rem;
  padding: var(--convui-space-2, 0.5rem);
  border-radius: var(--convui-radius-8, 0.5rem);
}

.pg-preview :deep(.convui-suggestions--chips) {
  width: 100%;
  max-width: 42.5rem;
}

.pg-preview :deep(.convui-suggestions--chips .convui-suggestions__items) {
  justify-content: flex-start;
}

.pg-preview :deep(.convui-message-list:has(.convui-empty)),
.pg-preview :deep(.convui-message-list:has(.pg-preview__block-loading)) {
  flex: 1;
  justify-content: center;
}

.pg-preview__block-loading {
  box-sizing: border-box;
  width: 100%;
  max-width: 30rem;
  margin-inline: auto;
  padding: var(--convui-space-4, 1rem);
}

.pg-preview :deep(.convui-execution-state),
.pg-preview :deep(.pg-preview__conversation-error),
.pg-preview :deep(.convui-conversation__messages > .convui-error) {
  box-sizing: border-box;
  width: 100%;
  max-width: 42.5rem;
  margin: 0 auto var(--convui-space-3, 0.75rem);
}

/* Response failures sit on the assistant turn rail (not the full Conversation width). */
.pg-preview__response-error {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
}

@media (max-width: 767px) {
  .pg-preview[data-composition='split'] {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(10rem, 0.35fr) minmax(16rem, 0.65fr);
  }

  .pg-preview[data-composition='floating'] > .pg-preview__floating {
    --convui-floating-panel-width: min(32.5rem, calc(100% - 1rem));
  }
}
</style>
