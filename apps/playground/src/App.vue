<script setup lang="ts">
import { ActionRegistry, createId } from '@convui/core'
import type { ActionItem, Block, Message, StreamEvent } from '@convui/protocol'
import { ConversationProvider } from '@convui/vue'
import {
  type AttachmentItem,
  type MessageActionItem,
  type SuggestionItem,
  type ThemeName,
} from '@convui/ui'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import { playgroundBlockComponents, playgroundBlockRegistry } from './playgroundRegistries'

import EventsInspector from './components/inspector/EventsInspector.vue'
import JsonInspectorPanel from './components/inspector/JsonInspectorPanel.vue'
import PlaygroundInspector from './components/inspector/PlaygroundInspector.vue'
import ScenarioInspector from './components/inspector/ScenarioInspector.vue'
import ThemeInspector from './components/inspector/ThemeInspector.vue'
import ConversationPreview, {
  type ConversationApi,
} from './components/shell/ConversationPreview.vue'
import PlaygroundNav from './components/shell/PlaygroundNav.vue'
import PlaygroundToolbar from './components/shell/PlaygroundToolbar.vue'
import PreviewStage from './components/shell/PreviewStage.vue'
import { messageToStreamEvents } from './demo/fullDemoEvents'
import {
  LONG_CONVERSATION_TURNS,
  ScenarioTransport,
  type PlaygroundScenario,
} from './demo/ScenarioTransport'
import {
  createPendingConfirmation,
  matchesConfirmationControl,
  matchesOriginConfirmation,
  matchesOriginIntent,
  resolveConfirmationBlockBinding,
  type PendingConfirmation,
} from './pendingConfirmation'
import { createBlockFetchLoadingState } from './blockFetchLoading'
import { createGenerativeHost } from './generativeHost'
import {
  applyThemeOverrides,
  clearThemeOverrides,
  type ThemeOverrides,
  type TokenKey,
} from './themeOverrides'
import {
  RESPONSE_SPEED_OPTIONS,
  type CompositionMode,
  type EventFilter,
  type InspectorTab,
  type ResponseSpeed,
  type SessionEvent,
  type ViewportPreset,
} from './playgroundTypes'

const transport = new ScenarioTransport()
const actionRegistry = new ActionRegistry()

const docsUrl = (import.meta.env.VITE_CONVUI_DOCS_URL as string | undefined) || '/docs/'
const githubUrl = 'https://github.com/convui/convui'

const theme = ref<ThemeName>('default')
const scenario = ref<PlaygroundScenario>('overview')
const draft = ref('')
/** Text of the always-mounted toast live region ('' when hidden). */
const toast = ref('')
const selectedMessageId = ref<string | null>(null)
const themeTarget = ref<HTMLElement | null>(null)
const pendingDelete = ref<PendingConfirmation | null>(null)
const actionBusy = ref(false)
const attachments = ref<AttachmentItem[]>([])
const floatingOpen = ref(false)
const floatingUnread = ref(0)
const composition = ref<CompositionMode>('embedded')
const viewport = ref<ViewportPreset>('desktop')
const inspectorOpen = ref(true)
const inspectorTab = ref<InspectorTab>('scenarios')
const simulateUploadProgress = ref(true)
const responseSpeed = ref<ResponseSpeed>('normal')
const sessionEvents = ref<SessionEvent[]>([])
const eventFilter = ref<EventFilter>('all')
/** Host-controlled fetch skeleton for the `loading` scenario (messages area only). */
const {
  loading: blockFetchLoading,
  run: runBlockFetchLoading,
  cancel: resetBlockFetchLoading,
} = createBlockFetchLoadingState()
/** Authoritative host tracking for MessageActions phase (A1). */
const completedMessageIds = ref(new Set<string>())
const cancelledMessageIds = ref(new Set<string>())
const previewRef = ref<{
  conversationHost: HTMLElement | null
  openPicker: () => void
} | null>(null)

/** Busy for Inspector / Composer: streaming and host fetch-loading stay distinct. */
function isSessionBusy(conversation: ConversationApi): boolean {
  return conversation.isStreaming.value || blockFetchLoading.value
}

