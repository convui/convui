import type { ActionRequest } from '@convui/protocol'

import { createId } from '../id'
import type { ActionInvocationStatus } from '../types'

export type ActionInvocationBinding<TIntent = unknown> = {
  invocationId: string
  conversationId: string
  actionId: string
  messageId: string
  blockId?: string
  /** Immutable validated payload snapshot (never expose live refs). */
  payload: unknown
  status: ActionInvocationStatus
  createdAt: number
  /** Intention key used for pending/in-flight deduplication. */
  intentKey: string
  /**
   * Opaque registry-owned intent bound to the registration that validated the
   * payload (F03.1). Never included in snapshots.
   */
  intent?: TIntent
}

/** Default max pending confirmation bindings retained in the ledger. */
export const DEFAULT_MAX_PENDING_INVOCATIONS = 256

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

export function clonePayload<T>(payload: T): T {
  if (payload === undefined) return payload
  if (typeof globalThis.structuredClone === 'function') {
    return globalThis.structuredClone(payload)
  }
  const copy: T = JSON.parse(JSON.stringify(payload))
  return copy
}

/**
 * Conversation-scoped intention key for pending + in-flight deduplication.
 * Includes a stable payload fingerprint so distinct intents stay distinct.
 */
export function intentKey(parts: {
  conversationId: string
  actionId: string
  messageId: string
  blockId?: string
  payload?: unknown
}): string {
  let payloadPart = ''
  try {
    payloadPart = parts.payload === undefined ? '' : stableJson(parts.payload)
  } catch {
    payloadPart = '\0unserializable'
  }
  return [
    parts.conversationId,
    parts.actionId,
    parts.messageId,
    parts.blockId ?? '',
    payloadPart,
  ].join('\0')
}

/** @deprecated Use intentKey — kept for callers that only need flight identity without payload. */
export function inFlightKey(parts: {
  conversationId?: string
  actionId: string
  messageId: string
  blockId?: string
}): string {
  return intentKey({
    conversationId: parts.conversationId ?? '',
    actionId: parts.actionId,
    messageId: parts.messageId,
    blockId: parts.blockId,
  })
}

/**
 * Host-local confirmation + in-flight ledger for ActionRegistry (F02.1).
 * Not a distributed idempotency store — privileged ops still need backend control.
 */
export class ActionInvocationLedger<TIntent = unknown> {
  private readonly byId = new Map<string, ActionInvocationBinding<TIntent>>()
  /** intentKey → invocationId for pending_confirmation bindings. */
  private readonly pendingByIntent = new Map<string, string>()
  private readonly inFlight = new Set<string>()
  private readonly maxPending: number

  constructor(options: { maxPendingInvocations?: number } = {}) {
    this.maxPending = Math.max(1, options.maxPendingInvocations ?? DEFAULT_MAX_PENDING_INVOCATIONS)
  }

  createPending(input: {
    conversationId: string
    actionId: string
    messageId: string
    blockId?: string
    payload: unknown
    intentKey: string
    intent?: TIntent
  }): ActionInvocationBinding<TIntent> {
    this.prunePendingIfNeeded()
    const binding: ActionInvocationBinding<TIntent> = {
      invocationId: createId('inv'),
      conversationId: input.conversationId,
      actionId: input.actionId,
      messageId: input.messageId,
      ...(input.blockId !== undefined ? { blockId: input.blockId } : {}),
      payload: clonePayload(input.payload),
      status: 'pending_confirmation',
      createdAt: Date.now(),
      intentKey: input.intentKey,
      ...(input.intent !== undefined ? { intent: input.intent } : {}),
    }
    this.byId.set(binding.invocationId, binding)
    this.pendingByIntent.set(input.intentKey, binding.invocationId)
    return binding
  }

