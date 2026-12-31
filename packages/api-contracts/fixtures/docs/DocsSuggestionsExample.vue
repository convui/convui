<script setup lang="ts">
import { Suggestions, type SuggestionItem } from '@convui/ui'

const items: SuggestionItem[] = [
  { id: 'sprint', label: 'Summarize the sprint', description: 'One paragraph' },
  { id: 'risks', label: 'List open risks', icon: 'alert' },
]

function onSelect(item: SuggestionItem): void {
  console.log('host may send', item.label)
}
</script>

<template>
  <Suggestions heading="Suggested next steps" variant="list" :items="items" @select="onSelect" />
</template>
