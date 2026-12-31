import type {
  ActionItem,
  ActionsBlock,
  Block,
  ChecklistBlock,
  ConfirmationBlock,
  CustomBlock,
  FallbackBlock,
  ListBlock,
  MarkdownBlock,
  ProgressBlock,
  StatsBlock,
  TableBlock,
  TextBlock,
} from '@convui/protocol'
import { isReservedBlockTypeName } from '@convui/protocol'
import { defineComponent, h, inject, warn, type Component, type PropType, type VNode } from 'vue'

import { blockComponentsKey } from '../context'
import { createBlockInteraction, type BlockInteraction } from '../interaction'
import { getDefaultBlockComponentRegistry } from '../registry/block-components'
import { useConversationContext } from '../composables/useConversationContext'
import type { BlockComponentRegistry } from '../registry/block-components'

/**
 * Resolve a Vue component for a block without letting custom names collide with
 * native type renderers. Custom blocks only use `data.name` or the generic
 * `'custom'` fallback — never a native type key.
 */
function resolveBlockComponent(
  block: Block,
  components: BlockComponentRegistry,
): ReturnType<BlockComponentRegistry['get']> {
  if (block.type === 'custom') {
    const name = (block as CustomBlock).data.name
    if (isReservedBlockTypeName(name)) {
      return components.get('custom')
    }
    return components.get(name) ?? components.get('custom')
  }
  return components.get(block.type)
}

/** True when a component declares `name` in its runtime `emits` / `props` option. */
function declares(component: Component, option: 'emits' | 'props', name: string): boolean {
  const declared: unknown = Reflect.get(component, option)
  if (Array.isArray(declared)) return declared.includes(name)
  return typeof declared === 'object' && declared !== null && Object.hasOwn(declared, name)
}

function renderText(block: TextBlock): VNode {
  return h('div', { 'data-block-type': 'text', 'data-block-id': block.id }, block.data.content)
}

function renderMarkdown(block: MarkdownBlock): VNode {
  // Plain text only — never interpret as HTML.
  return h('pre', { 'data-block-type': 'markdown', 'data-block-id': block.id }, block.data.content)
}

function renderFallback(block: FallbackBlock): VNode {
  return h(
    'div',
    {
      'data-block-type': 'fallback',
      'data-block-id': block.id,
      role: 'alert',
    },
    [
      h('span', { 'data-fallback-reason': true }, block.data.reason),
      block.data.message ? h('span', { 'data-fallback-message': true }, block.data.message) : null,
    ],
  )
}

function renderList(block: ListBlock): VNode {
  const tag = block.data.ordered ? 'ol' : 'ul'
  return h(
    tag,
    { 'data-block-type': 'list', 'data-block-id': block.id },
    block.data.items.map((item, index) => h('li', { key: index }, item)),
  )
}

function renderStats(block: StatsBlock): VNode {
  return h(
    'dl',
    { 'data-block-type': 'stats', 'data-block-id': block.id },
    block.data.items.flatMap((item, index) => [
      h('dt', { key: `l-${index}` }, item.label),
      h('dd', { key: `v-${index}` }, item.value),
    ]),
  )
}

function renderTable(block: TableBlock): VNode {
  return h('table', { 'data-block-type': 'table', 'data-block-id': block.id }, [
    h(
      'thead',
      {},
      h(
        'tr',
        {},
        block.data.columns.map((col, i) => h('th', { key: i }, col)),
      ),
    ),
    h(
      'tbody',
      {},
      block.data.rows.map((row, ri) =>
        h(
          'tr',
          { key: ri },
          row.map((cell, ci) => h('td', { key: ci }, cell === null ? '' : String(cell))),
        ),
      ),
    ),
  ])
}

function renderProgress(block: ProgressBlock): VNode {
  return h(
    'div',
    {
      'data-block-type': 'progress',
      'data-block-id': block.id,
      role: 'progressbar',
      'aria-valuenow': block.data.indeterminate ? undefined : block.data.value,
      'aria-valuemin': 0,
      'aria-valuemax': 100,
    },
    block.data.label ?? String(block.data.value),
  )
}

function renderChecklist(block: ChecklistBlock): VNode {
  return h(
    'ul',
    { 'data-block-type': 'checklist', 'data-block-id': block.id },
    block.data.items.map((item) =>
      h(
        'li',
        { key: item.id, 'data-checked': item.checked === true ? 'true' : 'false' },
        item.label,
      ),
    ),
  )
}

