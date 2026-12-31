/**
 * F03.1 regressions — ActionRegistry type-safety follow-ups (R2) and
 * defineBlock schema preservation (R3). Type-level inference fixtures live in
 * `@convui/api-contracts` (compiled dist); these tests cover runtime behaviour.
 */
import { describe, expect, expectTypeOf, test } from 'vitest'
import { z } from 'zod'

import { ConversationEngine } from '../src/conversation/engine'
import { createId } from '../src/id'
import { ActionRegistry } from '../src/registries/action-registry'
import { BlockRegistry } from '../src/registries/block-registry'
import {
  defineAction,
  type ActionRegistration,
  type InferActionPayload,
} from '../src/registries/define-action'
import {
  defineBlock,
  type InferBlockInput,
  type InferBlockPayload,
} from '../src/registries/define-block'
import { MockTransport } from '../src/transport/mock'

function engineWith(registry: ActionRegistry, conversationId = 'f031') {
  return new ConversationEngine({
    transport: new MockTransport({ delayMs: 0 }),
    actionRegistry: registry,
    conversationId,
  })
}

describe('F03.1 R2 registration replacement with pending confirmations', () => {
  test('replacing a registration invalidates pending intents (new handler never runs)', async () => {
    const registry = new ActionRegistry()
    const calls: string[] = []
    registry.register(
      'transfer',
      defineAction({
        payloadSchema: z.object({ amount: z.number() }),
        requiresConfirmation: true,
        handler: (req) => {
          calls.push(`v1:${req.payload?.amount}`)
          return { actionId: req.actionId, status: 'ok' }
        },
      }),
    )
    const engine = engineWith(registry)
    const messageId = createId('msg')
    const pending = await engine.runAction({
      actionId: 'transfer',
      messageId,
      payload: { amount: 10 },
    })
    expect(pending.status).toBe('pending_confirmation')
    const invocationId = pending.invocationId!

    // Incompatible replacement: the old intent ({ amount }) must not reach it.
    registry.register(
      'transfer',
      defineAction({
        payloadSchema: z.object({ to: z.string() }),
        requiresConfirmation: true,
        handler: (req) => {
          calls.push(`v2:${req.payload?.to}`)
          return { actionId: req.actionId, status: 'ok' }
        },
      }),
    )

    expect(registry.getInvocation(invocationId)).toBeUndefined()
    const confirmed = await engine.confirmAction(invocationId)
    expect(confirmed.status).toBe('error')
    expect(calls).toEqual([])

    // A forged confirmed execute with the stale id is rejected as well.
    const forged = await registry.execute(
      {
        actionId: 'transfer',
        messageId,
        payload: { amount: 10 },
        confirmed: true,
        invocationId,
      },
      { conversationId: 'f031' },
    )
    expect(forged.status).toBe('error')
    expect(calls).toEqual([])
  })

  test('unregister invalidates pending confirmations', async () => {
    const registry = new ActionRegistry()
    let ran = 0
    registry.register('delete', {
      requiresConfirmation: true,
      handler: () => {
        ran += 1
        return { actionId: 'delete', status: 'ok' }
      },
    })
    const engine = engineWith(registry)
    const pending = await engine.runAction({ actionId: 'delete', messageId: createId('msg') })
    expect(pending.status).toBe('pending_confirmation')

    expect(registry.unregister('delete')).toBe(true)
    expect(registry.getInvocation(pending.invocationId!)).toBeUndefined()

    // Re-registering the same id later must not resurrect the old intent.
    registry.register('delete', {
      requiresConfirmation: true,
      handler: () => {
        ran += 100
        return { actionId: 'delete', status: 'ok' }
      },
    })
    const result = await engine.confirmAction(pending.invocationId!)
    expect(result.status).toBe('error')
    expect(ran).toBe(0)
  })

  test('re-registering the same registration object keeps pending confirmations', async () => {
    const registry = new ActionRegistry()
    const seen: unknown[] = []
    const action = defineAction({
      payloadSchema: z.object({ id: z.string() }),
      requiresConfirmation: true,
      handler: (req) => {
        seen.push(req.payload)
        return { actionId: req.actionId, status: 'ok' }
      },
    })
    registry.register('archive', action)
    const engine = engineWith(registry)
    const pending = await engine.runAction({
      actionId: 'archive',
      messageId: createId('msg'),
      payload: { id: 'a1' },
    })
    registry.register('archive', action)
    expect(registry.getInvocation(pending.invocationId!)).toBeDefined()
    const ok = await engine.confirmAction(pending.invocationId!)
    expect(ok.status).toBe('ok')
    expect(seen).toEqual([{ id: 'a1' }])
  })

  test('replacement only invalidates the replaced action id', async () => {
    const registry = new ActionRegistry()
    registry.register('a', {
      requiresConfirmation: true,
      handler: () => ({ actionId: 'a', status: 'ok' }),
    })
    registry.register('b', {
      requiresConfirmation: true,
      handler: () => ({ actionId: 'b', status: 'ok' }),
    })
    const engine = engineWith(registry)
    const pa = await engine.runAction({ actionId: 'a', messageId: createId('msg') })
    const pb = await engine.runAction({ actionId: 'b', messageId: createId('msg') })

    registry.register('a', {
      requiresConfirmation: true,
      handler: () => ({ actionId: 'a', status: 'ok' }),
    })

    expect(registry.getInvocation(pa.invocationId!)).toBeUndefined()
    expect(registry.getInvocation(pb.invocationId!)).toBeDefined()
    expect((await engine.confirmAction(pb.invocationId!)).status).toBe('ok')
  })
})