const playgroundSuggestions: SuggestionItem[] = [
  { id: 's1', label: 'Review upcoming tasks' },
  { id: 's2', label: 'Show every block type' },
  { id: 's3', label: 'Stream the demo slowly' },
]

let toastTimer: ReturnType<typeof setTimeout> | null = null
let eventSeq = 0
const uploadTimers = new Map<string, ReturnType<typeof setInterval>>()

function pushEvent(entry: Omit<SessionEvent, 'id' | 'at'> & { at?: number }) {
  eventSeq += 1
  sessionEvents.value = [
    {
      id: `evt_${eventSeq}`,
      at: entry.at ?? Date.now(),
      kind: entry.kind,
      label: entry.label,
      detail: entry.detail,
      streamType: entry.streamType,
    },
    ...sessionEvents.value,
  ].slice(0, 80)
}

transport.onStreamEvent = (event: StreamEvent) => {
  const detail =
    'block' in event && event.block && typeof event.block === 'object'
      ? String((event.block as { type?: string }).type ?? '')
      : 'messageId' in event
        ? String((event as { messageId?: string }).messageId ?? '')
        : undefined
  pushEvent({
    kind: 'stream',
    label: event.type,
    detail: detail || undefined,
    streamType: event.type,
  })
  if (event.type === 'message.complete' && 'messageId' in event && event.messageId) {
    const next = new Set(completedMessageIds.value)
    next.add(event.messageId)
    completedMessageIds.value = next
    if (cancelledMessageIds.value.has(event.messageId)) {
      const cancelled = new Set(cancelledMessageIds.value)
      cancelled.delete(event.messageId)
      cancelledMessageIds.value = cancelled
    }
  }
}

function resetMessageActionTracking() {
  completedMessageIds.value = new Set()
  cancelledMessageIds.value = new Set()
}

function markIncompleteAssistantsCancelled(conversation: ConversationApi) {
  const cancelled = new Set(cancelledMessageIds.value)
  for (const message of conversation.messages.value) {
    if (message.role !== 'assistant') continue
    if (completedMessageIds.value.has(message.id)) continue
    cancelled.add(message.id)
  }
  cancelledMessageIds.value = cancelled
}

function clearUploadTimer(id: string) {
  const timer = uploadTimers.get(id)
  if (timer !== undefined) {
    clearInterval(timer)
    uploadTimers.delete(id)
  }
}

function clearAllUploadTimers() {
  for (const id of [...uploadTimers.keys()]) clearUploadTimer(id)
}

function stopUploadSimulation() {
  clearAllUploadTimers()
}

function simulateHostUpload(items: AttachmentItem[]) {
  if (!simulateUploadProgress.value) return
  for (const item of items) {
    if (uploadTimers.has(item.id)) continue
    const index = attachments.value.findIndex((entry) => entry.id === item.id)
    if (index < 0) continue
    attachments.value[index] = {
      ...attachments.value[index]!,
      status: 'uploading',
      progress: undefined,
    }
    let tick = 0
    const timer = setInterval(() => {
      tick += 1
      const currentIndex = attachments.value.findIndex((entry) => entry.id === item.id)
      if (currentIndex < 0) {
        clearUploadTimer(item.id)
        return
      }
      if (tick === 1) {
        attachments.value[currentIndex] = {
          ...attachments.value[currentIndex]!,
          status: 'uploading',
          progress: 12,
        }
        return
      }
      const prev = attachments.value[currentIndex]!
      const nextProgress = Math.min(
        100,
        (typeof prev.progress === 'number' ? prev.progress : 0) + 22,
      )
      if (nextProgress >= 100) {
        attachments.value[currentIndex] = {
          ...prev,
          status: 'ready',
          progress: undefined,
        }
        clearUploadTimer(item.id)
        pushEvent({
          kind: 'session',
          label: 'upload.ready',
          detail: prev.name,
        })
        return
      }
      attachments.value[currentIndex] = {
        ...prev,
        status: 'uploading',
        progress: nextProgress,
      }
    }, 350)
    uploadTimers.set(item.id, timer)
  }
}

