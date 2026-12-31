<script setup lang="ts">
import { ExecutionState } from '@convui/ui'

function onCancel(): void {
  // Host cancels the in-flight action / stream.
}

function onRetry(): void {
  // Host retries with the same authorized intent.
}
</script>

<template>
  <ExecutionState
    state="processing"
    description="Running the registered action."
    indeterminate
    show-cancel
    @cancel="onCancel"
    @retry="onRetry"
  />
</template>