  /** Snapshot view — payload is always a defensive clone. */
  getSnapshot(invocationId: string): ActionInvocationBinding<never> | undefined {
    const binding = this.byId.get(invocationId)
    if (!binding) return undefined
    return {
      invocationId: binding.invocationId,
      conversationId: binding.conversationId,
      actionId: binding.actionId,
      messageId: binding.messageId,
      ...(binding.blockId !== undefined ? { blockId: binding.blockId } : {}),
      payload: clonePayload(binding.payload),
      status: binding.status,
      createdAt: binding.createdAt,
      intentKey: binding.intentKey,
    }
  }

  /** Internal read — do not expose payload refs outside the registry. */
  getInternal(invocationId: string): ActionInvocationBinding<TIntent> | undefined {
    return this.byId.get(invocationId)
  }

  findPendingByIntent(intentKeyValue: string): ActionInvocationBinding<TIntent> | undefined {
    const id = this.pendingByIntent.get(intentKeyValue)
    if (!id) return undefined
    return this.byId.get(id)
  }

  mark(invocationId: string, status: ActionInvocationStatus): void {
    const binding = this.byId.get(invocationId)
    if (!binding) return
    binding.status = status
    if (status !== 'pending_confirmation' && status !== 'pending') {
      this.pendingByIntent.delete(binding.intentKey)
    }
  }

  consume(invocationId: string): void {
    const binding = this.byId.get(invocationId)
    if (!binding) return
    this.pendingByIntent.delete(binding.intentKey)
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

  isInFlight(key: string): boolean {
    return this.inFlight.has(key)
  }

  /**
   * Invalidate pending confirmations for a conversation.
   * Does not abort handlers already executing (external effects are not reversed).
   */
  invalidateConversation(conversationId: string): number {
    let n = 0
    for (const binding of [...this.byId.values()]) {
      if (binding.conversationId !== conversationId) continue
      if (binding.status === 'pending_confirmation' || binding.status === 'pending') {
        this.pendingByIntent.delete(binding.intentKey)
        this.byId.delete(binding.invocationId)
        n += 1
      }
    }
    return n
  }

  /**
   * Invalidate pending confirmations tied to discarded message ids in a conversation.
   */
  invalidateMessages(conversationId: string, messageIds: ReadonlySet<string>): number {
    if (messageIds.size === 0) return 0
    let n = 0
    for (const binding of [...this.byId.values()]) {
      if (binding.conversationId !== conversationId) continue
      if (!messageIds.has(binding.messageId)) continue
      if (binding.status === 'pending_confirmation' || binding.status === 'pending') {
        this.pendingByIntent.delete(binding.intentKey)
        this.byId.delete(binding.invocationId)
        n += 1
      }
    }
    return n
  }

  /**
   * Invalidate pending confirmations for one action id across conversations
   * (registration replaced or removed). Executing handlers are not aborted.
   */
  invalidateAction(actionId: string): number {
    let n = 0
    for (const binding of [...this.byId.values()]) {
      if (binding.actionId !== actionId) continue
      if (binding.status === 'pending_confirmation' || binding.status === 'pending') {
        this.pendingByIntent.delete(binding.intentKey)
        this.byId.delete(binding.invocationId)
        n += 1
      }
    }
    return n
  }

  clear(): void {
    this.byId.clear()
    this.pendingByIntent.clear()
    this.inFlight.clear()
  }

  pendingCount(): number {
    return this.pendingByIntent.size
  }

  private prunePendingIfNeeded(): void {
    if (this.pendingByIntent.size < this.maxPending) return
    const pending = [...this.byId.values()]
      .filter((b) => b.status === 'pending_confirmation' || b.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt)
    const overflow = pending.length - this.maxPending + 1
    for (let i = 0; i < overflow; i += 1) {
      const oldest = pending[i]
      if (!oldest) break
      this.pendingByIntent.delete(oldest.intentKey)
      this.byId.delete(oldest.invocationId)
    }
  }
}

export type ConfirmableRequest = ActionRequest & {
  invocationId?: string
  conversationId?: string
}
