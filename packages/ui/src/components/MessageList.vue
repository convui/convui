<script setup lang="ts">
import type { Message } from '@convui/protocol'

withDefaults(
  defineProps<{
    messages?: readonly Message[]
    labelledBy?: string
  }>(),
  {
    messages: () => [],
  },
)
</script>

<template>
  <div
    class="convui-message-list"
    role="log"
    aria-live="polite"
    aria-relevant="additions"
    :aria-labelledby="labelledBy"
    data-convui-message-list
  >
    <template v-if="!messages.length && $slots.empty">
      <slot name="empty" />
    </template>

    <template v-else-if="messages.length">
      <div v-for="message in messages" :key="message.id" class="convui-message-list__item">
        <slot name="message" :message="message">
          <slot :message="message" />
        </slot>
      </div>
    </template>

    <slot v-else />
  </div>
</template>
