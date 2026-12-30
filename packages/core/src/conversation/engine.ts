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
  private sendInFlight = false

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
    if (this.sendInFlight || this.status === 'streaming') {
      throw new Error('Cannot send while streaming')
    }
    this.sendInFlight = true
    try {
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

      const { userMessage, transportInput } = prepared
      this.lastUserInput = transportInput
      this.messages = [...this.messages, userMessage]
      this.error = null
      this.notify()

      await this.runTransport(transportInput)
    } finally {
      this.sendInFlight = false
    }
  }

  /**
   * Abort the active stream. Bumps generation so late transport events cannot
   * mutate state even if the transport ignores AbortSignal.
   */
  stop(): void {
    if (this.streamSession && !this.streamSession.isTerminal) {
      this.streamSession.markTerminal('abort')
    }
    this.sendGeneration += 1
    if (this.abortController) {
      this.abortController.abort()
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
    if (this.sendInFlight || this.status === 'streaming') {
      throw new Error('Cannot retry while streaming')
    }
    if (!this.lastUserInput) {
      throw new Error('Nothing to retry')
    }

    this.sendInFlight = true
    try {
      // Drop assistant drafts owned by the previous generation; keep the user turn.
      if (this.lastOwnedMessageIds.size > 0) {
        this.messages = this.messages.filter((m) => !this.lastOwnedMessageIds.has(m.id))
        this.lastOwnedMessageIds = new Set()
        this.notify()
      }

      this.error = null
      await this.runTransport(this.lastUserInput)
    } finally {
      this.sendInFlight = false
    }
  }

  clear(): void {
    this.stop()
    this.messages = []
    this.status = 'idle'
    this.error = null
    this.lastUserInput = null
    this.lastOwnedMessageIds = new Set()
    this.streamSession = null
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
    const result = this.actionRegistry.cancelInvocation(invocationId)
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

  private async runTransport(input: Message | { text: string }): Promise<void> {
    const generation = ++this.sendGeneration
    const session = new StreamSession(generation)
    this.streamSession = session
    const controller = new AbortController()
    this.abortController = controller
    this.status = 'streaming'
    this.error = null
    this.notify()

    let eventCount = 0
    let byteCount = 0

    try {
      const stream = this.transport.send({
        messages: this.messages,
        input,
        signal: controller.signal,
      })

      for await (const rawEvent of stream) {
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
          session.markTerminal('budget')
          controller.abort()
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
          session.markTerminal('budget')
          controller.abort()
          break
        }

        this.handleStreamEvent(rawEvent, session, generation)

        if (session.isTerminal) {
          // Keep draining until abort/break so budgets stay consistent, but
          // application already latched — further events are ignored.
          if (session.reason === 'error' || session.reason === 'budget') {
            controller.abort()
            break
          }
          if (session.reason === 'done') {
            // Ignore further events for this generation.
            continue
          }
        }
      }

      if (generation !== this.sendGeneration) {
        return
      }

      this.lastOwnedMessageIds = new Set(session.getOwnedMessageIds())

      if (controller.signal.aborted || session.reason === 'abort') {
        if (this.status === 'streaming') {
          this.status = 'idle'
          this.error = null
        }
      } else if (this.status === 'streaming') {
        this.status = 'idle'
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

  private applyValidatedEvent(
    event: StreamEvent,
    session: StreamSession,
    generation: number,
  ): void {
    if (generation !== this.sendGeneration || session.isTerminal) {
      return
    }

    if (event.type === 'error') {
      const applied = applyStreamEvent(this.messages, event, {
        validationMode: this.validationMode,
        blockRegistry: this.blockRegistry,
      })
      this.messages = applied.messages
      this.status = 'error'
      this.error = new Error(event.message)
      session.markTerminal('error')
      this.notify()
      return
    }

    if (event.type === 'done') {
      session.markTerminal('done')
      this.notify()
      return
    }

    // Ownership: only message.start may introduce ids; later events must target owned ids.
    if (event.type === 'message.start') {
      if (session.owns(event.messageId)) {
        return
      }
      // Reject starts that collide with an existing transcript message (e.g. user).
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
      if (!applied.ignored) {
        session.own(event.messageId)
      }
      if (applied.errors.length > 0) {
        this.bus.emit({ type: 'validation.failed', errors: applied.errors })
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

    this.messages = applied.messages
    this.notify()
  }
}
