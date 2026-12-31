<script setup lang="ts">
import type { Message } from '@convui/protocol'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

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
  }>(),
  {
    messages: () => [],
    autoScroll: true,
    stickThreshold: 96,
  },
)

const rootRef = ref<HTMLElement | null>(null)
const stickToBottom = ref(true)
/** Ignore scroll events caused by programmatic scrollToBottom. */
let programmaticScroll = false
let resizeObserver: ResizeObserver | null = null

function distanceFromBottom(el: HTMLElement): number {
  return el.scrollHeight - el.scrollTop - el.clientHeight
}

function handleScroll() {
  if (programmaticScroll) return
  const el = rootRef.value
  if (!el) return
  stickToBottom.value = distanceFromBottom(el) <= props.stickThreshold
}

async function scrollToBottom(force = false) {
  if (!props.autoScroll && !force) return
  const el = rootRef.value
  if (!el) return
  if (!force && !stickToBottom.value) return
  await nextTick()
  programmaticScroll = true
  try {
    el.scrollTop = el.scrollHeight
    // Programmatic follow always pins; ignore the synthetic scroll event.
    stickToBottom.value = true
  } finally {
    programmaticScroll = false
  }
}

function onContentResize() {
  if (!props.autoScroll) return
  if (!stickToBottom.value) return
  void scrollToBottom()
}

function bindResizeObserver() {
  const el = rootRef.value
  if (!el || typeof ResizeObserver === 'undefined') return
  resizeObserver?.disconnect()
  resizeObserver = new ResizeObserver(() => {
    onContentResize()
  })
  resizeObserver.observe(el)
}

onMounted(() => {
  bindResizeObserver()
  if (props.autoScroll && (props.messages?.length ?? 0) > 0) {
    void scrollToBottom(true)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

// Deep watch so in-place streaming mutations (same message/block refs) are seen.
// scrollToBottom no-ops unless the user is still following, so this does not
// yank the viewport during history reading on every stream tick.
watch(
  () => props.messages,
  async () => {
    await scrollToBottom()
  },
  { deep: true, flush: 'post' },
)

watch(
  () => props.autoScroll,
  (enabled) => {
    if (enabled && stickToBottom.value) void scrollToBottom()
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
    aria-live="polite"
    aria-relevant="additions"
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
  </div>
</template>
