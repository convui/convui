<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed, nextTick, ref } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import type { ScheduleHostState } from './hostState'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import type { SchedulePayload } from './schemas'

const DEFAULT_WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const

const props = defineProps<{
  block?: CustomBlock
  data?: SchedulePayload
  /**
   * The user's date and time as recorded by the host. When present it wins over the
   * payload `selected` flags, which are then only the model's suggestion.
   */
  hostState?: ScheduleHostState
}>()

/** Host-driven calendar intents — no real calendar integrations. */
const emit = defineEmits<{
  'select-date': [date: string]
  'select-time': [id: string]
  /** Slot chosen in the UI. Not a ConfirmationBlock answer. */
  confirm: []
  interaction: [intent: GenerativeIntent<'schedule'>]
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

type ScheduleDay = NonNullable<SchedulePayload['days']>[number]

const DAYS_PER_WEEK = 7

const weeks = computed(() => {
  const rows: ScheduleDay[][] = []
  for (let i = 0; i < days.value.length; i += DAYS_PER_WEEK) {
    rows.push(days.value.slice(i, i + DAYS_PER_WEEK))
  }
  return rows
})

function isSelectable(day: ScheduleDay): boolean {
  return day.available !== false && day.label !== ''
}

const selectedDate = computed((): string | undefined => {
  if (props.hostState) {
    const date = props.hostState.date
    return days.value.some((day) => day.date === date && isSelectable(day)) ? date : undefined
  }
  return days.value.find((day) => day.selected)?.date
})
const selectedTime = computed((): string | undefined => {
  if (props.hostState) {
    const id = props.hostState.timeId
    return times.value.some((slot) => slot.id === id && !slot.disabled) ? id : undefined
  }
  return times.value.find((slot) => slot.selected)?.id
})

/** Readable name of a day: its label and the month label ("14 May 2026"), else the date. */
function dayName(day: ScheduleDay): string {
  const month = payload.value?.monthLabel
  return month ? `${day.label} ${month}` : day.date
}

/** A day is required, and a time too when times are offered. */
const canConfirm = computed(
  () =>
    selectedDate.value !== undefined &&
    (times.value.length === 0 || selectedTime.value !== undefined),
)

// Roving tabindex: one tab stop per widget, arrows move inside it.
const focusedDate = ref<string>()
const focusedTime = ref<string>()

function tabStop(
  ids: string[],
  focused: string | undefined,
  selected: string | undefined,
): string | undefined {
  if (focused !== undefined && ids.includes(focused)) return focused
  return selected ?? ids[0]
}

const selectableTimes = computed(() =>
  times.value.filter((slot) => !slot.disabled).map((slot) => slot.id),
)
const dateTabStop = computed(() =>
  tabStop(
    days.value.filter(isSelectable).map((day) => day.date),
    focusedDate.value,
    selectedDate.value,
  ),
)
const timeTabStop = computed(() =>
  tabStop(selectableTimes.value, focusedTime.value, selectedTime.value),
)

/** Nearest selectable day from `from` in steps of `step`, or undefined at the edge. */
function findDay(from: number, step: number): ScheduleDay | undefined {
  for (let i = from; i >= 0 && i < days.value.length; i += step) {
    const day = days.value[i]
    if (day && isSelectable(day)) return day
  }
  return undefined
}

async function focusCell(event: KeyboardEvent, id: string) {
  event.preventDefault()
  const container = event.currentTarget
  await nextTick()
  if (!(container instanceof HTMLElement)) return
  for (const cell of container.querySelectorAll<HTMLElement>('[data-schedule-id]')) {
    if (cell.dataset.scheduleId === id) cell.focus()
  }
}

/** Grid keys: arrows by day and week, Home / End within the week. */
function dayForKey(key: string, index: number): ScheduleDay | undefined {
  const weekStart = index - (index % DAYS_PER_WEEK)
  const weekEnd = Math.min(weekStart + DAYS_PER_WEEK, days.value.length) - 1
  switch (key) {
    case 'ArrowLeft':
      return findDay(index - 1, -1)
    case 'ArrowRight':
      return findDay(index + 1, 1)
    case 'ArrowUp':
      return findDay(index - DAYS_PER_WEEK, -DAYS_PER_WEEK)
    case 'ArrowDown':
      return findDay(index + DAYS_PER_WEEK, DAYS_PER_WEEK)
    // `index` itself is selectable, so these stay within the week.
    case 'Home':
      return findDay(weekStart, 1)
    case 'End':
      return findDay(weekEnd, -1)
    default:
      return undefined
  }
}

function onGridKeydown(event: KeyboardEvent) {
  const index = days.value.findIndex((day) => day.date === dateTabStop.value)
  const target = index < 0 ? undefined : dayForKey(event.key, index)
  if (!target) return
  focusedDate.value = target.date
  void focusCell(event, target.date)
}

/** Listbox keys: arrows to the previous / next enabled time, Home / End. */
function timeForKey(key: string, index: number): string | undefined {
  const ids = selectableTimes.value
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      return ids[index - 1]
    case 'ArrowRight':
    case 'ArrowDown':
      return ids[index + 1]
    case 'Home':
      return ids[0]
    case 'End':
      return ids.at(-1)
    default:
      return undefined
  }
}

