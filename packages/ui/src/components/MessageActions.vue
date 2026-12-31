<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  useId,
  watch,
  type VNodeChild,
} from 'vue'

import type { MessageActionItem } from '../conversationTypes'
import Button from './Button.vue'
import IconButton from './IconButton.vue'
import Menu, { type MenuItem } from './Menu.vue'
import Tooltip from './Tooltip.vue'

export type { MessageActionItem }

const DEFAULT_ACTIONS: readonly MessageActionItem[] = [
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'retry', label: 'Retry', icon: 'retry' },
  { id: 'feedback-positive', label: 'Helpful', icon: 'check' },
  { id: 'feedback-negative', label: 'Not helpful', icon: 'alert' },
  { id: 'inspect', label: 'Inspect', icon: 'code' },
]

const props = withDefaults(
  defineProps<{
    actions?: readonly MessageActionItem[]
    density?: 'icon' | 'labeled'
    disabled?: boolean
    moreLabel?: string
    /** Accessible name of the toolbar. */
    label?: string
  }>(),
  {
    actions: undefined,
    density: 'icon',
    disabled: false,
    moreLabel: 'More actions',
    label: 'Message actions',
  },
)

const emit = defineEmits<{
  action: [item: MessageActionItem]
}>()

defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
}>()

const resolved = computed(() => (props.actions !== undefined ? props.actions : DEFAULT_ACTIONS))

const primary = computed(() => resolved.value.filter((item) => !item.overflow))
const overflow = computed(() => resolved.value.filter((item) => item.overflow))

const menuOpen = ref(false)
const menuRef = ref<InstanceType<typeof Menu> | null>(null)
const triggerHost = ref<HTMLElement | null>(null)
const menuId = useId()

const menuItems = computed((): MenuItem[] =>
  overflow.value.map((item) => ({
    label: item.label,
    value: item.id,
    disabled: item.disabled || props.disabled,
    icon: item.icon,
  })),
)

async function toggleMenu() {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) {
    await nextTick()
    await menuRef.value?.focus('first')
  }
}

/** Escape / Tab / select restore focus to the trigger; outside pointer does not. */
function closeMenu(restoreFocus = true) {
  menuOpen.value = false
  if (restoreFocus) {
    triggerHost.value?.querySelector('button')?.focus()
  }
}

function onPointerDownOutside(event: PointerEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (triggerHost.value?.contains(target)) return
  closeMenu(false)
}

watch(menuOpen, (open) => {
  if (typeof document === 'undefined') return
  if (open) {
    document.addEventListener('pointerdown', onPointerDownOutside, true)
  } else {
    document.removeEventListener('pointerdown', onPointerDownOutside, true)
  }
})

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
})

/*
 * Toolbar pattern (APG): one Tab stop for the whole toolbar, arrow keys / Home / End
 * move between its buttons. The overflow menu keeps its own keyboard handling.
 */
const rootRef = ref<HTMLElement | null>(null)

function toolbarButtons(): HTMLButtonElement[] {
  const root = rootRef.value
  if (!root) return []
  return [...root.querySelectorAll('button')].filter(
    (button) => !button.disabled && !button.closest('.convui-menu'),
  )
}

function syncTabStops(active?: HTMLElement | null) {
  const buttons = toolbarButtons()
  if (!buttons.length) return
  const current =
    (active && buttons.includes(active as HTMLButtonElement) ? active : null) ??
    buttons.find((button) => button.tabIndex === 0 && button.getAttribute('tabindex') === '0') ??
    buttons[0]!
  for (const button of buttons) button.setAttribute('tabindex', button === current ? '0' : '-1')
}

function onToolbarKeydown(event: KeyboardEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement) || target.closest('.convui-menu')) return
  const buttons = toolbarButtons()
  const index = buttons.indexOf(target as HTMLButtonElement)
  if (index === -1) return
  let next = index
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = (index + 1) % buttons.length
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = (index - 1 + buttons.length) % buttons.length
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = buttons.length - 1
      break
    default:
      return
  }
  event.preventDefault()
  const button = buttons[next]!
  syncTabStops(button)
  button.focus()
}

function onToolbarFocusin(event: FocusEvent) {
  const target = event.target
  if (target instanceof HTMLElement && !target.closest('.convui-menu')) syncTabStops(target)
}

onMounted(() => syncTabStops())
onUpdated(() => syncTabStops())

function onPrimary(item: MessageActionItem) {
  if (props.disabled || item.disabled) return
  emit('action', item)
}

function onMenuSelect(value: string) {
  const item = overflow.value.find((entry) => entry.id === value)
  closeMenu(true)
  if (item && !props.disabled && !item.disabled) emit('action', item)
}
</script>

<template>
  <div
    ref="rootRef"
    class="convui-message-actions"
    :class="`convui-message-actions--${density}`"
    role="toolbar"
    :aria-label="label"
    :aria-disabled="disabled ? 'true' : undefined"
    @keydown="onToolbarKeydown"
    @focusin="onToolbarFocusin"
  >
    <template v-if="density === 'icon'">
      <Tooltip
        v-for="item in primary"
        :key="item.id"
        :text="item.label"
        :disabled="disabled || item.disabled"
      >
        <IconButton
          :label="item.label"
          :icon="item.icon"
          size="sm"
          variant="ghost"
          :disabled="disabled || item.disabled"
          :pressed="item.active"
          @click="onPrimary(item)"
        />
      </Tooltip>
    </template>

    <template v-else>
      <Button
        v-for="item in primary"
        :key="item.id"
        variant="secondary"
        size="sm"
        :disabled="disabled || item.disabled"
        :pressed="item.active"
        :icon-start="item.icon"
        @click="onPrimary(item)"
      >
        {{ item.label }}
      </Button>
    </template>

    <div v-if="overflow.length" ref="triggerHost" class="convui-message-actions__overflow">
      <Tooltip :text="moreLabel" :disabled="disabled">
        <IconButton
          :label="moreLabel"
          size="sm"
          variant="ghost"
          has-popup="menu"
          :expanded="menuOpen"
          :controls="menuOpen ? menuId : undefined"
          :disabled="disabled"
          @click="toggleMenu"
        >
          <span class="convui-message-actions__more-dots" aria-hidden="true">
            <span /><span /><span />
          </span>
        </IconButton>
      </Tooltip>
      <Menu
        v-if="menuOpen"
        :id="menuId"
        ref="menuRef"
        :items="menuItems"
        :label="moreLabel"
        @select="onMenuSelect"
        @close="closeMenu"
      />
    </div>

    <slot />
  </div>
</template>
