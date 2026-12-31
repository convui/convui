<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'

const { messages, status, isStreaming, error, send, stop, retry, clear } = useConversation({
  transport: new MockTransport({ delayMs: 40 }),
  conversationId: 'app-1',
})
</script>

<template>
  <p>{{ messages.length }} messages · {{ status }}</p>
  <p v-if="error">{{ error.message }}</p>
  <button type="button" :disabled="isStreaming" @click="send('Hello')">Send</button>
  <button type="button" :disabled="!isStreaming" @click="stop">Stop</button>
  <button type="button" @click="retry">Retry</button>
  <button type="button" @click="clear">Clear</button>
</template>
