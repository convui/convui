import { createId } from '@convui/core'
import { PROTOCOL_VERSION, type Message, type StreamEvent } from '@convui/protocol'

/**
 * Rich demo stream covering every protocol block type.
 * Fresh ids on each call so MockTransport can be reused across sends.
 */
export function fullDemoEvents(messageId = createId('msg')): StreamEvent[] {
  const textId = createId('blk')
  const markdownId = createId('blk')
  const statsId = createId('blk')
  const listId = createId('blk')
  const tableId = createId('blk')
  const progressId = createId('blk')
  const checklistId = createId('blk')
  const actionsId = createId('blk')
  const confirmationId = createId('blk')
  const customId = createId('blk')
  const fallbackId = createId('blk')

  return [
    {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: textId,
        type: 'text',
        data: {
          content: 'Welcome to the convui playground. This stream exercises every block type.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: markdownId,
        type: 'markdown',
        data: {
          content: [
            '## Editorial demo',
            '',
            'convui ships a **protocol-first** conversation UI.',
            '',
            '- Typed blocks',
            '- Streaming updates',
            '- Host-controlled actions',
            '',
            'Accent color `#e6d699` on slate `#3c526d`.',
          ].join('\n'),
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: statsId,
        type: 'stats',
        data: {
          items: [
            { label: 'Blocks', value: '11', hint: 'all types' },
            { label: 'Latency', value: '80ms', hint: 'mock' },
            { label: 'Protocol', value: 'v1' },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: listId,
        type: 'list',
        data: {
          ordered: true,
          items: [
            'Register default block components',
            'Stream structured events',
            'Confirm sensitive actions',
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: tableId,
        type: 'table',
        data: {
          columns: ['Package', 'Role', 'Status'],
          rows: [
            ['protocol', 'schemas', 'stable'],
            ['core', 'engine', 'stable'],
            ['vue', 'adapter', 'stable'],
            ['ui', 'styled', 'mvp'],
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: progressId,
        type: 'progress',
        data: {
          value: 72,
          label: 'Playground coverage',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: checklistId,
        type: 'checklist',
        data: {
          items: [
            { id: createId('chk'), label: 'Conversation streaming', checked: true },
            { id: createId('chk'), label: 'Theme tokens', checked: true },
            { id: createId('chk'), label: 'JSON inspector', checked: true },
            { id: createId('chk'), label: 'Ship docs polish', checked: false },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: customId,
        type: 'custom',
        data: {
          name: 'product-card',
          payload: {
            title: 'Ardósia notebook',
            price: '$24',
            description: 'Slate cover, cream pages, thread-bound.',
            sku: 'ARD-NT-01',
          },
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: fallbackId,
        type: 'fallback',
        data: {
          reason: 'invalid_or_unknown_block',
          originalType: 'sparkle-banner',
          message: 'Unknown block type was replaced with a safe fallback.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: actionsId,
        type: 'actions',
        data: {
          items: [
            {
              id: 'retry_demo',
              label: 'Retry demo',
              variant: 'secondary',
            },
            {
              id: 'export_demo',
              label: 'Export',
              variant: 'primary',
            },
            {
              id: 'delete_demo',
              label: 'Delete',
              variant: 'danger',
              requiresConfirmation: true,
            },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: confirmationId,
        type: 'confirmation',
        data: {
          actionId: 'delete_demo',
          title: 'Delete demo data?',
          message: 'This confirms the delete_demo action via the confirmation block.',
          confirmLabel: 'Yes, delete',
          cancelLabel: 'Keep it',
        },
      },
    },
    {
      type: 'message.complete',
      messageId,
    },
    {
      type: 'done',
      messageId,
    },
  ]
}

/** Turn a validated message into a short stream suitable for MockTransport. */
export function messageToStreamEvents(message: Message): StreamEvent[] {
  const messageId = message.id
  const events: StreamEvent[] = [
    {
      type: 'message.start',
      messageId,
      role: message.role,
      protocolVersion: PROTOCOL_VERSION,
    },
  ]

  for (const block of message.blocks) {
    events.push({
      type: 'block.append',
      messageId,
      block,
    })
  }

  events.push({ type: 'message.complete', messageId })
  events.push({ type: 'done', messageId })
  return events
}
