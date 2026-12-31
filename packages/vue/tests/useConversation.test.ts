import {
  ActionRegistry,
  BlockRegistry,
  ConversationEngine,
  MockTransport,
  createId,
} from '@convui/core'
import { PROTOCOL_VERSION, type Block, type StreamEvent } from '@convui/protocol'
import { defineComponent, effectScope, h, isReactive, isReadonly, nextTick, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, test, vi } from 'vitest'

import {
  BlockRenderer,
  ConversationProvider,
  createBlockComponentRegistry,
  useConversation,
  useConversationContext,
  type UseConversationOptions,
  type UseConversationReturn,
} from '../src/index'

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
    // That an external engine keeps streaming is covered by
    // "unmounting mid-stream leaves an external engine streaming".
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

describe('useConversation scope and ownership (M2, M3, M7)', () => {
  test('outside setup or an effect scope it throws instead of leaking', () => {
    const engine = new ConversationEngine({ transport: new MockTransport({ delayMs: 0 }) })
    const subscribe = vi.spyOn(engine, 'subscribe')
    expect(() => useConversation({ engine })).toThrow(/inside setup\(\) or an active effectScope/)
    expect(subscribe).not.toHaveBeenCalled()
  })

  test('inside an effectScope, stopping the scope unsubscribes', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport({ delayMs: 0 }) })
    const scope = effectScope()
    const api = scope.run(() => useConversation({ engine }))!
    await engine.send('hi')
    expect(api.messages.value).toHaveLength(2)
    scope.stop()
    engine.clear()
    expect(api.messages.value).toHaveLength(2)
  })

  test('unmounting mid-stream stops an owned engine', async () => {
    let api: UseConversationReturn | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useConversation({ transport: new MockTransport({ delayMs: 30, scenario: 'slow' }) })
          return () => h('div')
        },
      }),
    )
    const engine = api!.engine
    const sending = engine.send('long')
    await vi.waitFor(() => expect(engine.isStreaming()).toBe(true))
    wrapper.unmount()
    await sending
    expect(engine.isStreaming()).toBe(false)
  })

  test('unmounting mid-stream leaves an external engine streaming', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 30, scenario: 'slow' }),
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          useConversation({ engine })
          return () => h('div')
        },
      }),
    )
    const sending = engine.send('long')
    await vi.waitFor(() => expect(engine.isStreaming()).toBe(true))
    wrapper.unmount()
    expect(engine.isStreaming()).toBe(true)
    engine.stop()
    await sending
  })

  async function pendingInvocation(conversation: UseConversationReturn): Promise<string> {
    const result = await conversation.runAction({ actionId: 'refund', messageId: 'msg_1' })
    expect(result.status).toBe('pending_confirmation')
    return result.invocationId!
  }

  function registryWithConfirmedAction() {
    const actionRegistry = new ActionRegistry()
    const handler = vi.fn(() => ({ actionId: 'refund', status: 'ok' as const }))
    actionRegistry.register('refund', { requiresConfirmation: true, handler })
    return { actionRegistry, handler }
  }

  test('unmounting an owned engine invalidates its pending confirmations', async () => {
    const { actionRegistry, handler } = registryWithConfirmedAction()
    let first: UseConversationReturn | undefined
    const Owner = defineComponent({
      setup() {
        first = useConversation({
          transport: new MockTransport({ delayMs: 0 }),
          actionRegistry,
          conversationId: 'fixed',
        })
        return () => h('div')
      },
    })
    const wrapper = mount(Owner)
    const invocationId = await pendingInvocation(first!)
    wrapper.unmount()

    // Remount with the same conversation id: the stale invocation is gone.
    let second: UseConversationReturn | undefined
    const again = mount(
      defineComponent({
        setup() {
          second = useConversation({
            transport: new MockTransport({ delayMs: 0 }),
            actionRegistry,
            conversationId: 'fixed',
          })
          return () => h('div')
        },
      }),
    )
    const result = await second!.confirmAction(invocationId)
    expect(result.status).toBe('error')
    expect(handler).not.toHaveBeenCalled()
    again.unmount()
  })

  test('unmounting a consumer of an external engine keeps its confirmations', async () => {
    const { actionRegistry, handler } = registryWithConfirmedAction()
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      actionRegistry,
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
    const invocationId = await pendingInvocation(api!)
    wrapper.unmount()
    expect((await engine.confirmAction(invocationId)).status).toBe('ok')
    expect(handler).toHaveBeenCalledTimes(1)
  })
})

describe('useConversation state contract (M1, M4, M6)', () => {
  function inSetup(options: Parameters<typeof useConversation>[0]) {
    let api: UseConversationReturn | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useConversation(options)
          return () => h('div')
        },
      }),
    )
    return { api: api!, wrapper }
  }

  test('state refs are read-only mirrors of the engine', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { api, wrapper } = inSetup({ transport: new MockTransport({ delayMs: 0 }) })
    for (const key of ['messages', 'status', 'isStreaming', 'error', 'snapshot'] as const) {
      expect(isReadonly(api[key])).toBe(true)
    }
    // Runtime JavaScript assignment is ignored (and reported in development).
    ;(api.status as { value: unknown }).value = 'streaming'
    expect(api.status.value).toBe('idle')
    expect(warn).toHaveBeenCalled()
    wrapper.unmount()
  })

  test('an invalid validationMode is rejected instead of downgrading to lenient', () => {
    const transport = new MockTransport({ delayMs: 0 })
    const bad = { transport, validationMode: 'Strict' } as unknown as UseConversationOptions
    const Comp = defineComponent({
      setup() {
        expect(() => useConversation(bad)).toThrow(/validationMode must be "strict" or "lenient"/)
        return () => h('div')
      },
    })
    mount(Comp).unmount()
  })

  test('engine and registries are never proxied by reactive state', () => {
    const { api, wrapper } = inSetup({ transport: new MockTransport({ delayMs: 0 }) })
    const store = reactive({ conversation: api })
    expect(isReactive(store.conversation.engine)).toBe(false)
    expect(store.conversation.engine).toBe(api.engine)
    expect(store.conversation.blockRegistry).toBe(api.blockRegistry)
    expect(store.conversation.actionRegistry).toBe(api.actionRegistry)
    expect(store.conversation.blockComponents).toBe(api.blockComponents)
    wrapper.unmount()
  })
})

describe('late component registration (M6)', () => {
  test('a BlockRenderer re-renders when its component is registered after mount', async () => {
    const components = createBlockComponentRegistry()
    const block: Block = {
      id: 'blk_late',
      type: 'custom',
      data: { name: 'late-card', payload: {} },
    }
    const wrapper = mount(ConversationProvider, {
      props: { transport: new MockTransport({ delayMs: 0 }), blockComponents: components },
      slots: { default: () => h(BlockRenderer, { block }) },
    })
    expect(wrapper.find('[data-custom-name="late-card"]').exists()).toBe(true)
    components.register(
      'late-card',
      defineComponent({
        props: { block: { type: Object, required: true } },
        setup: () => () => h('div', { class: 'late' }),
      }),
    )
    await nextTick()
    expect(wrapper.find('.late').exists()).toBe(true)
    wrapper.unmount()
  })
})
