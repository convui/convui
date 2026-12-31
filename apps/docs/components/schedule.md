# Schedule

<script setup>
import { reactive } from 'vue'
import { GenerativeBlockSkeleton, Schedule } from '@convui/ui'

const availableDays = new Set([11, 12, 13, 14, 15, 18, 19])
const calendarDays = [
  { date: 'pad-0', label: '', available: false },
  { date: 'pad-1', label: '', available: false },
  { date: 'pad-2', label: '', available: false },
  { date: 'pad-3', label: '', available: false },
]
for (let d = 1; d <= 31; d += 1) {
  calendarDays.push({
    date: `2027-01-${String(d).padStart(2, '0')}`,
    label: String(d),
    available: availableDays.has(d),
  })
}

const picked = reactive({
  default: { date: '2027-01-12', timeId: 't2', last: '' },
  dark: { date: '2027-01-12', timeId: 't2', last: '' },
})

function pickDate(theme, date) {
  picked[theme] = { date, timeId: undefined, last: `select-date: ${date}` }
}

function pickTime(theme, timeId) {
  picked[theme] = { ...picked[theme], timeId, last: `select-time: ${timeId}` }
}

const specimen = (theme) => ({
  id: 'blk_sched_1',
  type: 'custom',
  data: {
    name: 'schedule',
    payload: {
      title: 'Choose a date',
      monthLabel: 'January 2027',
      weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
      days: calendarDays.map((day) => ({ ...day, selected: day.date === picked[theme].date })),
      timesLabel: 'Available times',
      times: ['09:00', '10:30', '14:00'].map((time, index) => ({
        id: `t${index + 1}`,
        label: `${time} · Jan ${picked[theme].date.slice(-2)}`,
        selected: picked[theme].timeId === `t${index + 1}`,
      })),
      confirmLabel: 'Confirm slot',
    },
  },
})

const listSpecimen = {
  id: 'blk_sched_list',
  type: 'custom',
  data: {
    name: 'schedule',
    payload: {
      title: 'Upcoming',
      timezoneLabel: 'America/Sao_Paulo',
      items: [
        {
          id: 'a1',
          title: 'Design review',
          whenLabel: 'Today · 14:00',
          meta: '30 min · Zoom',
        },
        {
          id: 'a2',
          title: 'Customer sync',
          whenLabel: 'Thu · 10:30',
          meta: 'Acme Corp',
        },
      ],
    },
  },
}

const empty = {
  id: 'blk_sched_2',
  type: 'custom',
  data: {
    name: 'schedule',
    payload: {
      title: 'Upcoming',
      items: [],
      emptyMessage: 'No appointments this week.',
    },
  },
}
</script>

