/** useMessage, useBlockRegistry, useActionRegistry, useConversationContext (M7, B3, B4, B9, B10). */
import { ActionRegistry, BlockRegistry, MockTransport } from '@convui/core'
import { PROTOCOL_VERSION, type Message } from '@convui/protocol'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h, nextTick, provide, ref, shallowRef } from 'vue'

import {
  blockComponentsKey,
  BlockRenderer,
  ConversationProvider,
  createBlockComponentRegistry,
  getDefaultBlockComponentRegistry,
  useActionRegistry,
  useBlockRegistry,
  useConversationContext,
  useMessage,
  type ConversationContext,
  type UseBlockRegistryReturn,
} from '../src/index'

afterEach(() => vi.restoreAllMocks())

const message: Message = {
  id: 'msg_1',
  role: 'assistant',
  protocolVersion: PROTOCOL_VERSION,
  blocks: [{ id: 'blk_1', type: 'text', data: { content: 'hi' } }],
}

/** Run `fn` in the setup of a child of a ConversationProvider. */
function inProvider<T>(fn: () => T, providerProps: Record<string, unknown> = {}) {
  const out: { value?: T; conversation?: ConversationContext } = {}
  const Child = defineComponent({
    setup() {
      out.value = fn()
      out.conversation = useConversationContext()
      return () => h('div')
    },
  })
  const wrapper = mount(ConversationProvider, {
    props: { transport: new MockTransport({ delayMs: 0 }), ...providerProps },
    slots: { default: () => h(Child) },
  })
  return { wrapper, out }
}

/** Run `fn` in the setup of a standalone component. */
function inSetup<T>(fn: () => T) {
  const out: { value?: T } = {}
  const wrapper = mount(
    defineComponent({
      setup() {
        out.value = fn()
        return () => h('div')
      },
    }),
  )
  return { wrapper, out }
}

describe('useMessage', () => {
  test('passes a message through and resolves refs and getters', async () => {
    const source = shallowRef<Message | undefined>(message)
    const { out } = inSetup(() => ({
      direct: useMessage(message),
      fromRef: useMessage(source),
      fromGetter: useMessage(() => source.value),
    }))
    expect(out.value?.direct.value).toBe(message)
    expect(out.value?.fromRef.value).toBe(message)
    expect(out.value?.fromGetter.value).toBe(message)
    source.value = undefined
    await nextTick()
    expect(out.value?.fromRef.value).toBeUndefined()
    expect(out.value?.fromGetter.value).toBeUndefined()
  })

  test('looks an id up reactively in the conversation', async () => {
    const id = ref('missing')
    const { out, wrapper } = inProvider(() => useMessage(() => id.value))
    expect(out.value?.value).toBeUndefined()
    const conversation = out.conversation!
    await conversation.send('hello')
    const first = conversation.messages.value[0]!
    id.value = first.id
    await nextTick()
    expect(out.value?.value).toBe(first)
    wrapper.unmount()
  })

  test('an id without a provider resolves to undefined', () => {
    const { out } = inSetup(() => useMessage('msg_1'))
    expect(out.value?.value).toBeUndefined()
  })
})

