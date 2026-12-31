<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import { parseGenerativePayload } from './parse'
import type { ApprovalPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ApprovalPayload
}>()

/**
 * Host maps these intents to ActionRegistry — do not call confirmAction here.
 * `confirm`/`cancel` alias `approve`/`reject` so BlockRenderer onConfirm/onCancel forward.
 * Approved Done emits `done` (+ `cancel` dismiss alias); rejected Revise emits `revise`.
 */
const emit = defineEmits<{
  approve: []
  reject: []
  confirm: []
  cancel: []
  done: []
  revise: []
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

const headerIcon = computed(() => {
  switch (payload.value?.state) {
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

const successText = computed(
  () => payload.value?.approvedMessage ?? 'This action was authorized by you.',
)

const rejectedText = computed(() => payload.value?.rejectedMessage ?? 'No action was executed.')

function onApprove() {
  emit('approve')
  emit('confirm')
}

function onReject() {
  emit('reject')
  emit('cancel')
}

function onDone() {
  emit('done')
  emit('cancel')
}

function onRevise() {
  emit('revise')
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-approval"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="approval"
    :data-approval-state="payload?.state"
    role="group"
    :aria-label="payload?.title"
  >
    <template v-if="payload">
      <div class="convui-gblock-approval__header">
        <span
          class="convui-gblock-approval__icon"
          :data-approval-icon="payload.state"
          aria-hidden="true"
        >
          <Icon :name="headerIcon" size="md" />
        </span>
        <h3 class="convui-gblock-approval__title">{{ payload.title }}</h3>
      </div>

      <p v-if="payload.message" class="convui-gblock-approval__message">{{ payload.message }}</p>

      <div v-if="payload.detail" class="convui-gblock-approval__detail" role="group">
        <code class="convui-gblock-approval__detail-code">{{ payload.detail.code }}</code>
        <span v-if="detailMetaText" class="convui-gblock-approval__detail-meta">{{
          detailMetaText
        }}</span>
      </div>

      <p
        v-if="payload.state === 'approved'"
        class="convui-gblock-approval__result convui-gblock-approval__result--success"
        role="status"
      >
        {{ successText }}
      </p>
      <p
        v-else-if="payload.state === 'rejected'"
        class="convui-gblock-approval__result convui-gblock-approval__result--muted"
        role="status"
      >
        {{ rejectedText }}
      </p>

      <div v-if="payload.state === 'pending'" class="convui-gblock-approval__actions">
        <Button
          variant="primary"
          size="md"
          icon-start="check"
          data-approval-approve
          @click="onApprove"
        >
          {{ payload.approveLabel ?? 'Approve' }}
        </Button>
        <Button
          variant="secondary"
          size="md"
          icon-start="close"
          data-approval-reject
          @click="onReject"
        >
          {{ payload.rejectLabel ?? 'Reject' }}
        </Button>
      </div>
      <div v-else-if="payload.state === 'approved'" class="convui-gblock-approval__actions">
        <Button variant="secondary" size="md" data-approval-done @click="onDone">
          {{ payload.doneLabel ?? 'Done' }}
        </Button>
      </div>
      <div v-else-if="payload.state === 'rejected'" class="convui-gblock-approval__actions">
        <Button variant="secondary" size="md" data-approval-revise @click="onRevise">
          {{ payload.reviseLabel ?? 'Revise request' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display approval.</p>
  </div>
</template>
