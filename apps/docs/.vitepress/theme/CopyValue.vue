<script setup lang="ts">
import { IconButton } from '@convui/ui'
import { onBeforeUnmount, ref } from 'vue'

import { useCopyAnnouncer } from './copyAnnouncer'

const props = defineProps<{ value: string; label: string }>()
const status = ref('')
// Inside a token table the table owns the single live region (copyAnnouncer.ts).
const announce = useCopyAnnouncer()
let timer: ReturnType<typeof setTimeout>

async function copy() {
  clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(props.value)
    status.value = 'Copied'
  } catch {
    status.value = 'Copy unavailable'
  }
  announce?.(`${status.value}: ${props.value}`)
  timer = setTimeout(() => (status.value = ''), 1800)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <span class="convui-copy-value">
    <IconButton
      :label="label"
      :title="label"
      :icon="status === 'Copied' ? 'check' : 'copy'"
      size="sm"
      @click="copy"
    />
    <span
      class="convui-copy-value__status"
      :role="announce ? undefined : 'status'"
      :aria-hidden="announce ? 'true' : undefined"
      >{{ status }}</span
    >
  </span>
</template>
