<script setup lang="ts">
import type { ActionItem, CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import { parseGenerativePayload } from './parse'
import type { EntityCardPayload } from './schemas'

const props = defineProps<{
  /** Primary: custom block from BlockRenderer. */
  block?: CustomBlock
  /** Standalone docs payload when `block` is omitted. */
  data?: EntityCardPayload
}>()

const emit = defineEmits<{
  /** Same contract as ActionsBlock, so BlockRenderer and Message can forward it. */
  action: [item: ActionItem]
}>()

const payload = computed((): EntityCardPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('entity-card', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('entity-card', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const kindIcon = computed(() => (payload.value?.kind === 'service' ? 'system' : 'report'))
</script>

<template>
  <article
    class="convui-block convui-gblock convui-gblock-entity-card"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="entity-card"
    :data-entity-kind="payload?.kind"
  >
    <template v-if="payload">
      <header class="convui-gblock-entity-card__header">
        <span class="convui-gblock-entity-card__icon" aria-hidden="true">
          <Icon :name="kindIcon" size="md" />
        </span>
        <div class="convui-gblock-entity-card__titles">
          <h3 class="convui-gblock-entity-card__title">{{ payload.title }}</h3>
          <p v-if="payload.subtitle" class="convui-gblock-entity-card__subtitle">
            {{ payload.subtitle }}
          </p>
        </div>
      </header>

      <div class="convui-gblock-entity-card__divider" aria-hidden="true" />

      <dl v-if="payload.fields.length" class="convui-gblock-entity-card__fields">
        <div
          v-for="(field, index) in payload.fields"
          :key="index"
          class="convui-gblock-entity-card__field"
        >
          <dt>{{ field.label }}</dt>
          <dd>{{ field.value }}</dd>
        </div>
      </dl>

      <div v-if="payload.action" class="convui-gblock-entity-card__actions">
        <Button
          variant="secondary"
          size="md"
          icon-start="chevron-right"
          class="convui-gblock-entity-card__action"
          @click="emit('action', { id: payload.action.id, label: payload.action.label })"
        >
          {{ payload.action.label }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display entity card.</p>
  </article>
</template>
