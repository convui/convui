/** F06.1 R1 — interactions emitted by custom blocks through the renderers. */
import { PROTOCOL_VERSION, type CustomBlock, type Message } from '@convui/protocol'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineAsyncComponent, defineComponent, h, isReactive, reactive, type Component } from 'vue'

import {
  BlockComponentRegistry,
  blockComponentsKey,
  BlockRenderer,
  createBlockInteraction,
  getBlockHostState,
  MessageRenderer,
  registerBlock,
} from '../src/index'

const block: CustomBlock = {
  id: 'blk_1',
  type: 'custom',
  data: { name: 'slot-picker', payload: {} },
}
const message: Message = {
  id: 'msg_1',
  role: 'assistant',
  protocolVersion: PROTOCOL_VERSION,
  blocks: [block],
}

/** Emits its own vocabulary, including names that collide with confirmation events. */
const Aware = defineComponent({
  props: { block: { type: Object, required: true }, hostState: { type: Object } },
  emits: ['interaction', 'action', 'confirm', 'cancel'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-state': JSON.stringify(props.hostState ?? null) }, [
        h('button', {
          class: 'ok',
          onClick: () => {
            emit('confirm')
            emit('cancel')
            emit('action', { id: 'x', label: 'X' })
            emit('interaction', { intent: 'pick', payload: { slot: 's1' } })
          },
        }),
        h('button', { class: 'bad', onClick: () => emit('interaction', { intent: '' }) }),
      ])
  },
})

/** Custom component written before interactions existed. */
const Legacy = defineComponent({
  props: { block: { type: Object, required: true } },
  emits: ['action', 'confirm', 'cancel'],
  setup(_props, { emit }) {
    return () =>
      h('button', {
        onClick: () => {
          emit('confirm')
          emit('cancel')
          emit('action', { id: 'x', label: 'X' })
        },
      })
  },
})

function provideComponent(component: Component) {
  const registry = new BlockComponentRegistry()
  registry.register('slot-picker', component)
  return { provide: { [blockComponentsKey as symbol]: registry } }
}

afterEach(() => vi.restoreAllMocks())

describe('custom block interactions', () => {
  test('BlockRenderer attaches the block identity and forwards only the interaction', async () => {
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideComponent(Aware) })
    await wrapper.find('.ok').trigger('click')
    expect(wrapper.emitted('interaction')).toEqual([
      [{ blockId: 'blk_1', name: 'slot-picker', intent: 'pick', payload: { slot: 's1' } }],
    ])
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('cancel')).toBeUndefined()
    expect(wrapper.emitted('action')).toBeUndefined()
  })

  test('components without `interaction` keep action / confirm / cancel', async () => {
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideComponent(Legacy) })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('action')).toHaveLength(1)
    expect(wrapper.emitted('interaction')).toBeUndefined()
  })

  test('malformed drafts are dropped with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideComponent(Aware) })
    await wrapper.find('.bad').trigger('click')
    expect(wrapper.emitted('interaction')).toBeUndefined()
    expect(warn.mock.calls.flat().join(' ')).toContain('malformed interaction')
  })

  test('MessageRenderer adds the message identity and routes host state by block id', async () => {
    const wrapper = mount(MessageRenderer, {
      props: { message, blockStates: { blk_1: { status: 'ready' }, other: { status: 'no' } } },
      global: provideComponent(Aware),
    })
    expect(wrapper.find('[data-state]').attributes('data-state')).toBe('{"status":"ready"}')
    await wrapper.find('.ok').trigger('click')
    expect(wrapper.emitted('interaction')?.[0]).toEqual([
      {
        messageId: 'msg_1',
        blockId: 'blk_1',
        name: 'slot-picker',
        intent: 'pick',
        payload: { slot: 's1' },
      },
      block,
    ])
  })

  test('host state is not passed to components that do not declare it', () => {
    const wrapper = mount(BlockRenderer, {
      props: { block, hostState: { status: 'ready' } },
      global: provideComponent(Legacy),
    })
    expect(wrapper.html()).not.toContain('object Object')
  })
})

