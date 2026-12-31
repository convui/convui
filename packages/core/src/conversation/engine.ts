import {
  PROTOCOL_LIMITS,
  PROTOCOL_VERSION,
  actionCompletedEventSchema,
  actionRequestedEventSchema,
  estimateTrustedJsonBytes,
  type ActionRequest,
  type ActionResult,
  type Block,
  type Message,
  type MessageRole,
  type ProtocolEvent,
  type StreamErrorEvent,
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
import { isTransportDiagnostic } from '../transport/diagnostics'
import type { Transport } from '../transport/types'
import type {
  ConversationEngineOptions,
  ConversationSnapshot,
  ConversationStatus,
  ValidationMode,
} from './types'
import { applyCustomSchema, applyStreamEvent, checkMessageAggregateLimits } from './apply-stream'
import { StreamSession } from './stream-session'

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

  // One abort listener for the whole pull loop (not one per event).
  let onAbort: (() => void) | undefined
  const aborted = new Promise<{ kind: 'abort' }>((resolve) => {
    if (signal.aborted) {
      resolve({ kind: 'abort' })
      return
    }
    onAbort = () => resolve({ kind: 'abort' })
    signal.addEventListener('abort', onAbort, { once: true })
  })

  try {
    while (!signal.aborted) {
      const next = await Promise.race([
        iterator.next().then(
          (result) => ({ kind: 'next' as const, result }),
          (err: unknown) => ({ kind: 'error' as const, err }),
        ),
        aborted,
      ])

      if (next.kind === 'abort') {
        break
      }
      if (next.kind === 'error') {
        // Only the engine's own signal means "stopped". An AbortError raised by
        // the transport for another reason (host timeout, foreign controller)
        // is a real failure and propagates.
        if (signal.aborted) {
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
    if (onAbort) {
      signal.removeEventListener('abort', onAbort)
    }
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
  private readonly bus: EventBus
  private readonly maxStreamEvents: number
  private readonly maxStreamBytes: number
  private readonly allowedStreamRoles: ReadonlySet<MessageRole>
  /** Per-invocation controllers aborted by clear() / reset(). */
  private readonly actionControllers = new Set<AbortController>()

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
    this.bus = new EventBus(
      options.onListenerError ? { onListenerError: options.onListenerError } : {},
    )
    this.allowedStreamRoles = new Set(options.allowedStreamRoles ?? ['assistant'])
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
      // The rejected input is not a turn: retry() must not regenerate the
      // previous (successful) turn and drop its answer.
      this.lastUserInput = null
      this.lastOwnedMessageIds = new Set()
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

    try {
      const { userMessage, transportInput } = prepared
      this.lastUserInput = transportInput
      this.messages = [...this.messages, userMessage]
      this.error = null
      this.notify()

      // Subscriber may clear/reset during notify — do not start a stale transport.
      if (this.sessionEpoch !== epoch || this.lockGeneration !== generation) {
        return
      }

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
    this.stopActiveStream({ notify: true })
  }

  /**
   * Shared by stop() and clear(). A no-op when nothing is running (no stream,
   * no send lock), so an idle stop() does not bump the generation.
   */
  private stopActiveStream(options: { notify: boolean }): void {
    if (
      this.lockGeneration === null &&
      this.streamSession === null &&
      this.abortController === null &&
      this.status !== 'streaming'
    ) {
      return
    }
    if (this.streamSession && !this.streamSession.isTerminal) {
      this.streamSession.markTerminal('abort')
    }
    this.sendGeneration += 1
    this.lockGeneration = null
    if (this.abortController) {
      this.abortController.abort(abortError())
      this.abortController = null
    }
    if (this.streamSession) {
      this.lastOwnedMessageIds = new Set(this.streamSession.getOwnedMessageIds())
    }
    this.streamSession = null
    if (this.status === 'streaming') {
      this.status = 'idle'
      this.error = null
      if (options.notify) {
        this.notify()
      }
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
    // No intermediate notification with the old transcript: one snapshot after reset.
    this.stopActiveStream({ notify: false })
    this.sessionEpoch += 1
    for (const controller of this.actionControllers) {
      controller.abort(abortError())
    }
    this.actionControllers.clear()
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

  /**
   * Execute a host-registered action through the ActionRegistry.
   *
   * `options.signal` is forwarded to `authorize` / `handler` (combined with an
   * engine-owned signal that `clear()` / `reset()` abort).
   */
  async runAction(
    request: ActionRequest & { invocationId?: string },
    options: { signal?: AbortSignal } = {},
  ): Promise<ActionResult> {
    // Only schema-valid notifications are emitted; an invalid request still
    // gets its error result from execute().
    const requested = actionRequestedEventSchema.safeParse({
      type: 'action.requested',
      actionId: request.actionId,
      messageId: request.messageId,
      ...(request.blockId !== undefined ? { blockId: request.blockId } : {}),
    })
    if (requested.success) {
      this.bus.emit(requested.data)
    }

    const controller = new AbortController()
    const external = options.signal
    const onExternalAbort = () => controller.abort(abortError())
    if (external?.aborted) {
      controller.abort(abortError())
    } else {
      external?.addEventListener('abort', onExternalAbort, { once: true })
    }
    this.actionControllers.add(controller)

    let result: ActionResult
    try {
      result = await this.actionRegistry.execute(request, {
        conversationId: this.conversationId,
        signal: controller.signal,
      })
    } finally {
      external?.removeEventListener('abort', onExternalAbort)
      this.actionControllers.delete(controller)
    }

    this.emitActionCompleted(result)
    return result
  }

  /**
   * Confirm a previously bound pending action. The ledger already holds the
   * validated intent, so no payload is re-sent (schema outputs such as `Date`
   * never go through request validation again).
   */
  async confirmAction(
    invocationId: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<ActionResult> {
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
    return this.runAction(
      {
        actionId: binding.actionId,
        messageId: binding.messageId,
        ...(binding.blockId !== undefined ? { blockId: binding.blockId } : {}),
        confirmed: true,
        invocationId,
      },
      options,
    )
  }

  cancelAction(invocationId: string): ActionResult | null {
    const result = this.actionRegistry.cancelInvocation(invocationId, {
      conversationId: this.conversationId,
    })
    if (result) {
      this.emitActionCompleted(result)
    }
    return result
  }

  private emitActionCompleted(result: ActionResult): void {
    const completed = actionCompletedEventSchema.safeParse({
      type: 'action.completed',
      actionId: result.actionId,
      status: result.status,
      ...(result.message !== undefined ? { message: result.message } : {}),
    })
    if (completed.success) {
      this.bus.emit(completed.data)
    }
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

    if (this.messages.some((m) => m.id === parsed.data.id)) {
      const message = 'Message id already exists in the transcript'
      return {
        ok: false,
        error: new Error(message),
        errors: [validationError('id', 'duplicate_id', message)],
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

    let eventCount = 0
    let byteCount = 0

    try {
      this.status = 'streaming'
      this.error = null
      this.notify()

      // Re-check after notify (subscriber may stop/clear).
      if (generation !== this.sendGeneration || this.streamSession !== session) {
        return
      }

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
          this.commitStreamError(
            {
              type: 'error',
              code: 'stream_budget_exceeded',
              message: `Stream exceeds maxStreamEventsPerResponse (${this.maxStreamEvents})`,
            },
            session,
            generation,
            'budget',
          )
          controller.abort(abortError())
          break
        }

        // Non-terminal transport diagnostic (e.g. NDJSON line that is not JSON).
        if (isTransportDiagnostic(rawEvent)) {
          this.bus.emit({ type: 'validation.failed', errors: [...rawEvent.errors] })
          continue
        }

        const remaining = this.maxStreamBytes - byteCount
        const sized = estimateTrustedJsonBytes(rawEvent, {
          maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
          maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
          maxBytes: remaining,
        })
        if (sized.ok) {
          byteCount += sized.bytes
        } else if (this.exceedsByteBudget(rawEvent)) {
          this.commitStreamError(
            {
              type: 'error',
              code: 'stream_budget_exceeded',
              message: `Stream exceeds maxStreamBytesPerResponse (${this.maxStreamBytes})`,
            },
            session,
            generation,
            'budget',
          )
          controller.abort(abortError())
          break
        }
        // Structurally invalid (depth, non-JSON value, dangerous key…): not a
        // budget breach — validation rejects it below with validation.failed.

        this.handleStreamEvent(rawEvent, session, generation)

        if (session.isTerminal) {
          // Logical terminal reached — request iterator end; ignore further events.
          controller.abort(abortError())
          break
        }
      }

      if (generation !== this.sendGeneration || session.isTerminal) {
        // Superseded, or done / error / budget already committed and notified.
        return
      }

      // Abort or EOF without done: incomplete stream — keep partial drafts, idle.
      session.markTerminal(controller.signal.aborted ? 'abort' : 'done')
      this.finishStream(session, generation)
      if (this.status === 'streaming') {
        this.status = 'idle'
        this.error = null
      }
      this.notify()
    } catch (err) {
      if (generation !== this.sendGeneration) {
        return
      }

      if (controller.signal.aborted) {
        if (!session.isTerminal) {
          session.markTerminal('abort')
          this.finishStream(session, generation)
          if (this.status === 'streaming') {
            this.status = 'idle'
            this.error = null
          }
          this.notify()
        }
        return
      }

      // Late errors after a logical terminal must not overwrite the result.
      if (session.isTerminal) {
        return
      }

      session.markTerminal('error')
      this.finishStream(session, generation)
      this.status = 'error'
      this.error = err instanceof Error ? err : new Error(String(err))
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

  /** True when `rawEvent` is structurally valid JSON but larger than the remaining byte budget. */
  private exceedsByteBudget(rawEvent: unknown): boolean {
    return estimateTrustedJsonBytes(rawEvent, {
      maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
      maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
      maxBytes: Number.MAX_SAFE_INTEGER,
    }).ok
  }

  /**
   * Bookkeeping when a generation reaches its terminal state, done **before**
   * the terminal notification so a subscriber reacting to `idle` / `error`
   * can immediately `send()` / `retry()`.
   */
  private finishStream(session: StreamSession, generation: number): void {
    this.lastOwnedMessageIds = new Set(session.getOwnedMessageIds())
    this.releaseLockIf(generation)
  }

  private handleStreamEvent(rawEvent: unknown, session: StreamSession, generation: number): void {
    if (generation !== this.sendGeneration || session.isTerminal) {
      return
    }

    const validated = validateStreamEvent(rawEvent, 'strict')
    if (validated.success) {
      this.applyValidatedEvent(validated.data, session, generation)
      return
    }

    // Always report what was wrong, even when lenient mode recovers.
    this.bus.emit({
      type: 'validation.failed',
      errors: validated.errors,
    })
    if (this.validationMode !== 'lenient') {
      return
    }
    // Lenient: an unknown / invalid block in block.append / block.replace
    // becomes a `fallback` with the same id instead of disappearing.
    const recovered = validateStreamEvent(rawEvent, 'lenient')
    if (recovered.success) {
      this.applyValidatedEvent(recovered.data, session, generation)
    }
  }

  /** Commit a stream `error` (from the transport or a budget breach) as terminal. */
  private commitStreamError(
    event: StreamErrorEvent,
    session: StreamSession,
    generation: number,
    reason: 'error' | 'budget',
  ): void {
    if (generation !== this.sendGeneration || session.isTerminal) {
      return
    }
    const epoch = this.sessionEpoch
    const applied = applyStreamEvent(this.messages, event, {
      validationMode: this.validationMode,
      blockRegistry: this.blockRegistry,
    })
    if (!this.canCommitStream(session, generation, epoch)) {
      return
    }
    this.messages = applied.messages
    session.markTerminal(reason)
    this.finishStream(session, generation)
    this.status = 'error'
    this.error = new Error(event.message)
    this.notify()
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
      this.commitStreamError(event, session, generation, 'error')
      return
    }

    if (event.type === 'done') {
      if (!this.canCommitStream(session, generation, epoch)) {
        return
      }
      // Finalize logical streaming state immediately (F02-R5); the lock is
      // released before notify so subscribers may start the next turn.
      session.markTerminal('done')
      this.finishStream(session, generation)
      if (this.status === 'streaming') {
        this.status = 'idle'
        this.error = null
      }
      this.notify()
      return
    }

    // Ownership: only message.start may introduce ids; later events must target owned ids.
    if (event.type === 'message.start') {
      if (session.owns(event.messageId)) {
        return
      }
      if (!this.allowedStreamRoles.has(event.role)) {
        this.bus.emit({
          type: 'validation.failed',
          errors: [
            validationError(
              'role',
              'role_not_allowed',
              `message.start role "${event.role}" is not allowed from the stream`,
            ),
          ],
        })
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
