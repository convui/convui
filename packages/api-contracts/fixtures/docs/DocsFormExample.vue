<script setup lang="ts">
import { ref } from 'vue'
import { Form, type FormHostState } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const hostState = ref<FormHostState>({ status: 'ready' })

const block: CustomBlock = {
  id: 'blk_form_1',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Schedule a consultation',
      fields: [{ id: 'email', label: 'Email', type: 'email', required: true }],
    },
  },
}

async function onSubmit(values: Record<string, string>): Promise<void> {
  hostState.value = { status: 'submitting' }
  const response = await fetch('/api/consultations', {
    method: 'POST',
    body: JSON.stringify(values),
  }).catch(() => undefined)
  hostState.value = response?.ok
    ? { status: 'submitted', message: 'Request received.' }
    : { status: 'error', message: 'Could not send. Try again.' }
}
</script>

<template>
  <Form :block="block" :host-state="hostState" @submit="onSubmit" @cancel="() => {}" />
</template>