Calendar date/time picker from generative `schedule` payloads (Figma Schedule
`34:325`), with an optional list fallback when calendar fields are absent.
Labels are preformatted strings — the component does not parse time zones or
book appointments. Hosts handle `select-date` / `select-time` / `confirm`.
**Implemented** (pending review and visual approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

Calendar specimen (January 2027 · Monday-start · available 11–15, 18–19). The
host clears the time when the date changes, so Confirm waits for a new one:

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Schedule
        :block="specimen(theme)"
        @select-date="(date) => pickDate(theme, date)"
        @select-time="(id) => pickTime(theme, id)"
        @confirm="() => (picked[theme].last = 'confirm')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ picked[theme].last || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## List fallback

When `monthLabel` / `days` are omitted, Schedule renders the legacy appointment
list from `items[]`:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Schedule :block="listSpecimen" />
  </div>
</ThemeCompare>

## Empty state

List mode with no items:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Schedule :block="empty" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_sched_1",
  "type": "custom",
  "data": {
    "name": "schedule",
    "payload": {
      "title": "Choose a date",
      "monthLabel": "January 2027",
      "weekdays": ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      "days": [
        { "date": "pad-0", "label": "", "available": false },
        { "date": "pad-1", "label": "", "available": false },
        { "date": "pad-2", "label": "", "available": false },
        { "date": "pad-3", "label": "", "available": false },
        { "date": "2027-01-01", "label": "1", "available": false },
        { "date": "2027-01-12", "label": "12", "available": true, "selected": true }
      ],
      "timesLabel": "Available times",
      "times": [
        { "id": "t1", "label": "09:00 · Tue, Jan 12" },
        { "id": "t2", "label": "10:30 · Tue, Jan 12", "selected": true },
        { "id": "t3", "label": "14:00 · Tue, Jan 12" }
      ],
      "confirmLabel": "Confirm slot"
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { Schedule } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_sched_1',
  type: 'custom',
  data: {
    name: 'schedule',
    payload: {
      title: 'Choose a date',
      monthLabel: 'January 2027',
      days: [{ date: '2027-01-12', label: '12', available: true, selected: true }],
      times: [{ id: 't2', label: '10:30 · Tue, Jan 12', selected: true }],
      confirmLabel: 'Confirm slot',
    },
  },
}
</script>

<template>
  <Schedule :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `SchedulePayload` | — | Standalone when `block` is omitted |
| `hostState` | `ScheduleHostState` | — | `{ date?, timeId? }`: the user's slot as recorded by the host (also via `Message` `block-states`) |

With `hostState`, its `date` and `timeId` decide the selected day and time (an
unavailable or unknown value selects nothing) and what Confirm reports; the payload
`selected` flags are then only the model's suggestion.

`SchedulePayload` (calendar mode when `monthLabel` and/or `days` are present):

| Field | Type | Notes |
| --- | --- | --- |
| `title` | `string?` | Card title (e.g. “Choose a date”) |
| `monthLabel` | `string?` | Month heading under the title; preferred over `description` in calendar mode |
| `description` | `string?` | Shown only when calendar mode is off (or `monthLabel` absent) |
| `weekdays` | `string[7]?` | Defaults to `Mo`…`Su` |
| `days` | `{ date, label, available?, selected? }[]?` | Max 42; empty `label` pads keep grid space |
| `times` | `{ id, label, selected?, disabled? }[]?` | Max 48 time chips |
| `timesLabel` | `string?` | Defaults to “Available times” |
| `confirmLabel` | `string?` | Primary action; defaults to “Confirm slot” |
| `timezoneLabel` | `string?` | Optional muted meta |
| `items` | `{ title, whenLabel, id?, meta? }[]?` | List fallback when calendar fields are absent (max 40) |
| `emptyMessage` | `string?` | List empty copy |

The payload is rejected (status fallback) when a day with a `label` has a `date`
that is not a real `YYYY-MM-DD` date, when dates or time ids repeat, when more
than one day or time is selected, or when a selected entry is unavailable.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `select-date` | `date: string` | Available day with a non-empty label |
| `select-time` | `id: string` | Time chip id |
| `confirm` | — | Primary “Confirm slot” action; disabled without a selected day, and a selected time when `times` has entries |
| `interaction` | `{ intent, payload }` | `select-date` `{ date }`, `select-time` `{ timeId }`, `confirm` `{ date, timeId? }`; what `Message` forwards |

`confirm` reports the chosen slot. It is not an answer to a
[ConfirmationBlock](./confirmation-block), and `Message` never reports it as one.

No slots. Confirm uses [Button](./button) with `icon-start="check"`. List mode uses
[Icon](./icon) as a decorative marker.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` / `--convui-muted` | Titles, weekdays, unavailable days |
| `--convui-background` | Available (unselected) day fill |
| `--convui-primary` / `--convui-primary-foreground` | Selected day and time |
| `--convui-surface` / `--convui-border` | Card and time chips |
| `--convui-space-*` / `--convui-radius-*` | Padding, gaps, radii |

## Accessibility

- The calendar is a `grid` of weeks with column headers; days are `gridcell`
  with `aria-selected`, named by their label and the month label ("14 May 2026"),
  or by the ISO date when there is no `monthLabel`. It is one tab stop: arrow keys move by day and week, Home
  and End go to the edges of the week, Enter or Space selects.
- Times are a horizontal `listbox`, also one tab stop: arrow keys, Home and End
  move between enabled times.
- Empty leading cells stay in the grid (`visibility: hidden`) and are not
  focusable.
- Unavailable days are `disabled`.
- List mode uses `ul` / `li`. Empty and invalid states are static text (not live
  regions), so historical messages do not announce them again.

## Usage guidelines

- Prefill `days` with leading empty cells so the 1st aligns to the weekday row
  (January 2027 Monday-start → four pads before day 1 on Friday).
- Mark bookable days with `available: true`; leave others unavailable.
- Format time chip `label` strings for the viewer locale (e.g.
  `10:30 · Tue, Jan 12`).
- Keep `timezoneLabel` as a human string when needed; do not rely on IANA
  parsing in UI.

## Limitations and security

- No ICS export, recurrence, or real calendar / booking integrations.
- Emits are host intents only — AI confirmation is not user consent.
- Item and string budgets follow generative Zod schemas.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `kind="schedule"`
(month + weekday + grid + time chips).

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="schedule" label="Loading schedule" />
</ThemeCompare>
