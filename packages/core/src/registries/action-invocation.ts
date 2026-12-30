import type { ActionRequest } from '@convui/protocol'

import { createId } from '../id'
import type { ActionInvocationStatus } from '../types'

export type ActionInvocationBinding = {
  invocationId: string
  conversationId: string
  actionId: string
  messageId: string
  blockId?: string
  /** Payload after host schema validation (structured clone). */
  payload: unknown
  status: ActionInvocationStatus
  createdAt: number
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const obj = v as Record<string, unknown>
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(obj).sort()) {
        sorted[key] = obj[key]
      }
      return sorted
    }
    return v
  })
}

/** Deep equality for JSON-compatible action payloads. */
export function payloadsEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a === undefined && b === undefined) return true
  try {
    return stableJson(a) === stableJson(b)
  } catch {
    return false
  }
}

export function clonePayload(payload: unknown): unknown {
  if (payload === undefined) return undefined
  if (typeof globalThis.structuredClone === 'function') {
    return globalThis.structuredClone(payload)
  }
  return JSON.parse(JSON.stringify(payload)) as unknown
}

export function inFlightKey(parts: {
  actionId: string
  messageId: string
  blockId?: string
}): string {
  return `${parts.actionId}\0${parts.messageId}\0${parts.blockId ?? ''}`
}

/**
 * Host-local confirmation + in-flight ledger for ActionRegistry (F02).
 * Not a distributed idempotency store — privileged ops still need backend control.
 */
export class ActionInvocationLedger {
  private readonly byId = new Map<string, ActionInvocationBinding>()
  private readonly inFlight = new Set<string>()

  createPending(input: {
    conversationId: string
    actionId: string
    messageId: string
    blockId?: string
    payload: unknown
  }): ActionInvocationBinding {
    const binding: ActionInvocationBinding = {
      invocationId: createId('inv'),
      conversationId: input.conversationId,
      actionId: input.actionId,
      messageId: input.messageId,
      ...(input.blockId !== undefined ? { blockId: input.blockId } : {}),
      payload: clonePayload(input.payload),
      status: 'pending_confirmation',
      createdAt: Date.now(),
    }
    this.byId.set(binding.invocationId, binding)
    return binding
  }

  get(invocationId: string): ActionInvocationBinding | undefined {
    return this.byId.get(invocationId)
  }

  mark(invocationId: string, status: ActionInvocationStatus): void {
    const binding = this.byId.get(invocationId)
    if (!binding) return
    binding.status = status
  }

  consume(invocationId: string): void {
    this.byId.delete(invocationId)
  }

  tryBeginInFlight(key: string): boolean {
    if (this.inFlight.has(key)) return false
    this.inFlight.add(key)
    return true
  }

  endInFlight(key: string): void {
    this.inFlight.delete(key)
  }

  clear(): void {
    this.byId.clear()
    this.inFlight.clear()
  }
}

export type ConfirmableRequest = ActionRequest & {
  invocationId?: string
  conversationId?: string
}
