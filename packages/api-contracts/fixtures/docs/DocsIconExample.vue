<script setup lang="ts">
import { Icon } from '@convui/ui'
</script>

<template>
  <!-- Decorative: next to visible text -->
  <span class="status"><Icon name="check" size="sm" /> Saved</span>
  <!-- Meaningful on its own: give it a label -->
  <Icon name="alert" label="Warning" />
</template>
