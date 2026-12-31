<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Selection from '../components/Selection.vue'
import { parseGenerativePayload } from './parse'
import type { ChoicePayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ChoicePayload
}>()

const emit = defineEmits<{
  'update:selected': [ids: string[]]
  commit: [ids: string[]]
}>()

const payload = computed((): ChoicePayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('choice', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('choice', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const selectedSet = computed(() => new Set(payload.value?.selected ?? []))

const selectedIds = computed(() => payload.value?.selected ?? [])

function isSelected(id: string): boolean {
  return selectedSet.value.has(id)
}

function toggle(id: string, checked: boolean) {
  const data = payload.value
  if (!data) return
  if (data.mode === 'single') {
    emit('update:selected', checked ? [id] : [])
    return
  }
  const next = new Set(data.selected ?? [])
  if (checked) next.add(id)
  else next.delete(id)
  emit('update:selected', [...next])
}

function onContinue() {
  emit('commit', [...selectedIds.value])
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-choice"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="choice"
    :data-choice-mode="payload?.mode"
    :aria-invalid="payload?.invalid ? 'true' : undefined"
  >
    <template v-if="payload">
      <h3 class="convui-gblock-choice__title">{{ payload.title }}</h3>
      <p v-if="payload.description" class="convui-gblock-choice__desc">{{ payload.description }}</p>
      <div class="convui-gblock-choice__options" role="group" :aria-label="payload.title">
        <div
          v-for="option in payload.options"
          :key="option.id"
          class="convui-gblock-choice__row"
          :data-selected="isSelected(option.id) ? 'true' : undefined"
        >
          <Selection
            :type="payload.mode === 'single' ? 'radio' : 'checkbox'"
            :name="block?.id ?? 'convui-choice'"
            :label="option.label"
            :value="option.id"
            :model-value="isSelected(option.id)"
            :disabled="option.disabled"
            @update:model-value="(checked) => toggle(option.id, checked)"
          />
          <p v-if="option.description" class="convui-gblock-choice__option-desc">
            {{ option.description }}
          </p>
        </div>
      </div>
      <p
        v-if="payload.invalid && payload.invalidMessage"
        class="convui-gblock-choice__invalid"
        role="alert"
      >
        {{ payload.invalidMessage }}
      </p>
      <div class="convui-gblock-choice__actions">
        <Button
          type="button"
          variant="primary"
          size="md"
          icon-end="chevron-right"
          :disabled="payload.invalid === true"
          @click="onContinue"
        >
          {{ payload.continueLabel ?? 'Continue' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display choices.</p>
  </div>
</template>
