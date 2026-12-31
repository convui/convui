<script setup lang="ts">
import { computed, useAttrs } from 'vue'

import { themeClassNames, type ThemeName } from '../theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    theme?: ThemeName
    /**
     * Host composition pattern from Conversation V2 studies.
     * Visual shell only — does not embed providers or transports.
     */
    composition?: 'embedded' | 'floating' | 'fullscreen' | 'split' | 'inline'
  }>(),
  {
    theme: 'default',
    composition: 'embedded',
  },
)

const attrs = useAttrs()

const rootClass = computed(() => ['convui-conversation', themeClassNames(props.theme), attrs.class])

const rootAttrs = computed(() => {
  const { class: _class, ...rest } = attrs as Record<string, unknown>
  return rest
})
</script>

<template>
  <div
    v-bind="rootAttrs"
    :class="rootClass"
    data-convui-conversation
    :data-composition="composition"
  >
    <header v-if="$slots.header" class="convui-conversation__header">
      <slot name="header" />
    </header>

    <div class="convui-conversation__body">
      <div class="convui-conversation__messages">
        <slot name="messages">
          <slot />
        </slot>
      </div>

      <div v-if="$slots.composer" class="convui-conversation__composer">
        <slot name="composer" />
      </div>
    </div>

    <footer v-if="$slots.footer" class="convui-conversation__footer">
      <slot name="footer" />
    </footer>
  </div>
</template>