describe('createBlockInteraction', () => {
  test.each([
    ['null', null],
    ['string', 'pick'],
    ['missing intent', {}],
    ['long intent', { intent: 'x'.repeat(129) }],
    ['function payload', { intent: 'pick', payload: () => 1 }],
    ['dangerous key', { intent: 'pick', payload: JSON.parse('{"__proto__":{"a":1}}') }],
    ['oversized payload', { intent: 'pick', payload: { v: 'x'.repeat(100_001) } }],
    ['DOM event', new Event('interaction')],
  ])('rejects %s', (_label, draft) => {
    expect(createBlockInteraction(block, draft)).toBeNull()
  })

  test('identity always comes from the block', () => {
    const forged = { intent: 'pick', blockId: 'blk_other', name: 'other', messageId: 'msg_x' }
    expect(createBlockInteraction(block, forged)).toEqual({
      blockId: 'blk_1',
      name: 'slot-picker',
      intent: 'pick',
    })
  })

  test('host state lookup ignores inherited keys', () => {
    expect(getBlockHostState({}, 'constructor')).toBeUndefined()
    expect(getBlockHostState(undefined, 'a')).toBeUndefined()
  })
})

describe('host state for display-only renderers (A2)', () => {
  /** Declares `hostState` but emits nothing: a host-approved badge. */
  const Badge = defineComponent({
    props: { block: { type: Object, required: true }, hostState: { type: Object } },
    setup(props) {
      return () => h('span', { 'data-badge': JSON.stringify(props.hostState ?? null) })
    },
  })

  test('BlockRenderer passes hostState to a renderer that declares only the prop', () => {
    const wrapper = mount(BlockRenderer, {
      props: { block, hostState: { approved: true } },
      global: provideComponent(Badge),
    })
    expect(wrapper.find('[data-badge]').attributes('data-badge')).toBe('{"approved":true}')
  })

  test('MessageRenderer routes block-states to it by block id', () => {
    const wrapper = mount(MessageRenderer, {
      props: { message, blockStates: { blk_1: { approved: true } } },
      global: provideComponent(Badge),
    })
    expect(wrapper.find('[data-badge]').attributes('data-badge')).toBe('{"approved":true}')
  })
})

describe('explicit interaction vocabulary (A3)', () => {
  function provideEntry(component: Component, interactive?: boolean) {
    const registry = new BlockComponentRegistry()
    registerBlock(
      'slot-picker',
      { component, ...(interactive !== undefined ? { interactive } : {}) },
      undefined,
      registry,
    )
    return { provide: { [blockComponentsKey as symbol]: registry } }
  }

  test('an async interactive component keeps confirm / cancel local', async () => {
    const Async = defineAsyncComponent(async () => Aware)
    const wrapper = mount(BlockRenderer, {
      props: { block, hostState: { status: 'ready' } },
      global: provideEntry(Async, true),
    })
    await flushPromises()
    expect(wrapper.find('[data-state]').attributes('data-state')).toBe('{"status":"ready"}')
    await wrapper.find('.ok').trigger('click')
    expect(wrapper.emitted('interaction')).toEqual([
      [{ blockId: 'blk_1', name: 'slot-picker', intent: 'pick', payload: { slot: 's1' } }],
    ])
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('cancel')).toBeUndefined()
    expect(wrapper.emitted('action')).toBeUndefined()
  })

  test('an async component without the flag uses the legacy vocabulary', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const Async = defineAsyncComponent(async () => Legacy)
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideEntry(Async) })
    await flushPromises()
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('interaction')).toBeUndefined()
  })

  test('`interactive: false` forces the legacy vocabulary', async () => {
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideEntry(Aware, false) })
    await wrapper.find('.ok').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('interaction')).toBeUndefined()
  })

  test.each([
    ['mixins', defineComponent({ mixins: [{ emits: ['interaction'] }], ...awareBody() })],
    ['extends', defineComponent({ extends: { emits: ['interaction'] }, ...awareBody() })],
  ])('`interaction` declared through %s is detected', async (_label, component) => {
    const wrapper = mount(BlockRenderer, {
      props: { block },
      global: provideEntry(component as Component),
    })
    await wrapper.find('.ok').trigger('click')
    expect(wrapper.emitted('interaction')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })
})

