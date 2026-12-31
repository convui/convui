<script setup lang="ts">
import type { ActionItem, Block, Message } from '@convui/protocol'
import {
  BlockRenderer,
  getBlockHostState,
  type BlockInteraction,
  type MessageInteraction,
} from '@convui/vue'
import { computed, provide } from 'vue'

import { blockStatesKey } from '../blockStates'
import type { GenerativeHostState } from '../generative/hostState'
import Icon, { type IconName } from './Icon.vue'

const props = withDefaults(
  defineProps<{
    message: Message
    showRole?: boolean
    /** Host-owned state by block id, for generative blocks that accept `hostState`. */
    blockStates?: Readonly<Record<string, GenerativeHostState>>
    /** Visible role labels in the header, for localization. */
    roleLabels?: Readonly<Partial<Record<Message['role'], string>>>
  }>(),
  {
    showRole: true,
    blockStates: undefined,
    roleLabels: undefined,
  },
)

// Protocol blocks (ConfirmationBlock, ActionsBlock) read their host state from here.
provide(blockStatesKey, () => props.blockStates)

const emit = defineEmits<{
  action: [item: ActionItem, block: Block]
  confirm: [block: Block]
  cancel: [block: Block]
  /** UI intent from a custom block. Never an action request or consent by itself. */
  interaction: [interaction: MessageInteraction, block: Block]
}>()

function onInteraction(interaction: BlockInteraction, block: Block) {
  emit('interaction', { ...interaction, messageId: props.message.id }, block)
}

const rootClass = computed(() => ['convui-message', `convui-message--${props.message.role}`])

const roleIcon = computed<IconName>(() => {
  switch (props.message.role) {
    case 'user':
      return 'user'
    case 'assistant':
      return 'conversation'
    case 'system':
      return 'system'
    default:
      return 'conversation'
  }
})

const roleLabel = computed(() => {
  const custom = props.roleLabels?.[props.message.role]
  if (custom) return custom
  switch (props.message.role) {
    case 'user':
      return 'You'
    case 'assistant':
      return 'Assistant'
    case 'system':
      return 'System'
    default:
      return props.message.role
  }
})
</script>

<template>
  <article
    :class="rootClass"
    :data-message-id="message.id"
    :data-message-role="message.role"
    data-convui-message
  >
    <slot name="header" :message="message" :role="message.role">
      <div v-if="showRole" class="convui-message__header" data-message-header>
        <Icon v-if="message.role !== 'user'" :name="roleIcon" size="sm" />
        <span>{{ roleLabel }}</span>
      </div>
    </slot>

    <slot :message="message">
      <div class="convui-message__bubble">
        <div class="convui-message__blocks" data-message-blocks>
          <template v-for="block in message.blocks" :key="block.id">
            <slot name="block" :block="block" :message="message">
              <BlockRenderer
                :block="block"
                :host-state="getBlockHostState(blockStates, block.id)"
                @action="(item) => emit('action', item, block)"
                @confirm="emit('confirm', block)"
                @cancel="emit('cancel', block)"
                @interaction="(interaction) => onInteraction(interaction, block)"
              />
            </slot>
          </template>
        </div>
      </div>
    </slot>
  </article>
</template>