function renderActions(block: ActionsBlock, emitAction: (item: ActionItem) => void): VNode {
  return h(
    'div',
    { 'data-block-type': 'actions', 'data-block-id': block.id },
    block.data.items.map((item) =>
      h(
        'button',
        {
          key: item.id,
          type: 'button',
          'data-action-id': item.id,
          'data-variant': item.variant,
          onClick: () => emitAction(item),
        },
        item.label,
      ),
    ),
  )
}

function renderConfirmation(
  block: ConfirmationBlock,
  emitConfirm: () => void,
  emitCancel: () => void,
): VNode {
  return h('div', { 'data-block-type': 'confirmation', 'data-block-id': block.id }, [
    h('div', { 'data-confirmation-title': true }, block.data.title),
    block.data.message ? h('div', { 'data-confirmation-message': true }, block.data.message) : null,
    h(
      'button',
      {
        type: 'button',
        'data-confirmation-confirm': true,
        onClick: emitConfirm,
      },
      block.data.confirmLabel ?? 'Confirm',
    ),
    h(
      'button',
      {
        type: 'button',
        'data-confirmation-cancel': true,
        onClick: emitCancel,
      },
      block.data.cancelLabel ?? 'Cancel',
    ),
  ])
}

function renderCustomFallback(block: CustomBlock): VNode {
  return h(
    'div',
    {
      'data-block-type': 'custom',
      'data-block-id': block.id,
      'data-custom-name': block.data.name,
    },
    `custom:${block.data.name}`,
  )
}

function renderBuiltIn(
  block: Block,
  emitAction: (item: ActionItem) => void,
  emitConfirm: () => void,
  emitCancel: () => void,
): VNode {
  switch (block.type) {
    case 'text':
      return renderText(block)
    case 'markdown':
      return renderMarkdown(block)
    case 'fallback':
      return renderFallback(block)
    case 'list':
      return renderList(block)
    case 'stats':
      return renderStats(block)
    case 'table':
      return renderTable(block)
    case 'progress':
      return renderProgress(block)
    case 'checklist':
      return renderChecklist(block)
    case 'actions':
      return renderActions(block, emitAction)
    case 'confirmation':
      return renderConfirmation(block, emitConfirm, emitCancel)
    case 'custom':
      return renderCustomFallback(block)
    default: {
      const _exhaustive: never = block
      return h('div', { 'data-block-type': 'unknown' }, String((_exhaustive as Block).type))
    }
  }
}

export const BlockRenderer = defineComponent({
  name: 'BlockRenderer',
  props: {
    block: {
      type: Object as PropType<Block>,
      required: true,
    },
    /**
     * Host-owned state for this block, handed to custom components that declare
     * a `hostState` prop. Never derived from the block payload.
     */
    hostState: {
      type: Object as PropType<object>,
      default: undefined,
    },
  },
  emits: {
    action: (_item: ActionItem) => true,
    confirm: () => true,
    cancel: () => true,
    /** Validated UI intent from a custom block, with the block identity attached. */
    interaction: (_interaction: BlockInteraction) => true,
  },
  setup(props, { emit, slots }) {
    const conversation = useConversationContext({ optional: true })
    const injectedComponents = inject(blockComponentsKey, undefined)

    const resolveComponents = () =>
      conversation?.blockComponents ?? injectedComponents ?? getDefaultBlockComponentRegistry()

    return () => {
      const block = props.block
      const components = resolveComponents()
      const Custom = resolveBlockComponent(block, components)

      // Components that declare `interaction` own their event vocabulary: a local
      // `cancel` (upload) or `confirm` (time slot) must not reach the host as the
      // answer to a ConfirmationBlock, so only the interaction is forwarded.
      if (Custom && block.type === 'custom' && declares(Custom, 'emits', 'interaction')) {
        return h(Custom, {
          block,
          ...(props.hostState !== undefined && declares(Custom, 'props', 'hostState')
            ? { hostState: props.hostState }
            : {}),
          onInteraction: (draft: unknown) => {
            const interaction = createBlockInteraction(block, draft)
            if (interaction) emit('interaction', interaction)
            else warn(`BlockRenderer: dropped a malformed interaction from "${block.data.name}"`)
          },
        })
      }

      if (Custom) {
        return h(Custom, {
          block,
          onAction: (item: ActionItem) => emit('action', item),
          onConfirm: () => emit('confirm'),
          onCancel: () => emit('cancel'),
        })
      }

      if (slots.default) {
        return slots.default({ block })
      }

      return renderBuiltIn(
        block,
        (item) => emit('action', item),
        () => emit('confirm'),
        () => emit('cancel'),
      )
    }
  },
})