describe('useBlockRegistry', () => {
  test('uses the provider registries', () => {
    const blockRegistry = new BlockRegistry()
    const blockComponents = createBlockComponentRegistry()
    const { out, wrapper } = inProvider(() => useBlockRegistry(), {
      blockRegistry,
      blockComponents,
    })
    expect(out.value?.blockRegistry).toBe(blockRegistry)
    expect(out.value?.blockComponents).toBe(blockComponents)
    wrapper.unmount()
  })

  test('an explicit registry option wins', () => {
    const own = new BlockRegistry()
    const { out, wrapper } = inProvider(() => useBlockRegistry({ registry: own }))
    expect(out.value?.blockRegistry).toBe(own)
    wrapper.unmount()
  })

  test('a nearer provided registry wins over the provider (B3)', () => {
    const outer = createBlockComponentRegistry()
    const inner = createBlockComponentRegistry()
    inner.register(
      'text',
      defineComponent({
        props: { block: { type: Object, required: true } },
        setup: () => () => h('div', { class: 'inner' }),
      }),
    )
    const nearerSchemas = new BlockRegistry()

    let child: UseBlockRegistryReturn | undefined
    const Child = defineComponent({
      setup() {
        child = useBlockRegistry()
        return () => h(BlockRenderer, { block: message.blocks[0]! })
      },
    })
    const Subtree = defineComponent({
      setup() {
        useBlockRegistry({ registry: nearerSchemas, provide: true })
        provide(blockComponentsKey, inner)
        return () => h(Child)
      },
    })
    const wrapper = mount(ConversationProvider, {
      props: { transport: new MockTransport({ delayMs: 0 }), blockComponents: outer },
      slots: { default: () => h(Subtree) },
    })
    expect(wrapper.find('.inner').exists()).toBe(true)
    expect(child?.blockComponents).toBe(inner)
    expect(child?.blockRegistry).toBe(nearerSchemas)
    wrapper.unmount()
  })

  test('registerBlock writes to the resolved registries', () => {
    const blockRegistry = new BlockRegistry()
    const blockComponents = createBlockComponentRegistry()
    const Comp = defineComponent({ setup: () => () => h('div') })
    const { out, wrapper } = inProvider(() => useBlockRegistry(), {
      blockRegistry,
      blockComponents,
    })
    out.value?.registerBlock('badge', { component: Comp })
    expect(blockComponents.get('badge')).toBe(Comp)
    expect(blockRegistry.has('badge')).toBe(true)
    wrapper.unmount()
  })

  test('without a provider it warns about the orphan registry (B4)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { out } = inSetup(() => useBlockRegistry())
    expect(out.value?.blockRegistry).toBeInstanceOf(BlockRegistry)
    expect(out.value?.blockComponents).toBe(getDefaultBlockComponentRegistry())
    expect(warn.mock.calls.flat().join(' ')).toContain('no engine reads')
  })

  test('provide: true shares the registries with descendants', () => {
    const registry = new BlockRegistry()
    let child: UseBlockRegistryReturn | undefined
    const Child = defineComponent({
      setup() {
        child = useBlockRegistry()
        return () => h('div')
      },
    })
    mount(
      defineComponent({
        setup() {
          useBlockRegistry({ registry, provide: true })
          return () => h(Child)
        },
      }),
    )
    expect(child?.blockRegistry).toBe(registry)
  })
})

describe('useActionRegistry', () => {
  test('uses the provider registry, then options, then the nearest provide', () => {
    const actionRegistry = new ActionRegistry()
    const { out, wrapper } = inProvider(() => useActionRegistry(), { actionRegistry })
    expect(out.value).toBe(actionRegistry)
    wrapper.unmount()

    const own = new ActionRegistry()
    const explicit = inProvider(() => useActionRegistry({ registry: own }))
    expect(explicit.out.value).toBe(own)
    explicit.wrapper.unmount()

    const nearer = new ActionRegistry()
    let child: ActionRegistry | undefined
    const Child = defineComponent({
      setup() {
        child = useActionRegistry()
        return () => h('div')
      },
    })
    const Middle = defineComponent({
      setup() {
        useActionRegistry({ registry: nearer, provide: true })
        return () => h(Child)
      },
    })
    const nested = mount(ConversationProvider, {
      props: { transport: new MockTransport({ delayMs: 0 }) },
      slots: { default: () => h(Middle) },
    })
    expect(child).toBe(nearer)
    nested.unmount()
  })

  test('without a provider it warns about the orphan registry (B4)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { out } = inSetup(() => useActionRegistry())
    expect(out.value).toBeInstanceOf(ActionRegistry)
    expect(warn.mock.calls.flat().join(' ')).toContain('no engine runs')
  })
})

describe('useConversationContext (B9)', () => {
  test('outside setup it says so instead of blaming the provider', () => {
    expect(() => useConversationContext()).toThrow(/inside setup\(\)/)
    expect(useConversationContext({ optional: true })).toBeUndefined()
  })

  test('accepts a boolean `optional`', () => {
    const optional: boolean = true
    const { out } = inSetup(() => useConversationContext({ optional }))
    expect(out.value).toBeUndefined()
  })
})
