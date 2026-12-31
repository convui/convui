<script setup lang="ts">
import { IconButton, Tooltip } from '@convui/ui'

function copyMessage(): void {
  void navigator.clipboard.writeText('Hello')
}
</script>

<template>
  <Tooltip text="Copy message">
    <IconButton label="Copy message" icon="copy" variant="outline" @click="copyMessage" />
  </Tooltip>
</template>
