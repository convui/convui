<script setup lang="ts">
import { ref } from 'vue'
import { AttachmentComposer, type AttachmentItem } from '@convui/ui'

const files = ref<AttachmentItem[]>([])

function onReject(payload: {
  code: 'type' | 'size' | 'count' | 'disabled'
  message: string
  files: File[]
}): void {
  console.warn(payload.code, payload.message)
}
</script>

<template>
  <AttachmentComposer
    v-model="files"
    multiple
    accept="image/png,image/jpeg,image/webp,.pdf"
    :max-files="5"
    :max-file-size="5_000_000"
    @reject="onReject"
  />
</template>
