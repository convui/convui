<script setup lang="ts">
import { ActionRegistry, createId } from '@convui/core'
import type { ActionItem, ActionResult, Block, Message } from '@convui/protocol'
import { ConversationProvider } from '@convui/vue'
import {
  AttachmentComposer,
  ChatLauncher,
  Composer,
  Conversation,
  EmptyState,
  ErrorState,
  Message as MessageView,
  MessageList,
  Suggestions,
  StreamingIndicator,
  type AttachmentItem,
  type SuggestionItem,
  type ThemeName,
} from '@convui/ui'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import ControlPanel from './components/ControlPanel.vue'
import JsonInspector from './components/JsonInspector.vue'
import MessageEditor from './components/MessageEditor.vue'
import ThemeTokenEditor from './components/ThemeTokenEditor.vue'
import ComponentCatalog from './components/ComponentCatalog.vue'
import { messageToStreamEvents } from './demo/fullDemoEvents'
import { ScenarioTransport, type PlaygroundScenario } from './demo/ScenarioTransport'
import {
  createPendingConfirmation,
  matchesConfirmationControl,
  matchesOriginConfirmation,
  resolveConfirmationBlockBinding,
  type PendingConfirmation,
} from './pendingConfirmation'

const transport = new ScenarioTransport()
const actionRegistry = new ActionRegistry()

/** Docs URL: unified proxy `/docs/`, or override via `VITE_CONVUI_DOCS_URL` for production. */
const docsUrl = (import.meta.env.VITE_CONVUI_DOCS_URL as string | undefined) || '/docs/'
/** Foundations live in the VitePress catalog (F04 Primitives), not in the Playground. */
const foundationsUrl = `${docsUrl.replace(/\/+$/, '')}/design-system/foundations`

const theme = ref<ThemeName>('default')
const catalogOpen = ref(false)
const scenario = ref<PlaygroundScenario>('demo')
const draft = ref('')
const actionLog = ref<string[]>([])
const toast = ref<string | null>(null)
const selectedMessageId = ref<string | null>(null)
const conversationHost = ref<HTMLElement | null>(null)
const themeTarget = ref<HTMLElement | null>(null)
const pendingDelete = ref<PendingConfirmation | null>(null)
const actionBusy = ref(false)
const attachments = ref<AttachmentItem[]>([])
const attachmentComposerRef = ref<{ openPicker: () => void } | null>(null)
const floatingOpen = ref(false)
const floatingUnread = ref(0)
const composition = ref<'embedded' | 'floating' | 'fullscreen' | 'split' | 'inline'>('embedded')
/** Host-side upload progress simulation (not a real backend). */
const simulateUploadProgress = ref(true)

const playgroundSuggestions: SuggestionItem[] = [
  { id: 's1', label: 'Show every block type' },
  { id: 's2', label: 'Trigger the error scenario' },
  { id: 's3', label: 'Stream the demo slowly' },
]

let toastTimer: ReturnType<typeof setTimeout> | null = null
const uploadTimers = new Map<string, ReturnType<typeof setInterval>>()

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
    // Explicit simulation: host invents progress for Playground UX only.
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
        pushLog(`upload simulation ready: ${prev.name}`)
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
  stopUploadSimulation()
  if (toastTimer) clearTimeout(toastTimer)
})

function pushLog(entry: string) {
  const stamp = new Date().toLocaleTimeString()
  actionLog.value = [`${stamp}  ${entry}`, ...actionLog.value].slice(0, 40)
}

function showToast(message: string) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = null
  }, 2800)
}

actionRegistry.register('retry_demo', {
  handler: async (request) => {
    pushLog(`retry_demo ok (${request.messageId})`)
    showToast('retry_demo completed')
    return { actionId: 'retry_demo', status: 'ok', message: 'Retry acknowledged' }
  },
})

actionRegistry.register('export_demo', {
  handler: async (request) => {
    pushLog(`export_demo ok (${request.messageId})`)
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
    pushLog(`delete_demo confirmed (${request.messageId})`)
    showToast('delete_demo confirmed')
    pendingDelete.value = null
    return { actionId: 'delete_demo', status: 'ok', message: 'Deleted' }
  },
})

