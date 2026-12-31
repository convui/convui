<script setup lang="ts">
import { Skeleton } from '@convui/ui'

defineProps<{ loading: boolean }>()
</script>

<template>
  <Skeleton v-if="loading" :lines="3" title label="Loading the conversation" />
</template>
