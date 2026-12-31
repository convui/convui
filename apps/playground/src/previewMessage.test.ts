import { PROTOCOL_VERSION, type Message } from '@convui/protocol'
import { describe, expect, it } from 'vitest'

import {
  failedAssistantMessageId,
  messageHasContent,
  shouldShowFollowUpSuggestions,
  shouldShowMessageActions,
} from './previewMessage'

function message(partial: Partial<Message> & Pick<Message, 'id' | 'role'>): Message {
  return {
    protocolVersion: PROTOCOL_VERSION,
    blocks: [],
    ...partial,
  }
}

describe('previewMessage helpers', () => {
  it('treats empty assistant shells as without content', () => {
    const empty = message({ id: 'a1', role: 'assistant', blocks: [] })
    expect(messageHasContent(empty)).toBe(false)
    expect(shouldShowMessageActions(empty)).toBe(false)
  })

  it('treats blank text/markdown as without content', () => {
    const blank = message({
      id: 'a2',
      role: 'assistant',
      blocks: [{ id: 'b1', type: 'markdown', data: { content: '   ' } }],
    })
    expect(messageHasContent(blank)).toBe(false)
    expect(shouldShowMessageActions(blank)).toBe(false)
  })

  it('allows MessageActions for partial assistant content', () => {
    const partial = message({
      id: 'a3',
      role: 'assistant',
      blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Draft so far…' } }],
    })
    expect(messageHasContent(partial)).toBe(true)
    expect(shouldShowMessageActions(partial)).toBe(true)
  })

  it('never shows MessageActions on user turns', () => {
    const user = message({
      id: 'u1',
      role: 'user',
      blocks: [{ id: 'b1', type: 'text', data: { content: 'Hello' } }],
    })
    expect(shouldShowMessageActions(user)).toBe(false)
  })

  it('associates response failures with the last assistant message', () => {
    const messages = [
      message({
        id: 'u1',
        role: 'user',
        blocks: [{ id: 'b0', type: 'text', data: { content: 'Go' } }],
      }),
      message({
        id: 'a1',
        role: 'assistant',
        blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Partial' } }],
      }),
    ]
    expect(failedAssistantMessageId(messages, new Error('boom'), false)).toBe('a1')
    expect(failedAssistantMessageId(messages, new Error('boom'), true)).toBeNull()
    expect(failedAssistantMessageId(messages, null, false)).toBeNull()
  })

  it('treats errors without an assistant turn as conversation-level', () => {
    const messages = [
      message({
        id: 'u1',
        role: 'user',
        blocks: [{ id: 'b0', type: 'text', data: { content: 'Go' } }],
      }),
    ]
    expect(failedAssistantMessageId(messages, new Error('offline'), false)).toBeNull()
  })

  it('suppresses follow-up suggestions without a successful assistant reply', () => {
    const emptyAssistant = [
      message({
        id: 'u1',
        role: 'user',
        blocks: [{ id: 'b0', type: 'text', data: { content: 'Go' } }],
      }),
      message({ id: 'a1', role: 'assistant', blocks: [] }),
    ]
    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: null,
        messages: emptyAssistant,
      }),
    ).toBe(false)

    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: new Error('fail'),
        messages: [
          message({
            id: 'a1',
            role: 'assistant',
            blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Partial' } }],
          }),
        ],
      }),
    ).toBe(false)

    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: null,
        messages: [
          message({
            id: 'a1',
            role: 'assistant',
            blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Done' } }],
          }),
        ],
      }),
    ).toBe(true)
  })
})