function onTimesKeydown(event: KeyboardEvent) {
  const index = selectableTimes.value.indexOf(timeTabStop.value ?? '')
  const target = index < 0 ? undefined : timeForKey(event.key, index)
  if (target === undefined) return
  focusedTime.value = target
  void focusCell(event, target)
}

function onSelectDate(day: ScheduleDay) {
  if (!isSelectable(day)) return
  focusedDate.value = day.date
  emit('select-date', day.date)
  emit('interaction', { intent: 'select-date', payload: { date: day.date } })
}

function onSelectTime(timeId: string) {
  focusedTime.value = timeId
  emit('select-time', timeId)
  emit('interaction', { intent: 'select-time', payload: { timeId } })
}

function onConfirm() {
  const date = selectedDate.value
  const timeId = selectedTime.value
  if (!canConfirm.value || date === undefined) return
  emit('confirm')
  emit('interaction', {
    intent: 'confirm',
    payload: timeId === undefined ? { date } : { date, timeId },
  })
}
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
          role="grid"
          :aria-label="payload.monthLabel ?? payload.title ?? 'Calendar'"
          @keydown="onGridKeydown"
        >
          <div class="convui-gblock-schedule__weekdays" role="row">
            <span
              v-for="(day, index) in weekdays"
              :key="index"
              class="convui-gblock-schedule__weekday"
              role="columnheader"
            >
              {{ day }}
            </span>
          </div>
          <div class="convui-gblock-schedule__grid" role="rowgroup">
            <div
              v-for="(week, weekIndex) in weeks"
              :key="weekIndex"
              class="convui-gblock-schedule__row"
              role="row"
            >
              <button
                v-for="day in week"
                :key="day.date"
                type="button"
                class="convui-gblock-schedule__day"
                role="gridcell"
                :tabindex="day.date === dateTabStop ? 0 : -1"
                :aria-selected="day.date === selectedDate"
                :aria-label="day.label ? dayName(day) : undefined"
                :disabled="!isSelectable(day)"
                :data-schedule-id="day.date"
                :data-available="day.available === false ? 'false' : 'true'"
                :data-selected="day.date === selectedDate ? 'true' : undefined"
                :data-empty="!day.label ? 'true' : undefined"
                @click="onSelectDate(day)"
              >
                {{ day.label }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="times.length" class="convui-gblock-schedule__times">
          <p class="convui-gblock-schedule__times-label">
            {{ payload.timesLabel ?? 'Available times' }}
          </p>
          <div
            class="convui-gblock-schedule__time-list"
            role="listbox"
            aria-orientation="horizontal"
            :aria-label="payload.timesLabel ?? 'Available times'"
            @keydown="onTimesKeydown"
          >
            <button
              v-for="slot in times"
              :key="slot.id"
              type="button"
              class="convui-gblock-schedule__time"
              role="option"
              :tabindex="slot.id === timeTabStop ? 0 : -1"
              :aria-selected="slot.id === selectedTime"
              :disabled="slot.disabled"
              :data-schedule-id="slot.id"
              :data-selected="slot.id === selectedTime ? 'true' : undefined"
              @click="onSelectTime(slot.id)"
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
            :disabled="!canConfirm"
            @click="onConfirm"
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
        <p v-else class="convui-gblock__fallback">
          {{ payload.emptyMessage ?? 'No appointments scheduled.' }}
        </p>
      </template>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display schedule.</p>
  </div>
</template>
