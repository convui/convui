import type { ProtocolEvent } from '@convui/protocol'

import type { ConversationSnapshot } from './types'

export type ChangeHandler = (snapshot: ConversationSnapshot) => void

export type ProtocolEventHandler = (event: ProtocolEvent) => void

/** Receives errors thrown by a listener (the bus keeps notifying the others). */
export type ListenerErrorHandler = (error: unknown) => void

/** Default: rethrow asynchronously so the error is reported but cannot break the caller. */
function reportListenerError(error: unknown): void {
  queueMicrotask(() => {
    throw error
  })
}

export class EventBus {
  private readonly changeHandlers = new Set<ChangeHandler>()
  private readonly protocolHandlers = new Map<ProtocolEvent['type'], Set<ProtocolEventHandler>>()
  private readonly onListenerError: ListenerErrorHandler

  constructor(options: { onListenerError?: ListenerErrorHandler } = {}) {
    this.onListenerError = options.onListenerError ?? reportListenerError
  }

  subscribe(listener: ChangeHandler): () => void {
    this.changeHandlers.add(listener)
    return () => {
      this.changeHandlers.delete(listener)
    }
  }

  on(event: 'change', handler: ChangeHandler): () => void
  on(event: ProtocolEvent['type'], handler: ProtocolEventHandler): () => void
  on(
    event: 'change' | ProtocolEvent['type'],
    handler: ChangeHandler | ProtocolEventHandler,
  ): () => void {
    if (event === 'change') {
      return this.subscribe(handler as ChangeHandler)
    }
    let set = this.protocolHandlers.get(event)
    if (!set) {
      set = new Set()
      this.protocolHandlers.set(event, set)
    }
    set.add(handler as ProtocolEventHandler)
    return () => {
      set!.delete(handler as ProtocolEventHandler)
    }
  }

  emitChange(snapshot: ConversationSnapshot): void {
    for (const handler of this.changeHandlers) {
      this.invoke(() => handler(snapshot))
    }
  }

  emit(event: ProtocolEvent): void {
    const set = this.protocolHandlers.get(event.type)
    if (!set) {
      return
    }
    for (const handler of set) {
      this.invoke(() => handler(event))
    }
  }

  /** Listener errors are isolated: one failing listener never skips the others. */
  private invoke(run: () => void): void {
    try {
      run()
    } catch (error) {
      try {
        this.onListenerError(error)
      } catch {
        // A failing error handler must not break emission either.
      }
    }
  }

  clear(): void {
    this.changeHandlers.clear()
    this.protocolHandlers.clear()
  }
}
