<script setup lang="ts">
import type { ListBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: ListBlock
}>()

const tag = computed(() => (props.block.data.ordered ? 'ol' : 'ul'))
</script>

<template>
  <component
    :is="tag"
    class="convui-block convui-block-list"
    :data-block-id="block.id"
    data-block-type="list"
  >
    <li v-for="(item, index) in block.data.items" :key="index">
      {{ item }}
    </li>
  </component>
</template>
