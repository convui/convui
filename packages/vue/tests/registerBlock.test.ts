import { BlockRegistry, ConversationEngine, MockTransport, defineBlock } from '@convui/core'
import { PROTOCOL_VERSION, textBlockDataSchema, type Message } from '@convui/protocol'
import { defineAsyncComponent, defineComponent, h, isReactive, reactive } from 'vue'
import { describe, expect, test, vi } from 'vitest'

import {
  BlockComponentRegistry,
  createBlockComponentRegistry,
  getDefaultBlockComponentRegistry,
  registerBlock,
} from '../src/index'

describe('registerBlock', () => {
  test('createBlockComponentRegistry isolates registrations', () => {
    const a = createBlockComponentRegistry()
    const b = createBlockComponentRegistry()
    const Comp = defineComponent({
      setup() {
        return () => h('div')
      },
    })
    a.register('only-a', Comp)
    expect(a.has('only-a')).toBe(true)
    expect(b.has('only-a')).toBe(false)
    expect(getDefaultBlockComponentRegistry().has('only-a')).toBe(false)
  })

  test('stores Vue component in component registry', () => {
    const components = new BlockComponentRegistry()
    const Comp = defineComponent({
      name: 'DemoBlock',
      setup() {
        return () => h('div', 'demo')
      },
    })

    registerBlock('demo-block', { component: Comp }, undefined, components)

    expect(components.has('demo-block')).toBe(true)
    expect(components.get('demo-block')).toBe(Comp)
  })

  test('registers entry on core BlockRegistry when provided', () => {
    const components = new BlockComponentRegistry()
    const schemaRegistry = new BlockRegistry()
    const Comp = defineComponent({
      setup() {
        return () => h('div')
      },
    })

    registerBlock('with-schema', { component: Comp }, schemaRegistry, components)

    expect(schemaRegistry.has('with-schema')).toBe(true)
    expect(components.get('with-schema')).toBe(Comp)
  })

  test('defaults to shared component registry', () => {
    const Comp = defineComponent({
      name: 'SharedReg',
      setup() {
        return () => h('span')
      },
    })
    const key = `shared-${Date.now()}`
    registerBlock(key, { component: Comp })
    expect(getDefaultBlockComponentRegistry().get(key)).toBe(Comp)
    getDefaultBlockComponentRegistry().unregister(key)
  })

  test('list and unregister', () => {
    const components = new BlockComponentRegistry()
    const Comp = defineComponent({ setup: () => () => h('div') })
    components.register('a', Comp)
    expect(components.list()).toHaveLength(1)
    expect(components.unregister('a')).toBe(true)
    expect(components.has('a')).toBe(false)
  })
})

describe('registerBlock keeps core schema registrations (A1)', () => {
  // Any Zod schema works; this one reads `{ content: string }`.
  const schema = textBlockDataSchema
  const Comp = defineComponent({
    props: { block: { type: Object, required: true } },
    setup: () => () => h('div'),
  })

  function customMessage(payload: unknown): Message {
    return {
      id: 'msg_a1',
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [{ id: 'blk_a1', type: 'custom', data: { name: 'product-card', payload } }],
    }
  }

  test('registering the component after the schema keeps the schema and meta', () => {
    const blockRegistry = new BlockRegistry()
    const card = defineBlock({ schema, meta: { label: 'Product card' } })
    blockRegistry.register('product-card', card)

    registerBlock('product-card', { component: Comp }, blockRegistry, new BlockComponentRegistry())

    expect(blockRegistry.get('product-card')?.schema).toBe(schema)
    expect(blockRegistry.get('product-card')?.meta).toEqual({ label: 'Product card' })
  })

  test('the payload is still validated after a component-only registration', async () => {
    const blockRegistry = new BlockRegistry()
    blockRegistry.register('product-card', defineBlock({ schema }))
    registerBlock('product-card', { component: Comp }, blockRegistry, new BlockComponentRegistry())

    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0, events: [] }),
      blockRegistry,
      validationMode: 'strict',
    })
    await engine.send(customMessage({ content: 42 }))
    expect(engine.getSnapshot().error).toBeInstanceOf(Error)
    expect(engine.getMessages()).toHaveLength(0)

    await engine.send(customMessage({ content: 'Mug' }))
    expect(engine.getMessages()[0]?.blocks[0]).toMatchObject({
      data: { payload: { content: 'Mug' } },
    })
  })

  test('a schema registration keeps existing meta unless meta is given', () => {
    const blockRegistry = new BlockRegistry()
    blockRegistry.register('product-card', { meta: { label: 'Old' } })
    registerBlock(
      'product-card',
      { component: Comp, schema },
      blockRegistry,
      new BlockComponentRegistry(),
    )
    expect(blockRegistry.get('product-card')).toEqual({ schema, meta: { label: 'Old' } })

    registerBlock(
      'product-card',
      { component: Comp, meta: { label: 'New' } },
      blockRegistry,
      new BlockComponentRegistry(),
    )
    expect(blockRegistry.get('product-card')).toEqual({ schema, meta: { label: 'New' } })
  })

  test('a missing core registration is created with the given meta', () => {
    const blockRegistry = new BlockRegistry()
    registerBlock(
      'badge',
      { component: Comp, meta: { label: 'Badge' } },
      blockRegistry,
      new BlockComponentRegistry(),
    )
    expect(blockRegistry.get('badge')).toEqual({ meta: { label: 'Badge' } })
  })

  test('a reserved key with a schema registers nothing', () => {
    const blockRegistry = new BlockRegistry()
    const components = new BlockComponentRegistry()
    expect(() =>
      registerBlock('text', { component: Comp, schema }, blockRegistry, components),
    ).toThrow(/collides with a native block type/)
    expect(components.has('text')).toBe(false)
    expect(blockRegistry.has('text')).toBe(false)
  })
})

describe('registration options (A3)', () => {
  test('interactive is stored with the component', () => {
    const components = new BlockComponentRegistry()
    const Comp = defineComponent({ setup: () => () => h('div') })
    registerBlock('a', { component: Comp, interactive: true }, undefined, components)
    registerBlock('b', { component: Comp }, undefined, components)
    expect(components.getEntry('a')).toEqual({ component: Comp, interactive: true })
    expect(components.getEntry('b')).toEqual({ component: Comp })
  })

  test('an async component without `interactive` gets a development warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const Async = defineAsyncComponent(async () => defineComponent({ setup: () => () => h('div') }))
    registerBlock('async-block', { component: Async }, undefined, new BlockComponentRegistry())
    expect(warn.mock.calls.flat().join(' ')).toContain('set `interactive` for async components')
    warn.mockClear()
    registerBlock(
      'async-block',
      { component: Async, interactive: false },
      undefined,
      new BlockComponentRegistry(),
    )
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('BlockComponentRegistry reactivity (M6)', () => {
  test('is never proxied when stored in reactive state', () => {
    const registry = new BlockComponentRegistry()
    const Comp = defineComponent({ setup: () => () => h('div') })
    registry.register('x', Comp)
    const state = reactive({ registry })
    expect(isReactive(state.registry)).toBe(false)
    expect(state.registry).toBe(registry)
    expect(isReactive(registry.get('x'))).toBe(false)
  })
})
