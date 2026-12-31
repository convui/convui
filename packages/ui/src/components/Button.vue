<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

import Icon, { type IconName } from './Icon.vue'

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'sm' | 'md'
    state?: 'default' | 'focus' | 'disabled' | 'loading'
    disabled?: boolean
    type?: 'button' | 'submit' | 'reset'
    /** Native form fields: submitted with the form when this button submits it. */
    name?: string
    value?: string
    /** Id of the `<form>` this button belongs to, when it is outside the form. */
    form?: string
    loadingLabel?: string
    /** Popup trigger state (e.g. a Menu): rendered as `aria-expanded`. */
    expanded?: boolean
    /** Kind of popup this control opens: rendered as `aria-haspopup`. */
    hasPopup?: 'menu' | 'listbox' | 'dialog' | boolean
    /** Id of the element this control opens or controls: `aria-controls`. */
    controls?: string
    /** Toggle buttons only: rendered as `aria-pressed`. */
    pressed?: boolean
    /** Bundled icon rendered before the label (decorative). */
    iconStart?: IconName
    /** Bundled icon rendered after the label (decorative). */
    iconEnd?: IconName
  }>(),
  {
    variant: 'primary',
    size: 'md',
    state: 'default',
    disabled: false,
    type: 'button',
    name: undefined,
    value: undefined,
    form: undefined,
    loadingLabel: 'Loading',
    expanded: undefined,
    hasPopup: undefined,
    controls: undefined,
    pressed: undefined,
    iconStart: undefined,
    iconEnd: undefined,
  },
)

defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
  'icon-start'?: (props: Record<string, never>) => VNodeChild
  'icon-end'?: (props: Record<string, never>) => VNodeChild
}>()

const loading = computed(() => props.state === 'loading')
const iconSize = computed(() => (props.size === 'sm' ? 'sm' : 'md'))

/**
 * Loading blocks activation without the native `disabled` attribute: a focused
 * button that turned disabled would drop keyboard focus to the document body.
 * `aria-disabled` keeps it focusable and announced as unavailable.
 */
function blockWhileLoading(event: MouseEvent) {
  if (!loading.value) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
</script>

<template>
  <button
    class="convui-button"
    :class="[`convui-button--${variant}`, `convui-button--${size}`, `convui-button--${state}`]"
    :disabled="disabled || state === 'disabled'"
    :aria-disabled="loading ? 'true' : undefined"
    :aria-busy="loading ? 'true' : undefined"
    :type="type"
    :name="name"
    :value="value"
    :form="form"
    :aria-expanded="expanded"
    :aria-haspopup="hasPopup"
    :aria-controls="controls"
    :aria-pressed="pressed"
    @click="blockWhileLoading"
  >
    <!--
      Width contract: the content row is always laid out and alone decides the
      button width. While loading it is hidden (visibility) and the loading row is
      laid over it, clipped to the same box, so the width never changes in either
      direction — even when spinner + loadingLabel are wider than the label.
    -->
    <span class="convui-button__body">
      <span class="convui-button__content" :class="{ 'convui-button__content--hidden': loading }">
        <slot name="icon-start">
          <Icon v-if="iconStart" :name="iconStart" :size="iconSize" />
        </slot>
        <span class="convui-button__label"><slot /></span>
        <slot name="icon-end">
          <Icon v-if="iconEnd" :name="iconEnd" :size="iconSize" />
        </slot>
      </span>
      <span v-if="loading" class="convui-button__loading">
        <span class="convui-button__spinner" aria-hidden="true" />
        <span class="convui-button__loading-label">{{ loadingLabel }}</span>
      </span>
    </span>
  </button>
</template>
