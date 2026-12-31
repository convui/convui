<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { ConversationProvider } from '@convui/vue'

// Create the transport once in setup, not inline in the template.
const transport = new MockTransport()
</script>

<template>
  <ConversationProvider :transport="transport" conversation-id="app-1">
    <template #default="{ conversation }">
      <!-- conversation: ConversationContext (messages, send, confirmAction, …) -->
      <p>{{ conversation.messages.value.length }} messages</p>
    </template>
  </ConversationProvider>
</template>
