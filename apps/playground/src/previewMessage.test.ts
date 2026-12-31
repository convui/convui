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

  it('does not blame the previous, completed reply when a second turn fails early', () => {
    const turn1 = [
      message({
        id: 'u1',
        role: 'user',
        blocks: [{ id: 'b0', type: 'text', data: { content: 'Hi' } }],
      }),
      message({
        id: 'a1',
        role: 'assistant',
        blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Done' } }],
      }),
    ]
    const completed = new Set(['a1'])
    // Second send fails before message.start: [u1, a1(completed), u2].
    const failedBeforeStart = [
      ...turn1,
      message({
        id: 'u2',
        role: 'user',
        blocks: [{ id: 'b2', type: 'text', data: { content: 'More' } }],
      }),
    ]
    expect(
      failedAssistantMessageId(failedBeforeStart, new Error('HTTP 500'), false, {
        completedMessageIds: completed,
      }),
    ).toBeNull()
    expect(
      resolveAssistantResponsePhase(turn1[1]!, {
        isStreaming: false,
        error: new Error('HTTP 500'),
        completedMessageIds: completed,
        failedMessageId: failedAssistantMessageId(failedBeforeStart, new Error('HTTP 500'), false, {
          completedMessageIds: completed,
        }),
      }),
    ).toBe('completed')

    // Input validation fails without a new turn: the transcript ends with a1.
    expect(
      failedAssistantMessageId(turn1, new Error('Invalid message'), false, {
        completedMessageIds: completed,
      }),
    ).toBeNull()
    // Without completion data an earlier turn is still never blamed.
    expect(failedAssistantMessageId(failedBeforeStart, new Error('HTTP 500'), false)).toBeNull()
  })

  it('attributes a mid-stream failure of the second turn to its own reply', () => {
    const messages = [
      message({
        id: 'u1',
        role: 'user',
        blocks: [{ id: 'b0', type: 'text', data: { content: 'Hi' } }],
      }),
      message({
        id: 'a1',
        role: 'assistant',
        blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Done' } }],
      }),
      message({
        id: 'u2',
        role: 'user',
        blocks: [{ id: 'b2', type: 'text', data: { content: 'More' } }],
      }),
      message({
        id: 'a2',
        role: 'assistant',
        blocks: [{ id: 'b3', type: 'markdown', data: { content: 'Partial' } }],
      }),
    ]
    expect(
      failedAssistantMessageId(messages, new Error('boom'), false, {
        completedMessageIds: new Set(['a1']),
      }),
    ).toBe('a2')
    expect(
      failedAssistantMessageId(messages, new Error('boom'), false, {
        completedMessageIds: new Set(['a1']),
        cancelledMessageIds: new Set(['a2']),
      }),
    ).toBeNull()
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
        completedMessageIds: new Set(),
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
        completedMessageIds: new Set(['a1']),
      }),
    ).toBe(true)
  })

  it('does not treat content alone as a successful reply for suggestions', () => {
    const messages = [
      message({
        id: 'a1',
        role: 'assistant',
        blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Partial stop' } }],
      }),
    ]
    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: null,
        messages,
        completedMessageIds: new Set(),
        cancelledMessageIds: new Set(['a1']),
      }),
    ).toBe(false)
    expect(resolveMessageActionsForPhase(catalogue, 'cancelled').map((a) => a.id)).toEqual([
      'copy',
      'inspect',
    ])
  })

  it('uses the latest relevant assistant turn for suggestions', () => {
    const messages = [
      message({
        id: 'a1',
        role: 'assistant',
        blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Earlier success' } }],
      }),
      message({
        id: 'u2',
        role: 'user',
        blocks: [{ id: 'b2', type: 'text', data: { content: 'Again' } }],
      }),
      message({
        id: 'a2',
        role: 'assistant',
        blocks: [{ id: 'b3', type: 'markdown', data: { content: 'Cancelled draft' } }],
      }),
    ]
    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: null,
        messages,
        completedMessageIds: new Set(['a1']),
        cancelledMessageIds: new Set(['a2']),
      }),
    ).toBe(false)

    expect(
      shouldShowFollowUpSuggestions({
        isStreaming: false,
        error: null,
        messages: messages.slice(0, 1),
        completedMessageIds: new Set(['a1']),
      }),
    ).toBe(true)
  })

  it('hides feedback until message.complete even when content exists', () => {
    const partial = message({
      id: 'a5',
      role: 'assistant',
      blocks: [{ id: 'b1', type: 'markdown', data: { content: 'Almost' } }],
    })
    expect(
      resolveAssistantResponsePhase(partial, {
        isStreaming: false,
        error: null,
        completedMessageIds: new Set(),
      }),
    ).toBe('cancelled')
    expect(resolveMessageActionsForPhase(catalogue, 'cancelled').map((a) => a.id)).toEqual([
      'copy',
      'inspect',
    ])
  })
})
