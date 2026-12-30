import { BlockRegistry } from '@convui/core'
import { defineComponent, h } from 'vue'
import { describe, expect, test } from 'vitest'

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
