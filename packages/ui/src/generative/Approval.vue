<script setup lang="ts">
import { idSchema, type CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import type { ApprovalHostState } from './hostState'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import type { ApprovalPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ApprovalPayload
  /**
   * State the host derived from its ActionRegistry. Only this can show an
   * approval as approved, rejected or bound to an invocation.
   */
  hostState?: ApprovalHostState
}>()

/**
 * Intents only: the user pressed a button. The host resolves consent with
 * `confirmAction` / `cancelAction` on the bound invocation and reports the
 * result through `hostState`. `done` and `revise` never answer an invocation.
 */
const emit = defineEmits<{
  approve: []
  reject: []
  done: []
  revise: []
  interaction: [intent: GenerativeIntent<'approval'>]
}>()

const payload = computed((): ApprovalPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('approval', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('approval', props.data)
    return result.ok ? result.data : null
  }
  return null
})

type ApprovalView = 'pending' | 'approved' | 'rejected' | 'unverified'

/**
 * A result written by the model proves nothing, so without host state it is
 * shown as unverified instead of as the user's decision.
 */
const view = computed((): ApprovalView => {
  const host = props.hostState
  if (host) {
    return host.status === 'approved' || host.status === 'rejected' ? host.status : 'pending'
  }
  return payload.value?.state === 'pending' ? 'pending' : 'unverified'
})

const executing = computed(() => props.hostState?.status === 'executing')

/** The pending invocation a decision answers. Only the host can provide it. */
const invocationId = computed((): string | undefined => {
  const host = props.hostState
  if (host?.status !== 'pending' && host?.status !== 'executing') return undefined
  const parsed = idSchema.safeParse(host.invocationId)
  return parsed.success ? parsed.data : undefined
})

const canDecide = computed(() => invocationId.value !== undefined && !executing.value)

/**
 * Host-written consent text for the bound invocation. The decision buttons and the
 * summary come from here when the host provides them, never from the model payload.
 */
const hostText = computed(() => {
  const host = props.hostState
  if (invocationId.value === undefined) return undefined
  if (host?.status !== 'pending' && host?.status !== 'executing') return undefined
  return { summary: host.summary, approveLabel: host.approveLabel, rejectLabel: host.rejectLabel }
})

const approveLabel = computed(
  () => hostText.value?.approveLabel ?? payload.value?.approveLabel ?? 'Approve',
)
const rejectLabel = computed(
  () => hostText.value?.rejectLabel ?? payload.value?.rejectLabel ?? 'Reject',
)

/** Pending, bound or not. An unbound request keeps the layout with both decisions disabled. */
const showsDecision = computed(
  () => view.value === 'pending' && props.hostState?.status !== 'error',
)

const hostError = computed(() =>
  props.hostState?.status === 'error'
    ? (props.hostState.message ?? 'The request could not be completed.')
    : undefined,
)

const headerIcon = computed(() => {
  switch (view.value) {
    case 'approved':
      return 'check' as const
    case 'rejected':
      return 'close' as const
    default:
      return 'info' as const
  }
})

const detailMetaText = computed((): string | null => {
  const meta = payload.value?.detail?.meta
  if (meta == null) return null
  if (typeof meta === 'string') return meta
  return Object.entries(meta)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' · ')
})

const resultText = computed(() => {
  const data = payload.value
  switch (view.value) {
    case 'approved':
      return (
        props.hostState?.message ?? data?.approvedMessage ?? 'This action was authorized by you.'
      )
    case 'rejected':
      return props.hostState?.message ?? data?.rejectedMessage ?? 'No action was executed.'
    case 'unverified':
      return `Reported as ${data?.state} by the assistant. Not verified by this app.`
    default:
      return undefined
  }
})

const dismissal = computed(() => {
  if (showsDecision.value) return undefined
  const approved =
    view.value === 'approved' ||
    (view.value === 'unverified' && payload.value?.state === 'approved')
  return approved ? 'done' : 'revise'
})

function decide(intent: 'approve' | 'reject') {
  if (!canDecide.value || invocationId.value === undefined) return
  const payload = { invocationId: invocationId.value }
  if (intent === 'approve') emit('approve')
  else emit('reject')
  emit('interaction', { intent, payload })
}

function onDone() {
  emit('done')
  emit('interaction', { intent: 'done' })
}

function onRevise() {
  emit('revise')
  emit('interaction', { intent: 'revise' })
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-approval"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="approval"
    :data-approval-state="payload ? view : undefined"
    role="group"
    :aria-label="payload?.title"
  >
    <template v-if="payload">
      <div class="convui-gblock-approval__header">
        <span class="convui-gblock-approval__icon" :data-approval-icon="view" aria-hidden="true">
          <Icon :name="headerIcon" size="md" />
        </span>
        <h3 class="convui-gblock-approval__title">{{ payload.title }}</h3>
      </div>

      <p v-if="hostText?.summary" class="convui-gblock-approval__summary" data-approval-summary>
        {{ hostText.summary }}
      </p>

      <p v-if="payload.message" class="convui-gblock-approval__message">{{ payload.message }}</p>

      <div
        v-if="payload.detail"
        class="convui-gblock-approval__detail"
        role="group"
        aria-label="Details"
      >
        <code class="convui-gblock-approval__detail-code">{{ payload.detail.code }}</code>
        <span v-if="detailMetaText" class="convui-gblock-approval__detail-meta">{{
          detailMetaText
        }}</span>
      </div>

      <p
        v-if="resultText"
        class="convui-gblock-approval__result"
        :class="
          view === 'approved'
            ? 'convui-gblock-approval__result--success'
            : 'convui-gblock-approval__result--muted'
        "
        role="status"
      >
        {{ resultText }}
      </p>
      <p v-if="hostError" class="convui-gblock-approval__error" role="alert">{{ hostError }}</p>

      <p v-if="showsDecision && !invocationId" class="convui-sr-only">
        Not open for a decision in this app.
      </p>

      <div v-if="showsDecision" class="convui-gblock-approval__actions">
        <Button
          variant="primary"
          size="md"
          icon-start="check"
          data-approval-approve
          :state="executing ? 'loading' : 'default'"
          :disabled="!canDecide && !executing"
          @click="decide('approve')"
        >
          {{ approveLabel }}
        </Button>
        <Button
          variant="secondary"
          size="md"
          icon-start="close"
          data-approval-reject
          :disabled="!canDecide && !executing"
          :aria-disabled="executing ? 'true' : undefined"
          @click="decide('reject')"
        >
          {{ rejectLabel }}
        </Button>
      </div>
      <div v-else class="convui-gblock-approval__actions">
        <Button
          v-if="dismissal === 'done'"
          variant="secondary"
          size="md"
          data-approval-done
          @click="onDone"
        >
          {{ payload.doneLabel ?? 'Done' }}
        </Button>
        <Button v-else variant="secondary" size="md" data-approval-revise @click="onRevise">
          {{ payload.reviseLabel ?? 'Revise request' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display approval.</p>
  </div>
</template>
