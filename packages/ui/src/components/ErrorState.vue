<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    title?: string
    message?: string
    error?: Error | string | null
  }>(),
  {
    title: 'Something went wrong',
    message: '',
    error: null,
  },
)

const detail = computed(() => {
  if (props.message) return props.message
  if (!props.error) return ''
  return typeof props.error === 'string' ? props.error : props.error.message
})
</script>

<template>
  <div class="convui-error" role="alert" data-convui-error>
    <slot>
      <p class="convui-error__title">{{ title }}</p>
      <p v-if="detail" class="convui-error__message">{{ detail }}</p>
    </slot>

    <div v-if="$slots.retry || $slots.actions" class="convui-error__actions">
      <slot name="retry">
        <slot name="actions" />
      </slot>
    </div>
  </div>
</template>
