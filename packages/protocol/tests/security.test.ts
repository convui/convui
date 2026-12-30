import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_LIMITS,
  actionItemSchema,
  actionRequestSchema,
  actionResultSchema,
  blockUpdateEventSchema,
  customBlockSchema,
  inspectUntrustedJson,
  jsonStringLiteralBytes,
  messageSchema,
  sanitizePatch,
  validateMessage,
  validateStreamEvent,
} from '../src'

describe('security hardening', () => {
  it('rejects dangerous keys in inspectUntrustedJson', () => {
    // Use JSON.parse so __proto__ is an own property (object literals set the prototype).
    const result = inspectUntrustedJson(JSON.parse('{"safe":1,"__proto__":{"polluted":true}}'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === 'dangerous_key')).toBe(true)
    }
  })

  it('rejects circular references', () => {
    const circular: Record<string, unknown> = { a: 1 }
    circular.self = circular
    const result = inspectUntrustedJson(circular)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === 'circular')).toBe(true)
    }
  })

  it('allows shared DAG references but not cycles', () => {
    const shared = { x: 1 }
    const dag = { a: shared, b: shared }
    const ok = inspectUntrustedJson(dag)
    expect(ok.ok).toBe(true)

    const cyclic: Record<string, unknown> = { a: shared }
    ;(shared as { back?: unknown }).back = cyclic
    const bad = inspectUntrustedJson(cyclic)
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.errors.some((e) => e.code === 'circular')).toBe(true)
    }
  })

  it('does not invoke getters or toJSON during inspection', () => {
    let getterCalls = 0
    let toJsonCalls = 0
    const obj: Record<string, unknown> = { safe: 1 }
    Object.defineProperty(obj, 'evil', {
      enumerable: true,
      get() {
        getterCalls += 1
        return 42
      },
    })
    Object.defineProperty(obj, 'toJSON', {
      enumerable: true,
      value() {
        toJsonCalls += 1
        return { hijacked: true }
      },
    })

    const result = inspectUntrustedJson(obj)
    expect(getterCalls).toBe(0)
    expect(toJsonCalls).toBe(0)
    expect(result.ok).toBe(false)
  })

  it('reads array indexes via descriptors (no index getters)', () => {
    let getterCalls = 0
    const arr: unknown[] = ['ok']
    Object.defineProperty(arr, '0', {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1
        return 'secret'
      },
    })
    const result = inspectUntrustedJson(arr)
    expect(getterCalls).toBe(0)
    expect(result.ok).toBe(false)
  })

  it('rejects Date, Map, Set, and custom prototypes', () => {
    expect(inspectUntrustedJson(new Date()).ok).toBe(false)
    expect(inspectUntrustedJson(new Map()).ok).toBe(false)
    expect(inspectUntrustedJson(new Set([1])).ok).toBe(false)
    class Box {
      x = 1
    }
    expect(inspectUntrustedJson(new Box()).ok).toBe(false)
  })

  it('rejects dangerous own keys on arrays', () => {
    const arr: unknown[] = [1]
    Object.defineProperty(arr, '__proto__', {
      value: { polluted: true },
      enumerable: true,
      configurable: true,
      writable: true,
    })
    // Prefer JSON.parse form when defineProperty is awkward for __proto__
    const viaJson = JSON.parse('[1]') as unknown[]
    Object.defineProperty(viaJson, 'constructor', {
      value: { name: 'Evil' },
      enumerable: true,
      configurable: true,
      writable: true,
    })
    expect(inspectUntrustedJson(viaJson).ok).toBe(false)
  })

  it('counts escaped characters and enforces maxBytes on empty containers', () => {
    const escaped = inspectUntrustedJson('a"b\\c', { maxBytes: 10 })
    // "a\"b\\c" => quotes(2) + a + \" + b + \\ + c = 8 code units in JSON
    expect(escaped.ok).toBe(true)
    if (escaped.ok) {
      expect(escaped.bytes).toBe(JSON.stringify('a"b\\c').length)
    }

    expect(inspectUntrustedJson({}, { maxBytes: 1 }).ok).toBe(false)
    expect(inspectUntrustedJson([], { maxBytes: 1 }).ok).toBe(false)
    expect(inspectUntrustedJson({}, { maxBytes: 2 }).ok).toBe(true)
  })

  it('jsonStringLiteralBytes matches JSON.stringify for surrogates and pairs', () => {
    const loneHigh = String.fromCharCode(0xd800)
    const loneLow = String.fromCharCode(0xdc00)
    const pair = '😀' // U+1F600 — valid surrogate pair

    expect(jsonStringLiteralBytes(loneHigh)).toBe(JSON.stringify(loneHigh).length)
    expect(jsonStringLiteralBytes(loneLow)).toBe(JSON.stringify(loneLow).length)
    expect(jsonStringLiteralBytes(pair)).toBe(JSON.stringify(pair).length)
    expect(jsonStringLiteralBytes(loneHigh)).toBe(8) // "\ud800"
    expect(jsonStringLiteralBytes(pair)).toBe(4) // quotes + 2 code units

    expect(jsonStringLiteralBytes('a"b\\c')).toBe(JSON.stringify('a"b\\c').length)
    expect(jsonStringLiteralBytes('a\nb')).toBe(JSON.stringify('a\nb').length)
  })

  it('rejects custom names that collide with native block types', () => {
    const parsed = customBlockSchema.safeParse({
      id: 'c1',
      type: 'custom',
      data: { name: 'text', payload: {} },
    })
    expect(parsed.success).toBe(false)
  })

  it('rejects oversized messages in preflight', () => {
    const huge = 'x'.repeat(PROTOCOL_LIMITS.maxMessageBytes + 10)
    const result = validateMessage({
      id: 'msg_1',
      role: 'assistant',
      protocolVersion: 1,
      blocks: [{ id: 'b1', type: 'text', data: { content: huge } }],
    })
    expect(result.success).toBe(false)
  })

  it('rejects dangerous keys and identity fields in patches', () => {
    const proto = sanitizePatch(JSON.parse('{"__proto__":{"x":1},"label":"ok"}'))
    expect(proto.ok).toBe(false)

    const identity = sanitizePatch({ id: 'hijack', content: 'x' })
    expect(identity.ok).toBe(false)

    const ok = sanitizePatch({ content: 'hello' })
    expect(ok.ok).toBe(true)
  })

  it('rejects oversized / dangerous action payloads', () => {
    const huge = actionItemSchema.safeParse({
      id: 'a1',
      label: 'Go',
      payload: { blob: 'y'.repeat(PROTOCOL_LIMITS.maxActionPayloadBytes + 1) },
    })
    expect(huge.success).toBe(false)

    const dangerous = actionRequestSchema.safeParse({
      actionId: 'a1',
      messageId: 'm1',
      payload: JSON.parse('{"__proto__":{"admin":true}}'),
    })
    expect(dangerous.success).toBe(false)
  })

  it('rejects oversized ActionResult.data', () => {
    const result = actionResultSchema.safeParse({
      actionId: 'a1',
      status: 'ok',
      data: { blob: 'z'.repeat(PROTOCOL_LIMITS.maxActionResultDataBytes + 1) },
    })
    expect(result.success).toBe(false)
  })

  it('rejects oversized stream events and unsafe patches via schema', () => {
    const badPatch = blockUpdateEventSchema.safeParse({
      type: 'block.update',
      messageId: 'm1',
      blockId: 'b1',
      patch: JSON.parse('{"__proto__":{"x":1}}'),
    })
    expect(badPatch.success).toBe(false)

    const typePatch = blockUpdateEventSchema.safeParse({
      type: 'block.update',
      messageId: 'm1',
      blockId: 'b1',
      patch: { type: 'markdown', content: 'x' },
    })
    expect(typePatch.success).toBe(false)

    const event = validateStreamEvent({
      type: 'error',
      code: 'x',
      message: 'ok',
    })
    expect(event.success).toBe(true)
  })

  it('rejects custom payloads with dangerous keys', () => {
    const parsed = customBlockSchema.safeParse({
      id: 'c1',
      type: 'custom',
      data: {
        name: 'card',
        payload: JSON.parse('{"constructor":{"name":"Evil"}}'),
      },
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts a valid bounded message', () => {
    const parsed = messageSchema.safeParse({
      id: 'msg_ok',
      role: 'user',
      protocolVersion: 1,
      blocks: [{ id: 'b1', type: 'text', data: { content: 'hi' } }],
    })
    expect(parsed.success).toBe(true)
  })
})
