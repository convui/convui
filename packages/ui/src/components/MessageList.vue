<script setup lang="ts">
import type { Message } from '@convui/protocol'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    messages?: readonly Message[]
    labelledBy?: string
    /**
     * When true (default), stick to the bottom while the user is already near
     * the end. Reading earlier history pauses auto-scroll until they return.
     */
    autoScroll?: boolean
    /** Distance from the bottom (px) that still counts as “following” the stream. */
    stickThreshold?: number
    /**
     * Host-driven: a response is streaming into the last message. While true the log
     * is not live (token-by-token text changes are not announced); when it turns
     * false the finished response is announced once in a separate status region.
     */
    streaming?: boolean
    /**
     * Builds the text announced when a streamed response finishes. Defaults to the
     * plain text of the last assistant message (text and markdown blocks).
     */
    announcement?: (message: Message) => string
  }>(),
  {
    messages: () => [],
    autoScroll: true,
    stickThreshold: 96,
    streaming: false,
    announcement: undefined,
  },
)

const MAX_ANNOUNCEMENT = 2000

const rootRef = ref<HTMLElement | null>(null)
const stickToBottom = ref(true)
/**
 * Set before a programmatic scroll and cleared by the scroll event it causes (or
 * on the next frame), so that event is not mistaken for the user scrolling away.
 */
let programmaticScroll = false
let resizeObserver: ResizeObserver | null = null
const announcementText = ref('')

function distanceFromBottom(el: HTMLElement): number {
  return el.scrollHeight - el.scrollTop - el.clientHeight
}

function handleScroll() {
  const el = rootRef.value
  if (!el) return
  if (programmaticScroll) {
    programmaticScroll = false
    return
  }
  stickToBottom.value = distanceFromBottom(el) <= props.stickThreshold
}

async function scrollToBottom(force = false) {
  if (!props.autoScroll && !force) return
  const el = rootRef.value
  if (!el) return
  if (!force && !stickToBottom.value) return
  await nextTick()
  if (el.scrollTop < el.scrollHeight - el.clientHeight) {
    programmaticScroll = true
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => {
        programmaticScroll = false
      })
    }
  }
  el.scrollTop = el.scrollHeight
  // Programmatic follow always pins.
  stickToBottom.value = true
}

function onContentResize() {
  if (!props.autoScroll) return
  if (!stickToBottom.value) return
  void scrollToBottom()
}

/**
 * Observes the message items, not the scroll container: the container keeps a
 * fixed height, while items grow when content loads or expands without a prop
 * change (images, generative blocks, fonts).
 */
function observeItems() {
  const el = rootRef.value
  if (!el || typeof ResizeObserver === 'undefined') return
  resizeObserver ??= new ResizeObserver(() => {
    onContentResize()
  })
  resizeObserver.disconnect()
  for (const item of el.querySelectorAll(':scope > .convui-message-list__item')) {
    resizeObserver.observe(item)
  }
}

onMounted(() => {
  observeItems()
  if (props.autoScroll && (props.messages?.length ?? 0) > 0) {
    void scrollToBottom(true)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

/** Size of the streamable content of a message: cheap to compute on every tick. */
function contentSize(message: Message | undefined): number {
  if (!message) return 0
  let size = message.blocks.length
  for (const block of message.blocks) {
    if (block.type === 'text' || block.type === 'markdown') size += block.data.content.length
  }
  return size
}

/**
 * A cheap signature of what changes while streaming (count, last message and the
 * size of its text) instead of a deep watch over the whole conversation per token.
 */
const contentSignature = computed(() => {
  const last = props.messages[props.messages.length - 1]
  return `${props.messages.length}:${last?.id ?? ''}:${contentSize(last)}`
})

watch(
  () => props.messages.length,
  () => {
    void nextTick(observeItems)
  },
  { flush: 'post' },
)

watch(
  contentSignature,
  async () => {
    await scrollToBottom()
  },
  { flush: 'post' },
)

watch(
  () => props.autoScroll,
  (enabled) => {
    if (enabled && stickToBottom.value) void scrollToBottom()
  },
)

function plainText(message: Message): string {
  const parts: string[] = []
  for (const block of message.blocks) {
    if (block.type === 'text') parts.push(block.data.content)
    else if (block.type === 'markdown') {
      // Drop markdown punctuation so screen readers do not spell it out.
      parts.push(
        block.data.content.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_#>~]+/g, ''),
      )
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

watch(
  () => props.streaming,
  (streaming, wasStreaming) => {
    if (streaming) {
      announcementText.value = ''
      return
    }
    if (!wasStreaming) return
    const last = [...props.messages].reverse().find((message) => message.role === 'assistant')
    if (!last) return
    const text = (props.announcement ? props.announcement(last) : plainText(last)).trim()
    const resolved = text || 'Response received.'
    announcementText.value =
      resolved.length > MAX_ANNOUNCEMENT ? `${resolved.slice(0, MAX_ANNOUNCEMENT)}…` : resolved
  },
)

defineExpose({
  scrollToBottom: (): Promise<void> => scrollToBottom(true),
  /** Whether the list is currently pinned near the bottom. */
  isFollowing: (): boolean => stickToBottom.value,
})
</script>

<template>
  <div
    ref="rootRef"
    class="convui-message-list"
    role="log"
    :aria-live="streaming ? 'off' : 'polite'"
    aria-relevant="additions"
    :aria-busy="streaming ? 'true' : undefined"
    :aria-labelledby="labelledBy"
    data-convui-message-list
    @scroll.passive="handleScroll"
  >
    <template v-if="!messages.length && $slots.empty">
      <slot name="empty" />
    </template>

    <template v-else-if="messages.length">
      <div
        v-for="(message, index) in messages"
        :key="message.id"
        class="convui-message-list__item"
        :class="{
          'convui-message-list__item--grouped':
            index > 0 && messages[index - 1]?.role === message.role,
        }"
        :data-role="message.role"
      >
        <slot name="message" :message="message">
          <slot :message="message" />
        </slot>
      </div>
    </template>

    <slot v-else />

    <div
      class="convui-sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-message-list-announcement
    >
      {{ announcementText }}
    </div>
  </div>
</template>
