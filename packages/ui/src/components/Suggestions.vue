<script setup lang="ts">
import type { VNodeChild } from 'vue'

import type { SuggestionItem } from '../conversationTypes'
import Icon from './Icon.vue'

export type { SuggestionItem }

const props = withDefaults(
  defineProps<{
    items: readonly SuggestionItem[]
    variant?: 'list' | 'chips' | 'cards'
    heading?: string
    disabled?: boolean
  }>(),
  {
    variant: 'list',
    heading: undefined,
    disabled: false,
  },
)

const emit = defineEmits<{
  select: [item: SuggestionItem]
}>()

defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
  item?: (props: { item: SuggestionItem }) => VNodeChild
  heading?: (props: Record<string, never>) => VNodeChild
}>()

function onSelect(item: SuggestionItem) {
  if (props.disabled || item.disabled) return
  emit('select', item)
}
</script>

<template>
  <div
    class="convui-suggestions"
    :class="`convui-suggestions--${variant}`"
    :data-variant="variant"
    :data-disabled="disabled ? 'true' : undefined"
  >
    <div v-if="heading || $slots.heading" class="convui-suggestions__heading">
      <slot name="heading">{{ heading }}</slot>
    </div>

    <div class="convui-suggestions__items">
      <slot>
        <button
          v-for="item in items"
          :key="item.id"
          class="convui-suggestions__item"
          type="button"
          :disabled="disabled || item.disabled"
          @click="onSelect(item)"
        >
          <slot name="item" :item="item">
            <Icon
              v-if="item.icon && variant !== 'chips'"
              class="convui-suggestions__icon"
              :name="item.icon"
              size="sm"
            />
            <span class="convui-suggestions__copy">
              <span class="convui-suggestions__label">{{ item.label }}</span>
              <span
                v-if="item.description && variant === 'cards'"
                class="convui-suggestions__description"
              >
                {{ item.description }}
              </span>
            </span>
            <Icon
              v-if="variant === 'list' || variant === 'chips'"
              class="convui-suggestions__chevron"
              name="chevron-right"
              size="sm"
            />
          </slot>
        </button>
      </slot>
    </div>
  </div>
</template>
