<script setup lang="ts">
import { ActionRegistry, createId } from '@convui/core'
import type { ActionItem, ActionResult, Block, Message } from '@convui/protocol'
import { ConversationProvider } from '@convui/vue'
import {
  Composer,
  Conversation,
  EmptyState,
  ErrorState,
  Message as MessageView,
  MessageList,
  StreamingIndicator,
  type ThemeName,
} from '@convui/ui'
import { computed, nextTick, ref, watch } from 'vue'

import ControlPanel from './components/ControlPanel.vue'
import JsonInspector from './components/JsonInspector.vue'
import MessageEditor from './components/MessageEditor.vue'
import ThemeTokenEditor from './components/ThemeTokenEditor.vue'
import ComponentCatalog from './components/ComponentCatalog.vue'
import FoundationsView from './components/FoundationsView.vue'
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

const theme = ref<ThemeName>('default')
const catalogOpen = ref(false)
const foundationsOpen = ref(false)
const scenario = ref<PlaygroundScenario>('demo')
const draft = ref('')
const actionLog = ref<string[]>([])
const toast = ref<string | null>(null)
const selectedMessageId = ref<string | null>(null)
const conversationHost = ref<HTMLElement | null>(null)
const themeTarget = ref<HTMLElement | null>(null)
const pendingDelete = ref<PendingConfirmation | null>(null)
const actionBusy = ref(false)

let toastTimer: ReturnType<typeof setTimeout> | null = null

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
  await conversation.send(value)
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
              @click="
                () => {
                  catalogOpen = !catalogOpen
                  foundationsOpen = false
                }
              "
            >
              {{ catalogOpen ? 'playground' : 'components' }}
            </button>
            <button
              type="button"
              class="playground__theme-toggle"
              :aria-pressed="foundationsOpen"
              @click="
                () => {
                  foundationsOpen = !foundationsOpen
                  catalogOpen = false
                }
              "
            >
              {{ foundationsOpen ? 'playground' : 'foundations' }}
            </button>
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

        <FoundationsView v-if="foundationsOpen" />

        <ComponentCatalog v-else-if="catalogOpen" :theme="theme" />

        <div v-else class="playground__body">
          <main class="playground__main">
            <div ref="conversationHost" class="playground__conversation">
              <Conversation :theme="theme">
                <template #header>
                  <div class="playground-conv-header">
                    <strong>conversation</strong>
                    <span class="playground-conv-header__meta">
                      mock transport · {{ scenario }}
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
                  <Composer
                    v-model="draft"
                    :disabled="conversation.isStreaming.value"
                    placeholder="send a message to the mock transport…"
                    @submit="(value) => onComposerSubmit(value, conversation)"
                  />
                </template>
              </Conversation>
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
                @clear="
                  () => {
                    conversation.clear()
                    selectedMessageId = null
                    pendingDelete = null
                    pushLog('session cleared')
                  }
                "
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
.playground-conv-header {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--convui-border);
  text-transform: lowercase;
  letter-spacing: 0.02em;
}

.playground-conv-header__meta {
  color: var(--convui-muted);
  font-size: 0.8125rem;
  font-weight: 400;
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
