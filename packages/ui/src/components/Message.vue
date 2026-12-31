<script setup lang="ts">
import type { ActionItem, Block, Message } from '@convui/protocol'
import { BlockRenderer } from '@convui/vue'
import { computed } from 'vue'
import Icon, { type IconName } from './Icon.vue'

const props = withDefaults(
  defineProps<{
    message: Message
    showRole?: boolean
  }>(),
  {
    showRole: true,
  },
)

const emit = defineEmits<{
  action: [item: ActionItem, block: Block]
  confirm: [block: Block]
  cancel: [block: Block]
}>()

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
                @action="(item) => emit('action', item, block)"
                @confirm="emit('confirm', block)"
                @cancel="emit('cancel', block)"
              />
            </slot>
          </template>
        </div>
      </div>
    </slot>
  </article>
</template>
