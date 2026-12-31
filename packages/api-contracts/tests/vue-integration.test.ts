// @vitest-environment jsdom
/**
 * Consumer contracts of @convui/vue, loaded from the compiled dist entrypoint.
 */
import { BlockRegistry, ConversationEngine, MockTransport, defineBlock } from '@convui/core'
import { PROTOCOL_VERSION, textBlockDataSchema, type Message } from '@convui/protocol'
import * as vuePackage from '@convui/vue'
import {
  BlockRenderer,
  ConversationProvider,
  MessageRenderer,
  createBlockComponentRegistry,
  getDefaultBlockComponentRegistry,
  registerBlock,
  useConversation,
  type UseConversationReturn,
} from '@convui/vue'
import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineAsyncComponent, defineComponent, h, isReadonly } from 'vue'
import { describe, expect, test } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..', '..')

const RUNTIME_EXPORTS = [
  'BlockComponentRegistry',
  'BlockRenderer',
  'ConversationProvider',
  'MessageRenderer',
  'VUE_PACKAGE',
  'actionRegistryKey',
  'blockComponentsKey',
  'blockRegistryKey',
  'conversationContextKey',
  'createBlockComponentRegistry',
  'createBlockInteraction',
  'getBlockHostState',
  'getDefaultBlockComponentRegistry',
  'registerBlock',
  'useActionRegistry',
  'useBlockRegistry',
  'useConversation',
  'useConversationContext',
  'useMessage',
]

/** Type names imported by `fixtures/vue-surface.ts` (compiled by vue-tsc). */
function typeExports(): string[] {
  const source = readFileSync(join(here, '../fixtures/vue-surface.ts'), 'utf8')
  const list = /import type \{([\s\S]*?)\} from '@convui\/vue'/.exec(source)?.[1] ?? ''
  return list
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
}

/** The `@convui/vue` section of the public API page. */
function publicApiSection(): string {
  const page = readFileSync(join(repoRoot, 'apps/docs/guide/public-api.md'), 'utf8')
  const start = page.indexOf('## `@convui/vue`')
  const end = page.indexOf('\n## ', start + 1)
  return page.slice(start, end)
}

const block = {
  id: 'blk_1',
  type: 'custom' as const,
  data: { name: 'slot-picker', payload: {} },
}
const message: Message = {
  id: 'msg_1',
  role: 'assistant',
  protocolVersion: PROTOCOL_VERSION,
  blocks: [block],
}

/** Interactive renderer that also emits names colliding with confirmation events. */
const SlotPicker = defineComponent({
  props: { block: { type: Object, required: true }, hostState: { type: Object } },
  emits: ['interaction', 'confirm', 'cancel'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-state': JSON.stringify(props.hostState ?? null),
        onClick: () => {
          emit('confirm')
          emit('cancel')
          emit('interaction', { intent: 'pick', payload: { slot: 's1' } })
        },
      })
  },
})

describe('vue public API surface', () => {
  test('runtime exports match the documented list', () => {
    expect(Object.keys(vuePackage).sort()).toEqual([...RUNTIME_EXPORTS].sort())
    expect(vuePackage.VUE_PACKAGE).toBe('@convui/vue')
  })

  test('public-api.md documents every runtime and type export', () => {
    const section = publicApiSection()
    const missing = [...RUNTIME_EXPORTS, ...typeExports()].filter(
      (name) => !section.includes(`\`${name}\``),
    )
    expect(missing).toEqual([])
  })

  test('public-api.md names no export that does not exist', () => {
    const exported = new Set([...RUNTIME_EXPORTS, ...typeExports()])
    const named = [...publicApiSection().matchAll(/`([A-Za-z][A-Za-z0-9]*)`/g)]
      .map((match) => match[1]!)
      .filter((name) => /^(?:[A-Z]|use|create|get|register)/.test(name) && !/^[A-Z]+$/.test(name))
    expect(named.filter((name) => !exported.has(name))).toEqual([])
  })

  test('injection keys are global symbols shared by every copy of the package', () => {
    expect(vuePackage.conversationContextKey).toBe(Symbol.for('convui.conversation'))
    expect(vuePackage.blockComponentsKey).toBe(Symbol.for('convui.blockComponents'))
    expect(vuePackage.blockRegistryKey).toBe(Symbol.for('convui.blockRegistry'))
    expect(vuePackage.actionRegistryKey).toBe(Symbol.for('convui.actionRegistry'))
  })
})

