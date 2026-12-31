<script setup lang="ts">
import type { Message } from '@convui/protocol'
import { nextTick, ref, watch } from 'vue'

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

function distanceFromBottom(el: HTMLElement): number {
  return el.scrollHeight - el.scrollTop - el.clientHeight
}

function handleScroll() {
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
  el.scrollTop = el.scrollHeight
}

watch(
  () => props.messages,
  async (next, prev) => {
    if (!props.autoScroll) return
    const grew = (next?.length ?? 0) > (prev?.length ?? 0)
    const lastChanged =
      Boolean(next?.length) &&
      Boolean(prev?.length) &&
      next![next!.length - 1]?.id === prev![prev!.length - 1]?.id &&
      next![next!.length - 1] !== prev![prev!.length - 1]
    if (grew || lastChanged || !prev) {
      await scrollToBottom()
    }
  },
  { deep: true, flush: 'post' },
)

defineExpose({
  scrollToBottom: () => scrollToBottom(true),
  /** Whether the list is currently pinned near the bottom. */
  isFollowing: () => stickToBottom.value,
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
