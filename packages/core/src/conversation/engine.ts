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

export class ConversationEngine {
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

  constructor(options: ConversationEngineOptions) {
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

  isStreaming(): boolean {
    return this.status === 'streaming'
  }

  getSnapshot(): ConversationSnapshot {
    return {
      messages: this.messages,
      status: this.status,
      error: this.error,
      isStreaming: this.isStreaming(),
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
    if (this.status === 'streaming') {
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

    const { userMessage, transportInput } = prepared
    this.lastUserInput = transportInput
    this.messages = [...this.messages, userMessage]
    this.error = null
    this.notify()

    await this.runTransport(transportInput)
  }

  stop(): void {
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
    if (this.status === 'streaming') {
      this.status = 'idle'
      this.error = null
      this.notify()
    }
  }

  async retry(): Promise<void> {
    if (this.status === 'streaming') {
      throw new Error('Cannot retry while streaming')
    }
    if (!this.lastUserInput) {
      throw new Error('Nothing to retry')
    }

    this.error = null
    await this.runTransport(this.lastUserInput)
  }

  clear(): void {
    this.stop()
    this.messages = []
    this.status = 'idle'
    this.error = null
    this.lastUserInput = null
    this.bus.emit({ type: 'session.reset' })
    this.notify()
  }

  async runAction(request: ActionRequest): Promise<ActionResult> {
    this.bus.emit({
      type: 'action.requested',
      actionId: request.actionId,
      messageId: request.messageId,
      ...(request.blockId !== undefined ? { blockId: request.blockId } : {}),
    })

    const result = await this.actionRegistry.execute(request, {
      signal: this.abortController?.signal,
    })

    this.bus.emit({
      type: 'action.completed',
      actionId: result.actionId,
      status: result.status,
      ...(result.message !== undefined ? { message: result.message } : {}),
    })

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

    // Host custom schemas — same strict/lenient semantics as stream apply paths.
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

    // Strict mode: schema failures omit `block` above. Lenient keeps fallbacks and
    // may still carry non-fatal customErrors (same as stream apply).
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
        if (generation !== this.sendGeneration || controller.signal.aborted) {
          break
        }

        eventCount += 1
        if (eventCount > this.maxStreamEvents) {
          this.handleStreamEvent({
            type: 'error',
            code: 'stream_budget_exceeded',
            message: `Stream exceeds maxStreamEventsPerResponse (${this.maxStreamEvents})`,
          })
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
          this.handleStreamEvent({
            type: 'error',
            code: 'stream_budget_exceeded',
            message: `Stream exceeds maxStreamBytesPerResponse (${this.maxStreamBytes})`,
          })
          controller.abort()
          break
        }

        this.handleStreamEvent(rawEvent)
      }

      if (generation !== this.sendGeneration) {
        return
      }

      if (controller.signal.aborted) {
        // Budget abort sets status via error event; user stop leaves idle.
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
      this.notify()
    } finally {
      if (this.abortController === controller) {
        this.abortController = null
      }
    }
  }

  private handleStreamEvent(rawEvent: unknown): void {
    const validated = validateStreamEvent(rawEvent)
    if (!validated.success) {
      this.bus.emit({
        type: 'validation.failed',
        errors: validated.errors,
      })
      return
    }

    const event = validated.data
    this.applyValidatedEvent(event)
  }

  private applyValidatedEvent(event: StreamEvent): void {
    if (event.type === 'error') {
      const applied = applyStreamEvent(this.messages, event, {
        validationMode: this.validationMode,
        blockRegistry: this.blockRegistry,
      })
      this.messages = applied.messages
      this.status = 'error'
      this.error = new Error(event.message)
      this.notify()
      return
    }

    if (event.type === 'done') {
      // Status settles in runTransport after the iterator ends
      this.notify()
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
