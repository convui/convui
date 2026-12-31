import {
  ActionRegistry,
  ConversationEngine,
  MockTransport,
  defineAction,
  defineBlock,
} from '@convui/core'
import {
  PROTOCOL_VERSION,
  isBlockType,
  isStreamEventType,
  type Block,
  type StreamEvent,
  validateStreamEvent,
} from '@convui/protocol'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'

const require = createRequire(import.meta.url)

/** Compiled JavaScript files of a package's dist directory. */
function distFiles(pkg: string): string[] {
  const dist = join(dirname(require.resolve(`${pkg}/package.json`)), 'dist')
  return readdirSync(dist, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.js'))
    .map((file) => join(dist, file))
}

describe('core without Vue', () => {
  test.each([['@convui/protocol'], ['@convui/core']])('%s dist never imports vue', (pkg) => {
    const files = distFiles(pkg)
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toMatch(
        /(?:from\s*|import\s*\(\s*|require\(\s*)['"](?:vue|@vue\/[^'"]+|@convui\/vue)['"]/,
      )
    }
  })

  test('ConversationEngine + MockTransport works with no vue import', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0, scenario: 'success' }),
      conversationId: 'api-contracts-core',
    })

    await engine.send('hello from contracts')
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getMessages().length).toBeGreaterThanOrEqual(2)
    expect(engine.conversationId).toBe('api-contracts-core')
  })

  test('defineAction + confirmation host flow', async () => {
    const registry = new ActionRegistry()
    const refund = defineAction({
      payloadSchema: z.object({ orderId: z.string().min(1) }),
      requiresConfirmation: true,
      handler: (req) => ({
        actionId: req.actionId,
        status: 'ok' as const,
        data: { refunded: req.payload?.orderId },
      }),
    })
    registry.register('refund', refund)

    const pending = await registry.execute(
      {
        actionId: 'refund',
        messageId: 'msg_1',
        payload: { orderId: 'ord_9' },
      },
      { conversationId: 'c1' },
    )
    expect(pending.status).toBe('pending_confirmation')
    expect(pending.invocationId).toBeTruthy()

    const confirmed = await registry.execute(
      {
        actionId: 'refund',
        messageId: 'msg_1',
        payload: { orderId: 'ord_9' },
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: 'c1' },
    )
    expect(confirmed.status).toBe('ok')
    expect(confirmed.data).toEqual({ refunded: 'ord_9' })
  })

  test('defineBlock registers custom schema metadata', () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    const schema = z.object({ title: z.string(), price: z.number() })
    engine.getBlockRegistry().register(
      'product-card',
      defineBlock({
        schema,
        meta: { label: 'Product' },
      }),
    )
    expect(engine.getBlockRegistry().has('product-card')).toBe(true)
    expect(engine.getBlockRegistry().get('product-card')?.meta).toEqual({ label: 'Product' })
  })

  test('block and stream event narrowing', () => {
    const block: Block = {
      id: 'blk_1',
      type: 'text',
      data: { content: 'hi' },
    }
    expect(isBlockType(block, 'text')).toBe(true)
    if (isBlockType(block, 'text')) {
      expect(block.data.content).toBe('hi')
    }

    const raw: StreamEvent = {
      type: 'message.start',
      messageId: 'msg_1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    }
    const parsed = validateStreamEvent(raw)
    expect(parsed.success).toBe(true)
    if (parsed.success && isStreamEventType(parsed.data, 'message.start')) {
      expect(parsed.data.role).toBe('assistant')
    }
  })
})
