<script setup lang="ts">
import type { ChecklistBlock } from '@convui/protocol'

import Icon from '../components/Icon.vue'

defineProps<{
  block: ChecklistBlock
}>()

/**
 * Display-only: protocol checklist has no interaction contract.
 * Selection is interactive/controlled, so markers stay non-input visuals.
 */
</script>

<template>
  <ul
    class="convui-block convui-block-checklist"
    :data-block-id="block.id"
    data-block-type="checklist"
  >
    <li
      v-for="item in block.data.items"
      :key="item.id"
      class="convui-block-checklist__item"
      :data-checked="item.checked === true ? 'true' : 'false'"
    >
      <span class="convui-block-checklist__marker" aria-hidden="true">
        <Icon
          v-if="item.checked === true"
          class="convui-block-checklist__check"
          name="check"
          size="sm"
        />
      </span>
      <span class="convui-block-checklist__label">{{ item.label }}</span>
      <span class="visually-hidden">
        {{ item.checked === true ? 'Completed' : 'Not completed' }}
      </span>
    </li>
  </ul>
</template>

<style scoped>
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
