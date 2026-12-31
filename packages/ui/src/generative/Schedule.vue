<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import { parseGenerativePayload } from './parse'
import type { SchedulePayload } from './schemas'

const DEFAULT_WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const

const props = defineProps<{
  block?: CustomBlock
  data?: SchedulePayload
}>()

/** Host-driven calendar intents — no real calendar integrations. */
const emit = defineEmits<{
  'select-date': [date: string]
  'select-time': [id: string]
  confirm: []
}>()

const payload = computed((): SchedulePayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('schedule', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('schedule', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const showCalendar = computed(() => {
  const data = payload.value
  if (!data) return false
  return Boolean(data.monthLabel || (data.days && data.days.length > 0))
})

const weekdays = computed(() => payload.value?.weekdays ?? [...DEFAULT_WEEKDAYS])

const days = computed(() => payload.value?.days ?? [])

const times = computed(() => payload.value?.times ?? [])

const listItems = computed(() => payload.value?.items ?? [])
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-schedule"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="schedule"
    :data-schedule-mode="showCalendar ? 'calendar' : 'list'"
  >
    <template v-if="payload">
      <header class="convui-gblock-schedule__header">
        <h3 v-if="payload.title" class="convui-gblock-schedule__title">{{ payload.title }}</h3>
        <p v-if="showCalendar && payload.monthLabel" class="convui-gblock-schedule__month">
          {{ payload.monthLabel }}
        </p>
        <p v-else-if="payload.description" class="convui-gblock-schedule__desc">
          {{ payload.description }}
        </p>
        <p v-if="payload.timezoneLabel" class="convui-gblock-schedule__tz">
          {{ payload.timezoneLabel }}
        </p>
      </header>

      <template v-if="showCalendar">
        <div
          class="convui-gblock-schedule__calendar"
          role="group"
          :aria-label="payload.monthLabel ?? payload.title ?? 'Calendar'"
        >
          <div class="convui-gblock-schedule__weekdays" aria-hidden="true">
            <span
              v-for="(day, index) in weekdays"
              :key="index"
              class="convui-gblock-schedule__weekday"
            >
              {{ day }}
            </span>
          </div>
          <div
            class="convui-gblock-schedule__grid"
            role="listbox"
            :aria-label="payload.monthLabel ?? 'Dates'"
          >
            <button
              v-for="day in days"
              :key="day.date"
              type="button"
              class="convui-gblock-schedule__day"
              role="option"
              :aria-selected="day.selected === true"
              :aria-label="day.date"
              :disabled="day.available === false || !day.label"
              :data-available="day.available === false ? 'false' : 'true'"
              :data-selected="day.selected ? 'true' : undefined"
              :data-empty="!day.label ? 'true' : undefined"
              @click="day.available !== false && day.label && emit('select-date', day.date)"
            >
              {{ day.label }}
            </button>
          </div>
        </div>

        <div v-if="times.length" class="convui-gblock-schedule__times">
          <p class="convui-gblock-schedule__times-label">
            {{ payload.timesLabel ?? 'Available times' }}
          </p>
          <div
            class="convui-gblock-schedule__time-list"
            role="listbox"
            aria-label="Available times"
          >
            <button
              v-for="slot in times"
              :key="slot.id"
              type="button"
              class="convui-gblock-schedule__time"
              role="option"
              :aria-selected="slot.selected === true"
              :disabled="slot.disabled"
              :data-selected="slot.selected ? 'true' : undefined"
              @click="emit('select-time', slot.id)"
            >
              {{ slot.label }}
            </button>
          </div>
        </div>

        <div class="convui-gblock-schedule__actions">
          <Button
            type="button"
            variant="primary"
            size="md"
            icon-start="check"
            @click="emit('confirm')"
          >
            {{ payload.confirmLabel ?? 'Confirm slot' }}
          </Button>
        </div>
      </template>

      <template v-else>
        <ul v-if="listItems.length" class="convui-gblock-schedule__list">
          <li
            v-for="(item, index) in listItems"
            :key="item.id ?? index"
            class="convui-gblock-schedule__item"
          >
            <span class="convui-gblock-schedule__icon" aria-hidden="true">
              <Icon name="system" size="sm" />
            </span>
            <div class="convui-gblock-schedule__body">
              <span class="convui-gblock-schedule__item-title">{{ item.title }}</span>
              <span class="convui-gblock-schedule__when">{{ item.whenLabel }}</span>
              <span v-if="item.meta" class="convui-gblock-schedule__meta">{{ item.meta }}</span>
            </div>
          </li>
        </ul>
        <p v-else class="convui-gblock__fallback" role="status">
          {{ payload.emptyMessage ?? 'No appointments scheduled.' }}
        </p>
      </template>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display schedule.</p>
  </div>
</template>
