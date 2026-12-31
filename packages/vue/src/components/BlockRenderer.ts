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
import {
  defineComponent,
  h,
  inject,
  useId,
  warn,
  type Component,
  type PropType,
  type SlotsType,
  type VNode,
  type VNodeChild,
} from 'vue'

import { blockComponentsKey } from '../context'
import {
  createBlockInteraction,
  type BlockInteraction,
  type RejectedBlockInteraction,
} from '../interaction'
import {
  getDefaultBlockComponentRegistry,
  isAsyncComponent,
  type BlockComponentEntry,
} from '../registry/block-components'
import { useConversationContext } from '../composables/useConversationContext'
import type { BlockComponentRegistry } from '../registry/block-components'

/** Slots exposed by {@link BlockRenderer}. */
export type BlockRendererSlots = {
  /** Replaces the built-in rendering when no component is registered for the block. */
  default?: (props: { block: Block }) => VNodeChild
}

/**
 * Resolve a Vue component for a block without letting custom names collide with
 * native type renderers. Custom blocks only use `data.name` or the generic
 * `'custom'` fallback — never a native type key.
 */
function resolveBlockComponent(
  block: Block,
  components: BlockComponentRegistry,
): BlockComponentEntry | undefined {
  if (block.type === 'custom') {
    const name = (block as CustomBlock).data.name
    if (isReservedBlockTypeName(name)) {
      return components.getEntry('custom')
    }
    return components.getEntry(name) ?? components.getEntry('custom')
  }
  return components.getEntry(block.type)
}

type DeclarationOption = 'emits' | 'props'

/**
 * Runtime `emits` / `props` declarations of a component, including those
 * inherited through `extends` and `mixins`. `undefined` when nothing declares
 * the option (the component then receives everything as attrs / listeners).
 */
function declaredNames(
  component: unknown,
  option: DeclarationOption,
  seen = new Set<unknown>(),
): Set<string> | undefined {
  if ((typeof component !== 'object' && typeof component !== 'function') || component === null) {
    return undefined
  }
  if (seen.has(component)) return undefined
  seen.add(component)

  let names: Set<string> | undefined
  const add = (list: Iterable<string>) => {
    names ??= new Set()
    for (const name of list) names.add(name)
  }
  const own: unknown = Reflect.get(component, option)
  if (Array.isArray(own)) add(own.filter((n): n is string => typeof n === 'string'))
  else if (typeof own === 'object' && own !== null) add(Object.keys(own))

  const parents = [Reflect.get(component, 'extends'), ...arrayOf(Reflect.get(component, 'mixins'))]
  for (const parent of parents) {
    const inherited = declaredNames(parent, option, seen)
    if (inherited) add(inherited)
  }
  return names
}

function arrayOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/** True when the component declares `name` (own, `extends` or `mixins`). */
function declares(component: Component, option: DeclarationOption, name: string): boolean {
  return declaredNames(component, option)?.has(name) ?? false
}

/**
 * True when passing `name` reaches the component as a prop / emit listener:
 * it declares it, or declares nothing of that kind (attrs-based and functional
 * components), or it is an async wrapper, which forwards everything to the
 * loaded component.
 */
function accepts(component: Component, option: DeclarationOption, name: string): boolean {
  if (isAsyncComponent(component)) return true
  const names = declaredNames(component, option)
  return names === undefined || names.has(name)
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
      // Not `alert`: every fallback of a reloaded transcript would be announced.
      role: 'status',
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
        block.data.columns.map((col, i) => h('th', { key: i, scope: 'col' }, col)),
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
  const { value, indeterminate } = block.data
  const label = block.data.label || undefined
  return h(
    'div',
    {
      'data-block-type': 'progress',
      'data-block-id': block.id,
      role: 'progressbar',
      // Text content does not name a progressbar: the label must be explicit.
      'aria-label': label ?? 'Progress',
      'aria-valuenow': indeterminate ? undefined : value,
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuetext': indeterminate ? 'In progress' : `${value}%`,
      'data-indeterminate': indeterminate ? 'true' : undefined,
    },
    label ?? (indeterminate ? 'In progress' : `${value}%`),
  )
}

