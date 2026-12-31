<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, type VNodeChild } from 'vue'

import { themeClassNames, type ThemeName } from '../theme'
import ChatLauncher from './ChatLauncher.vue'
import Conversation from './Conversation.vue'

const props = withDefaults(
  defineProps<{
    /** Controlled open state; omit for uncontrolled. */
    modelValue?: boolean
    /** Uncontrolled initial open (ignored when `modelValue` is provided). */
    defaultOpen?: boolean
    unreadCount?: number
    disabled?: boolean
    theme?: ThemeName
    placement?: 'fixed-start' | 'fixed-end' | 'contained'
    closeOnEscape?: boolean
    /** Non-modal outside dismiss (default off). */
    closeOnOutside?: boolean
    launcherLabel?: string
    closeLabel?: string
    /** Id for the panel (`aria-controls`); auto-generated when omitted. */
    panelId?: string
  }>(),
  {
    modelValue: undefined,
    defaultOpen: false,
    unreadCount: 0,
    disabled: false,
    theme: 'default',
    placement: 'fixed-end',
    closeOnEscape: true,
    closeOnOutside: false,
    launcherLabel: 'Chat with us',
    closeLabel: 'Close chat',
    panelId: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  open: []
  close: []
}>()

defineSlots<{
  header?: (props: Record<string, never>) => VNodeChild
  messages?: (props: Record<string, never>) => VNodeChild
  default?: (props: Record<string, never>) => VNodeChild
  composer?: (props: Record<string, never>) => VNodeChild
  footer?: (props: Record<string, never>) => VNodeChild
  'launcher-icon'?: (props: Record<string, never>) => VNodeChild
  'launcher-close-icon'?: (props: Record<string, never>) => VNodeChild
}>()

const autoPanelId = useId()
const resolvedPanelId = computed(() => props.panelId ?? autoPanelId)

/** Present when the host passes `modelValue` (including `false`). */
const isControlled = computed(() => props.modelValue !== undefined)
const internalOpen = ref(props.defaultOpen)

const isOpen = computed(() => (isControlled.value ? Boolean(props.modelValue) : internalOpen.value))

const rootRef = ref<HTMLElement | null>(null)

const rootClass = computed(() => [
  'convui-floating-conversation',
  `convui-floating-conversation--${props.placement}`,
  themeClassNames(props.theme),
  { 'convui-floating-conversation--open': isOpen.value },
])

function setOpen(next: boolean) {
  if (next && props.disabled) return
  if (isOpen.value === next) return
  if (!isControlled.value) {
    internalOpen.value = next
  }
  emit('update:modelValue', next)
  if (next) emit('open')
  else emit('close')
}

function onLauncherUpdate(open: boolean) {
  setOpen(open)
}

function focusLauncher() {
  const button = rootRef.value?.querySelector('.convui-chat-launcher')
  if (button instanceof HTMLElement) button.focus()
}

function closeFromDismiss() {
  if (!isOpen.value) return
  setOpen(false)
  void nextTick(() => focusLauncher())
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (!props.closeOnEscape || !isOpen.value) return
  event.preventDefault()
  closeFromDismiss()
}

function onPointerDownOutside(event: PointerEvent) {
  if (!props.closeOnOutside || !isOpen.value) return
  const target = event.target
  if (!(target instanceof Node)) return
  if (rootRef.value?.contains(target)) return
  closeFromDismiss()
}

function bindDocumentListeners() {
  if (typeof document === 'undefined') return
  document.addEventListener('keydown', onDocumentKeydown)
  document.addEventListener('pointerdown', onPointerDownOutside, true)
}

function unbindDocumentListeners() {
  if (typeof document === 'undefined') return
  document.removeEventListener('keydown', onDocumentKeydown)
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
}

watch(
  isOpen,
  (open) => {
    if (open) bindDocumentListeners()
    else unbindDocumentListeners()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  unbindDocumentListeners()
})
</script>

<template>
  <div
    ref="rootRef"
    :class="rootClass"
    data-convui-floating-conversation
    :data-placement="placement"
    :data-open="isOpen ? 'true' : 'false'"
  >
    <div v-show="isOpen" :id="resolvedPanelId" class="convui-floating-conversation__panel">
      <Conversation composition="floating" :theme="theme">
        <template v-if="$slots.header" #header>
          <slot name="header" />
        </template>
        <template v-if="$slots.messages" #messages>
          <slot name="messages" />
        </template>
        <template v-if="$slots.composer" #composer>
          <slot name="composer" />
        </template>
        <template v-if="$slots.footer" #footer>
          <slot name="footer" />
        </template>
        <slot />
      </Conversation>
    </div>

    <div class="convui-floating-conversation__launcher">
      <ChatLauncher
        shape="icon"
        placement="inline"
        :open="isOpen"
        :unread-count="unreadCount"
        :disabled="disabled"
        :controls="resolvedPanelId"
        :label="launcherLabel"
        :close-label="closeLabel"
        @update:open="onLauncherUpdate"
      >
        <template v-if="$slots['launcher-icon']" #icon>
          <slot name="launcher-icon" />
        </template>
        <template v-if="$slots['launcher-close-icon']" #close-icon>
          <slot name="launcher-close-icon" />
        </template>
      </ChatLauncher>
    </div>
  </div>
</template>
