/** F06.1 R1 — interactions emitted by custom blocks through the renderers. */
import { PROTOCOL_VERSION, type CustomBlock, type Message } from '@convui/protocol'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import {
  BlockComponentRegistry,
  blockComponentsKey,
  BlockRenderer,
  createBlockInteraction,
  getBlockHostState,
  MessageRenderer,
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

function provideComponent(component: typeof Aware | typeof Legacy) {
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
