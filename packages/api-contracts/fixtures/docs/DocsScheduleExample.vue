<script setup lang="ts">
import { Schedule } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_sched_1',
  type: 'custom',
  data: {
    name: 'schedule',
    payload: {
      title: 'Choose a date',
      monthLabel: 'January 2027',
      days: [{ date: '2027-01-12', label: '12', available: true, selected: true }],
      times: [{ id: 't2', label: '10:30 · Tue, Jan 12', selected: true }],
      confirmLabel: 'Confirm slot',
    },
  },
}
</script>

<template>
  <Schedule :block="block" />
</template>
