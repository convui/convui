<script setup lang="ts">
import { computed, useId } from 'vue'

withDefaults(
  defineProps<{
    modelValue?: string
    label: string
    placeholder?: string
    description?: string
    error?: string
    disabled?: boolean
    state?: 'empty' | 'filled' | 'focus' | 'error' | 'disabled'
  }>(),
  {
    modelValue: '',
    placeholder: '',
    description: '',
    error: '',
    disabled: false,
    state: 'empty',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const inputId = useId()
const descriptionId = computed(() => `${inputId}-description`)
const errorId = computed(() => `${inputId}-error`)

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div
    class="convui-text-field"
    :class="[
      `convui-text-field--${state}`,
      { 'convui-text-field--error': error || state === 'error' },
    ]"
  >
    <label class="convui-text-field__label" :for="inputId">{{ label }}</label>
    <input
      :id="inputId"
      class="convui-text-field__input"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled || state === 'disabled'"
      :aria-invalid="error ? 'true' : 'false'"
      :aria-describedby="error ? errorId : description ? descriptionId : undefined"
      @input="onInput"
    />
    <p v-if="error" :id="errorId" class="convui-text-field__error" role="alert">{{ error }}</p>
    <p v-else-if="description" :id="descriptionId" class="convui-text-field__description">
      {{ description }}
    </p>
  </div>
</template>