/** Render body that emits a confirm and an interaction, for option-merging tests. */
function awareBody() {
  return {
    props: { block: { type: Object, required: true } },
    setup(_props: unknown, { emit }: { emit: (event: string, ...args: unknown[]) => void }) {
      return () =>
        h('button', {
          class: 'ok',
          onClick: () => {
            emit('confirm')
            emit('interaction', { intent: 'pick' })
          },
        })
    },
  }
}

describe('legacy listeners and props (B7)', () => {
  test('undeclared events do not fall through to DOM events of the root', async () => {
    /** Declares only `action`; its root element can fire a native `cancel`. */
    const ActionOnly = defineComponent({
      props: { block: { type: Object, required: true } },
      emits: ['action'],
      setup: () => () => h('input', { type: 'file', class: 'file' }),
    })
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideComponent(ActionOnly) })
    await wrapper.find('.file').trigger('cancel')
    await wrapper.find('.file').trigger('confirm')
    expect(wrapper.emitted('cancel')).toBeUndefined()
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  test('a component that declares props without `block` does not get it as an attribute', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const NoBlock = defineComponent({
      props: { title: { type: String, default: 'x' } },
      setup: () => () => h('div', { class: 'no-block' }),
    })
    const wrapper = mount(BlockRenderer, { props: { block }, global: provideComponent(NoBlock) })
    expect(wrapper.find('.no-block').attributes('block')).toBeUndefined()
    expect(wrapper.html()).not.toContain('object Object')
  })

  test('functional components still receive the block', () => {
    const Functional = (props: { block?: CustomBlock }) =>
      h('div', { class: 'fn' }, props.block?.data.name ?? 'none')
    const wrapper = mount(BlockRenderer, {
      props: { block },
      global: provideComponent(Functional),
    })
    expect(wrapper.find('.fn').text()).toBe('slot-picker')
  })
})

describe('rejected interactions are observable (B5)', () => {
  test('BlockRenderer and MessageRenderer emit interaction-rejected with the identity only', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const single = mount(BlockRenderer, { props: { block }, global: provideComponent(Aware) })
    await single.find('.bad').trigger('click')
    expect(single.emitted('interactionRejected')).toEqual([
      [{ blockId: 'blk_1', name: 'slot-picker' }],
    ])

    const inMessage = mount(MessageRenderer, {
      props: { message },
      global: provideComponent(Aware),
    })
    await inMessage.find('.bad').trigger('click')
    expect(inMessage.emitted('interactionRejected')).toEqual([
      [{ messageId: 'msg_1', blockId: 'blk_1', name: 'slot-picker' }, block],
    ])
  })
})

describe('interaction payloads are copied (B6)', () => {
  test('later changes to the component object do not reach the host', () => {
    const payload = { slot: 's1', tags: ['a'] }
    const interaction = createBlockInteraction(block, { intent: 'pick', payload })
    payload.slot = 'changed'
    payload.tags.push('b')
    expect(interaction?.payload).toEqual({ slot: 's1', tags: ['a'] })
    expect(interaction?.payload).not.toBe(payload)
  })

  test('a reactive payload is forwarded as plain data', () => {
    const state = reactive({ slot: 's1' })
    const interaction = createBlockInteraction(block, { intent: 'pick', payload: state })
    expect(interaction?.payload).toEqual({ slot: 's1' })
    expect(isReactive(interaction?.payload)).toBe(false)
  })
})
