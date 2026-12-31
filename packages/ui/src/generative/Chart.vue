<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import { parseGenerativePayload } from './parse'
import type { ChartPayload } from './schemas'

/** Figma Open bar track height (126px for value 14). */
const BAR_TRACK_PX = 126

const props = defineProps<{
  block?: CustomBlock
  data?: ChartPayload
}>()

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

const maxValue = computed(() => {
  let max = 0
  for (const point of bars.value) {
    const abs = Math.abs(point.value)
    if (abs > max) max = abs
  }
  return max > 0 ? max : 1
})

function barHeightPx(value: number): string {
  if (value === 0) return '0px'
  const px = Math.round((Math.abs(value) / maxValue.value) * BAR_TRACK_PX)
  return `${Math.max(px, 4)}px`
}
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
        <h3 class="convui-gblock-chart__title">{{ payload.title }}</h3>
        <p v-if="payload.subtitle" class="convui-gblock-chart__subtitle">{{ payload.subtitle }}</p>
      </header>

      <div
        v-if="bars.length"
        class="convui-gblock-chart__visual"
        role="img"
        :aria-label="payload.summary ? `${payload.title}. ${payload.summary}` : payload.title"
      >
        <div v-for="(point, index) in bars" :key="index" class="convui-gblock-chart__col">
          <span class="convui-gblock-chart__value">{{ point.value }}</span>
          <div class="convui-gblock-chart__track" aria-hidden="true">
            <div class="convui-gblock-chart__bar" :style="{ height: barHeightPx(point.value) }" />
          </div>
          <span class="convui-gblock-chart__day">{{ point.label }}</span>
        </div>
      </div>
      <p v-else class="convui-gblock__fallback" role="status">No chart data.</p>

      <p v-if="payload.summary" class="convui-gblock-chart__summary">{{ payload.summary }}</p>

      <!-- Accessible alternative (Figma: values available independently of chart rendering) -->
      <table v-if="bars.length" class="convui-gblock-chart__table convui-sr-only">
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
            <td>{{ point.value }}</td>
          </tr>
        </tbody>
      </table>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display chart.</p>
  </article>
</template>
