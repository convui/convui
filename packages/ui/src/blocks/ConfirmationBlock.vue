<script setup lang="ts">
import type { ConfirmationBlock } from '@convui/protocol'

defineProps<{
  block: ConfirmationBlock
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()
</script>

<template>
  <div
    class="convui-block convui-block-confirmation"
    :data-block-id="block.id"
    data-block-type="confirmation"
    role="group"
    :aria-label="block.data.title"
  >
    <h3 class="convui-block-confirmation__title" data-confirmation-title>
      {{ block.data.title }}
    </h3>
    <p
      v-if="block.data.message"
      class="convui-block-confirmation__message"
      data-confirmation-message
    >
      {{ block.data.message }}
    </p>
    <div class="convui-block-confirmation__actions">
      <button
        type="button"
        class="convui-btn convui-btn--primary"
        data-confirmation-confirm
        :aria-label="block.data.confirmLabel ?? 'Confirm'"
        @click="emit('confirm')"
      >
        {{ block.data.confirmLabel ?? 'Confirm' }}
      </button>
      <button
        type="button"
        class="convui-btn convui-btn--secondary"
        data-confirmation-cancel
        :aria-label="block.data.cancelLabel ?? 'Cancel'"
        @click="emit('cancel')"
      >
        {{ block.data.cancelLabel ?? 'Cancel' }}
      </button>
    </div>
  </div>
</template>