describe('registerBlock (dist)', () => {
  test('registers on an isolated component registry, never on the default one', () => {
    const registry = createBlockComponentRegistry()
    const Comp = defineComponent({ setup: () => () => h('div', 'product') })
    registerBlock('product-card-isolated', { component: Comp }, undefined, registry)
    expect(registry.get('product-card-isolated')).toBe(Comp)
    expect(getDefaultBlockComponentRegistry().has('product-card-isolated')).toBe(false)
  })

  test('a component-only registration keeps the core schema', () => {
    const blockRegistry = new BlockRegistry()
    const card = defineBlock({ schema: textBlockDataSchema, meta: { label: 'Card' } })
    blockRegistry.register('product-card', card)
    registerBlock(
      'product-card',
      { component: defineComponent({ setup: () => () => h('div') }) },
      blockRegistry,
      createBlockComponentRegistry(),
    )
    expect(blockRegistry.get('product-card')).toEqual(card)
  })
})

describe('useConversation (dist)', () => {
  test('wraps an external engine without owning its lifecycle', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 20, scenario: 'slow' }),
      conversationId: 'shared-engine',
    })
    let api: UseConversationReturn | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useConversation({ engine })
          return () => h('div')
        },
      }),
    )
    expect(api?.engine).toBe(engine)
    expect(isReadonly(api?.status)).toBe(true)
    const sending = engine.send('hello')
    expect(engine.isStreaming()).toBe(true)
    wrapper.unmount()
    // A non-owning consumer only unsubscribes: the shared stream goes on.
    expect(engine.isStreaming()).toBe(true)
    engine.stop()
    await sending
  })

  test('refuses to run outside setup or an effect scope', () => {
    expect(() => useConversation({ transport: new MockTransport() })).toThrow(/effectScope/)
  })
})

describe('renderers (dist)', () => {
  function mountMessage(component: object, interactive?: boolean) {
    const blockComponents = createBlockComponentRegistry()
    registerBlock(
      'slot-picker',
      { component, ...(interactive !== undefined ? { interactive } : {}) },
      undefined,
      blockComponents,
    )
    return mount(ConversationProvider, {
      props: { transport: new MockTransport({ delayMs: 0 }), blockComponents },
      slots: {
        default: () => h(MessageRenderer, { message, blockStates: { blk_1: { status: 'ready' } } }),
      },
    })
  }

  test('MessageRenderer forwards interactions with identity and routes host state', async () => {
    const wrapper = mountMessage(SlotPicker)
    const renderer = wrapper.findComponent(MessageRenderer)
    expect(wrapper.find('[data-state]').attributes('data-state')).toBe('{"status":"ready"}')
    await wrapper.find('button').trigger('click')
    expect(renderer.emitted('interaction')?.[0]).toEqual([
      {
        messageId: 'msg_1',
        blockId: 'blk_1',
        name: 'slot-picker',
        intent: 'pick',
        payload: { slot: 's1' },
      },
      block,
    ])
    expect(renderer.emitted('confirm')).toBeUndefined()
    expect(renderer.emitted('cancel')).toBeUndefined()
  })

  test('an async component registered as interactive keeps confirm / cancel local', async () => {
    const wrapper = mountMessage(
      defineAsyncComponent(async () => SlotPicker),
      true,
    )
    await flushPromises()
    const renderer = wrapper.findComponent(MessageRenderer)
    await wrapper.find('button').trigger('click')
    expect(renderer.emitted('interaction')).toHaveLength(1)
    expect(renderer.emitted('confirm')).toBeUndefined()
    expect(renderer.emitted('cancel')).toBeUndefined()
  })

  test('BlockRenderer renders built-ins with their accessible semantics', () => {
    const wrapper = mount(BlockRenderer, {
      props: { block: { id: 'blk_p', type: 'progress', data: { value: 10, label: 'Sync' } } },
    })
    expect(wrapper.find('[role="progressbar"]').attributes('aria-label')).toBe('Sync')
  })
})
