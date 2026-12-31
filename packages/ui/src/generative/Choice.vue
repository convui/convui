<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed, nextTick, ref, useId } from 'vue'

import Button from '../components/Button.vue'
import Selection from '../components/Selection.vue'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import type { ChoicePayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ChoicePayload
}>()

const emit = defineEmits<{
  'update:selected': [ids: string[]]
  commit: [ids: string[]]
  interaction: [intent: GenerativeIntent<'choice'>]
}>()

/** Per instance: two renders of the same block must not share a native radio group. */
const groupName = useId()
const optionsRef = ref<HTMLElement | null>(null)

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

/** A single choice needs an answer; a multiple choice may be left empty. */
const continueDisabled = computed(
  () =>
    payload.value?.invalid === true ||
    (payload.value?.mode === 'single' && selectedIds.value.length === 0),
)

function select(ids: string[]) {
  emit('update:selected', ids)
  emit('interaction', { intent: 'select', payload: { selected: ids } })
  void restoreControlledState()
}

/**
 * Selection is controlled. Checking a radio natively unchecks its siblings, so
 * when the host keeps the previous answer every input is put back in sync.
 */
async function restoreControlledState() {
  await nextTick()
  for (const input of optionsRef.value?.querySelectorAll('input') ?? []) {
    input.checked = isSelected(input.value)
  }
}

function toggle(id: string, checked: boolean) {
  const data = payload.value
  if (!data) return
  if (data.mode === 'single') {
    select(checked ? [id] : [])
    return
  }
  const next = new Set(data.selected ?? [])
  if (checked) next.add(id)
  else next.delete(id)
  select([...next])
}

function onContinue() {
  if (continueDisabled.value) return
  const ids = [...selectedIds.value]
  emit('commit', ids)
  emit('interaction', { intent: 'commit', payload: { selected: ids } })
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
      <div
        ref="optionsRef"
        class="convui-gblock-choice__options"
        :role="payload.mode === 'single' ? 'radiogroup' : 'group'"
        :aria-label="payload.title"
      >
        <div
          v-for="option in payload.options"
          :key="option.id"
          class="convui-gblock-choice__row"
          :data-selected="isSelected(option.id) ? 'true' : undefined"
        >
          <Selection
            :type="payload.mode === 'single' ? 'radio' : 'checkbox'"
            :name="groupName"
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
          :disabled="continueDisabled"
          @click="onContinue"
        >
          {{ payload.continueLabel ?? 'Continue' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display choices.</p>
  </div>
</template>
