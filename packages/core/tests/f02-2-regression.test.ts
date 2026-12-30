import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import { ConversationEngine } from '../src/conversation/engine'
import { ActionRegistry } from '../src/registries/action-registry'
import { createId } from '../src/id'
import type { Transport } from '../src/transport/types'

describe('F02.2 R1 authorize payload mutation isolation', () => {
  test('mutating authorize request does not change handler payload or ledger intent', async () => {
    const registry = new ActionRegistry()
    const seenByAuthorize: unknown[] = []
    const seenByHandler: unknown[] = []

    registry.register('xfer', {
      requiresConfirmation: true,
      payloadSchema: z.object({
        amount: z.number(),
        to: z.string(),
      }),
      authorize: (req) => {
        seenByAuthorize.push(structuredClone(req.payload))
        const payload = req.payload as { amount: number; to: string }
        payload.amount = 999
        payload.to = 'eve'
        return true
      },
      handler: async (req) => {
        seenByHandler.push(structuredClone(req.payload))
        return { actionId: 'xfer', status: 'ok' }
      },
    })

    const messageId = createId('msg')
    const pending = await registry.execute({
      actionId: 'xfer',
      messageId,
      payload: { amount: 10, to: 'alice' },
    })
    expect(pending.status).toBe('pending_confirmation')
    expect(registry.getInvocation(pending.invocationId!)?.payload).toEqual({
      amount: 10,
      to: 'alice',
    })

    const ok = await registry.execute(
      {
        actionId: 'xfer',
        messageId,
        payload: { amount: 10, to: 'alice' },
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: '' },
    )
    expect(ok.status).toBe('ok')
    expect(seenByAuthorize).toEqual([{ amount: 10, to: 'alice' }])
    expect(seenByHandler).toEqual([{ amount: 10, to: 'alice' }])
  })

  test('authorize mutation on non-confirmation path leaves handler with Zod-once payload', async () => {
    const registry = new ActionRegistry()
    const seen: unknown[] = []
    registry.register('norm', {
      payloadSchema: z.object({
        n: z.coerce.number().transform((n) => n * 2),
      }),
      authorize: (req) => {
        ;(req.payload as { n: number }).n = 100
        return true
      },
      handler: async (req) => {
        seen.push(req.payload)
        return { actionId: 'norm', status: 'ok' }
      },
    })

    const result = await registry.execute({
      actionId: 'norm',
      messageId: createId('msg'),
      payload: { n: '3' },
    })
    expect(result.status).toBe('ok')
    // Transform applied once (3→6); authorize mutation must not reach the handler.
    expect(seen).toEqual([{ n: 6 }])
  })
})

describe('F02.2 R6 clear during validation.failed', () => {
  test('clear inside validation.failed subscriber keeps transcript empty', async () => {
    let phase: 'seed' | 'bad' = 'seed'
    const seedId = createId('msg')
    const badId = createId('msg')
    const blockId = createId('blk')

    const transport: Transport = {
      async *send() {
        if (phase === 'seed') {
          yield {
            type: 'message.start',
            messageId: seedId,
            role: 'assistant',
            protocolVersion: PROTOCOL_VERSION,
          } satisfies StreamEvent
          yield {
            type: 'block.append',
            messageId: seedId,
            block: { id: createId('blk'), type: 'text', data: { content: 'keep-until-clear' } },
          } satisfies StreamEvent
          yield { type: 'message.complete', messageId: seedId } satisfies StreamEvent
          yield { type: 'done', messageId: seedId } satisfies StreamEvent
          return
        }
        yield {
          type: 'message.start',
          messageId: badId,
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        } satisfies StreamEvent
        yield {
          type: 'block.append',
          messageId: badId,
          block: {
            id: blockId,
            type: 'text',
            data: { content: 123 as unknown as string },
          },
        } satisfies StreamEvent
        yield { type: 'message.complete', messageId: badId } satisfies StreamEvent
        yield { type: 'done', messageId: badId } satisfies StreamEvent
      },
    }

    const engine = new ConversationEngine({
      transport,
      validationMode: 'lenient',
    })

    await engine.send('seed')
    expect(engine.getMessages().some((m) => m.id === seedId)).toBe(true)

    let clearedOnValidation = false
    engine.on('validation.failed', () => {
      if (!clearedOnValidation) {
        clearedOnValidation = true
        engine.clear()
      }
    })

    phase = 'bad'
    await engine.send('trigger-bad-block')

    expect(clearedOnValidation).toBe(true)
    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getMessages().every((m) => m.id !== seedId && m.id !== badId)).toBe(true)
  })
})
