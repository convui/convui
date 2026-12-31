<script setup lang="ts">
import { GenerativeBlockSkeleton, ProtocolBlockSkeleton } from '@convui/ui'

/** Fetch placeholder matching the blocks the scenario is about to render. */
defineProps<{ scenario: string }>()
</script>

<template>
  <div class="pg-preview__block-loading">
    <GenerativeBlockSkeleton
      v-if="scenario === 'gen-loading'"
      kind="entity-card"
      label="Loading service card"
    />
    <ProtocolBlockSkeleton v-else kind="mixed" label="Loading blocks" />
  </div>
</template>
