import {
  PROTOCOL_VERSION,
  type ActionRequest,
  type ActionResult,
  type Message,
  type ProtocolEvent,
  type StreamEvent,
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
import { applyStreamEvent } from './apply-stream'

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

export class ConversationEngine {
  private readonly transport: Transport
  private readonly validationMode: ValidationMode
  private readonly blockRegistry: BlockRegistry
  private readonly actionRegistry: ActionRegistry
  private readonly bus = new EventBus()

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

    const userMessage = typeof input === 'string' ? createUserMessage(input) : input
    const transportInput: Message | { text: string } =
      typeof input === 'string' ? { text: input } : input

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
        this.handleStreamEvent(rawEvent)
      }

      if (generation !== this.sendGeneration) {
        return
      }

      if (controller.signal.aborted) {
        this.status = 'idle'
        this.error = null
      } else if (this.status === 'streaming') {
        this.status = 'idle'
      }
      this.notify()
    } catch (err) {
      if (generation !== this.sendGeneration) {
        return
      }

      if (isAbortError(err) || controller.signal.aborted) {
        this.status = 'idle'
        this.error = null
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
