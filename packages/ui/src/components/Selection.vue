<script setup lang="ts">
import { useId } from 'vue'

withDefaults(
  defineProps<{
    modelValue?: boolean
    type?: 'checkbox' | 'radio'
    label: string
    name?: string
    disabled?: boolean
  }>(),
  {
    modelValue: false,
    type: 'checkbox',
    name: undefined,
    disabled: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const inputId = useId()

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>

<template>
  <label class="convui-selection" :for="inputId">
    <input
      :id="inputId"
      class="convui-selection__input"
      :type="type"
      :name="name"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="convui-selection__control" aria-hidden="true">
      <span class="convui-selection__mark" />
    </span>
    <span class="convui-selection__label">{{ label }}</span>
  </label>
</template>