const isDark = computed(() => theme.value === 'dark')
const shellClass = computed(() => ['playground', isDark.value ? 'playground--dark' : null])

function toggleTheme() {
  if (themeTarget.value) {
    for (const prop of [
      '--convui-primary',
      '--convui-accent',
      '--convui-background',
      '--convui-foreground',
      '--convui-surface',
      '--convui-border',
    ] as const) {
      themeTarget.value.style.removeProperty(prop)
    }
  }
  theme.value = theme.value === 'dark' ? 'default' : 'dark'
}

function selectMessage(message: Message) {
  selectedMessageId.value = message.id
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
  themeTarget.value =
    conversationHost.value?.querySelector<HTMLElement>('[data-convui-conversation]') ?? null
}

watch([conversationHost, theme], () => {
  void syncThemeTarget()
})

watch(floatingOpen, (open) => {
  if (open) floatingUnread.value = 0
})

/** Driven from the ConversationProvider slot; empty conversations stay at 0 unread. */
const trackedMessageCount = ref(0)

function syncTrackedMessageCount(length: number): string {
  if (trackedMessageCount.value !== length) trackedMessageCount.value = length
  return ''
}

watch(trackedMessageCount, (length, previous) => {
  const prev = previous ?? 0
  if (length === 0) {
    floatingUnread.value = 0
    return
  }
  if (composition.value !== 'floating' || floatingOpen.value) return
  if (length > prev) floatingUnread.value += length - prev
})

type ConversationApi = {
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

async function runScenario(next: PlaygroundScenario, conversation: ConversationApi) {
  if (conversation.isStreaming.value) return
  scenario.value = next
  transport.scenario = next
  conversation.clear()
  selectedMessageId.value = null
  pendingDelete.value = null
  stopUploadSimulation()
  attachments.value = []
  const prompts: Record<PlaygroundScenario, string> = {
    demo: 'Show me every block type.',
    error: 'Trigger the error scenario.',
    slow: 'Stream the demo slowly.',
    success: 'Say hello.',
  }
  pushLog(`scenario → ${next}`)
  await conversation.send(prompts[next])
}

async function onComposerSubmit(value: string, conversation: ConversationApi) {
  if (!value.trim() || conversation.isStreaming.value) return
  if (attachments.value.length) {
    pushLog(`attachments with send: ${attachments.value.map((a) => a.name).join(', ')}`)
    stopUploadSimulation()
    attachments.value = []
  }
  await conversation.send(value)
}

function onComposerStop(conversation: ConversationApi) {
  conversation.stop()
  pushLog('streaming interrupted from composer')
}

function onComposerAttach() {
  attachmentComposerRef.value?.openPicker()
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
  selectedMessageId.value = null
  pendingDelete.value = null
  stopUploadSimulation()
  attachments.value = []
  floatingUnread.value = 0
  pushLog('session cleared')
}

function onSuggestionSelect(item: SuggestionItem, conversation: ConversationApi) {
  if (conversation.isStreaming.value) return
  draft.value = item.label
  pushLog(`suggestion → ${item.label}`)
}

function onAttachmentReject(payload: {
  code: 'type' | 'size' | 'count' | 'disabled'
  message: string
}) {
  pushLog(`attachment reject: ${payload.code}`)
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
    // Second click: exact message + origin block + actionId + payload (incl. absence).
    if (
      item.id === 'delete_demo' &&
      matchesOriginConfirmation(pendingDelete.value, {
        actionId: item.id,
        messageId: message.id,
        originBlockId: block.id,
        payload: item.payload,
      })
    ) {
      const result = await conversation.confirmAction(pendingDelete.value!.invocationId)
      pendingDelete.value = null
      pushLog(`${item.id} → ${result.status}${result.message ? `: ${result.message}` : ''}`)
      return
    }

    const result = await conversation.runAction({
      actionId: item.id,
      messageId: message.id,
      blockId: block.id,
      payload: item.payload,
    })

    if (result.status === 'pending_confirmation' && result.invocationId) {
      const binding = resolveConfirmationBlockBinding(message, item.id)
      pendingDelete.value = createPendingConfirmation({
        invocationId: result.invocationId,
        actionId: item.id,
        messageId: message.id,
        blockId: block.id,
        payload: item.payload,
        ...(binding.status === 'bound' ? { confirmationBlockId: binding.confirmationBlockId } : {}),
      })
      if (binding.status === 'ambiguous') {
        pushLog(
          `${item.id} → pending_confirmation (${result.invocationId}); confirmation UI ambiguous — use second click`,
        )
      } else {
        pushLog(`${item.id} → pending_confirmation (${result.invocationId})`)
      }
      showToast('confirmation required')
      return
    }

    pushLog(`${item.id} → ${result.status}${result.message ? `: ${result.message}` : ''}`)
  } finally {
    actionBusy.value = false
  }
}

