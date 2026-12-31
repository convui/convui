<script setup lang="ts">
import type { StatsBlock } from '@convui/protocol'

defineProps<{
  block: StatsBlock
}>()
</script>

<template>
  <dl class="convui-block convui-block-stats" :data-block-id="block.id" data-block-type="stats">
    <div v-for="(item, index) in block.data.items" :key="index" class="convui-block-stats__item">
      <dt class="convui-block-stats__label">{{ item.label }}</dt>
      <dd class="convui-block-stats__value">{{ item.value }}</dd>
      <!-- A second description of the term: only dt / dd are valid inside a dl group. -->
      <dd v-if="item.hint" class="convui-block-stats__hint">{{ item.hint }}</dd>
    </div>
  </dl>
</template>
