<script setup lang="ts">
import { Steps } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_steps_1',
  type: 'custom',
  data: {
    name: 'steps',
    payload: {
      title: 'Onboarding checklist',
      steps: [
        { label: 'Collect workspace details', status: 'complete' },
        { label: 'Invite your team', status: 'current' },
        { label: 'Connect integrations', status: 'pending' },
        { label: 'Publish go-live', status: 'pending' },
      ],
    },
  },
}
</script>

<template>
  <Steps :block="block" />
</template>
