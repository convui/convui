<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import Icon, { type IconName } from './Icon.vue'

export type MenuItem = {
  label: string
  value: string
  disabled?: boolean
  /** Decorative icon before the label. */
  icon?: IconName
}

const props = withDefaults(
  defineProps<{
    items: readonly MenuItem[]
    /** Accessible name of the menu (use `aria-labelledby` as a fall-through alternative). */
    label?: string
  }>(),
  {
    label: undefined,
  },
)

const emit = defineEmits<{
  /** Emits the selected item's `value`. */
  select: [value: string]
  /** Escape or Tab: the host should close the menu and return focus to its trigger. */
  close: []
}>()

const itemRefs = ref<(HTMLButtonElement | null)[]>([])
const enabled = computed(() =>
  props.items.map((item, index) => (item.disabled ? -1 : index)).filter((index) => index >= 0),
)
const activeIndex = ref(enabled.value[0] ?? -1)

watch(enabled, (indices) => {
  if (!indices.includes(activeIndex.value)) activeIndex.value = indices[0] ?? -1
})

function setItemRef(index: number, el: unknown) {
  itemRefs.value[index] = el instanceof HTMLButtonElement ? el : null
}

function focusIndex(index: number) {
  if (index < 0) return
  activeIndex.value = index
  itemRefs.value[index]?.focus()
}

function move(step: 1 | -1) {
  const list = enabled.value
  if (!list.length) return
  const position = list.indexOf(activeIndex.value)
  const next = position === -1 ? 0 : (position + step + list.length) % list.length
  focusIndex(list[next]!)
}

function typeahead(char: string) {
  const list = enabled.value
  if (!list.length) return
  const start = Math.max(0, list.indexOf(activeIndex.value))
  for (let offset = 1; offset <= list.length; offset += 1) {
    const index = list[(start + offset) % list.length]!
    if (props.items[index]?.label.trim().toLowerCase().startsWith(char)) {
      focusIndex(index)
      return
    }
  }
}

function onKeydown(event: KeyboardEvent) {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      move(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      move(-1)
      break
    case 'Home':
      event.preventDefault()
      focusIndex(enabled.value[0] ?? -1)
      break
    case 'End':
      event.preventDefault()
      focusIndex(enabled.value[enabled.value.length - 1] ?? -1)
      break
    case 'Escape':
      event.preventDefault()
      emit('close')
      break
    case 'Tab':
      emit('close')
      break
    default:
      if (
        event.key.length === 1 &&
        /\S/.test(event.key) &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        typeahead(event.key.toLowerCase())
      }
  }
}

function onSelect(item: MenuItem, index: number) {
  if (item.disabled) return
  activeIndex.value = index
  emit('select', item.value)
}

/** Moves focus into the menu (call after opening it). */
async function focus(position: 'first' | 'last' = 'first') {
  await nextTick()
  const list = enabled.value
  focusIndex((position === 'first' ? list[0] : list[list.length - 1]) ?? -1)
}

defineExpose({ focus })
</script>

<template>
  <div
    class="convui-menu"
    role="menu"
    aria-orientation="vertical"
    :aria-label="label"
    @keydown="onKeydown"
  >
    <button
      v-for="(item, index) in items"
      :key="item.value"
      :ref="(el) => setItemRef(index, el)"
      class="convui-menu__item"
      type="button"
      role="menuitem"
      :tabindex="index === activeIndex ? 0 : -1"
      :disabled="item.disabled"
      :aria-disabled="item.disabled ? 'true' : undefined"
      @click="onSelect(item, index)"
      @focus="activeIndex = index"
    >
      <Icon v-if="item.icon" :name="item.icon" size="sm" />
      <span class="convui-menu__label">{{ item.label }}</span>
    </button>
  </div>
</template>
