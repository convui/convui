<script setup lang="ts">
import { computed } from 'vue'

import type { EventFilter, SessionEvent } from '../../playgroundTypes'

const props = defineProps<{
  events: SessionEvent[]
  filter: EventFilter
}>()

const emit = defineEmits<{
  'update:filter': [value: EventFilter]
  clear: []
}>()

const filters: { id: EventFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'stream', label: 'Stream' },
  { id: 'actions', label: 'Actions' },
]

const filtered = computed(() => {
  if (props.filter === 'all') return props.events
  if (props.filter === 'stream') return props.events.filter((event) => event.kind === 'stream')
  return props.events.filter((event) => event.kind !== 'stream')
})

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
</script>

<template>
  <div class="pg-events">
    <h3 class="pg-section-title">Session events</h3>
    <div class="pg-events__filters" role="group" aria-label="Event filter">
      <button
        v-for="option in filters"
        :key="option.id"
        type="button"
        class="pg-chip"
        :class="{ 'pg-chip--active': filter === option.id }"
        :aria-pressed="filter === option.id"
        @click="emit('update:filter', option.id)"
      >
        {{ option.label }}
      </button>
    </div>

    <!-- Not a live region: stream events arrive every few ms and would flood screen readers. -->
    <ul class="pg-events__list" aria-label="Session events, newest first">
      <li v-if="!filtered.length" class="pg-events__empty">No events yet.</li>
      <li v-for="event in filtered" :key="event.id" class="pg-events__item">
        <span class="pg-events__time">{{ formatTime(event.at) }}</span>
        <span class="pg-events__label">{{ event.label }}</span>
        <span v-if="event.detail" class="pg-events__detail">{{ event.detail }}</span>
      </li>
    </ul>

    <button type="button" class="pg-scenario-clear" @click="emit('clear')">Clear log</button>
  </div>
</template>

<style scoped>
.pg-events {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.pg-section-title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: 1.0625rem;
  font-weight: 600;
}

.pg-events__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.pg-scenario-clear {
  box-sizing: border-box;
  width: 100%;
  height: 2.5rem;
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-surface, #fff);
  color: var(--convui-foreground, #202a36);
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 500;
  cursor: pointer;
}

.pg-events__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-2, 0.5rem);
}

.pg-events__item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: var(--convui-space-2, 0.5rem);
  border: var(--convui-border-width, 1px) solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-background, #f2f1eb);
}

.pg-events__time {
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}

.pg-events__label {
  color: var(--convui-foreground, #202a36);
  font-size: var(--convui-font-size-md, 0.9375rem);
  font-family: var(--convui-font-mono, ui-monospace, Menlo, monospace);
}

.pg-events__detail,
.pg-events__empty {
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}
</style>
