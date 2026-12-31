<script setup lang="ts">
import type { ActionItem, CustomBlock } from '@convui/protocol'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import TextField from '../components/TextField.vue'
import type { FormHostState } from './hostState'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import { FORM_VALUE_MAX, type FormPayload } from './schemas'

const props = withDefaults(
  defineProps<{
    block?: CustomBlock
    data?: FormPayload
    /** Host answer to the submission; takes precedence over the payload `state`. */
    hostState?: FormHostState
    /** Milliseconds to wait for a host answer before the form can be sent again. */
    submitTimeout?: number
  }>(),
  {
    block: undefined,
    data: undefined,
    hostState: undefined,
    submitTimeout: 30_000,
  },
)

const emit = defineEmits<{
  submit: [values: Record<string, string>]
  cancel: []
  done: []
  action: [item: ActionItem]
  interaction: [intent: GenerativeIntent<'form'>]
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

/** Undefined until the host takes over with something other than `ready`. */
const hostAnswer = computed(() =>
  props.hostState && props.hostState.status !== 'ready' ? props.hostState : undefined,
)

const values = reactive<Record<string, string>>({})
/** Field value each reported error refers to; editing the field clears the error. */
const rejectedValues = reactive<Record<string, string>>({})
/** Submitted and not answered yet: blocks a second submission before the host reacts. */
const awaitingAnswer = ref(false)
const timedOut = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function stopWaiting() {
  awaitingAnswer.value = false
  clearTimeout(timer)
}

onBeforeUnmount(stopWaiting)

function own(record: Record<string, string> | undefined, key: string): string | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined
}

const reportedErrors = computed(() =>
  hostAnswer.value ? hostAnswer.value.errors : payload.value?.errors,
)

// Last inputs seen by `sync`, to tell a relevant change from an unrelated update.
let formId: string | undefined
let incomingValues: Record<string, string> = {}
let payloadAnswerKey = ''
let hostStatus: FormHostState['status'] | undefined
let hostKey = ''
let errorsKey = ''

/** Adopt field values that changed in the payload; keep every other edit. */
function syncValues(next: FormPayload) {
  const incoming = Object.fromEntries(next.fields.map((field) => [field.id, field.value ?? '']))
  for (const id of Object.keys(values)) {
    if (!Object.hasOwn(incoming, id)) delete values[id]
  }
  for (const [id, value] of Object.entries(incoming)) {
    if (own(incomingValues, id) !== value || !Object.hasOwn(values, id)) values[id] = value
  }
  incomingValues = incoming
}

function sync() {
  const next = payload.value
  // Keep the edits if a transient invalid payload hides the form.
  if (!next) return

  if (props.block?.id !== formId) {
    formId = props.block?.id
    incomingValues = {}
    errorsKey = ''
    for (const id of Object.keys(values)) delete values[id]
    stopWaiting()
    timedOut.value = false
  }
  syncValues(next)

  const nextPayloadKey = JSON.stringify([next.state, next.errors, next.successMessage, next.fields])
  const nextHostKey = JSON.stringify(props.hostState ?? null)
  const nextErrorsKey = JSON.stringify(reportedErrors.value ?? null)

  // With a host state, only the host state answers a submission.
  const changed = props.hostState
    ? nextHostKey !== hostKey
    : nextPayloadKey !== payloadAnswerKey || hostStatus !== undefined
  const wasBusy = awaitingAnswer.value || hostStatus === 'submitting'
  const answered = wasBusy && changed && props.hostState?.status !== 'submitting'

  if (changed && awaitingAnswer.value) stopWaiting()
  if (answered) timedOut.value = false
  if (answered || nextErrorsKey !== errorsKey) {
    for (const id of Object.keys(reportedErrors.value ?? {})) {
      rejectedValues[id] = own(values, id) ?? ''
    }
  }

  payloadAnswerKey = nextPayloadKey
  hostKey = nextHostKey
  hostStatus = props.hostState?.status
  errorsKey = nextErrorsKey
}

watch([payload, () => props.hostState, () => props.block?.id], sync, {
  immediate: true,
  deep: true,
})

const isSubmitted = computed(() =>
  hostAnswer.value ? hostAnswer.value.status === 'submitted' : payload.value?.state === 'submitted',
)
const submitting = computed(() => awaitingAnswer.value || hostAnswer.value?.status === 'submitting')

const formError = computed(() => {
  const answer = hostAnswer.value
  if (answer?.status === 'error') {
    return answer.message ?? 'The form could not be sent. Try again.'
  }
  if (answer?.status === 'invalid') return answer.message
  return timedOut.value ? 'No answer yet. You can try again.' : undefined
})

function fieldError(id: string): string | undefined {
  const value = own(values, id) ?? ''
  if (value.length > FORM_VALUE_MAX) return `Use ${FORM_VALUE_MAX} characters or fewer.`
  return value === own(rejectedValues, id) ? own(reportedErrors.value, id) : undefined
}

/** A disabled field cannot be corrected, so its error never blocks the form. */
const hasBlockingError = computed(
  () => payload.value?.fields.some((f) => !f.disabled && fieldError(f.id)) ?? false,
)

const submitDisabled = computed(
  () => isSubmitted.value || submitting.value || hasBlockingError.value,
)

const displayState = computed(() => {
  if (!payload.value) return undefined
  return hostAnswer.value?.status ?? payload.value.state ?? 'ready'
})

function onSubmit() {
  if (!payload.value || submitDisabled.value) return
  // Disabled fields are left out, as in a native form.
  const snapshot = Object.fromEntries(
    payload.value.fields
      .filter((field) => !field.disabled)
      .map((field) => [field.id, own(values, field.id) ?? '']),
  )
  timedOut.value = false
  awaitingAnswer.value = true
  timer = setTimeout(() => {
    awaitingAnswer.value = false
    timedOut.value = true
  }, props.submitTimeout)

  emit('submit', snapshot)
  emit('action', {
    id: 'submit',
    label: payload.value.submitLabel ?? 'Submit',
    variant: 'primary',
    payload: snapshot,
  })
  emit('interaction', { intent: 'submit', payload: { values: { ...snapshot } } })
}

function onCancel() {
  if (submitting.value) return
  emit('cancel')
  emit('action', {
    id: 'cancel',
    label: payload.value?.cancelLabel ?? 'Cancel',
    variant: 'secondary',
  })
  emit('interaction', { intent: 'cancel' })
}

function onDone() {
  emit('done')
  emit('cancel')
  emit('action', {
    id: 'done',
    label: payload.value?.doneLabel ?? 'Done',
    variant: 'secondary',
  })
  emit('interaction', { intent: 'done' })
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-form"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="form"
    :data-form-state="displayState"
  >
    <template v-if="payload">
      <h3 class="convui-gblock-form__title">{{ payload.title }}</h3>
      <p v-if="payload.description" class="convui-gblock-form__desc">
        {{ payload.description }}
      </p>

      <div v-if="isSubmitted" class="convui-gblock-form__success" role="status">
        <Icon name="check" size="md" />
        <span>{{
          hostAnswer?.message ?? payload.successMessage ?? 'Submitted successfully.'
        }}</span>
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
          :maxlength="FORM_VALUE_MAX"
          :error="fieldError(field.id)"
          :state="fieldError(field.id) ? 'error' : values[field.id] ? 'filled' : 'empty'"
        />
        <p v-if="formError" class="convui-gblock-form__error" role="alert">{{ formError }}</p>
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
