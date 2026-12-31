<script setup lang="ts">
import type { Block, Message as ConversationMessage } from '@convui/protocol'
import type { MessageInteraction } from '@convui/vue'
import { ref } from 'vue'
import { Message, parseGenerativeInteraction, type GenerativeHostState } from '@convui/ui'

defineProps<{ message: ConversationMessage }>()

const blockStates = ref<Record<string, GenerativeHostState>>({})

function onInteraction(value: MessageInteraction, block: Block): void {
  const result = parseGenerativeInteraction(value, block)
  if (!result.ok) return
  const { interaction } = result
  if (interaction.name === 'form' && interaction.intent === 'submit') {
    // interaction.payload.values: Record<string, string>
    blockStates.value = { ...blockStates.value, [interaction.blockId]: { status: 'submitting' } }
  }
}
</script>

<template>
  <Message :message="message" :block-states="blockStates" @interaction="onInteraction" />
</template>
