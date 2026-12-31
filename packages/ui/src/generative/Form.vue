<script setup lang="ts">
import type { ActionItem, CustomBlock } from '@convui/protocol'
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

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
    /**
     * Host answer to the submission. Any status, `ready` included, replaces the
     * payload `state`, `errors` and `successMessage`.
     */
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

const reportedErrors = computed(() => {
  const answer = props.hostState
  if (!answer) return payload.value?.errors
  return answer.status === 'ready' ? undefined : answer.errors
})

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
  // A late answer also replaces the timeout notice.
  if (changed) timedOut.value = false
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

/** Only the host can confirm a submission. */
const isSubmitted = computed(() => props.hostState?.status === 'submitted')

/**
 * A `submitted` state written by the model proves nothing: without host state it is
 * shown as reported by the assistant and not verified, never as a success.
 */
const isUnverifiedSubmission = computed(
  () => !props.hostState && payload.value?.state === 'submitted',
)
const isClosed = computed(() => isSubmitted.value || isUnverifiedSubmission.value)

const rootRef = ref<HTMLElement | null>(null)
const outcomeRef = ref<HTMLElement | null>(null)

/** The form is replaced by its outcome: keep keyboard focus from falling to the body. */
watch(isClosed, (closed) => {
  if (!closed || typeof document === 'undefined') return
  const hadFocus = rootRef.value?.contains(document.activeElement) ?? false
  void nextTick(() => {
    if (hadFocus || document.activeElement === document.body) outcomeRef.value?.focus()
  })
})
const submitting = computed(() => awaitingAnswer.value || props.hostState?.status === 'submitting')

const formError = computed(() => {
  const answer = props.hostState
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

const submitDisabled = computed(() => isClosed.value || submitting.value || hasBlockingError.value)

const displayState = computed(() => {
  if (!payload.value) return undefined
  if (isUnverifiedSubmission.value) return 'unverified'
  return props.hostState?.status ?? payload.value.state ?? 'ready'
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

/** Done closes a finished form. It is not a cancellation, so `cancel` is not emitted. */
function onDone() {
  emit('done')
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
    ref="rootRef"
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

      <div
        v-if="isSubmitted"
        ref="outcomeRef"
        class="convui-gblock-form__success"
        role="status"
        tabindex="-1"
      >
        <Icon name="check" size="md" />
        <span>{{ (hostState ? hostState.message : undefined) ?? 'Submitted successfully.' }}</span>
      </div>
      <p
        v-else-if="isUnverifiedSubmission"
        ref="outcomeRef"
        class="convui-gblock-form__unverified"
        role="status"
        tabindex="-1"
      >
        Reported as submitted by the assistant. Not verified by this app.
      </p>

      <div v-if="isClosed" class="convui-gblock-form__actions">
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
          :disabled="field.disabled"
          :readonly="submitting"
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
            :disabled="isClosed || hasBlockingError"
            :state="submitting ? 'loading' : 'default'"
          >
            {{ payload.submitLabel ?? 'Submit' }}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            :aria-disabled="submitting ? 'true' : undefined"
            @click="onCancel"
          >
            {{ payload.cancelLabel ?? 'Cancel' }}
          </Button>
        </div>
      </form>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display form.</p>
  </div>
</template>