onBeforeUnmount(() => {
  generativeHost.reset()
  stopUploadSimulation()
  resetBlockFetchLoading()
  if (toastTimer) clearTimeout(toastTimer)
  transport.onStreamEvent = null
})

function showToast(message: string) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2800)
}

actionRegistry.register('retry_demo', {
  handler: async (request) => {
    pushEvent({
      kind: 'action',
      label: 'retry_demo',
      detail: `ok (${request.messageId})`,
    })
    showToast('retry_demo completed')
    return { actionId: 'retry_demo', status: 'ok', message: 'Retry acknowledged' }
  },
})

actionRegistry.register('export_demo', {
  handler: async (request) => {
    pushEvent({
      kind: 'action',
      label: 'export_demo',
      detail: `ok (${request.messageId})`,
    })
    showToast('export ready')
    return {
      actionId: 'export_demo',
      status: 'ok',
      message: 'Exported',
      data: { format: 'json' },
    }
  },
})

actionRegistry.register('delete_demo', {
  requiresConfirmation: true,
  handler: async (request) => {
    pushEvent({
      kind: 'action',
      label: 'delete_demo',
      detail: `confirmed (${request.messageId})`,
    })
    showToast('delete_demo confirmed')
    pendingDelete.value = null
    return { actionId: 'delete_demo', status: 'ok', message: 'Deleted' }
  },
})

for (const [actionId, message] of [
  ['open-project', 'Project opened in the demo host'],
  ['view-service', 'Service opened in the demo host'],
] as const) {
  actionRegistry.register(actionId, {
    handler: async () => {
      showToast(message)
      return { actionId, status: 'ok', message }
    },
  })
}

actionRegistry.register('deploy_prod', {
  requiresConfirmation: true,
  handler: async () => ({
    actionId: 'deploy_prod',
    status: 'ok',
    message: 'Deployment simulated. Nothing was deployed.',
  }),
})

const generativeHost = createGenerativeHost({
  approvalActionIds: ['deploy_prod'],
  report: ({ label, detail }) => pushEvent({ kind: 'interaction', label, detail }),
})

const isDark = computed(() => theme.value === 'dark')
const shellClass = computed(() => [
  'playground',
  isDark.value ? 'playground--dark' : null,
  inspectorOpen.value ? null : 'playground--inspector-hidden',
])

function applyResponseSpeed(speed: ResponseSpeed) {
  responseSpeed.value = speed
  const option = RESPONSE_SPEED_OPTIONS.find((entry) => entry.id === speed)
  transport.delayMs = option?.delayMs ?? 80
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'default' : 'dark'
}

/** Theme-inspector token edits, owned here so every path treats them alike. */
const themeOverrides = ref<ThemeOverrides>({})

function setThemeOverride(key: TokenKey, value: string) {
  themeOverrides.value = { ...themeOverrides.value, [key]: value }
  themeTarget.value?.style.setProperty(key, value)
}

function resetThemeOverrides() {
  themeOverrides.value = {}
  if (themeTarget.value) clearThemeOverrides(themeTarget.value)
}

// Switching Light/Dark (header or Inspector) starts from the theme's own values.
watch(theme, resetThemeOverrides)

// A new conversation element (composition change, Floating reopened) keeps the edits.
watch(themeTarget, (target, previous) => {
  if (previous && previous !== target) clearThemeOverrides(previous)
  if (target) applyThemeOverrides(target, themeOverrides.value)
})

function selectMessage(message: Message) {
  selectedMessageId.value = message.id
  inspectorTab.value = 'json'
}

/** MessageActions: "Inspect" is the keyboard way to select a message for the Inspector. */
function onMessageAction(item: MessageActionItem, message: Message) {
  pushEvent({ kind: 'action', label: `message.${item.id}`, detail: message.id })
  if (item.id === 'inspect') {
    inspectorOpen.value = true
    selectMessage(message)
    return
  }
  showToast(item.label)
}

function inspectedMessage(messages: readonly Message[]): Message | null {
  if (selectedMessageId.value) {
    const found = messages.find((m) => m.id === selectedMessageId.value)
    if (found) return found
  }
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (message?.role === 'assistant') return message
  }
  return messages[messages.length - 1] ?? null
}

