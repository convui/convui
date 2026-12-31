<script setup lang="ts">
import { StatusBadge } from '@convui/ui'
</script>

<template>
  <StatusBadge status="success" icon>Complete</StatusBadge>
  <StatusBadge status="warning" icon>Needs review</StatusBadge>
  <StatusBadge status="danger" icon="alert">Failed</StatusBadge>
</template>
