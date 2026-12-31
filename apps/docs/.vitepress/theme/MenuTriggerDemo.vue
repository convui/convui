<script setup lang="ts">
/**
 * Menu opened from an IconButton trigger (docs demo). Each instance owns its
 * state, so the Light and Dark panes of a comparison stay independent.
 * A pointer press outside the demo closes the menu without moving focus.
 */
import { IconButton, Menu, type MenuItem } from '@convui/ui'
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

defineProps<{ items: readonly MenuItem[] }>()

const open = ref(false)
const selected = ref('')
const menu = ref<InstanceType<typeof Menu> | null>(null)
const triggerHost = ref<HTMLElement | null>(null)
const demoRoot = ref<HTMLElement | null>(null)
const menuId = useId()

function onPointerDownOutside(event: PointerEvent) {
  if (event.target instanceof Node && demoRoot.value?.contains(event.target)) return
  open.value = false
}

watch(open, (isOpen) => {
  if (typeof document === 'undefined') return
  if (isOpen) document.addEventListener('pointerdown', onPointerDownOutside, true)
  else document.removeEventListener('pointerdown', onPointerDownOutside, true)
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', onPointerDownOutside, true)
  }
})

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
  <div ref="demoRoot" class="convui-menu-demo">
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
