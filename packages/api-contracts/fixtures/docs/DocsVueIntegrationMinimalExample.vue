<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { ConversationProvider, createBlockComponentRegistry } from '@convui/vue'
import {
  Composer,
  Conversation,
  Message,
  MessageList,
  installDefaultBlockComponents,
} from '@convui/ui'
import '@convui/ui/style.css'
import '@convui/ui/fonts.css'

// Created once in setup, never inline in the template.
const transport = new MockTransport({ delayMs: 40 })
// One component registry per app (or SSR request), not the process-wide default.
const blockComponents = installDefaultBlockComponents(createBlockComponentRegistry())
</script>

<template>
  <ConversationProvider
    :transport="transport"
    :block-components="blockComponents"
    conversation-id="app-1"
  >
    <template #default="{ conversation }">
      <Conversation>
        <template #messages>
          <MessageList :messages="conversation.messages.value">
            <template #message="{ message }">
              <Message :message="message" />
            </template>
          </MessageList>
        </template>
        <template #composer>
          <Composer :disabled="conversation.isStreaming.value" @submit="conversation.send" />
        </template>
      </Conversation>
    </template>
  </ConversationProvider>
</template>