async function handleConfirm(block: Block, message: Message, conversation: ConversationApi) {
  if (block.type !== 'confirmation') return
  if (actionBusy.value) return
  const pending = pendingDelete.value
  // Explicit confirmation-block binding only — never infer from actionId/payload echo.
  if (
    !matchesConfirmationControl(pending, {
      actionId: block.data.actionId,
      messageId: message.id,
      confirmationBlockId: block.id,
    })
  ) {
    pushLog(
      `confirm ${block.data.actionId} @ ${message.id}/${block.id} → error: no explicit pending binding`,
    )
    showToast('no matching confirmation')
    return
  }
  actionBusy.value = true
  try {
    const result = await conversation.confirmAction(pending!.invocationId)
    pendingDelete.value = null
    pushLog(
      `confirm ${block.data.actionId} @ ${message.id} → ${result.status}${result.message ? `: ${result.message}` : ''}`,
    )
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
    pushLog(
      `cancel ${block.data.actionId} @ ${message.id} → ${result?.status ?? 'gone'}${result?.message ? `: ${result.message}` : ''}`,
    )
    pendingDelete.value = null
    showToast('action cancelled')
    return
  }
  // Foreign / unbound confirmation control — do not clear another pending binding.
  pushLog(
    `cancel ${block.data.actionId} @ ${message.id}/${block.id} → ignored (no explicit binding)`,
  )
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
  pushLog(`inject message ${fresh.id}`)
  await conversation.send('(injected from editor)')
  selectedMessageId.value = fresh.id
}
</script>

