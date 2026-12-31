<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { IconButton, Menu, type MenuItem } from '@convui/ui'

const items: readonly MenuItem[] = [
  { label: 'Copy message', value: 'copy', icon: 'copy' },
  { label: 'Retry response', value: 'retry', icon: 'retry' },
]
const open = ref(false)
const menu = ref<InstanceType<typeof Menu> | null>(null)

async function toggle(): Promise<void> {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    await menu.value?.focus('first')
  }
}

function onSelect(value: string): void {
  open.value = false
  void value
}
</script>

<template>
  <IconButton
    label="Message actions"
    icon="chevron-right"
    has-popup="menu"
    :expanded="open"
    @click="toggle"
  />
  <Menu
    v-if="open"
    ref="menu"
    :items="items"
    label="Message actions"
    @select="onSelect"
    @close="open = false"
  />
</template>
