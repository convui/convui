import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { BlockRegistry } from '../src/registries/block-registry'
import { ActionRegistry } from '../src/registries/action-registry'

describe('BlockRegistry', () => {
  test('register / get / has / list', () => {
    const registry = new BlockRegistry()
    expect(registry.has('chart')).toBe(false)

    const schema = z.object({ series: z.array(z.number()) })
    registry.register('chart', { schema, meta: { label: 'Chart' } })

    expect(registry.has('chart')).toBe(true)
    expect(registry.get('chart')?.meta).toEqual({ label: 'Chart' })
    expect(registry.get('chart')?.schema).toBe(schema)
    expect(registry.list()).toEqual([
      { type: 'chart', registration: { schema, meta: { label: 'Chart' } } },
    ])

    expect(registry.unregister('chart')).toBe(true)
    expect(registry.has('chart')).toBe(false)
  })

  test('rejects empty type', () => {
    const registry = new BlockRegistry()
    expect(() => registry.register('')).toThrow()
  })
})

describe('ActionRegistry register/get', () => {
  test('register and list', () => {
    const registry = new ActionRegistry()
    const handler = async () => ({ actionId: 'a', status: 'ok' as const })
    registry.register('a', { handler })
    expect(registry.has('a')).toBe(true)
    expect(registry.get('a')?.handler).toBe(handler)
    expect(registry.list()).toHaveLength(1)
    registry.clear()
    expect(registry.list()).toHaveLength(0)
  })
})
