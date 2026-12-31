<script setup lang="ts">
import {
  computed,
  useAttrs,
  useId,
  type InputHTMLAttributes,
  type StyleValue,
  type VNodeChild,
} from 'vue'

import Icon, { type IconName } from './Icon.vue'

// Native input attributes (name, type, autocomplete, required, readonly, …) go to
// the <input>; `class` and `style` stay on the root.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string
    label: string
    placeholder?: string
    description?: string
    error?: string
    disabled?: boolean
    /**
     * Forces a visual state for documentation and specimens. Real interaction
     * states (focus, filled) come from the input itself; `error` and `disabled`
     * here behave like the `error` / `disabled` props.
     */
    state?: 'empty' | 'filled' | 'focus' | 'error' | 'disabled'
    /** Native input type (text-like types only). */
    type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url'
    /** Native form field name. */
    name?: string
    autocomplete?: string
    required?: boolean
    readonly?: boolean
    /** Decorative icon before the value. */
    iconStart?: IconName
    /** Decorative icon after the value. */
    iconEnd?: IconName
  }>(),
  {
    modelValue: '',
    placeholder: '',
    description: '',
    error: '',
    disabled: false,
    state: 'empty',
    type: 'text',
    name: undefined,
    autocomplete: undefined,
    required: false,
    readonly: false,
    iconStart: undefined,
    iconEnd: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

defineSlots<{
  /** Replaces the `iconStart` icon (decorative). */
  'icon-start'?: (props: Record<string, never>) => VNodeChild
  /** Replaces the `iconEnd` icon (e.g. a decorative validation mark). */
  'icon-end'?: (props: Record<string, never>) => VNodeChild
}>()

const attrs = useAttrs()
const generatedId = useId()
const inputId = computed(() => (typeof attrs.id === 'string' && attrs.id ? attrs.id : generatedId))
const descriptionId = computed(() => `${inputId.value}-description`)
const errorId = computed(() => `${inputId.value}-error`)

function inputAttrs() {
  const {
    class: _class,
    style: _style,
    id: _id,
    'aria-describedby': hostDescription,
    'aria-invalid': hostInvalid,
    'aria-errormessage': hostError,
    ...rest
  } = attrs
  const ids = new Set(typeof hostDescription === 'string' ? hostDescription.match(/\S+/g) : [])
  if (props.error) ids.add(errorId.value)
  else if (props.description) ids.add(descriptionId.value)

  const invalid: InputHTMLAttributes['aria-invalid'] =
    hostInvalid === true ||
    hostInvalid === false ||
    hostInvalid === 'true' ||
    hostInvalid === 'false' ||
    hostInvalid === 'grammar' ||
    hostInvalid === 'spelling'
      ? hostInvalid
      : 'false'

  return {
    ...rest,
    'aria-describedby': ids.size ? [...ids].join(' ') : undefined,
    'aria-invalid': hasError.value || invalid,
    'aria-errormessage': props.error
      ? errorId.value
      : typeof hostError === 'string'
        ? hostError
        : undefined,
  }
}

// Consumer-provided `style` fall-through, re-applied on the root.
const rootStyle = computed(() => attrs.style as StyleValue)

const isDisabled = computed(() => props.disabled || props.state === 'disabled')
const hasError = computed(() => Boolean(props.error) || props.state === 'error')
const isFilled = computed(() => props.modelValue.length > 0 || props.state === 'filled')

function onInput(event: Event) {
  const target = event.target
  if (target instanceof HTMLInputElement) emit('update:modelValue', target.value)
}
</script>

<template>
  <div
    class="convui-text-field"
    :class="[
      attrs.class,
      `convui-text-field--${state}`,
      {
        'convui-text-field--error': hasError,
        'convui-text-field--disabled': isDisabled,
        'convui-text-field--has-value': isFilled,
      },
    ]"
    :style="rootStyle"
  >
    <label class="convui-text-field__label" :for="inputId">{{ label }}</label>
    <div class="convui-text-field__control">
      <span
        v-if="iconStart || $slots['icon-start']"
        class="convui-text-field__icon"
        aria-hidden="true"
      >
        <slot name="icon-start">
          <Icon v-if="iconStart" :name="iconStart" size="sm" />
        </slot>
      </span>
      <input
        v-bind="inputAttrs()"
        :id="inputId"
        class="convui-text-field__input"
        :type="type"
        :name="name"
        :autocomplete="autocomplete"
        :required="required"
        :readonly="readonly"
        :aria-required="required ? 'true' : undefined"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="isDisabled"
        @input="onInput"
      />
      <span v-if="iconEnd || $slots['icon-end']" class="convui-text-field__icon" aria-hidden="true">
        <slot name="icon-end">
          <Icon v-if="iconEnd" :name="iconEnd" size="sm" />
        </slot>
      </span>
    </div>
    <p v-if="error" :id="errorId" class="convui-text-field__error" role="alert">{{ error }}</p>
    <p v-else-if="description" :id="descriptionId" class="convui-text-field__description">
      {{ description }}
    </p>
  </div>
</template>
