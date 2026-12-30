import type { ProtocolEvent } from '@convui/protocol'

import type { ConversationSnapshot } from './types'

export type ChangeHandler = (snapshot: ConversationSnapshot) => void

export type ProtocolEventHandler = (event: ProtocolEvent) => void

export class EventBus {
  private readonly changeHandlers = new Set<ChangeHandler>()
  private readonly protocolHandlers = new Map<ProtocolEvent['type'], Set<ProtocolEventHandler>>()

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
      handler(snapshot)
    }
  }

  emit(event: ProtocolEvent): void {
    const set = this.protocolHandlers.get(event.type)
    if (!set) {
      return
    }
    for (const handler of set) {
      handler(event)
    }
  }

  clear(): void {
    this.changeHandlers.clear()
    this.protocolHandlers.clear()
  }
}
