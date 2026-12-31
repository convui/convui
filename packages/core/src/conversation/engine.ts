import {
  PROTOCOL_LIMITS,
  PROTOCOL_VERSION,
  estimateTrustedJsonBytes,
  type ActionRequest,
  type ActionResult,
  type Block,
  type Message,
  type ProtocolEvent,
  type StreamEvent,
  type ValidationError,
  validateMessage,
  validateStreamEvent,
  validationError,
} from '@convui/protocol'

import { EventBus } from '../event-bus'
import { createId } from '../id'
import { ActionRegistry } from '../registries/action-registry'
import { BlockRegistry } from '../registries/block-registry'
import type { Transport } from '../transport/types'
import type {
  ConversationEngineOptions,
  ConversationSnapshot,
  ConversationStatus,
  ValidationMode,
} from './types'
import { applyCustomSchema, applyStreamEvent, checkMessageAggregateLimits } from './apply-stream'
import { StreamSession } from './stream-session'

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof Error && err.name === 'AbortError') ||
    (typeof DOMException !== 'undefined' &&
      err instanceof DOMException &&
      err.name === 'AbortError')
  )
}

function createUserMessage(text: string): Message {
  return {
    id: createId('msg'),
    role: 'user',
    protocolVersion: PROTOCOL_VERSION,
    createdAt: new Date().toISOString(),
    blocks: [
      {
        id: createId('blk'),
        type: 'text',
        data: { content: text },
      },
    ],
  }
}

