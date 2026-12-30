import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import { ConversationEngine } from '../src/conversation/engine'
import { ActionRegistry } from '../src/registries/action-registry'
import { createId } from '../src/id'
import type { Transport } from '../src/transport/types'

function assistantStream(messageId: string, content = 'ok'): StreamEvent[] {
  const blockId = createId('blk')
  return [
    {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    {
      type: 'block.append',
      messageId,
      block: { id: blockId, type: 'text', data: { content } },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

describe('F02.1 R1 immutable confirmation binding', () => {
  test('mutating getInvocation payload does not change executed intent', async () => {
    const registry = new ActionRegistry()
    const seen: unknown[] = []
    registry.register('xfer', {
      requiresConfirmation: true,
      authorize: () => true,
      payloadSchema: z.object({ amount: z.number(), to: z.string() }),
      handler: async (req) => {
        seen.push(req.payload)
        return { actionId: 'xfer', status: 'ok' }
      },
    })
    const messageId = createId('msg')
    const pending = await registry.execute({
      actionId: 'xfer',
      messageId,
      payload: { amount: 10, to: 'alice' },
    })
    const view = registry.getInvocation(pending.invocationId!)
    expect(view).toBeTruthy()
    ;(view!.payload as { amount: number }).amount = 999
    ;(view!.payload as { to: string }).to = 'eve'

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
    expect(seen).toEqual([{ amount: 10, to: 'alice' }])
  })

  test('Zod transforms are applied once at bind time, not again on confirm', async () => {
    const seen: unknown[] = []
    const registry = new ActionRegistry()
    registry.register('norm', {
      requiresConfirmation: true,
      authorize: () => true,
      payloadSchema: z.object({
        n: z.coerce.number().transform((n) => n * 2),
      }),
      handler: async (req) => {
        seen.push(req.payload)
        return { actionId: 'norm', status: 'ok' }
      },
    })
    const eng = new ConversationEngine({
      conversationId: 'c-norm',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const messageId = createId('msg')
    const pending = await eng.runAction({
      actionId: 'norm',
      messageId,
      payload: { n: '3' },
    })
    expect(registry.getInvocation(pending.invocationId!)?.payload).toEqual({ n: 6 })
    const confirmed = await eng.confirmAction(pending.invocationId!)
    expect(confirmed.status).toBe('ok')
    // Bound payload was already transformed (3→6); confirm must not transform again (6→12).
    expect(seen).toEqual([{ n: 6 }])
  })
})

describe('F02.1 R2 confirmation invalidation', () => {
  test('clear/reset invalidate pending confirmations for this conversation only', async () => {
    const registry = new ActionRegistry()
    registry.register('delete', {
      requiresConfirmation: true,
      authorize: () => true,
      handler: async () => ({ actionId: 'delete', status: 'ok' }),
    })
    const a = new ConversationEngine({
      conversationId: 'conv-a',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const b = new ConversationEngine({
      conversationId: 'conv-b',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const pendingA = await a.runAction({ actionId: 'delete', messageId: 'm-a' })
    const pendingB = await b.runAction({ actionId: 'delete', messageId: 'm-b' })
    expect(pendingA.invocationId).toBeTruthy()
    expect(pendingB.invocationId).toBeTruthy()

    a.clear()
    expect(registry.getInvocation(pendingA.invocationId!)).toBeUndefined()
    expect(registry.getInvocation(pendingB.invocationId!)).toBeTruthy()
    expect(registry.has('delete')).toBe(true)

    const afterClear = await a.confirmAction(pendingA.invocationId!)
    expect(afterClear.status).toBe('error')

    const okB = await b.confirmAction(pendingB.invocationId!)
    expect(okB.status).toBe('ok')
  })

  test('retry invalidates pending actions for discarded assistant messages', async () => {
    const registry = new ActionRegistry()
    registry.register('delete', {
      requiresConfirmation: true,
      authorize: () => true,
      handler: async () => ({ actionId: 'delete', status: 'ok' }),
    })
    const messageId = createId('msg')
    let calls = 0
    const transport: Transport = {
      async *send() {
        calls += 1
        if (calls === 1) {
          for (const e of assistantStream(messageId, 'draft')) {
            yield e
          }
          return
        }
        for (const e of assistantStream(createId('msg'), 'retry')) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({
      conversationId: 'c-retry',
      transport,
      actionRegistry: registry,
    })
    await engine.send('hi')
    const pending = await engine.runAction({
      actionId: 'delete',
      messageId,
    })
    expect(pending.status).toBe('pending_confirmation')

    await engine.retry()
    expect(registry.getInvocation(pending.invocationId!)).toBeUndefined()
    expect((await engine.confirmAction(pending.invocationId!)).status).toBe('error')
    expect(engine.getMessages().some((m) => m.id === messageId)).toBe(false)
  })
})

describe('F02.1 R3 conversation isolation', () => {
  test('cancelAction cannot cancel another conversation invocation on shared registry', async () => {
    const registry = new ActionRegistry()
    registry.register('delete', {
      requiresConfirmation: true,
      authorize: () => true,
      handler: async () => ({ actionId: 'delete', status: 'ok' }),
    })
    const a = new ConversationEngine({
      conversationId: 'iso-a',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const b = new ConversationEngine({
      conversationId: 'iso-b',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const pending = await a.runAction({ actionId: 'delete', messageId: 'm1' })
    const cancelled = b.cancelAction(pending.invocationId!)
    expect(cancelled?.status).toBe('error')
    expect(cancelled?.message).toMatch(/conversation/i)
    expect(registry.getInvocation(pending.invocationId!)).toBeTruthy()
    expect((await a.confirmAction(pending.invocationId!)).status).toBe('ok')
  })

  test('in-flight dedupe is conversation-scoped', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const registry = new ActionRegistry()
    registry.register('slow', {
      handler: async (_req, ctx) => {
        if (ctx.conversationId === 'flight-a') {
          await gate
        }
        return { actionId: 'slow', status: 'ok' }
      },
    })
    const a = new ConversationEngine({
      conversationId: 'flight-a',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const b = new ConversationEngine({
      conversationId: 'flight-b',
      transport: { async *send() {} },
      actionRegistry: registry,
    })
    const first = a.runAction({ actionId: 'slow', messageId: 'm1' })
    await Promise.resolve()
    const other = await b.runAction({ actionId: 'slow', messageId: 'm1' })
    expect(other.status).toBe('ok')
    release()
    expect((await first).status).toBe('ok')
  })
})

describe('F02.1 R4 non-cooperative transport', () => {
  test('stop releases lock so retry/send work while transport hangs', async () => {
    let firstStarted!: () => void
    const started = new Promise<void>((r) => {
      firstStarted = r
    })
    let calls = 0
    const transport: Transport = {
      async *send() {
        calls += 1
        if (calls === 1) {
          const messageId = createId('msg')
          yield {
            type: 'message.start',
            messageId,
            role: 'assistant',
            protocolVersion: PROTOCOL_VERSION,
          } satisfies StreamEvent
          firstStarted()
          // Ignore abort forever — never yield again.
          await new Promise(() => {})
        }
        for (const e of assistantStream(createId('msg'), 'after-stop')) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({ transport })
    const sendPromise = engine.send('hang')
    await started
    engine.stop()
    // Must not throw "Cannot send while streaming" / locked.
    await engine.send('next')
    expect(engine.getStatus()).toBe('idle')
    expect(
      engine
        .getMessages()
        .some(
          (m) =>
            m.role === 'assistant' &&
            m.blocks.some((b) => b.type === 'text' && b.data.content === 'after-stop'),
        ),
    ).toBe(true)
    // Detached first send settles without unhandled rejection.
    await expect(sendPromise).resolves.toBeUndefined()
  })
})

describe('F02.1 R5 terminal stream states', () => {
  test('done sets idle immediately even if iterator stays open', async () => {
    const messageId = createId('msg')
    const blockId = createId('blk')
    let resolveIdle!: () => void
    const idleSeen = new Promise<void>((r) => {
      resolveIdle = r
    })
    const transport: Transport = {
      async *send(input) {
        yield {
          type: 'message.start',
          messageId,
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        } satisfies StreamEvent
        yield {
          type: 'block.append',
          messageId,
          block: { id: blockId, type: 'text', data: { content: 'final' } },
        } satisfies StreamEvent
        yield { type: 'message.complete', messageId } satisfies StreamEvent
        yield { type: 'done', messageId } satisfies StreamEvent
        // Stay open until abort; late event must not apply.
        await new Promise<void>((resolve) => {
          if (input.signal?.aborted) {
            resolve()
            return
          }
          input.signal?.addEventListener('abort', () => resolve(), { once: true })
        })
        yield {
          type: 'block.update',
          messageId,
          blockId,
          patch: { content: 'late' },
        } satisfies StreamEvent
      },
    }
    const engine = new ConversationEngine({ transport })
    engine.subscribe((s) => {
      if (s.status === 'idle' && s.messages.some((m) => m.id === messageId)) {
        resolveIdle()
      }
    })
    const sendPromise = engine.send('hi')
    await idleSeen
    expect(engine.getStatus()).toBe('idle')
    await sendPromise
    const assistant = engine.getMessages().find((m) => m.id === messageId)
    expect(assistant?.blocks[0]?.data).toEqual({ content: 'final' })
  })

  test('EOF without done keeps partial drafts and becomes idle', async () => {
    const messageId = createId('msg')
    const transport: Transport = {
      async *send() {
        yield {
          type: 'message.start',
          messageId,
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        } satisfies StreamEvent
        yield {
          type: 'block.append',
          messageId,
          block: { id: createId('blk'), type: 'text', data: { content: 'partial' } },
        } satisfies StreamEvent
        // EOF — no done.
      },
    }
    const engine = new ConversationEngine({ transport })
    await engine.send('hi')
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getError()).toBeNull()
    expect(engine.getMessages().find((m) => m.id === messageId)?.blocks[0]?.data).toEqual({
      content: 'partial',
    })
  })
})

describe('F02.1 R6 reentrant clear during notify', () => {
  test('clear inside subscriber after append prevents transport commit', async () => {
    const transport: Transport = {
      async *send() {
        for (const e of assistantStream(createId('msg'), 'should-not-appear')) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({ transport })
    let cleared = false
    engine.subscribe((snapshot) => {
      if (!cleared && snapshot.messages.some((m) => m.role === 'user')) {
        cleared = true
        engine.clear()
      }
    })
    await engine.send('wipe-me')
    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('idle')
    // Transport may have been skipped entirely, or started and aborted before commit.
    expect(engine.getMessages().every((m) => m.role !== 'assistant')).toBe(true)
  })
})

describe('F02.1 R7 action deduplication', () => {
  test('two pending calls for the same intention reuse one invocationId', async () => {
    const registry = new ActionRegistry()
    registry.register('delete', {
      requiresConfirmation: true,
      authorize: () => true,
      handler: async () => ({ actionId: 'delete', status: 'ok' }),
    })
    const messageId = createId('msg')
    const a = await registry.execute(
      { actionId: 'delete', messageId, payload: { id: '1' } },
      { conversationId: 'c1' },
    )
    const b = await registry.execute(
      { actionId: 'delete', messageId, payload: { id: '1' } },
      { conversationId: 'c1' },
    )
    expect(a.status).toBe('pending_confirmation')
    expect(b.status).toBe('pending_confirmation')
    expect(a.invocationId).toBe(b.invocationId)
  })

  test('failed in-flight lock does not leave orphan executing invocation', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const registry = new ActionRegistry()
    registry.register('slow', {
      requiresConfirmation: true,
      authorize: () => true,
      handler: async () => {
        await gate
        return { actionId: 'slow', status: 'ok' }
      },
    })
    const messageId = createId('msg')
    const pending = await registry.execute(
      { actionId: 'slow', messageId },
      { conversationId: 'c1' },
    )
    const first = registry.execute(
      {
        actionId: 'slow',
        messageId,
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: 'c1' },
    )
    // Allow first to acquire lock + mark executing.
    await Promise.resolve()
    const second = await registry.execute(
      {
        actionId: 'slow',
        messageId,
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: 'c1' },
    )
    expect(second.status).toBe('error')
    expect(second.message).toMatch(/in flight|not awaiting|consumed/i)
    release()
    expect((await first).status).toBe('ok')
    expect(registry.getInvocation(pending.invocationId!)).toBeUndefined()
  })
})
