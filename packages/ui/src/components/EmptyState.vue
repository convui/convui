<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
  }>(),
  {
    title: 'No messages yet',
    description: 'Start the conversation by sending a message.',
  },
)
</script>

<template>
  <div class="convui-empty" role="status" data-convui-empty>
    <slot>
      <h2 class="convui-empty__title">{{ title }}</h2>
      <p v-if="description" class="convui-empty__description">
        {{ description }}
      </p>
    </slot>
    <div v-if="$slots.action">
      <slot name="action" />
    </div>
  </div>
</template>
