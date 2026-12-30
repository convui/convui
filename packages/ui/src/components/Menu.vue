<script setup lang="ts">
defineProps<{
  items: readonly { label: string; value: string; disabled?: boolean }[]
}>()

const emit = defineEmits<{
  select: [value: string]
}>()
</script>

<template>
  <div class="convui-menu" role="menu">
    <button
      v-for="item in items"
      :key="item.value"
      class="convui-menu__item"
      type="button"
      role="menuitem"
      :disabled="item.disabled"
      @click="emit('select', item.value)"
    >
      {{ item.label }}
    </button>
  </div>
</template>
