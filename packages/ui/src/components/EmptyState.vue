<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
    /** Heading level of the title, to fit the host page outline (2–6). Default 2. */
    headingLevel?: 2 | 3 | 4 | 5 | 6
  }>(),
  {
    title: 'No messages yet',
    description: 'Start the conversation by sending a message.',
    headingLevel: 2,
  },
)
</script>

<template>
  <!-- Static content (no live region): it is not news when the list renders empty. -->
  <div class="convui-empty" data-convui-empty>
    <slot>
      <component :is="`h${headingLevel}`" class="convui-empty__title">{{ title }}</component>
      <p v-if="description" class="convui-empty__description">
        {{ description }}
      </p>
    </slot>
    <div v-if="$slots.action">
      <slot name="action" />
    </div>
  </div>
</template>
