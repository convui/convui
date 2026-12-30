<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <span class="convui-tooltip" role="tooltip">
    {{ text }}
  </span>
</template>