async function syncThemeTarget() {
  await nextTick()
  const host = previewRef.value?.conversationHost ?? null
  themeTarget.value = host?.querySelector<HTMLElement>('[data-convui-conversation]') ?? null
}

watch([previewRef, theme, composition, floatingOpen], () => {
  void syncThemeTarget()
})

watch(floatingOpen, (open) => {
  if (open) floatingUnread.value = 0
})

/** Unread badge: assistant replies that arrive while the Floating panel is closed. */
function onAssistantMessagesAdded(count: number) {
  if (composition.value !== 'floating' || floatingOpen.value) return
  floatingUnread.value += count
}

/** Send, then open the pending invocation of approvals in completed messages. */
async function sendMessage(conversation: ConversationApi, send: () => Promise<void>) {
  await send()
  for (const message of conversation.messages.value) {
    if (completedMessageIds.value.has(message.id)) {
      await generativeHost.bindApprovals(message, conversation)
    }
  }
}

async function runScenario(next: PlaygroundScenario, conversation: ConversationApi) {
  if (conversation.isStreaming.value) return
  scenario.value = next
  transport.scenario = next
  conversation.clear()
  generativeHost.reset()
  resetMessageActionTracking()
  selectedMessageId.value = null
  pendingDelete.value = null
  stopUploadSimulation()
  resetBlockFetchLoading()
  attachments.value = []
  pushEvent({ kind: 'session', label: 'scenario.run', detail: next })

  if (next === 'empty') {
    floatingUnread.value = 0
    return
  }

  if (next === 'long') {
    // Replay earlier turns first (each answered at once), then stream this turn.
    for (const turn of LONG_CONVERSATION_TURNS) {
      transport.queueReply(turn.reply)
      await sendMessage(conversation, () => conversation.send(turn.prompt))
      if (scenario.value !== next) return
    }
  }

  const prompts: Record<PlaygroundScenario, string> = {
    overview: 'Summarize project status.',
    demo: 'Show me every block type.',
    error: 'Trigger the error scenario.',
    slow: 'Stream the demo slowly.',
    success: 'Say hello.',
    empty: '',
    attachments: 'How do attachments work here?',
    execution: 'Show execution state presentation.',
    long: 'Continue the project status thread.',
    suggestions: 'Give me a short reply with follow-ups.',
    markdown: 'Show a markdown and plain-text sample.',
    structured: 'Show structured stats, list, table, and checklist.',
    progress: 'Show determinate and indeterminate progress.',
    actions: 'Show actions with confirmation.',
    edge: 'Show fallback and custom block edges.',
    loading: 'Fetch structured blocks after a loading placeholder.',
    partial: 'Stream a partial markdown reply to completion.',
    'gen-entity': 'Show project and service entity cards.',
    'gen-chart': 'Show a weekly completed-work chart.',
    'gen-form': 'Open a consultation form.',
    'gen-choice': 'Ask me to choose a report format.',
    'gen-attachment': 'Show a supporting file attachment block.',
    'gen-references': 'Cite the sources used in this answer.',
    'gen-steps': 'Show report preparation steps.',
    'gen-approval': 'Ask me to approve publishing the report.',
    'gen-schedule': 'Offer consultation time slots.',
    'gen-table': 'List open tasks in a data table.',
    'gen-custom': 'Show the custom renderer shell.',
    'gen-composite': 'Compose a multi-block generative reply.',
    'gen-loading': 'Fetch generative blocks after a loading placeholder.',
  }

  if (next === 'loading' || next === 'gen-loading') {
    pushEvent({ kind: 'session', label: 'loading.skeleton', detail: 'show' })
    const delayMs = 900 + Math.floor(Math.random() * 901)
    const completed = await runBlockFetchLoading(delayMs)
    if (!completed || scenario.value !== next) return
    pushEvent({ kind: 'session', label: 'loading.skeleton', detail: 'clear' })
    await sendMessage(conversation, () => conversation.send(prompts[next]))
    return
  }

  await sendMessage(conversation, () => conversation.send(prompts[next]))
}

