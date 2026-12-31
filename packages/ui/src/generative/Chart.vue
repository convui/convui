<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed, useId } from 'vue'

import { parseGenerativePayload } from './parse'
import type { ChartPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ChartPayload
}>()

const titleId = useId()
const summaryId = useId()

/**
 * Display value without floating-point noise (0.1 + 0.2 shows as 0.3). Locale-neutral,
 * so server and client render the same text.
 */
function formatValue(value: number): string {
  return String(Number(value.toPrecision(12)))
}

const payload = computed((): ChartPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('chart', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('chart', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const bars = computed(() => {
  const data = payload.value
  if (!data) return []
  const limit = data.maxBars ?? data.points.length
  return data.points.slice(0, Math.min(limit, 24))
})

type BarGeometry = { bottom: string; height: string }

function percent(ratio: number): string {
  return `${Number((ratio * 100).toFixed(4))}%`
}

/**
 * Bars are measured from zero on one linear scale, so lengths keep the ratio
 * between values. With negative values zero moves up and those bars hang below.
 */
const scale = computed(() => {
  const values = bars.value.map((point) => point.value)
  const largest = Math.max(...values.map(Math.abs), 0) || 1
  // Normalize first: `max - min` of two huge finite values can overflow.
  const top = Math.max(...values, 0) / largest
  const bottom = Math.min(...values, 0) / largest
  const span = top - bottom || 1
  const zero = -bottom / span
  const geometry = values.map((value): BarGeometry => {
    const length = Math.abs(value / largest) / span
    return { bottom: percent(value < 0 ? zero - length : zero), height: percent(length) }
  })
  return { geometry, zero: percent(zero), hasNegative: bottom < 0 }
})
</script>

<template>
  <article
    class="convui-block convui-gblock convui-gblock-chart"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="chart"
  >
    <template v-if="payload">
      <header class="convui-gblock-chart__header">
        <h3 :id="titleId" class="convui-gblock-chart__title">{{ payload.title }}</h3>
        <p v-if="payload.subtitle" class="convui-gblock-chart__subtitle">{{ payload.subtitle }}</p>
      </header>

      <div
        v-if="bars.length"
        class="convui-gblock-chart__visual"
        role="img"
        :aria-labelledby="titleId"
        :aria-describedby="payload.summary ? summaryId : undefined"
      >
        <div v-for="(point, index) in bars" :key="index" class="convui-gblock-chart__col">
          <span class="convui-gblock-chart__value">{{ formatValue(point.value) }}</span>
          <div class="convui-gblock-chart__track" aria-hidden="true">
            <div
              class="convui-gblock-chart__bar"
              :data-negative="point.value < 0 ? 'true' : undefined"
              :style="scale.geometry[index]"
            />
            <div
              v-if="scale.hasNegative"
              class="convui-gblock-chart__baseline"
              :style="{ bottom: scale.zero }"
            />
          </div>
          <span class="convui-gblock-chart__day">{{ point.label }}</span>
        </div>
      </div>
      <p v-else class="convui-gblock__fallback">No chart data.</p>

      <p v-if="payload.summary" :id="summaryId" class="convui-gblock-chart__summary">
        {{ payload.summary }}
      </p>

      <!-- Accessible alternative (Figma: values available independently of chart rendering) -->
      <!-- A table ignores `width: 1px`, so the wrapper is what hides it. -->
      <div v-if="bars.length" class="convui-sr-only">
        <table class="convui-gblock-chart__table">
          <caption>
            {{
              payload.title
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">Label</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(point, index) in bars" :key="index">
              <td>{{ point.label }}</td>
              <td>{{ formatValue(point.value) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display chart.</p>
  </article>
</template>
