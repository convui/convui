import {
  ActionRegistry,
  BlockRegistry,
  ConversationEngine,
  MockTransport,
  createId,
} from '@convui/core'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'
import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, test, vi } from 'vitest'

import { ConversationProvider, useConversation, useConversationContext } from '../src/index'

describe('useConversation', () => {
  test('send updates messages and ends streaming', async () => {
    let api: ReturnType<typeof useConversation> | undefined

    const Comp = defineComponent({
      setup() {
        api = useConversation({
          transport: new MockTransport({ delayMs: 0 }),
        })
        return () => h('div')
      },
    })

    const wrapper = mount(Comp)
    expect(api).toBeDefined()
    const conversation = api!

    expect(conversation.status.value).toBe('idle')
    expect(conversation.messages.value).toHaveLength(0)

    await conversation.send('Hello')
    await nextTick()

    expect(conversation.messages.value).toHaveLength(2)
    expect(conversation.messages.value[0]?.role).toBe('user')
    expect(conversation.messages.value[1]?.role).toBe('assistant')
    expect(conversation.status.value).toBe('idle')
    expect(conversation.isStreaming.value).toBe(false)
    expect(conversation.error.value).toBeNull()

    wrapper.unmount()
  })

  test('stop() cancels mid-stream', async () => {
    const messageId = createId('msg')
    const blockId = createId('blk')
    const events: StreamEvent[] = [
      {
        type: 'message.start',
        messageId,
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
      },
      {
        type: 'block.append',
        messageId,
        block: {
          id: blockId,
          type: 'text',
          data: { content: 'partial' },
        },
      },
      {
        type: 'message.complete',
        messageId,
      },
      { type: 'done', messageId },
    ]

    let api: ReturnType<typeof useConversation> | undefined
    const Comp = defineComponent({
      setup() {
        api = useConversation({
          transport: new MockTransport({ events, delayMs: 40 }),
        })
        return () => h('div')
      },
    })

    const wrapper = mount(Comp)
    const conversation = api!

    const sendPromise = conversation.send('cancel')
    let sawBlock = false
    for (let i = 0; i < 50 && !sawBlock; i += 1) {
      await new Promise((r) => setTimeout(r, 10))
      sawBlock = conversation.messages.value.some((m) => m.id === messageId && m.blocks.length > 0)
    }
    expect(sawBlock).toBe(true)

    conversation.stop()
    await sendPromise
    await nextTick()

    expect(conversation.isStreaming.value).toBe(false)
    expect(conversation.status.value).toBe('idle')

    wrapper.unmount()
  })

  test('unmount unsubscribes from engine', () => {
    const transport = new MockTransport({ delayMs: 0 })
    const engine = new ConversationEngine({ transport })
    const unsubSpy = vi.fn()
    const originalSubscribe = engine.subscribe.bind(engine)
    vi.spyOn(engine, 'subscribe').mockImplementation((listener) => {
      const unsub = originalSubscribe(listener)
      return () => {
        unsubSpy()
        unsub()
      }
    })

    const Comp = defineComponent({
      setup() {
        useConversation({ engine })
        return () => h('div')
      },
    })

    const wrapper = mount(Comp)
    expect(unsubSpy).not.toHaveBeenCalled()
    wrapper.unmount()
    expect(unsubSpy).toHaveBeenCalledTimes(1)
    // External engine is not stopped on unmount of a non-owning consumer.
    expect(engine.getStatus()).toBe('idle')
  })

  test('rejects conflicting registries when engine is provided', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    const Comp = defineComponent({
      setup() {
        expect(() =>
          useConversation({
            engine,
            blockRegistry: new BlockRegistry(),
          }),
        ).toThrow(/blockRegistry/)
        expect(() =>
          useConversation({
            engine,
            actionRegistry: new ActionRegistry(),
          }),
        ).toThrow(/actionRegistry/)
        return () => h('div')
      },
    })
    mount(Comp).unmount()
  })

  test('returns the engine registries when engine is provided', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    let api: ReturnType<typeof useConversation> | undefined
    const Comp = defineComponent({
      setup() {
        api = useConversation({ engine })
        return () => h('div')
      },
    })
    const wrapper = mount(Comp)
    expect(api!.blockRegistry).toBe(engine.getBlockRegistry())
    expect(api!.actionRegistry).toBe(engine.getActionRegistry())
    wrapper.unmount()
  })

  test('ConversationProvider inject works', async () => {
    let injected: ReturnType<typeof useConversationContext> | undefined

    const Child = defineComponent({
      setup() {
        injected = useConversationContext()
        return () => h('div', { 'data-status': injected?.status.value })
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              ConversationProvider,
              { transport: new MockTransport({ delayMs: 0 }) },
              { default: () => h(Child) },
            )
        },
      }),
    )

    expect(injected).toBeDefined()
    expect(injected!.messages.value).toHaveLength(0)
    expect(injected!.status.value).toBe('idle')

    await injected!.send('hi')
    await nextTick()
    expect(injected!.messages.value.length).toBeGreaterThanOrEqual(2)

    wrapper.unmount()
  })

  test('useConversationContext throws without provider', () => {
    const Comp = defineComponent({
      setup() {
        expect(() => useConversationContext()).toThrow(/ConversationProvider/)
        return () => h('div')
      },
    })
    mount(Comp).unmount()
  })

  test('clear resets messages', async () => {
    let api: ReturnType<typeof useConversation> | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useConversation({
            transport: new MockTransport({ delayMs: 0 }),
          })
          return () => h('div')
        },
      }),
    )
    await api!.send('hi')
    expect(api!.messages.value.length).toBeGreaterThan(0)
    api!.clear()
    await nextTick()
    expect(api!.messages.value).toHaveLength(0)
    wrapper.unmount()
  })
})