function onScenarioSelect(next: PlaygroundScenario) {
  if (next === scenario.value) return
  if (blockFetchLoading.value) {
    resetBlockFetchLoading()
    pushEvent({ kind: 'session', label: 'loading.cancel', detail: 'scenario-change' })
  }
  scenario.value = next
  transport.scenario = next
}

async function onComposerSubmit(value: string, conversation: ConversationApi) {
  if (!value.trim() || isSessionBusy(conversation)) return
  if (blockFetchLoading.value) return
  if (attachments.value.length) {
    pushEvent({
      kind: 'session',
      label: 'attachments.send',
      detail: attachments.value.map((a) => a.name).join(', '),
    })
    stopUploadSimulation()
    attachments.value = []
  }
  await sendMessage(conversation, () => conversation.send(value))
}

function onComposerStop(conversation: ConversationApi) {
  if (blockFetchLoading.value) {
    resetBlockFetchLoading()
    pushEvent({ kind: 'session', label: 'loading.cancel', detail: 'stop' })
    return
  }
  conversation.stop()
  markIncompleteAssistantsCancelled(conversation)
  pushEvent({ kind: 'session', label: 'stream.stop', detail: 'composer' })
}

function onComposerAttach() {
  previewRef.value?.openPicker()
}

function onAttachmentsUpdate(items: AttachmentItem[]) {
  const previousIds = new Set(attachments.value.map((item) => item.id))
  attachments.value = items
  for (const id of [...uploadTimers.keys()]) {
    if (!items.some((item) => item.id === id)) clearUploadTimer(id)
  }
  const added = items.filter((item) => !previousIds.has(item.id))
  if (added.length) simulateHostUpload(added)
}

function clearConversationSession(conversation: ConversationApi) {
  conversation.clear()
  generativeHost.reset()
  resetMessageActionTracking()
  selectedMessageId.value = null
  pendingDelete.value = null
  stopUploadSimulation()
  resetBlockFetchLoading()
  attachments.value = []
  floatingUnread.value = 0
  pushEvent({ kind: 'session', label: 'session.clear' })
}

function onSuggestionSelect(item: SuggestionItem, conversation: ConversationApi) {
  if (isSessionBusy(conversation)) return
  draft.value = item.label
  pushEvent({ kind: 'session', label: 'suggestion.select', detail: item.label })
}

function onAttachmentReject(payload: {
  code: 'type' | 'size' | 'count' | 'disabled'
  message: string
}) {
  pushEvent({ kind: 'session', label: 'attachment.reject', detail: payload.code })
  showToast(payload.message)
}

async function handleAction(
  item: ActionItem,
  block: Block,
  message: Message,
  conversation: ConversationApi,
) {
  if (actionBusy.value) return
  actionBusy.value = true
  try {
    const pending = pendingDelete.value
    const origin = {
      actionId: item.id,
      messageId: message.id,
      originBlockId: block.id,
      payload: item.payload,
    }
    if (pending && matchesOriginIntent(pending, origin)) {
      // Same button again: confirm only when no ConfirmationBlock is bound and the
      // click is not the second half of a double click.
      if (!matchesOriginConfirmation(pending, origin)) {
        showToast(
          pending.confirmationBlockId
            ? 'Use Confirm in the message to continue'
            : 'Click again to confirm',
        )
        return
      }
      const result = await conversation.confirmAction(pending.invocationId)
      pendingDelete.value = null
      pushEvent({
        kind: 'action',
        label: item.id,
        detail: `${result.status}${result.message ? `: ${result.message}` : ''}`,
      })
      return
    }

    const result = await conversation.runAction({
      actionId: item.id,
      messageId: message.id,
      blockId: block.id,
      payload: item.payload,
    })

    if (result.status === 'pending_confirmation' && result.invocationId) {
      // One question at a time: a newer request cancels the unanswered one.
      const previous = pendingDelete.value
      if (previous) {
        conversation.cancelAction(previous.invocationId)
        pushEvent({ kind: 'action', label: previous.actionId, detail: 'cancelled (superseded)' })
      }
      const binding = resolveConfirmationBlockBinding(message, item.id)
      pendingDelete.value = createPendingConfirmation({
        invocationId: result.invocationId,
        actionId: item.id,
        messageId: message.id,
        blockId: block.id,
        payload: item.payload,
        createdAt: Date.now(),
        ...(binding.status === 'bound' ? { confirmationBlockId: binding.confirmationBlockId } : {}),
      })
      pushEvent({
        kind: 'action',
        label: item.id,
        detail:
          binding.status === 'bound'
            ? `pending_confirmation (${result.invocationId}); confirm in the message`
            : binding.status === 'ambiguous'
              ? `pending_confirmation (${result.invocationId}); confirmation UI ambiguous — use second click`
              : `pending_confirmation (${result.invocationId}); click again to confirm`,
      })
      showToast(
        binding.status === 'bound'
          ? 'Confirmation required: use Confirm in the message'
          : 'Confirmation required: click again to confirm',
      )
      return
    }

    pushEvent({
      kind: 'action',
      label: item.id,
      detail: `${result.status}${result.message ? `: ${result.message}` : ''}`,
    })
  } finally {
    actionBusy.value = false
  }
}

