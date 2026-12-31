<script setup lang="ts">
import { Approval, type ApprovalHostState } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const props = defineProps<{ hostState?: ApprovalHostState }>()
const emit = defineEmits<{ confirm: [invocationId: string]; cancel: [invocationId: string] }>()

const block: CustomBlock = {
  id: 'blk_appr_1',
  type: 'custom',
  data: {
    name: 'approval',
    payload: {
      state: 'pending',
      title: 'Deploy to production?',
      message: 'This will roll out build 1.4.2 to the edge fleet.',
      actionId: 'deploy_prod',
    },
  },
}

// Parent: confirmAction(invocationId) / cancelAction(invocationId), then a new hostState.
function onApprove(): void {
  if (props.hostState?.status === 'pending') emit('confirm', props.hostState.invocationId)
}

function onReject(): void {
  if (props.hostState?.status === 'pending') emit('cancel', props.hostState.invocationId)
}
</script>

<template>
  <Approval :block="block" :host-state="hostState" @approve="onApprove" @reject="onReject" />
</template>
