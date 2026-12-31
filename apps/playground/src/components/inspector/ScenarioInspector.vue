<script setup lang="ts">
import { computed } from 'vue'

import { SCENARIO_OPTIONS, type PlaygroundScenario } from '../../demo/ScenarioTransport'
import { RESPONSE_SPEED_OPTIONS, type ResponseSpeed } from '../../playgroundTypes'

const props = defineProps<{
  scenario: PlaygroundScenario
  responseSpeed: ResponseSpeed
  simulateUpload: boolean
  isStreaming: boolean
  /** Host fetch-loading skeleton (distinct from engine streaming). */
  isFetchLoading?: boolean
  status: string
}>()

const emit = defineEmits<{
  'update:scenario': [value: PlaygroundScenario]
  'update:responseSpeed': [value: ResponseSpeed]
  'update:simulateUpload': [value: boolean]
  run: []
  stop: []
  clear: []
}>()

const selectedHint = computed(
  () => SCENARIO_OPTIONS.find((option) => option.id === props.scenario)?.description ?? '',
)

/** Streaming and fetch-loading stay distinct labels; both block Run. */
const sessionBusy = computed(() => props.isStreaming || Boolean(props.isFetchLoading))

const statusTone = computed(() => {
  if (props.status.toLowerCase().includes('error')) return 'error'
  if (props.isStreaming) return 'streaming'
  if (props.isFetchLoading) return 'loading'
  return 'idle'
})

const statusLabel = computed(() => {
  if (props.isStreaming) return 'Streaming'
  if (props.isFetchLoading) return 'Loading'
  if (props.status.toLowerCase().includes('error')) return 'Error'
  return 'Idle'
})
</script>

<template>
  <div class="pg-scenario">
    <label class="pg-field">
      <span class="pg-field__label">Scenario</span>
      <select
        class="pg-field__control"
        :value="scenario"
        :disabled="isStreaming"
        aria-label="Scenario"
        :title="selectedHint || undefined"
        @change="
          emit('update:scenario', ($event.target as HTMLSelectElement).value as PlaygroundScenario)
        "
      >
        <option v-for="option in SCENARIO_OPTIONS" :key="option.id" :value="option.id">
          {{ option.label }}
        </option>
      </select>
    </label>

    <button type="button" class="pg-scenario__run" :disabled="sessionBusy" @click="emit('run')">
      Run scenario
    </button>

    <div class="pg-scenario__row">
      <button type="button" class="pg-chip" :disabled="!sessionBusy" @click="emit('stop')">
        Stop
      </button>
      <button type="button" class="pg-chip" :disabled="isStreaming" @click="emit('clear')">
        Clear
      </button>
    </div>

    <div class="pg-inspector-divider" aria-hidden="true" />

    <h3 class="pg-section-title">Simulation</h3>
    <div class="pg-scenario__upload">
      <button
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': simulateUpload }"
        :aria-pressed="simulateUpload"
        @click="emit('update:simulateUpload', !simulateUpload)"
      >
        {{ simulateUpload ? 'On' : 'Off' }}
      </button>
      <span class="pg-field__hint">Simulate upload</span>
    </div>

    <label class="pg-field">
      <span class="pg-field__label">Response speed</span>
      <select
        class="pg-field__control"
        :value="responseSpeed"
        aria-label="Response speed"
        @change="
          emit('update:responseSpeed', ($event.target as HTMLSelectElement).value as ResponseSpeed)
        "
      >
        <option v-for="option in RESPONSE_SPEED_OPTIONS" :key="option.id" :value="option.id">
          {{ option.label }}
        </option>
      </select>
    </label>

    <div class="pg-inspector-divider" aria-hidden="true" />

    <h3 class="pg-section-title">Connection</h3>
    <p class="pg-status">
      <span class="pg-status__dot" :data-tone="statusTone" aria-hidden="true" />
      <span>{{ statusLabel }}</span>
    </p>
    <p class="pg-field__hint">MockTransport</p>
  </div>
</template>

<style scoped>
.pg-scenario {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.pg-field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.pg-field__label {
  margin: 0;
  color: var(--convui-muted, #52606d);
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.1875rem;
}

.pg-section-title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.5rem;
}

/* Figma field control: h 40, bg background, border, radius 8, padding 12 */
.pg-field__control {
  box-sizing: border-box;
  width: 100%;
  height: 2.5rem;
  padding: 0 0.75rem;
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-background, #f2f1eb);
  color: var(--convui-foreground, #202a36);
  font: inherit;
  font-size: 0.9375rem;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2352606d' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='9 18 15 12 9 6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  padding-inline-end: 2.25rem;
}

.pg-field__hint {
  color: var(--convui-muted, #52606d);
  font-size: 0.8125rem;
  line-height: 1.1875rem;
}

.pg-scenario__run {
  box-sizing: border-box;
  width: 100%;
  height: 2.5rem;
  border: none;
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-primary, #3c526d);
  color: var(--convui-primary-foreground, #fff);
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 500;
  cursor: pointer;
}

.pg-scenario__run:hover:not(:disabled) {
  background: var(--convui-action-solid-hover, var(--convui-primary, #3c526d));
}

.pg-scenario__run:disabled {
  cursor: not-allowed;
  background: var(--convui-disabled-surface, #e2e4e2);
  color: var(--convui-disabled-foreground, #7b8794);
}

.pg-scenario__row,
.pg-scenario__upload {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.pg-inspector-divider {
  height: 1px;
  background: var(--convui-border, #d9dee0);
}

.pg-status {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: 0.8125rem;
  font-weight: 500;
}

.pg-status__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--convui-success, #2f6f4e);
}

.pg-status__dot[data-tone='streaming'] {
  background: var(--convui-accent, #e6d699);
}

.pg-status__dot[data-tone='loading'] {
  background: var(--convui-warning, #b7791f);
}

.pg-status__dot[data-tone='error'] {
  background: var(--convui-danger, #9b2c2c);
}
</style>
