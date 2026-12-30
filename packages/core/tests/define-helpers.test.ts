import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { ActionRegistry } from '../src/registries/action-registry'
import { BlockRegistry } from '../src/registries/block-registry'
import { defineAction } from '../src/registries/define-action'
import { defineBlock } from '../src/registries/define-block'
import { createId } from '../src/id'

describe('defineAction / defineBlock', () => {
  test('defineAction infers payload and validates at runtime', async () => {
    const registry = new ActionRegistry()
    registry.register(
      'ship',
      defineAction({
        payloadSchema: z.object({ sku: z.string() }),
        handler: (req) => ({
          actionId: req.actionId,
          status: 'ok',
          data: { sku: req.payload?.sku },
        }),
      }),
    )

    const ok = await registry.execute({
      actionId: 'ship',
      messageId: createId('msg'),
      payload: { sku: 'ABC' },
    })
    expect(ok.status).toBe('ok')
    expect(ok.data).toEqual({ sku: 'ABC' })

    const bad = await registry.execute({
      actionId: 'ship',
      messageId: createId('msg'),
      payload: { sku: 1 },
    })
    expect(bad.status).toBe('error')
  })

  test('defineBlock stores schema on BlockRegistry', () => {
    const registry = new BlockRegistry()
    const schema = z.object({ title: z.string() })
    registry.register(
      'hero',
      defineBlock({
        schema,
        meta: { label: 'Hero' },
      }),
    )
    expect(registry.get('hero')?.schema).toBe(schema)
    expect(registry.get('hero')?.meta).toEqual({ label: 'Hero' })
  })
})