function assertPositiveInt(name: string, value: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite integer`)
  }
  return value
}

function streamEventMessageId(event: StreamEvent): string | undefined {
  if ('messageId' in event && typeof event.messageId === 'string') {
    return event.messageId
  }
  return undefined
}

function abortError(): Error {
  const err = new Error('Aborted')
  err.name = 'AbortError'
  return err
}

/**
 * Pull an async iterable until abort, then request iterator.return().
 * Prevents sendInFlight from blocking forever when a transport ignores AbortSignal
 * and never yields again. The engine still cannot forcibly kill a rogue transport
 * task that ignores cancellation — only detach from it.
 */
async function* pullUntilAbort<T>(
  iterable: AsyncIterable<T>,
  signal: AbortSignal,
): AsyncGenerator<T, void, undefined> {
  const iterator = iterable[Symbol.asyncIterator]()
  let settled = false

  const onAbort = () => {
    settled = true
  }
  if (signal.aborted) {
    settled = true
  } else {
    signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    while (!settled && !signal.aborted) {
      const next = await Promise.race([
        iterator.next().then(
          (result) => ({ kind: 'next' as const, result }),
          (err: unknown) => ({ kind: 'error' as const, err }),
        ),
        new Promise<{ kind: 'abort' }>((resolve) => {
          if (signal.aborted) {
            resolve({ kind: 'abort' })
            return
          }
          signal.addEventListener('abort', () => resolve({ kind: 'abort' }), { once: true })
        }),
      ])

      if (next.kind === 'abort') {
        break
      }
      if (next.kind === 'error') {
        if (isAbortError(next.err) || signal.aborted) {
          break
        }
        throw next.err
      }
      if (next.result.done) {
        return
      }
      yield next.result.value
    }
  } finally {
    signal.removeEventListener('abort', onAbort)
    try {
      const ret = iterator.return?.()
      if (ret) {
        void Promise.resolve(ret).catch(() => {
          /* late rejection from non-cooperative transport — swallow */
        })
      }
    } catch {
      /* ignore */
    }
  }
}

export class ConversationEngine {
  readonly conversationId: string

  private readonly transport: Transport
  private readonly validationMode: ValidationMode
  private readonly blockRegistry: BlockRegistry
  private readonly actionRegistry: ActionRegistry
  private readonly bus = new EventBus()
  private readonly maxStreamEvents: number
  private readonly maxStreamBytes: number

  private messages: Message[] = []
  private status: ConversationStatus = 'idle'
  private error: Error | null = null
  private abortController: AbortController | null = null
  private lastUserInput: Message | { text: string } | null = null
  private sendGeneration = 0
  private streamSession: StreamSession | null = null
  /** Message ids owned by the last finished stream (for retry cleanup). */
  private lastOwnedMessageIds: ReadonlySet<string> = new Set()
  /**
   * Generation that currently owns the send lock. Null when idle.
   * stop()/clear() clear this so a new send/retry can start even if an old
   * non-cooperative transport is still spinning.
   */
  private lockGeneration: number | null = null
  /** Bumped on clear/reset so reentrant subscribers cannot resume a wiped turn. */
  private sessionEpoch = 0

  constructor(options: ConversationEngineOptions) {
    this.conversationId = options.conversationId ?? createId('conv')
    this.transport = options.transport
    this.validationMode = options.validationMode ?? 'strict'
    this.blockRegistry = options.blockRegistry ?? new BlockRegistry()
    this.actionRegistry = options.actionRegistry ?? new ActionRegistry()
    this.maxStreamEvents = assertPositiveInt(
      'maxStreamEventsPerResponse',
      options.maxStreamEventsPerResponse ?? PROTOCOL_LIMITS.maxStreamEventsPerResponse,
    )
    this.maxStreamBytes = assertPositiveInt(
      'maxStreamBytesPerResponse',
      options.maxStreamBytesPerResponse ?? PROTOCOL_LIMITS.maxStreamBytesPerResponse,
    )
  }

  /** Validation mode applied to inbound messages and stream events. */
  getValidationMode(): ValidationMode {
    return this.validationMode
  }

  getBlockRegistry(): BlockRegistry {
    return this.blockRegistry
  }

  getActionRegistry(): ActionRegistry {
    return this.actionRegistry
  }

  getMessages(): readonly Message[] {
    return this.messages
  }

  getStatus(): ConversationStatus {
    return this.status
  }

  getError(): Error | null {
    return this.error
  }

  getGeneration(): number {
    return this.sendGeneration
  }

  isStreaming(): boolean {
    return this.status === 'streaming'
  }

  getSnapshot(): ConversationSnapshot {
    return {
      messages: this.messages,
      status: this.status,
      error: this.error,
      isStreaming: this.isStreaming(),
      conversationId: this.conversationId,
      generation: this.sendGeneration,
    }
  }

  subscribe(listener: (snapshot: ConversationSnapshot) => void): () => void {
    return this.bus.subscribe(listener)
  }

  on(event: 'change', handler: (snapshot: ConversationSnapshot) => void): () => void
  on(event: ProtocolEvent['type'], handler: (event: ProtocolEvent) => void): () => void
  on(
    event: 'change' | ProtocolEvent['type'],
    handler: ((snapshot: ConversationSnapshot) => void) | ((event: ProtocolEvent) => void),
  ): () => void {
    if (event === 'change') {
      return this.bus.on('change', handler as (snapshot: ConversationSnapshot) => void)
    }
    return this.bus.on(event, handler as (event: ProtocolEvent) => void)
  }

  async send(input: string | Message): Promise<void> {
    if (this.lockGeneration !== null || this.status === 'streaming') {
      throw new Error('Cannot send while streaming')
    }

    const prepared = this.prepareOutboundMessage(input)
    if (!prepared.ok) {
      this.status = 'error'
      this.error = prepared.error
      this.bus.emit({
        type: 'validation.failed',
        errors: prepared.errors,
      })
      this.notify()
      return
    }

    const epoch = this.sessionEpoch
    const generation = ++this.sendGeneration
    this.lockGeneration = generation

    const { userMessage, transportInput } = prepared
    this.lastUserInput = transportInput
    this.messages = [...this.messages, userMessage]
    this.error = null
    this.notify()

    // Subscriber may clear/reset during notify — do not start a stale transport.
    if (this.sessionEpoch !== epoch || this.lockGeneration !== generation) {
      this.releaseLockIf(generation)
      return
    }

    try {
      await this.runTransport(transportInput, generation)
    } finally {
      this.releaseLockIf(generation)
    }
  }

  /**
   * Abort the active stream. Bumps generation and releases the send lock so
   * retry/send can proceed even if the transport ignores AbortSignal.
   * The engine cannot physically stop a non-cooperative transport task.
   */
  stop(): void {
    if (this.streamSession && !this.streamSession.isTerminal) {
      this.streamSession.markTerminal('abort')
    }
    this.sendGeneration += 1
    this.lockGeneration = null
    if (this.abortController) {
      this.abortController.abort(abortError())
      this.abortController = null
    }
    if (this.status === 'streaming') {
      this.status = 'idle'
      this.error = null
      if (this.streamSession) {
        this.lastOwnedMessageIds = new Set(this.streamSession.getOwnedMessageIds())
      }
      this.streamSession = null
      this.notify()
    }
  }

  async retry(): Promise<void> {
    if (this.lockGeneration !== null || this.status === 'streaming') {
      throw new Error('Cannot retry while streaming')
    }
    if (!this.lastUserInput) {
      throw new Error('Nothing to retry')
    }

    const epoch = this.sessionEpoch
    const generation = ++this.sendGeneration
    this.lockGeneration = generation

    try {
      if (this.lastOwnedMessageIds.size > 0) {
        const dropped = this.lastOwnedMessageIds
        this.messages = this.messages.filter((m) => !dropped.has(m.id))
        this.actionRegistry.invalidateMessages(this.conversationId, dropped)
        this.lastOwnedMessageIds = new Set()
        this.notify()
      }

      if (this.sessionEpoch !== epoch || this.lockGeneration !== generation) {
        return
      }

      this.error = null
      await this.runTransport(this.lastUserInput, generation)
    } finally {
      this.releaseLockIf(generation)
    }
  }

  clear(): void {
    this.stop()
    this.sessionEpoch += 1
    this.messages = []
    this.status = 'idle'
    this.error = null
    this.lastUserInput = null
    this.lastOwnedMessageIds = new Set()
    this.streamSession = null
    this.actionRegistry.invalidateConversation(this.conversationId)
    this.bus.emit({ type: 'session.reset' })
    this.notify()
  }

  /** Alias of `clear` — resets transcript, status, and last-user input. */
  reset(): void {
    this.clear()
  }

  async runAction(request: ActionRequest & { invocationId?: string }): Promise<ActionResult> {
    this.bus.emit({
      type: 'action.requested',
      actionId: request.actionId,
      messageId: request.messageId,
      ...(request.blockId !== undefined ? { blockId: request.blockId } : {}),
    })

    const result = await this.actionRegistry.execute(request, {
      conversationId: this.conversationId,
    })

    this.bus.emit({
      type: 'action.completed',
      actionId: result.actionId,
      status: result.status,
      ...(result.message !== undefined ? { message: result.message } : {}),
    })

    return result
  }

  /** Confirm a previously bound pending action using the ledger snapshot. */
  async confirmAction(invocationId: string): Promise<ActionResult> {
    const binding = this.actionRegistry.getInvocation(invocationId)
    if (!binding) {
      return {
        actionId: 'unknown',
        status: 'error',
        message: 'Unknown or already consumed invocation',
        invocationId,
      }
    }
    if (binding.conversationId !== this.conversationId) {
      return {
        actionId: binding.actionId,
        status: 'error',
        message: 'Confirmation conversation mismatch',
        invocationId,
      }
    }
    return this.runAction({
      actionId: binding.actionId,
      messageId: binding.messageId,
      ...(binding.blockId !== undefined ? { blockId: binding.blockId } : {}),
      payload: binding.payload,
      confirmed: true,
      invocationId,
    })
  }

  cancelAction(invocationId: string): ActionResult | null {
    const result = this.actionRegistry.cancelInvocation(invocationId, {
      conversationId: this.conversationId,
    })
    if (result) {
      this.bus.emit({
        type: 'action.completed',
        actionId: result.actionId,
        status: result.status,
        ...(result.message !== undefined ? { message: result.message } : {}),
      })
    }
    return result
  }

  private releaseLockIf(generation: number): void {
    if (this.lockGeneration === generation) {
      this.lockGeneration = null
    }
  }

  private prepareOutboundMessage(input: string | Message):
    | {
        ok: true
        userMessage: Message
        transportInput: Message | { text: string }
      }
    | {
        ok: false
        error: Error
        errors: ValidationError[]
      } {
    if (typeof input === 'string') {
      if (input.length > PROTOCOL_LIMITS.maxStringLength) {
        return {
          ok: false,
          error: new Error(`Input exceeds maxStringLength (${PROTOCOL_LIMITS.maxStringLength})`),
          errors: [
            {
              path: 'input',
              code: 'too_big',
              message: `Input exceeds maxStringLength (${PROTOCOL_LIMITS.maxStringLength})`,
            },
          ],
        }
      }
      const userMessage = createUserMessage(input)
      const limitErrors = checkMessageAggregateLimits(userMessage)
      if (limitErrors.length > 0) {
        return {
          ok: false,
          error: new Error(limitErrors[0]?.message ?? 'Invalid user message'),
          errors: limitErrors,
        }
      }
      return { ok: true, userMessage, transportInput: { text: input } }
    }

    const parsed = validateMessage(input, this.validationMode)
    if (!parsed.success) {
      return {
        ok: false,
        error: new Error(parsed.errors[0]?.message ?? 'Invalid message'),
        errors: parsed.errors,
      }
    }

    const blocks: Block[] = []
    const customErrors: ValidationError[] = []
    for (const block of parsed.data.blocks) {
      const checked = applyCustomSchema(block, this.validationMode, this.blockRegistry)
      customErrors.push(...checked.errors)
      if (!checked.block) {
        return {
          ok: false,
          error: new Error(checked.errors[0]?.message ?? 'Invalid custom block'),
          errors: customErrors,
        }
      }
      blocks.push(checked.block)
    }

    const userMessage = { ...parsed.data, blocks }
    const limitErrors = checkMessageAggregateLimits(userMessage)
    if (limitErrors.length > 0) {
      return {
        ok: false,
        error: new Error(limitErrors[0]?.message ?? 'Invalid message'),
        errors: [...customErrors, ...limitErrors],
      }
    }
    return { ok: true, userMessage, transportInput: userMessage }
  }

  private notify(): void {
    this.bus.emitChange(this.getSnapshot())
  }

  private async runTransport(input: Message | { text: string }, generation: number): Promise<void> {
    if (generation !== this.sendGeneration || this.lockGeneration !== generation) {
      return
    }

    const session = new StreamSession(generation)
    this.streamSession = session
    const controller = new AbortController()
    this.abortController = controller
    this.status = 'streaming'
    this.error = null
    this.notify()

    // Re-check after notify (subscriber may stop/clear).
    if (generation !== this.sendGeneration || this.streamSession !== session) {
      return
    }

    let eventCount = 0
    let byteCount = 0

    try {
      const stream = this.transport.send({
        messages: this.messages,
        input,
        signal: controller.signal,
      })

      for await (const rawEvent of pullUntilAbort(stream, controller.signal)) {
        if (generation !== this.sendGeneration || controller.signal.aborted || session.isTerminal) {
          break
        }

        eventCount += 1
        if (eventCount > this.maxStreamEvents) {
          this.handleStreamEvent(
            {
              type: 'error',
              code: 'stream_budget_exceeded',
              message: `Stream exceeds maxStreamEventsPerResponse (${this.maxStreamEvents})`,
            },
            session,
            generation,
          )
          controller.abort(abortError())
          break
        }

        const sized = estimateTrustedJsonBytes(rawEvent, {
          maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
          maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
          maxBytes: this.maxStreamBytes,
        })
        const eventBytes = sized.ok ? sized.bytes : this.maxStreamBytes + 1
        byteCount += eventBytes
        if (byteCount > this.maxStreamBytes) {
          this.handleStreamEvent(
            {
              type: 'error',
              code: 'stream_budget_exceeded',
              message: `Stream exceeds maxStreamBytesPerResponse (${this.maxStreamBytes})`,
            },
            session,
            generation,
          )
          controller.abort(abortError())
          break
        }

        this.handleStreamEvent(rawEvent, session, generation)

        if (session.isTerminal) {
          // Logical terminal reached — request iterator end; ignore further events.
          controller.abort(abortError())
          break
        }
      }

      if (generation !== this.sendGeneration) {
        return
      }

      this.lastOwnedMessageIds = new Set(session.getOwnedMessageIds())

      if (session.reason === 'error' || session.reason === 'budget') {
        // Status already set in applyValidatedEvent / budget handler.
        this.notify()
        return
      }

      if (session.reason === 'done') {
        if (this.status === 'streaming') {
          this.status = 'idle'
          this.error = null
        }
        this.notify()
        return
      }

      // Abort or EOF without done: incomplete stream — keep partial drafts, idle.
      if (this.status === 'streaming') {
        this.status = 'idle'
        this.error = null
      }
      if (!session.isTerminal) {
        session.markTerminal(controller.signal.aborted ? 'abort' : 'done')
      }
      this.notify()
    } catch (err) {
      if (generation !== this.sendGeneration) {
        return
      }

      this.lastOwnedMessageIds = new Set(session.getOwnedMessageIds())

      if (isAbortError(err) || controller.signal.aborted) {
        if (this.status === 'streaming') {
          this.status = 'idle'
          this.error = null
        }
        if (!session.isTerminal) {
          session.markTerminal('abort')
        }
        this.notify()
        return
      }

      // Late errors after a logical terminal must not overwrite the result.
      if (session.isTerminal) {
        this.notify()
        return
      }

      this.status = 'error'
      this.error = err instanceof Error ? err : new Error(String(err))
      session.markTerminal('error')
      this.notify()
    } finally {
      if (this.abortController === controller) {
        this.abortController = null
      }
      if (this.streamSession === session) {
        this.streamSession = null
      }
    }
  }

  private handleStreamEvent(rawEvent: unknown, session: StreamSession, generation: number): void {
    if (generation !== this.sendGeneration || session.isTerminal) {
      return
    }

    const validated = validateStreamEvent(rawEvent)
    if (!validated.success) {
      this.bus.emit({
        type: 'validation.failed',
        errors: validated.errors,
      })
      return
    }

    const event = validated.data
    this.applyValidatedEvent(event, session, generation)
  }

  /**
   * True when this generation/session may still commit stream state.
   * Re-check after bus/notify callbacks — clear/reset/stop can run reentrantly.
   */
  private canCommitStream(session: StreamSession, generation: number, epoch: number): boolean {
    return (
      generation === this.sendGeneration &&
      !session.isTerminal &&
      this.sessionEpoch === epoch &&
      this.streamSession === session
    )
  }

  private applyValidatedEvent(
    event: StreamEvent,
    session: StreamSession,
    generation: number,
  ): void {
    if (generation !== this.sendGeneration || session.isTerminal) {
      return
    }
    const epoch = this.sessionEpoch

    if (event.type === 'error') {
      const applied = applyStreamEvent(this.messages, event, {
        validationMode: this.validationMode,
        blockRegistry: this.blockRegistry,
      })
      if (!this.canCommitStream(session, generation, epoch)) {
        return
      }
      this.messages = applied.messages
      this.status = 'error'
      this.error = new Error(event.message)
      session.markTerminal('error')
      this.notify()
      return
    }

    if (event.type === 'done') {
      if (!this.canCommitStream(session, generation, epoch)) {
        return
      }
      // Finalize logical streaming state immediately (F02-R5).
      session.markTerminal('done')
      if (this.status === 'streaming') {
        this.status = 'idle'
        this.error = null
      }
      this.lastOwnedMessageIds = new Set(session.getOwnedMessageIds())
      this.notify()
      return
    }

    // Ownership: only message.start may introduce ids; later events must target owned ids.
    if (event.type === 'message.start') {
      if (session.owns(event.messageId)) {
        return
      }
      if (this.messages.some((m) => m.id === event.messageId)) {
        this.bus.emit({
          type: 'validation.failed',
          errors: [
            validationError(
              'messageId',
              'identity_mutation',
              'message.start cannot reuse an existing message id',
            ),
          ],
        })
        return
      }
      const applied = applyStreamEvent(this.messages, event, {
        validationMode: this.validationMode,
        blockRegistry: this.blockRegistry,
      })
      if (applied.errors.length > 0) {
        this.bus.emit({ type: 'validation.failed', errors: applied.errors })
      }
      // clear/reset/stop during validation.failed must not restore wiped messages.
      if (!this.canCommitStream(session, generation, epoch)) {
        return
      }
      if (!applied.ignored) {
        session.own(event.messageId)
      }
      this.messages = applied.messages
      this.notify()
      return
    }

    const messageId = streamEventMessageId(event)
    if (!messageId || !session.owns(messageId)) {
      this.bus.emit({
        type: 'validation.failed',
        errors: [
          validationError(
            'messageId',
            'not_owned',
            'Stream event targets a message not owned by the active generation',
          ),
        ],
      })
      return
    }

    const applied = applyStreamEvent(this.messages, event, {
      validationMode: this.validationMode,
      blockRegistry: this.blockRegistry,
    })

    if (applied.errors.length > 0) {
      this.bus.emit({
        type: 'validation.failed',
        errors: applied.errors,
      })
    }

    // Re-validate after external callbacks (F02.2 R6).
    if (!this.canCommitStream(session, generation, epoch)) {
      return
    }

    this.messages = applied.messages
    this.notify()
  }
}
