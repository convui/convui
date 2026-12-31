<script setup lang="ts">
import type { ActionItem, CustomBlock } from '@convui/protocol'
import { computed, reactive, ref, watch } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import TextField from '../components/TextField.vue'
import { parseGenerativePayload } from './parse'
import type { FormPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: FormPayload
}>()

const emit = defineEmits<{
  submit: [values: Record<string, string>]
  cancel: []
  done: []
  action: [item: ActionItem]
}>()

const payload = computed((): FormPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('form', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('form', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const values = reactive<Record<string, string>>({})
const submitting = ref(false)

watch(
  payload,
  (next) => {
    submitting.value = false
    for (const key of Object.keys(values)) {
      delete values[key]
    }
    if (!next) return
    for (const field of next.fields) {
      values[field.id] = field.value ?? ''
    }
  },
  { immediate: true },
)

const isSubmitted = computed(() => payload.value?.state === 'submitted')
const isInvalid = computed(() => payload.value?.state === 'invalid')

const hasFieldErrors = computed(() => {
  const errors = payload.value?.errors
  if (!errors) return false
  return Object.keys(errors).length > 0
})

const submitDisabled = computed(
  () => isSubmitted.value || submitting.value || (isInvalid.value && hasFieldErrors.value),
)

function onSubmit() {
  if (!payload.value || isSubmitted.value || submitting.value) return
  submitting.value = true
  const snapshot = { ...values }
  emit('submit', snapshot)
  emit('action', {
    id: 'submit',
    label: payload.value.submitLabel ?? 'Submit',
    variant: 'primary',
    payload: snapshot,
  })
}

function onCancel() {
  if (submitting.value) return
  emit('cancel')
  emit('action', {
    id: 'cancel',
    label: payload.value?.cancelLabel ?? 'Cancel',
    variant: 'secondary',
  })
}

function onDone() {
  emit('done')
  emit('cancel')
  emit('action', {
    id: 'done',
    label: payload.value?.doneLabel ?? 'Done',
    variant: 'secondary',
  })
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-form"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="form"
    :data-form-state="payload?.state ?? undefined"
  >
    <template v-if="payload">
      <h3 class="convui-gblock-form__title">{{ payload.title }}</h3>
      <p v-if="payload.description" class="convui-gblock-form__desc">
        {{ payload.description }}
      </p>

      <div v-if="isSubmitted" class="convui-gblock-form__success" role="status">
        <Icon name="check" size="md" />
        <span>{{ payload.successMessage ?? 'Submitted successfully.' }}</span>
      </div>

      <div v-if="isSubmitted" class="convui-gblock-form__actions">
        <Button type="button" variant="secondary" size="md" @click="onDone">
          {{ payload.doneLabel ?? 'Done' }}
        </Button>
      </div>

      <form v-else class="convui-gblock-form__fields" @submit.prevent="onSubmit">
        <TextField
          v-for="field in payload.fields"
          :key="field.id"
          v-model="values[field.id]"
          :label="field.label"
          :type="field.type ?? 'text'"
          :name="field.id"
          :required="field.required"
          :disabled="field.disabled || submitting"
          :error="payload.errors?.[field.id]"
          :state="payload.errors?.[field.id] ? 'error' : values[field.id] ? 'filled' : 'empty'"
        />
        <div class="convui-gblock-form__actions">
          <Button
            type="submit"
            variant="primary"
            size="md"
            icon-start="send"
            :disabled="submitDisabled"
            :state="submitting ? 'loading' : 'default'"
          >
            {{ payload.submitLabel ?? 'Submit' }}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            :disabled="submitting"
            @click="onCancel"
          >
            {{ payload.cancelLabel ?? 'Cancel' }}
          </Button>
        </div>
      </form>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display form.</p>
  </div>
</template>
