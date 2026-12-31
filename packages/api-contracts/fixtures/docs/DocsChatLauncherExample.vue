<script setup lang="ts">
import { ref } from 'vue'
import { ChatLauncher } from '@convui/ui'

const open = ref(false)
</script>

<template>
  <ChatLauncher
    v-model:open="open"
    shape="icon"
    label="Chat with us"
    close-label="Close chat"
    :unread-count="open ? 0 : 3"
    placement="fixed-end"
    controls="app-chat-panel"
  />
</template>
