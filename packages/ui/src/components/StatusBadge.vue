<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

import Icon, { type IconName } from './Icon.vue'

const props = withDefaults(
  defineProps<{
    status?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
    /**
     * Optional decorative icon: an icon name, or `true` for the tone's default
     * (neutral/info → info, success → check, warning/danger → alert).
     * The text always carries the meaning; color and icon only reinforce it.
     */
    icon?: IconName | boolean
  }>(),
  {
    status: 'neutral',
    icon: false,
  },
)

const slots = defineSlots<{
  /** Badge text (required for meaning: never communicate status by color alone). */
  default?: (props: Record<string, never>) => VNodeChild
  /** Replaces the icon (decorative). */
  icon?: (props: Record<string, never>) => VNodeChild
}>()

const TONE_ICONS: Record<NonNullable<typeof props.status>, IconName> = {
  neutral: 'info',
  info: 'info',
  success: 'check',
  warning: 'alert',
  danger: 'alert',
}

const iconName = computed<IconName | null>(() => {
  if (props.icon === true) return TONE_ICONS[props.status]
  if (typeof props.icon === 'string') return props.icon
  return null
})
const showIcon = computed(() => iconName.value !== null || Boolean(slots.icon))
</script>

<template>
  <span
    class="convui-status-badge"
    :class="[`convui-status-badge--${status}`, { 'convui-status-badge--with-icon': showIcon }]"
  >
    <slot name="icon">
      <Icon v-if="iconName" :name="iconName" size="sm" />
    </slot>
    <slot />
  </span>
</template>
