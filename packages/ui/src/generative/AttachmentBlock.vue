<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import Icon from '../components/Icon.vue'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import type { AttachmentPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: AttachmentPayload
}>()

/** Host owns uploads — emit intents only; never POST to model-chosen servers. */
const emit = defineEmits<{
  browse: []
  cancel: []
  remove: [id: string]
  retry: []
  interaction: [intent: GenerativeIntent<'attachment'>]
}>()

const payload = computed((): AttachmentPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('attachment', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('attachment', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const items = computed(() => payload.value?.items ?? [])
const primaryItem = computed(() => items.value[0])
/** The panel details the first file; the others are listed by name, never dropped. */
const otherItems = computed(() => items.value.slice(1))

const panelIcon = computed(() => {
  switch (payload.value?.state) {
    case 'ready':
      return 'check' as const
    case 'failed':
      return 'alert' as const
    default:
      return 'system' as const
  }
})

const panelTitle = computed(() => {
  const data = payload.value
  if (!data) return ''
  if (data.state === 'empty' || !primaryItem.value) {
    return data.emptyMessage ?? 'Choose a file'
  }
  return primaryItem.value.name
})

const panelHint = computed(() => {
  const data = payload.value
  if (!data) return null
  if (data.state === 'empty' || !primaryItem.value) {
    return 'Browse to choose a file.'
  }
  if (data.state === 'uploading') {
    const progress = primaryItem.value.progress
    if (progress != null) return `${Math.round(progress)}% · uploading`
    return 'Uploading…'
  }
  if (data.state === 'ready') {
    const size = primaryItem.value.sizeLabel
    return size ? `${size} · ready` : 'ready'
  }
  if (data.state === 'failed') {
    return primaryItem.value.error ?? 'Upload failed. Try again.'
  }
  return null
})

/** The item an intent refers to, when the payload has one. */
function itemRef(): { itemId?: string } {
  return primaryItem.value ? { itemId: primaryItem.value.id } : {}
}

function onBrowse() {
  emit('browse')
  emit('interaction', { intent: 'browse' })
}

function onCancel() {
  emit('cancel')
  emit('interaction', { intent: 'cancel', payload: itemRef() })
}

function onRemove(itemId: string) {
  emit('remove', itemId)
  emit('interaction', { intent: 'remove', payload: { itemId } })
}

function onRetry() {
  emit('retry')
  emit('interaction', { intent: 'retry', payload: itemRef() })
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-attachment"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="attachment"
    :data-attachment-state="payload?.state"
  >
    <template v-if="payload">
      <h3 v-if="payload.title" class="convui-gblock-attachment__title">{{ payload.title }}</h3>
      <p v-if="payload.description || payload.acceptHint" class="convui-gblock-attachment__desc">
        {{ payload.description ?? payload.acceptHint }}
      </p>

      <div
        class="convui-gblock-attachment__panel"
        role="group"
        :aria-label="payload.title ?? 'Attachments'"
      >
        <div class="convui-gblock-attachment__file-row">
          <span class="convui-gblock-attachment__file-icon" aria-hidden="true">
            <Icon :name="panelIcon" size="md" />
          </span>
          <p class="convui-gblock-attachment__file-name">{{ panelTitle }}</p>
        </div>

        <div
          v-if="payload.state === 'uploading' && primaryItem?.progress != null"
          class="convui-gblock-attachment__progress"
          role="progressbar"
          :aria-valuenow="primaryItem.progress"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`Uploading ${primaryItem.name}`"
        >
          <span
            class="convui-gblock-attachment__progress-bar"
            :style="{ width: `${primaryItem.progress}%` }"
          />
        </div>

        <ul
          v-if="otherItems.length"
          class="convui-gblock-attachment__more"
          :aria-label="`${otherItems.length} more file${otherItems.length === 1 ? '' : 's'}`"
          data-attachment-more
        >
          <li v-for="item in otherItems" :key="item.id">{{ item.name }}</li>
        </ul>

        <p
          v-if="panelHint"
          class="convui-gblock-attachment__hint"
          :class="{
            'convui-gblock-attachment__hint--danger': payload.state === 'failed',
          }"
          :role="payload.state === 'failed' ? 'alert' : undefined"
        >
          {{ panelHint }}
        </p>
      </div>

      <div class="convui-gblock-attachment__actions">
        <Button v-if="payload.state === 'empty'" variant="primary" size="md" @click="onBrowse">
          {{ payload.browseLabel ?? 'Browse files' }}
        </Button>
        <Button
          v-else-if="payload.state === 'uploading'"
          variant="secondary"
          size="md"
          @click="onCancel"
        >
          Cancel
        </Button>
        <Button
          v-else-if="payload.state === 'ready' && primaryItem"
          variant="secondary"
          size="md"
          icon-start="close"
          @click="onRemove(primaryItem.id)"
        >
          Remove
        </Button>
        <Button
          v-else-if="payload.state === 'failed'"
          variant="secondary"
          size="md"
          icon-start="retry"
          @click="onRetry"
        >
          Retry upload
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display attachments.</p>
  </div>
</template>
