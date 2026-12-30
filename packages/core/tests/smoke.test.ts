import { expect, test } from 'vitest'

import { CORE_PACKAGE, ConversationEngine, MockTransport, createId } from '../src/index'

test('CORE_PACKAGE export', () => {
  expect(CORE_PACKAGE).toBe('@convui/core')
})

test('createId produces non-empty protocol-compatible ids', () => {
  const id = createId('msg')
  expect(id.startsWith('msg_')).toBe(true)
  expect(id.length).toBeGreaterThan(4)
  expect(id.includes('\0')).toBe(false)
})

test('ConversationEngine + MockTransport smoke', async () => {
  const engine = new ConversationEngine({
    transport: new MockTransport({ delayMs: 0 }),
  })
  await engine.send('hi')
  expect(engine.getStatus()).toBe('idle')
  expect(engine.getMessages().length).toBeGreaterThanOrEqual(2)
})
