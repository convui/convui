<script setup lang="ts">
import type { Message } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  message: Message | null
}>()

const json = computed(() => {
  if (!props.message) return 'No message selected.'
  try {
    return JSON.stringify(props.message, null, 2)
  } catch {
    return 'Unable to serialize message.'
  }
})
</script>

<template>
  <div class="json-inspector">
    <h3 class="json-inspector__title">message json</h3>
    <p v-if="message" class="json-inspector__meta">{{ message.role }} · {{ message.id }}</p>
    <pre class="json-inspector__pre">{{ json }}</pre>
  </div>
</template>

<style scoped>
.json-inspector {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-height: 0;
}

.json-inspector__title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: lowercase;
  color: #52606d;
}

.json-inspector__meta {
  margin: 0;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 0.6875rem;
  color: #52606d;
  word-break: break-all;
}

.json-inspector__pre {
  margin: 0;
  padding: 0.625rem;
  overflow: auto;
  max-height: 14rem;
  border: 1px solid #c8ced6;
  border-radius: 0.375rem;
  background: #202a36;
  color: #f2f1eb;
  font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
  font-size: 0.6875rem;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