function renderChecklist(block: ChecklistBlock): VNode {
  return h(
    'ul',
    { 'data-block-type': 'checklist', 'data-block-id': block.id },
    block.data.items.map((item) => {
      const checked = item.checked === true
      // A read-only native checkbox states the item's state to assistive tech.
      return h('li', { key: item.id, 'data-checked': checked ? 'true' : 'false' }, [
        h('label', {}, [
          h('input', { type: 'checkbox', checked, disabled: true, 'data-checklist-state': true }),
          ' ',
          item.label,
        ]),
      ])
    }),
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
          // UI hint only: the host ActionRegistry enforces confirmation.
          'data-requires-confirmation': item.requiresConfirmation ? 'true' : undefined,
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
  titleId: string,
): VNode {
  return h(
    'div',
    {
      'data-block-type': 'confirmation',
      'data-block-id': block.id,
      role: 'group',
      'aria-labelledby': titleId,
    },
    [
      h('div', { id: titleId, 'data-confirmation-title': true }, block.data.title),
      block.data.message
        ? h('div', { 'data-confirmation-message': true }, block.data.message)
        : null,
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
    ],
  )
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
  titleId: string,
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
      return renderConfirmation(block, emitConfirm, emitCancel, titleId)
    case 'custom':
      return renderCustomFallback(block)
    default: {
      const _exhaustive: never = block
      const unknown = _exhaustive as Block
      return h(
        'div',
        { 'data-block-type': 'unknown', 'data-block-id': unknown.id },
        String(unknown.type),
      )
    }
  }
}

const warnedComponents = new WeakSet<object>()

function warnOnce(component: Component, message: string): void {
  if (warnedComponents.has(component)) return
  warnedComponents.add(component)
  warn(message)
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
    /** A custom block emitted a malformed interaction; it was dropped. */
    interactionRejected: (_rejected: RejectedBlockInteraction) => true,
  },
  slots: Object as SlotsType<BlockRendererSlots>,
  setup(props, { emit, slots }) {
    const conversation = useConversationContext({ optional: true })
    const injectedComponents = inject(blockComponentsKey, undefined)
    const titleId = `convui-confirmation-${useId()}`

    // Nearest provided registry first (a ConversationProvider provides its own).
    const resolveComponents = () =>
      injectedComponents ?? conversation?.blockComponents ?? getDefaultBlockComponentRegistry()

    return () => {
      const block = props.block
      const entry = resolveBlockComponent(block, resolveComponents())

      if (entry) {
        const Custom = entry.component
        const blockProp = accepts(Custom, 'props', 'block') ? { block } : {}
        if (!blockProp.block) {
          warnOnce(
            Custom,
            'BlockRenderer: a registered block component does not declare a `block` prop',
          )
        }
        const hostState =
          block.type === 'custom' &&
          props.hostState !== undefined &&
          (isAsyncComponent(Custom) || declares(Custom, 'props', 'hostState'))
            ? { hostState: props.hostState }
            : {}

        // Interactive components own their event vocabulary: a local `cancel`
        // (upload) or `confirm` (time slot) must not reach the host as the answer
        // to a ConfirmationBlock, so only the interaction is forwarded. The
        // registration flag wins; otherwise the declared emits decide (an async
        // wrapper declares none, so it must be registered with `interactive`).
        const interactive =
          block.type === 'custom' &&
          (entry.interactive ??
            (!isAsyncComponent(Custom) && declares(Custom, 'emits', 'interaction')))

        if (interactive) {
          return h(Custom, {
            ...blockProp,
            ...hostState,
            onInteraction: (draft: unknown) => {
              const interaction = createBlockInteraction(block, draft)
              if (interaction) {
                emit('interaction', interaction)
                return
              }
              warn(`BlockRenderer: dropped a malformed interaction from "${block.data.name}"`)
              emit('interactionRejected', { blockId: block.id, name: block.data.name })
            },
          })
        }

        // Legacy vocabulary. Listeners the component does not declare are left
        // out, so they never fall through to DOM events of its root element.
        return h(Custom, {
          ...blockProp,
          ...hostState,
          ...(accepts(Custom, 'emits', 'action')
            ? { onAction: (item: ActionItem) => emit('action', item) }
            : {}),
          ...(accepts(Custom, 'emits', 'confirm') ? { onConfirm: () => emit('confirm') } : {}),
          ...(accepts(Custom, 'emits', 'cancel') ? { onCancel: () => emit('cancel') } : {}),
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
        titleId,
      )
    }
  },
})
