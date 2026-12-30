<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Icon from './Icon.vue'

const inputId = useId()

const props = withDefaults(
  defineProps<{
    modelValue?: string
    disabled?: boolean
    placeholder?: string
    sendLabel?: string
  }>(),
  {
    modelValue: '',
    disabled: false,
    placeholder: 'Ask anything…',
    sendLabel: 'Send',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: [value: string]
}>()

const draft = ref(props.modelValue)

watch(
  () => props.modelValue,
  (value) => {
    if (value !== draft.value) {
      draft.value = value
    }
  },
)

const canSend = computed(() => !props.disabled && draft.value.trim().length > 0)

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  draft.value = target.value
  emit('update:modelValue', draft.value)
}

function submit() {
  if (!canSend.value) return
  const value = draft.value.trim()
  emit('submit', value)
  draft.value = ''
  emit('update:modelValue', '')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submit()
  }
}
</script>

<template>
  <form class="convui-composer" data-convui-composer @submit.prevent="submit">
    <label class="visually-hidden" :for="inputId"> Message </label>
    <textarea
      :id="inputId"
      class="convui-composer__input"
      :value="draft"
      :disabled="disabled"
      :placeholder="placeholder"
      rows="1"
      aria-label="Message input"
      @input="onInput"
      @keydown="onKeydown"
    />
    <button
      type="submit"
      class="convui-composer__send"
      :disabled="!canSend"
      :aria-label="sendLabel"
    >
      <slot name="send-label">
        <span>{{ sendLabel }}</span>
        <Icon name="send" size="sm" />
      </slot>
    </button>
  </form>
</template>

<style scoped>
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
