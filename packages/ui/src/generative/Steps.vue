<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Icon from '../components/Icon.vue'
import { parseGenerativePayload } from './parse'
import type { StepsPayload } from './schemas'

const STATUS_LABEL: Record<'pending' | 'current' | 'complete', string> = {
  complete: 'Complete',
  current: 'In progress',
  pending: 'Upcoming',
}

const props = defineProps<{
  block?: CustomBlock
  data?: StepsPayload
}>()

const payload = computed((): StepsPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('steps', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('steps', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const progressLabel = computed(() => {
  const data = payload.value
  if (!data?.steps.length) return null
  if (data.progressLabel) return data.progressLabel
  const currentIndex = data.steps.findIndex((step) => step.status === 'current')
  const stepNumber = currentIndex >= 0 ? currentIndex + 1 : data.steps.length
  return `Step ${stepNumber} of ${data.steps.length}`
})

function statusText(step: {
  status: 'pending' | 'current' | 'complete'
  description?: string
}): string {
  return step.description?.trim() ? step.description : STATUS_LABEL[step.status]
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-steps"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="steps"
  >
    <template v-if="payload">
      <h3 v-if="payload.title" class="convui-gblock-steps__title">{{ payload.title }}</h3>
      <p v-if="progressLabel" class="convui-gblock-steps__progress">{{ progressLabel }}</p>
      <ol v-if="payload.steps.length" class="convui-gblock-steps__list">
        <li
          v-for="(step, index) in payload.steps"
          :key="step.id ?? index"
          class="convui-gblock-steps__item"
          :data-step-status="step.status"
          :aria-current="step.status === 'current' ? 'step' : undefined"
        >
          <span class="convui-gblock-steps__marker" aria-hidden="true">
            <Icon v-if="step.status === 'complete'" name="check" size="sm" />
            <span v-else class="convui-gblock-steps__number">{{ index + 1 }}</span>
          </span>
          <div class="convui-gblock-steps__body">
            <span class="convui-gblock-steps__label">{{ step.label }}</span>
            <p class="convui-gblock-steps__status" :data-step-status="step.status">
              {{ statusText(step) }}
            </p>
          </div>
        </li>
      </ol>
      <p v-else class="convui-gblock__fallback" role="status">No steps.</p>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display steps.</p>
  </div>
</template>
