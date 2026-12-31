<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { IconButton, Menu, type MenuItem } from '@convui/ui'

const items: readonly MenuItem[] = [
  { label: 'Copy message', value: 'copy', icon: 'copy' },
  { label: 'Retry response', value: 'retry', icon: 'retry' },
]
const open = ref(false)
const menu = ref<InstanceType<typeof Menu> | null>(null)
const trigger = ref<HTMLElement | null>(null)

async function toggle(): Promise<void> {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    await menu.value?.focus('first')
  }
}

function close(): void {
  open.value = false
  trigger.value?.querySelector('button')?.focus()
}
</script>

<template>
  <span ref="trigger">
    <IconButton
      label="Message actions"
      icon="chevron-right"
      has-popup="menu"
      :expanded="open"
      @click="toggle"
    />
  </span>
  <Menu
    v-if="open"
    ref="menu"
    :items="items"
    label="Message actions"
    @select="close"
    @close="close"
  />
</template>
