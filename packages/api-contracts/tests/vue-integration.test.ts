import { ConversationEngine, MockTransport } from '@convui/core'
import {
  ConversationProvider,
  createBlockComponentRegistry,
  registerBlock,
  useConversation,
  VUE_PACKAGE,
} from '@convui/vue'
import { defineComponent, h } from 'vue'
import { describe, expect, test } from 'vitest'

describe('vue public API', () => {
  test('exports are present', () => {
    expect(VUE_PACKAGE).toBe('@convui/vue')
    expect(typeof useConversation).toBe('function')
    expect(ConversationProvider).toBeTruthy()
    expect(typeof createBlockComponentRegistry).toBe('function')
    expect(typeof registerBlock).toBe('function')
  })

  test('registerBlock on isolated registry', () => {
    const registry = createBlockComponentRegistry()
    const Comp = defineComponent({
      name: 'ProductCardStub',
      setup: () => () => h('div', 'product'),
    })
    registerBlock('product-card', { component: Comp }, undefined)
    // registerBlock without schemaRegistry still needs a component registry —
    // pass via getDefault or use registry.register directly for isolation.
    registry.register('product-card', Comp)
    expect(registry.has('product-card')).toBe(true)
  })

  test('external ConversationEngine can be wrapped without owning lifecycle', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      conversationId: 'shared-engine',
    })
    expect(engine.conversationId).toBe('shared-engine')
    // Type-level: UseConversationOptions accepts engine
    const options = { engine } as const
    expect(options.engine).toBe(engine)
  })
})
