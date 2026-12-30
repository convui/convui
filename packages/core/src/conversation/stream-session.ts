/**
 * Per-response stream session bound to a ConversationEngine generation.
 * Tracks message ownership and a terminal latch so late / foreign events
 * cannot mutate the transcript after done, error, or abort.
 */
export class StreamSession {
  readonly generation: number
  private readonly ownedMessageIds = new Set<string>()
  private terminal = false
  private terminalReason: 'done' | 'error' | 'abort' | 'budget' | null = null

  constructor(generation: number) {
    this.generation = generation
  }

  get isTerminal(): boolean {
    return this.terminal
  }

  get reason(): 'done' | 'error' | 'abort' | 'budget' | null {
    return this.terminalReason
  }

  getOwnedMessageIds(): ReadonlySet<string> {
    return this.ownedMessageIds
  }

  own(messageId: string): void {
    this.ownedMessageIds.add(messageId)
  }

  owns(messageId: string): boolean {
    return this.ownedMessageIds.has(messageId)
  }

  markTerminal(reason: 'done' | 'error' | 'abort' | 'budget'): void {
    if (this.terminal) return
    this.terminal = true
    this.terminalReason = reason
  }
}