async function handleConfirm(block: Block, message: Message, conversation: ConversationApi) {
  if (block.type !== 'confirmation') return
  if (actionBusy.value) return
  const pending = pendingDelete.value
  if (
    !matchesConfirmationControl(pending, {
      actionId: block.data.actionId,
      messageId: message.id,
      confirmationBlockId: block.id,
    })
  ) {
    pushEvent({
      kind: 'action',
      label: `confirm ${block.data.actionId}`,
      detail: 'error: no explicit pending binding',
    })
    showToast('no matching confirmation')
    return
  }
  actionBusy.value = true
  try {
    const result = await conversation.confirmAction(pending!.invocationId)
    pendingDelete.value = null
    pushEvent({
      kind: 'action',
      label: `confirm ${block.data.actionId}`,
      detail: `${result.status}${result.message ? `: ${result.message}` : ''}`,
    })
  } finally {
    actionBusy.value = false
  }
}

function handleCancel(block: Block, message: Message, conversation: ConversationApi) {
  if (block.type !== 'confirmation') return
  const pending = pendingDelete.value
  if (
    matchesConfirmationControl(pending, {
      actionId: block.data.actionId,
      messageId: message.id,
      confirmationBlockId: block.id,
    })
  ) {
    const result = conversation.cancelAction(pending!.invocationId)
    pushEvent({
      kind: 'action',
      label: `cancel ${block.data.actionId}`,
      detail: `${result?.status ?? 'gone'}${result?.message ? `: ${result.message}` : ''}`,
    })
    pendingDelete.value = null
    showToast('action cancelled')
    return
  }
  pushEvent({
    kind: 'action',
    label: `cancel ${block.data.actionId}`,
    detail: 'ignored (no explicit binding)',
  })
  showToast('no matching confirmation')
}

async function injectMessage(message: Message, conversation: ConversationApi) {
  if (conversation.isStreaming.value) {
    showToast('wait for streaming to finish')
    return
  }
  const fresh: Message = {
    ...message,
    id: createId('msg'),
    blocks: message.blocks.map((block) => ({
      ...block,
      id: createId('blk'),
    })),
  }
  transport.queueEvents(messageToStreamEvents(fresh))
  pushEvent({ kind: 'session', label: 'message.inject', detail: fresh.id })
  await sendMessage(conversation, () => conversation.send('(injected from editor)'))
  selectedMessageId.value = fresh.id
}

applyResponseSpeed('normal')
</script>

