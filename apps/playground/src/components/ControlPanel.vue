<script setup lang="ts">
import type { PlaygroundScenario } from '../demo/ScenarioTransport'

defineProps<{
  scenario: PlaygroundScenario
  isStreaming: boolean
  status: string
  actionLog: string[]
}>()

const emit = defineEmits<{
  'run-scenario': [scenario: PlaygroundScenario]
  cancel: []
  clear: []
  clearLog: []
}>()
</script>

<template>
  <div class="control-panel">
    <h3 class="control-panel__title">scenarios</h3>
    <div class="control-panel__grid">
      <button
        type="button"
        class="btn"
        :class="{ 'btn--active': scenario === 'demo' }"
        :disabled="isStreaming"
        @click="emit('run-scenario', 'demo')"
      >
        demo all blocks
      </button>
      <button
        type="button"
        class="btn"
        :class="{ 'btn--active': scenario === 'error' }"
        :disabled="isStreaming"
        @click="emit('run-scenario', 'error')"
      >
        error
      </button>
      <button
        type="button"
        class="btn"
        :class="{ 'btn--active': scenario === 'slow' }"
        :disabled="isStreaming"
        @click="emit('run-scenario', 'slow')"
      >
        slow
      </button>
      <button
        type="button"
        class="btn btn--danger"
        :disabled="!isStreaming"
        @click="emit('cancel')"
      >
        cancel
      </button>
      <button type="button" class="btn" :disabled="isStreaming" @click="emit('clear')">
        clear
      </button>
    </div>

    <p class="control-panel__status">
      status <strong>{{ status }}</strong>
      <span v-if="isStreaming"> · streaming</span>
    </p>

    <div class="control-panel__log-header">
      <h3 class="control-panel__title">actions log</h3>
      <button type="button" class="btn btn--ghost" @click="emit('clearLog')">clear log</button>
    </div>
    <ul class="control-panel__log" aria-live="polite">
      <li v-if="!actionLog.length" class="control-panel__log-empty">no actions yet</li>
      <li v-for="(entry, index) in actionLog" :key="index">{{ entry }}</li>
    </ul>
  </div>
</template>

<style scoped>
.control-panel {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.control-panel__title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: lowercase;
  color: #52606d;
}

.control-panel__grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.btn {
  border: 1px solid #c8ced6;
  border-radius: 0.25rem;
  background: #fff;
  color: #3c526d;
  font: inherit;
  font-size: 0.75rem;
  padding: 0.35rem 0.65rem;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn--active {
  border-color: #3c526d;
  background: #3c526d;
  color: #f2f1eb;
}

.btn--danger {
  border-color: #9b2c2c;
  color: #9b2c2c;
}

.btn--ghost {
  border-color: transparent;
  background: transparent;
  padding-inline: 0.35rem;
}

.control-panel__status {
  margin: 0;
  font-size: 0.75rem;
  color: #52606d;
}

.control-panel__log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.control-panel__log {
  list-style: none;
  margin: 0;
  padding: 0.5rem;
  max-height: 8rem;
  overflow: auto;
  border: 1px solid #c8ced6;
  border-radius: 0.375rem;
  background: #fff;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 0.6875rem;
  line-height: 1.4;
  color: #202a36;
}

.control-panel__log li + li {
  margin-top: 0.25rem;
  padding-top: 0.25rem;
  border-top: 1px solid #e8ebe8;
}

.control-panel__log-empty {
  color: #52606d;
}
</style>
