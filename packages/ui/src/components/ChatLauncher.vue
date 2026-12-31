<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

import Icon from './Icon.vue'

const props = withDefaults(
  defineProps<{
    open?: boolean
    shape?: 'icon' | 'label'
    label?: string
    closeLabel?: string
    disabled?: boolean
    unreadCount?: number
    placement?: 'inline' | 'fixed-end' | 'fixed-start'
    /** Id of the controlled chat surface (`aria-controls`). */
    controls?: string
    /** Accessible name with unread messages; `{count}` is replaced by the badge text. */
    unreadLabel?: string
  }>(),
  {
    open: false,
    shape: 'icon',
    label: 'Chat with us',
    closeLabel: 'Close chat',
    disabled: false,
    unreadCount: 0,
    placement: 'inline',
    controls: undefined,
    unreadLabel: '{count} unread',
  },
)

const emit = defineEmits<{
  'update:open': [open: boolean]
  toggle: [open: boolean]
}>()

defineSlots<{
  icon?: (props: Record<string, never>) => VNodeChild
  'close-icon'?: (props: Record<string, never>) => VNodeChild
}>()

const badgeText = computed(() => {
  const count = props.unreadCount
  if (!count || count <= 0) return null
  return count > 99 ? '99+' : String(count)
})

const showBadge = computed(() => !props.open && badgeText.value !== null)

const accessibleName = computed(() => {
  if (props.open) return props.closeLabel
  if (showBadge.value && badgeText.value) {
    return `${props.label}, ${props.unreadLabel.replace('{count}', badgeText.value)}`
  }
  return props.label
})

function onClick() {
  if (props.disabled) return
  const next = !props.open
  emit('update:open', next)
  emit('toggle', next)
}
</script>

<template>
  <button
    class="convui-chat-launcher"
    :class="[
      `convui-chat-launcher--${shape}`,
      `convui-chat-launcher--${placement}`,
      { 'convui-chat-launcher--open': open },
    ]"
    type="button"
    :disabled="disabled"
    :aria-expanded="open"
    :aria-controls="controls"
    :aria-label="accessibleName"
    data-convui-chat-launcher
    @click="onClick"
  >
    <span class="convui-chat-launcher__content">
      <span v-if="open" class="convui-chat-launcher__glyph" aria-hidden="true">
        <slot name="close-icon">
          <Icon name="close" size="md" />
        </slot>
      </span>
      <span v-else class="convui-chat-launcher__glyph" aria-hidden="true">
        <slot name="icon">
          <Icon name="conversation" size="md" />
        </slot>
      </span>
      <span v-if="shape === 'label' && !open" class="convui-chat-launcher__label">
        {{ label }}
      </span>
      <span v-else-if="shape === 'label' && open" class="convui-chat-launcher__label">
        {{ closeLabel }}
      </span>
    </span>

    <span v-if="showBadge" class="convui-chat-launcher__badge" aria-hidden="true">
      {{ badgeText }}
    </span>
  </button>
</template>
