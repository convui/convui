import { PROTOCOL_VERSION, type Message } from '@convui/protocol'
import type { MessageActionItem } from '@convui/ui'
import { describe, expect, it } from 'vitest'

import {
  failedAssistantMessageId,
  messageHasContent,
  resolveAssistantResponsePhase,
  resolveMessageActionsForPhase,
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

const catalogue: MessageActionItem[] = [
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'feedback-positive', label: 'Helpful', icon: 'check' },
  { id: 'feedback-negative', label: 'Not helpful', icon: 'alert' },
  { id: 'inspect', label: 'Inspect', icon: 'code' },
]

describe('previewMessage helpers', () => {
  it('treats empty assistant shells as without content', () => {
    const empty = message({ id: 'a1', role: 'assistant', blocks: [] })
    expect(messageHasContent(empty)).toBe(false)
    expect(shouldShowMessageActions(empty)).toBe(false)
    expect(
      resolveAssistantResponsePhase(empty, {
        isStreaming: false,
        error: null,
        completedMessageIds: new Set(),
      }),
    ).toBe('empty')
    expect(resolveMessageActionsForPhase(catalogue, 'empty')).toEqual([])
  })

  it('suppresses feedback while streaming with partial content', () => {
    const partial = message({
      id: 'a3',
      role: 'assistant',
      blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Draft so far…' } }],
    })
    expect(
      resolveAssistantResponsePhase(partial, {
        isStreaming: true,
        error: null,
        completedMessageIds: new Set(),
      }),
    ).toBe('streaming')
    expect(resolveMessageActionsForPhase(catalogue, 'streaming').map((a) => a.id)).toEqual([
      'copy',
      'inspect',
    ])
  })

  it('suppresses feedback after failed or cancelled responses', () => {
    expect(resolveMessageActionsForPhase(catalogue, 'failed').map((a) => a.id)).toEqual([
      'copy',
      'inspect',
    ])
    expect(resolveMessageActionsForPhase(catalogue, 'cancelled').map((a) => a.id)).toEqual([
      'copy',
      'inspect',
    ])
  })

  it('exposes the full catalogue for completed responses', () => {
    const done = message({
      id: 'a4',
      role: 'assistant',
      blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Done' } }],
    })
    expect(
      resolveAssistantResponsePhase(done, {
        isStreaming: false,
        error: null,
        completedMessageIds: new Set(['a4']),
      }),
    ).toBe('completed')
    expect(resolveMessageActionsForPhase(catalogue, 'completed').map((a) => a.id)).toEqual([
      'copy',
      'feedback-positive',
      'feedback-negative',
      'inspect',
    ])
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
    expect(
      resolveAssistantResponsePhase(messages[1]!, {
        isStreaming: false,
        error: new Error('boom'),
        completedMessageIds: new Set(),
        failedMessageId: 'a1',
      }),
    ).toBe('failed')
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