<template>
  <div :class="shellClass">
    <ConversationProvider
      :transport="transport"
      :action-registry="actionRegistry"
      validation-mode="lenient"
    >
      <template #default="{ conversation }">
        <!-- Keep floating unread in sync; empty conversations report 0. -->
        <span class="visually-hidden" aria-hidden="true">{{
          syncTrackedMessageCount(conversation.messages.value.length)
        }}</span>
        <header class="playground__header">
          <div class="playground__brand">
            <img
              class="playground__logo"
              :src="isDark ? '/brand/logo-dark.svg' : '/brand/logo-light.svg'"
              alt="Convui"
              height="28"
            />
            <div>
              <p class="playground__tagline">playground · protocol blocks · no api keys</p>
            </div>
          </div>
          <div class="playground__header-actions">
            <a
              class="playground__theme-toggle playground__nav-link"
              :href="docsUrl"
              rel="noopener"
              title="Documentation"
            >
              <span class="playground__nav-icon" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13V4Z"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linejoin="round"
                  />
                </svg>
              </span>
              Documentation
            </a>
            <button
              type="button"
              class="playground__theme-toggle"
              :aria-pressed="catalogOpen"
              @click="catalogOpen = !catalogOpen"
            >
              {{ catalogOpen ? 'playground' : 'components' }}
            </button>
            <a
              class="playground__theme-toggle playground__nav-link"
              :href="foundationsUrl"
              title="Design tokens in the documentation"
            >
              foundations
            </a>
            <span class="playground__status-pill">
              <span
                class="playground__status-dot"
                :data-state="
                  conversation.error.value
                    ? 'error'
                    : conversation.isStreaming.value
                      ? 'streaming'
                      : 'idle'
                "
              />
              {{ conversation.status.value }}
            </span>
            <button
              type="button"
              class="playground__theme-toggle"
              :aria-pressed="isDark"
              @click="toggleTheme"
            >
              {{ isDark ? 'light' : 'dark' }} theme
            </button>
          </div>
        </header>

        <ComponentCatalog v-if="catalogOpen" :theme="theme" />

        <div v-else class="playground__body">
          <main class="playground__main">
            <div ref="conversationHost" class="playground__conversation">
              <div class="playground__composition-bar">
                <label>
                  composition
                  <select v-model="composition" aria-label="Conversation composition">
                    <option value="embedded">embedded</option>
                    <option value="floating">floating</option>
                    <option value="fullscreen">fullscreen</option>
                    <option value="split">split</option>
                    <option value="inline">inline</option>
                  </select>
                </label>
                <label class="playground__composition-bar-check">
                  <input v-model="simulateUploadProgress" type="checkbox" />
                  simulate upload progress (host demo)
                </label>
              </div>

              <div
                class="playground__conversation-stage"
                :data-composition="composition"
                :data-floating-open="floatingOpen ? 'true' : undefined"
              >
                <Conversation
                  v-show="composition !== 'floating' || floatingOpen"
                  :theme="theme"
                  :composition="composition"
                >
                  <template #header>
                    <div class="playground-conv-header">
                      <strong>Conversation</strong>
                      <span class="playground-conv-header__meta">
                        Project assistant · {{ scenario }}
                      </span>
                    </div>
                  </template>

                  <template #messages>
                    <MessageList :messages="conversation.messages.value">
                      <template #empty>
                        <EmptyState
                          title="no messages yet"
                          description="Run a scenario or send a message to stream blocks from MockTransport."
                        >
                          <template #action>
                            <button
                              type="button"
                              class="playground__theme-toggle"
                              :disabled="conversation.isStreaming.value"
                              @click="runScenario('demo', conversation)"
                            >
                              demo all blocks
                            </button>
                          </template>
                        </EmptyState>
                      </template>

                      <template #message="{ message }">
                        <div
                          :class="{
                            'playground__message-selected': selectedMessageId === message.id,
                          }"
                          @click="selectMessage(message)"
                        >
                          <MessageView
                            :message="message"
                            @action="
                              (item, block) => handleAction(item, block, message, conversation)
                            "
                            @confirm="(block) => handleConfirm(block, message, conversation)"
                            @cancel="(block) => handleCancel(block, message, conversation)"
                          />
                        </div>
                      </template>
                    </MessageList>

                    <StreamingIndicator v-if="conversation.isStreaming.value" />

                    <ErrorState
                      v-if="conversation.error.value && !conversation.isStreaming.value"
                      title="stream error"
                      :error="conversation.error.value"
                    >
                      <template #retry>
                        <button
                          type="button"
                          class="playground__theme-toggle"
                          @click="conversation.retry()"
                        >
                          retry
                        </button>
                      </template>
                    </ErrorState>
                  </template>

                  <template #composer>
                    <Suggestions
                      v-if="!conversation.messages.value.length"
                      variant="chips"
                      :items="playgroundSuggestions"
                      :disabled="conversation.isStreaming.value"
                      @select="(item) => onSuggestionSelect(item, conversation)"
                    />
                    <Composer
                      v-model="draft"
                      :streaming="conversation.isStreaming.value"
                      placeholder="Ask anything…"
                      @submit="(value) => onComposerSubmit(value, conversation)"
                      @stop="onComposerStop(conversation)"
                      @attach="onComposerAttach"
                    >
                      <template #attachments>
                        <AttachmentComposer
                          ref="attachmentComposerRef"
                          :model-value="attachments"
                          embedded
                          hide-trigger
                          :disabled="conversation.isStreaming.value"
                          @update:model-value="onAttachmentsUpdate"
                          @reject="onAttachmentReject"
                        />
                      </template>
                    </Composer>
                  </template>
                </Conversation>

                <ChatLauncher
                  v-if="composition === 'floating'"
                  v-model:open="floatingOpen"
                  shape="icon"
                  placement="fixed-end"
                  :unread-count="floatingUnread"
                />
              </div>
            </div>
          </main>

          <aside class="playground__side" aria-label="Playground controls">
            <section class="playground__panel">
              <ControlPanel
                :scenario="scenario"
                :is-streaming="conversation.isStreaming.value"
                :status="conversation.status.value"
                :action-log="actionLog"
                @run-scenario="(s) => runScenario(s, conversation)"
                @cancel="conversation.stop()"
                @clear="() => clearConversationSession(conversation)"
                @clear-log="actionLog = []"
              />
            </section>

            <section class="playground__panel">
              <ThemeTokenEditor :key="theme" :target="themeTarget" />
            </section>

            <section class="playground__panel">
              <JsonInspector :message="inspectedMessage(conversation.messages.value)" />
            </section>

            <section class="playground__panel">
              <MessageEditor @inject="(msg) => injectMessage(msg, conversation)" />
            </section>
          </aside>
        </div>
      </template>
    </ConversationProvider>

    <div v-if="toast" class="playground__toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.playground__composition-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.75rem;
  color: var(--convui-muted);
  font-size: 0.8125rem;
}

