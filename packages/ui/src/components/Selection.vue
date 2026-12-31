<script setup lang="ts">
import { computed, nextTick, ref, useAttrs, useId, type StyleValue } from 'vue'

import Icon from './Icon.vue'

// Native input attributes (value, required, form, autofocus, …) go to the <input>;
// `class` and `style` stay on the root label.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    type?: 'checkbox' | 'radio'
    label: string
    name?: string
    /** Submitted with the form when checked (native default: `on`). */
    value?: string
    required?: boolean
    disabled?: boolean
  }>(),
  {
    modelValue: false,
    type: 'checkbox',
    name: undefined,
    value: undefined,
    required: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const attrs = useAttrs()
const generatedId = useId()
const inputId = computed(() => (typeof attrs.id === 'string' && attrs.id ? attrs.id : generatedId))
const inputAttrs = computed(() => {
  const { class: _class, style: _style, id: _id, ...rest } = attrs
  return rest
})
const rootStyle = computed(() => attrs.style as StyleValue)
const input = ref<HTMLInputElement | null>(null)

/**
 * Controlled: the input shows `modelValue`. After emitting, the DOM is re-synced
 * on the next tick, so a parent that ignores (or rejects) the change keeps the
 * control in its own state instead of drifting with the native toggle.
 */
async function onChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  emit('update:modelValue', target.checked)
  await nextTick()
  if (input.value && input.value.checked !== props.modelValue) {
    input.value.checked = props.modelValue
  }
}
</script>

<template>
  <label
    class="convui-selection"
    :class="[
      attrs.class,
      `convui-selection--${type}`,
      { 'convui-selection--disabled': disabled, 'convui-selection--checked': modelValue },
    ]"
    :style="rootStyle"
    :for="inputId"
  >
    <input
      v-bind="inputAttrs"
      :id="inputId"
      ref="input"
      class="convui-selection__input"
      :type="type"
      :name="name"
      :value="value"
      :required="required"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="convui-selection__control" aria-hidden="true">
      <Icon v-if="type === 'checkbox'" class="convui-selection__check" name="check" size="sm" />
      <span v-else class="convui-selection__dot" />
    </span>
    <span class="convui-selection__label">{{ label }}</span>
  </label>
</template>