<template>
  <div :class="shellClass">
    <ConversationProvider
      :transport="transport"
      :action-registry="actionRegistry"
      :block-registry="playgroundBlockRegistry"
      :block-components="playgroundBlockComponents"
      validation-mode="lenient"
    >
      <template #default="{ conversation }">
        <a class="playground__skip-link" href="#pg-preview">Skip to conversation preview</a>
        <PlaygroundNav
          :theme="theme"
          :docs-url="docsUrl"
          :github-url="githubUrl"
          @toggle-theme="toggleTheme"
        />
        <div class="playground__divider" aria-hidden="true" />

        <PlaygroundToolbar
          v-model:composition="composition"
          v-model:viewport="viewport"
          v-model:inspector-open="inspectorOpen"
        />
        <div class="playground__divider" aria-hidden="true" />

        <div class="playground__workspace">
          <main id="pg-preview" class="playground__preview-pane" tabindex="-1">
            <PreviewStage
              :composition="composition"
              :viewport="viewport"
              :floating-open="floatingOpen"
            >
              <ConversationPreview
                ref="previewRef"
                v-model:draft="draft"
                v-model:floating-open="floatingOpen"
                :attachments="attachments"
                :theme="theme"
                :composition="composition"
                :scenario="scenario"
                :conversation="conversation"
                :generative-host="generativeHost"
                :suggestions="playgroundSuggestions"
                :selected-message-id="selectedMessageId"
                :floating-unread="floatingUnread"
                :block-fetch-loading="blockFetchLoading"
                :completed-message-ids="completedMessageIds"
                :cancelled-message-ids="cancelledMessageIds"
                @select-message="selectMessage"
                @submit="(value) => onComposerSubmit(value, conversation)"
                @stop="onComposerStop(conversation)"
                @attach="onComposerAttach"
                @update:attachments="onAttachmentsUpdate"
                @attachment-reject="onAttachmentReject"
                @action="(item, block, message) => handleAction(item, block, message, conversation)"
                @interaction="
                  (interaction, message) =>
                    generativeHost.handle(interaction, message, conversation)
                "
                @confirm="(block, message) => handleConfirm(block, message, conversation)"
                @cancel="(block, message) => handleCancel(block, message, conversation)"
                @run-demo="runScenario('overview', conversation)"
                @suggestion-select="(item) => onSuggestionSelect(item, conversation)"
                @message-action="(item, message) => onMessageAction(item, message)"
                @retry="sendMessage(conversation, () => conversation.retry())"
                @assistant-messages-added="onAssistantMessagesAdded"
              />
            </PreviewStage>
          </main>

          <PlaygroundInspector
            v-if="inspectorOpen"
            v-model:active-tab="inspectorTab"
            @hide="inspectorOpen = false"
          >
            <template #scenarios>
              <ScenarioInspector
                v-model:response-speed="responseSpeed"
                v-model:simulate-upload="simulateUploadProgress"
                :scenario="scenario"
                :is-streaming="conversation.isStreaming.value"
                :is-fetch-loading="blockFetchLoading"
                :status="conversation.status.value"
                @update:scenario="onScenarioSelect"
                @update:response-speed="applyResponseSpeed"
                @run="runScenario(scenario, conversation)"
                @stop="onComposerStop(conversation)"
                @clear="clearConversationSession(conversation)"
              />
            </template>
            <template #theme>
              <ThemeInspector
                v-model:theme="theme"
                :target="themeTarget"
                :overrides="themeOverrides"
                @override="setThemeOverride"
                @reset-overrides="resetThemeOverrides"
              />
            </template>
            <template #json>
              <JsonInspectorPanel
                :message="inspectedMessage(conversation.messages.value.map(generativeHost.present))"
                :messages="conversation.messages.value.map(generativeHost.present)"
                @inject="(msg) => injectMessage(msg, conversation)"
                @select-message="(id) => (selectedMessageId = id)"
              />
            </template>
            <template #events>
              <EventsInspector
                v-model:filter="eventFilter"
                :events="sessionEvents"
                @clear="sessionEvents = []"
              />
            </template>
          </PlaygroundInspector>
        </div>
      </template>
    </ConversationProvider>

    <!-- The live region stays mounted; screen readers announce content added to it. -->
    <div role="status">
      <p v-if="toast" class="playground__toast">{{ toast }}</p>
    </div>
  </div>
</template>

<style scoped>
/* Out of the grid flow; visible only while focused. */
.playground__skip-link {
  position: absolute;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 50;
  padding: 0.5rem 0.75rem;
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-surface, #fff);
  color: var(--convui-foreground, #202a36);
  transform: translateY(-200%);
}

.playground__skip-link:focus {
  outline: 2px solid var(--convui-focus, #3c526d);
  outline-offset: 2px;
  transform: none;
}
</style>
