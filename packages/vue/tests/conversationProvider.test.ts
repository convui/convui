/**
 * F03.1 R1 — ConversationProvider runtime configuration validation.
 */
import {
  ActionRegistry,
  BlockRegistry,
  ConversationEngine,
  MockTransport,
  type Transport,
} from '@convui/core'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { describe, expect, test } from 'vitest'

import {
  ConversationProvider,
  createBlockComponentRegistry,
  useConversationContext,
  type ConversationContext,
} from '../src/index'
import { resolveConversationProviderOptions } from '../src/components/ConversationProvider'

type ProviderProps = Record<string, unknown>

/** Mount a provider and capture the conversation context exposed to children. */
function mountProvider(props: ProviderProps, options: { silent?: boolean } = {}) {
  const captured: { slot?: ConversationContext; injected?: ConversationContext } = {}
  const Child = defineComponent({
    setup() {
      captured.injected = useConversationContext()
      return () => h('div', { 'data-child': true })
    },
  })
  const wrapper = mount(ConversationProvider, {
    props,
    ...(options.silent ? { global: { config: { warnHandler: () => {} } } } : {}),
    slots: {
      default: ({ conversation }: { conversation: ConversationContext }) => {
        captured.slot = conversation
        return h(Child)
      },
    },
  })
  return { wrapper, captured }
}

/** Mount and return the setup error (Vue rethrows setup errors in dev/test). */
function mountError(props: ProviderProps): unknown {
  try {
    const { wrapper } = mountProvider(props, { silent: true })
    wrapper.unmount()
  } catch (err) {
    return err
  }
  return undefined
}

describe('ConversationProvider validation (F03.1 R1)', () => {
  test('valid: transport creates an owned engine', () => {
    const transport = new MockTransport({ delayMs: 0 })
    const { wrapper, captured } = mountProvider({ transport, conversationId: 'p-transport' })
    expect(wrapper.find('[data-child]').exists()).toBe(true)
    expect(captured.slot).toBeDefined()
    expect(captured.injected).toBe(captured.slot)
    expect(captured.slot?.engine.conversationId).toBe('p-transport')
    wrapper.unmount()
  })

  test('valid: external engine is bound (registries authoritative)', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      conversationId: 'p-engine',
      validationMode: 'lenient',
    })
    const { wrapper, captured } = mountProvider({
      engine,
      blockRegistry: engine.getBlockRegistry(),
      actionRegistry: engine.getActionRegistry(),
      conversationId: 'p-engine',
      validationMode: 'lenient',
    })
    expect(captured.slot?.engine).toBe(engine)
    expect(captured.slot?.blockRegistry).toBe(engine.getBlockRegistry())
    expect(captured.slot?.actionRegistry).toBe(engine.getActionRegistry())
    wrapper.unmount()
  })

  test('valid: transport with host-provided registries and component registry', () => {
    const blockRegistry = new BlockRegistry()
    const actionRegistry = new ActionRegistry()
    const blockComponents = createBlockComponentRegistry()
    const { wrapper, captured } = mountProvider({
      transport: new MockTransport({ delayMs: 0 }),
      blockRegistry,
      actionRegistry,
      blockComponents,
    })
    expect(captured.slot?.blockRegistry).toBe(blockRegistry)
    expect(captured.slot?.actionRegistry).toBe(actionRegistry)
    expect(captured.slot?.blockComponents).toBe(blockComponents)
    wrapper.unmount()
  })

  test('invalid: engine and transport together are rejected (not silently dropped)', () => {
    const engine = new ConversationEngine({ transport: new MockTransport({ delayMs: 0 }) })
    const err = mountError({ engine, transport: new MockTransport({ delayMs: 0 }) })
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toMatch(/either `engine` or `transport`, not both/)
  })

  test('invalid: neither engine nor transport is rejected', () => {
    const err = mountError({ conversationId: 'nothing' })
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toMatch(/requires `transport` or `engine`/)
  })

  test('invalid: explicit null engine/transport counts as missing', () => {
    const err = mountError({ engine: null, transport: null })
    expect((err as Error).message).toMatch(/requires `transport` or `engine`/)
  })

  test('invalid: external engine with conflicting registries / id / mode', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      conversationId: 'owned-id',
    })
    expect((mountError({ engine, blockRegistry: new BlockRegistry() }) as Error).message).toMatch(
      /blockRegistry option conflicts/,
    )
    expect((mountError({ engine, actionRegistry: new ActionRegistry() }) as Error).message).toMatch(
      /actionRegistry option conflicts/,
    )
    expect((mountError({ engine, conversationId: 'other-id' }) as Error).message).toMatch(
      /conversationId option conflicts/,
    )
    expect((mountError({ engine, validationMode: 'lenient' }) as Error).message).toMatch(
      /validationMode option conflicts/,
    )
  })

  test('invalid: a validation-mode typo is rejected, not downgraded to lenient (M1)', () => {
    const err = mountError({
      transport: new MockTransport({ delayMs: 0 }),
      validationMode: 'Strict',
    })
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toMatch(/validationMode must be "strict" or "lenient"/)
  })

  test('the validation-mode prop has a runtime validator (M1)', () => {
    const validator = (
      ConversationProvider.props as { validationMode: { validator: (v: unknown) => boolean } }
    ).validationMode.validator
    expect(['strict', 'lenient', undefined].map(validator)).toEqual([true, true, true])
    expect(['Strict', 'off', 1].map(validator)).toEqual([false, false, false])
  })

  test('config changes after mount are reported, not silently ignored', async () => {
    const errors: unknown[] = []
    const transport = ref<Transport>(new MockTransport({ delayMs: 0 }))
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(ConversationProvider, { transport: transport.value }, { default: () => h('span') })
        },
      }),
      {
        global: {
          config: {
            errorHandler: (err) => {
              errors.push(err)
            },
          },
        },
      },
    )
    expect(errors).toHaveLength(0)
    transport.value = new MockTransport({ delayMs: 0 })
    await nextTick()
    await nextTick()
    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toMatch(/cannot change after mount/)
    wrapper.unmount()
  })

  test('parent re-render with the same props does not report a change', async () => {
    const errors: unknown[] = []
    const transport = new MockTransport({ delayMs: 0 })
    const tick = ref(0)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h('div', { 'data-tick': tick.value }, [
              h(ConversationProvider, { transport }, { default: () => h('span') }),
            ])
        },
      }),
      {
        global: {
          config: {
            errorHandler: (err) => {
              errors.push(err)
            },
          },
        },
      },
    )
    tick.value += 1
    await nextTick()
    await nextTick()
    expect(errors).toHaveLength(0)
    wrapper.unmount()
  })

  test('resolver returns discriminated options without casts', () => {
    const transport = new MockTransport({ delayMs: 0 })
    const engine = new ConversationEngine({ transport })

    const fromTransport = resolveConversationProviderOptions({ transport, conversationId: 'a' })
    expect(fromTransport.transport).toBe(transport)
    expect(fromTransport.engine).toBeUndefined()

    const fromEngine = resolveConversationProviderOptions({ engine, transport: undefined })
    expect(fromEngine.engine).toBe(engine)
    expect(fromEngine.transport).toBeUndefined()

    expect(() => resolveConversationProviderOptions({ engine, transport })).toThrow(/not both/)
    expect(() => resolveConversationProviderOptions({})).toThrow(/requires/)
  })
})
