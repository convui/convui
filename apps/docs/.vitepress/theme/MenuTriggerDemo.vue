<script setup lang="ts">
/**
 * Menu opened from an IconButton trigger (docs demo). Each instance owns its
 * state, so the Light and Dark panes of a comparison stay independent.
 */
import { IconButton, Menu, type MenuItem } from '@convui/ui'
import { nextTick, ref, useId } from 'vue'

defineProps<{ items: readonly MenuItem[] }>()

const open = ref(false)
const selected = ref('')
const menu = ref<InstanceType<typeof Menu> | null>(null)
const triggerHost = ref<HTMLElement | null>(null)
const menuId = useId()

async function toggle() {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    await menu.value?.focus('first')
  }
}

function close() {
  open.value = false
  triggerHost.value?.querySelector('button')?.focus()
}

function choose(value: string) {
  selected.value = value
  close()
}
</script>

<template>
  <div class="convui-menu-demo">
    <span ref="triggerHost">
      <IconButton
        label="Message actions"
        icon="chevron-right"
        variant="outline"
        has-popup="menu"
        :expanded="open"
        :controls="open ? menuId : undefined"
        @click="toggle"
      />
    </span>
    <Menu
      v-if="open"
      :id="menuId"
      ref="menu"
      :items="items"
      label="Message actions"
      @select="choose"
      @close="close"
    />
    <p class="convui-demo__meta">Selected: {{ selected || '—' }}</p>
  </div>
</template>
