<script setup lang="ts">
import type { MarkdownBlock } from '@convui/protocol'
import { computed, h, type VNode } from 'vue'

import { parseSafeMarkdown, type MdInline } from '../utils/safeMarkdown'

const props = defineProps<{
  block: MarkdownBlock
}>()

function renderInline(nodes: MdInline[]): (VNode | string)[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return node.value
      case 'code':
        return h('code', { key: index }, node.value)
      case 'bold':
        return h('strong', { key: index }, renderInline(node.children))
      case 'italic':
        return h('em', { key: index }, renderInline(node.children))
      default:
        return ''
    }
  })
}

const ast = computed(() => parseSafeMarkdown(props.block.data.content))

const vnode = computed(() =>
  h(
    'div',
    {
      class: 'convui-block convui-block-markdown',
      'data-block-id': props.block.id,
      'data-block-type': 'markdown',
    },
    ast.value.map((block, index) => {
      switch (block.type) {
        case 'paragraph':
          return h('p', { key: index }, renderInline(block.children))
        case 'heading': {
          // Demoted by two levels: a message sits below the page title (h1) and the
          // conversation heading (h2), so `#` renders as h3. The class keeps the source
          // level for styling.
          const tag = `h${block.level + 2}` as 'h3' | 'h4' | 'h5'
          return h(
            tag,
            {
              key: index,
              class: `convui-block-markdown__heading convui-block-markdown__heading--h${block.level}`,
            },
            renderInline(block.children),
          )
        }
        case 'code':
          return h('pre', { key: index }, h('code', {}, block.value))
        case 'ul':
          return h(
            'ul',
            { key: index },
            block.items.map((item, i) => h('li', { key: i }, renderInline(item))),
          )
        case 'ol':
          return h(
            'ol',
            { key: index },
            block.items.map((item, i) => h('li', { key: i }, renderInline(item))),
          )
        default:
          return null
      }
    }),
  ),
)
</script>

<template>
  <component :is="vnode" />
</template>