describe('F03.1 R2 schema output reaches handlers once', () => {
  test('transform output is bound at pending time and not re-applied on confirm', async () => {
    const registry = new ActionRegistry()
    let transforms = 0
    const seenByAuthorize: unknown[] = []
    const seenByHandler: unknown[] = []
    registry.register(
      'charge',
      defineAction({
        payloadSchema: z.object({
          cents: z.string().transform((value) => {
            transforms += 1
            return Number(value) * 100
          }),
        }),
        requiresConfirmation: true,
        authorize: (req) => {
          seenByAuthorize.push(req.payload)
          return true
        },
        handler: (req) => {
          seenByHandler.push(req.payload)
          return { actionId: req.actionId, status: 'ok', data: { cents: req.payload?.cents } }
        },
      }),
    )
    const engine = engineWith(registry)
    const pending = await engine.runAction({
      actionId: 'charge',
      messageId: createId('msg'),
      payload: { cents: '3' },
    })
    expect(pending.status).toBe('pending_confirmation')
    expect(registry.getInvocation(pending.invocationId!)?.payload).toEqual({ cents: 300 })

    const ok = await engine.confirmAction(pending.invocationId!)
    expect(ok.status).toBe('ok')
    expect(ok.data).toEqual({ cents: 300 })
    expect(transforms).toBe(1)
    expect(seenByAuthorize).toEqual([{ cents: 300 }])
    expect(seenByHandler).toEqual([{ cents: 300 }])
  })

  test('invalid payloads are rejected before any binding is created', async () => {
    const registry = new ActionRegistry()
    let ran = false
    registry.register(
      'refund',
      defineAction({
        payloadSchema: z.object({ orderId: z.string().min(1) }),
        requiresConfirmation: true,
        handler: () => {
          ran = true
          return { actionId: 'refund', status: 'ok' }
        },
      }),
    )
    const result = await registry.execute({
      actionId: 'refund',
      messageId: createId('msg'),
      payload: { orderId: 42 },
    })
    expect(result.status).toBe('error')
    expect(result.invocationId).toBeUndefined()
    expect(ran).toBe(false)
  })

  test('actions without a schema receive the raw payload as unknown (cloned)', async () => {
    const registry = new ActionRegistry()
    const original = { nested: { n: 1 } }
    let received: unknown
    registry.register('echo', {
      handler: (req) => {
        received = req.payload
        return { actionId: 'echo', status: 'ok' }
      },
    })
    const result = await registry.execute({
      actionId: 'echo',
      messageId: createId('msg'),
      payload: original,
    })
    expect(result.status).toBe('ok')
    expect(received).toEqual(original)
    expect(received).not.toBe(original)
  })

  test('get/list expose the registration without a typed payload contract', () => {
    const registry = new ActionRegistry()
    const schema = z.object({ sku: z.string() })
    const ship = defineAction({
      payloadSchema: schema,
      requiresConfirmation: true,
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    registry.register('ship', ship)

    const view = registry.get('ship')
    expect(view?.handler).toBe(ship.handler)
    expect(view?.payloadSchema).toBe(schema)
    expect(view?.requiresConfirmation).toBe(true)
    expect(registry.list().map((entry) => entry.actionId)).toEqual(['ship'])

    // Handlers from get() only accept a `never` payload (erased type).
    expectTypeOf(view!.handler).parameter(0).toHaveProperty('payload').toEqualTypeOf<undefined>()
  })

  test('inference helpers follow the schema output', () => {
    const _action = defineAction({
      payloadSchema: z.object({ n: z.string().transform(Number) }),
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    expectTypeOf<InferActionPayload<typeof _action>>().toEqualTypeOf<{ n: number }>()

    const untyped = defineAction({
      handler: (req) => ({ actionId: req.actionId, status: 'ok', data: req.payload }),
    })
    expectTypeOf<InferActionPayload<typeof untyped>>().toBeUnknown()
    expectTypeOf(untyped).toEqualTypeOf<ActionRegistration>()
  })
})

describe('F03.1 R3 defineBlock preserves the concrete schema', () => {
  test('schema identity and payload inference', () => {
    const schema = z.object({
      title: z.string(),
      price: z.number(),
      currency: z.string().default('USD'),
    })
    const productCard = defineBlock({ schema, meta: { label: 'Product' } })
    expect(productCard.schema).toBe(schema)

    expectTypeOf(productCard.schema).toEqualTypeOf<typeof schema>()
    expectTypeOf<InferBlockPayload<typeof productCard>>().toEqualTypeOf<{
      title: string
      price: number
      currency: string
    }>()
    expectTypeOf<InferBlockInput<typeof productCard>>().toEqualTypeOf<{
      title: string
      price: number
      currency?: string | undefined
    }>()

    const registry = new BlockRegistry()
    registry.register('product-card', productCard)
    expect(registry.get('product-card')?.schema).toBe(schema)

    const parsed = productCard.schema.safeParse({ title: 'Mug', price: 12 })
    expect(parsed.success && parsed.data.currency).toBe('USD')
  })

  test('defineBlock without schema stays compatible', () => {
    const meta = defineBlock({ meta: { label: 'Note' } })
    expectTypeOf<InferBlockPayload<typeof meta>>().toBeUnknown()
    const registry = new BlockRegistry()
    registry.register('note', meta)
    expect(registry.get('note')?.schema).toBeUndefined()
  })
})

describe('F03.1 R1 support: engine exposes validation mode', () => {
  test('getValidationMode reflects constructor option', () => {
    expect(new ConversationEngine({ transport: new MockTransport() }).getValidationMode()).toBe(
      'strict',
    )
    expect(
      new ConversationEngine({
        transport: new MockTransport(),
        validationMode: 'lenient',
      }).getValidationMode(),
    ).toBe('lenient')
  })
})