.playground__composition-bar select {
  margin-inline-start: 0.35rem;
  font: inherit;
  color: var(--convui-foreground);
  background: var(--convui-surface);
  border: 1px solid var(--convui-border);
  border-radius: 0.5rem;
  padding: 0.25rem 0.5rem;
}

.playground__composition-bar-check {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.playground__conversation-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  width: 100%;
  max-width: 100%;
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
}

.playground__conversation-stage[data-composition='floating'] {
  min-height: 28rem;
  align-items: stretch;
}

.playground__conversation-stage[data-composition='floating'] :deep(.convui-conversation) {
  box-sizing: border-box;
  width: 100%;
  max-width: min(32rem, 100%);
  margin-inline-start: auto;
  margin-inline-end: 0;
  height: min(36rem, 70vh);
  max-height: 100%;
  overflow: hidden;
  box-shadow: var(--convui-shadow-floating);
}

.playground__conversation-stage[data-composition='fullscreen'] :deep(.convui-conversation) {
  box-sizing: border-box;
  width: 100%;
  max-width: min(40rem, 100%);
  margin-inline: auto;
  height: min(42rem, 78vh);
  overflow: hidden;
}

.playground__conversation-stage[data-composition='split'] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(12rem, 16rem);
  gap: 1rem;
  align-items: stretch;
}

.playground__conversation-stage[data-composition='split'] :deep(.convui-conversation) {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}

.playground__conversation-stage[data-composition='split']::after {
  content: 'Contextual preview';
  display: flex;
  align-items: flex-start;
  justify-content: center;
  min-width: 0;
  padding: 1rem;
  border: 1px solid var(--convui-border);
  border-radius: var(--convui-radius-lg);
  background: var(--convui-surface);
  color: var(--convui-muted);
  font-size: 0.875rem;
}

@media (max-width: 767px) {
  .playground__conversation-stage[data-composition='floating'] {
    min-height: 22rem;
  }

  .playground__conversation-stage[data-composition='floating'] :deep(.convui-conversation) {
    max-width: 100%;
    margin-inline: 0;
    height: min(28rem, 65vh);
  }

  .playground__conversation-stage[data-composition='split'] {
    grid-template-columns: minmax(0, 1fr);
  }

  .playground__conversation-stage[data-composition='split']::after {
    min-height: 6rem;
  }
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.playground-conv-header {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.playground-conv-header strong {
  font-size: var(--convui-font-size-h3);
  font-weight: var(--convui-font-weight-semibold);
  line-height: var(--convui-line-height-h3);
  color: var(--convui-foreground);
}

.playground-conv-header__meta {
  color: var(--convui-muted);
  font-size: var(--convui-font-size-small);
  font-weight: var(--convui-font-weight-medium);
  line-height: var(--convui-line-height-small);
}

.playground__nav-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  text-decoration: none;
}

.playground__nav-icon {
  display: inline-flex;
  line-height: 0;
}
</style>
