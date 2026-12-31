<script setup lang="ts">
import { MessageActions, type MessageActionItem } from '@convui/ui'

function onAction(item: MessageActionItem): void {
  if (item.id === 'copy') {
    void navigator.clipboard.writeText('Hello')
  }
}
</script>

<template>
  <MessageActions density="icon" @action="onAction" />
</template>
