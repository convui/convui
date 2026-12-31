import { createId } from '@convui/core'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

/** Plain text + Markdown (ATX heading, bold, lists, fenced code). */
export function markdownScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'text',
        data: {
          content: 'Plain text introduction before the markdown sample.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'markdown',
        data: {
          content: [
            '## Markdown sample',
            '',
            'convui renders **safe** markdown from protocol blocks.',
            '',
            '- ATX headings',
            '- Bold emphasis',
            '- Ordered and unordered lists',
            '',
            '```ts',
            "const greeting = 'hello'",
            'console.log(greeting)',
            '```',
          ].join('\n'),
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** Stats + ordered list + table + checklist. */
export function structuredScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'stats',
        data: {
          items: [
            { label: 'Coverage', value: '86%', hint: 'blocks' },
            { label: 'Scenarios', value: '7', hint: 'focused' },
            { label: 'Latency', value: '40ms', hint: 'mock' },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'list',
        data: {
          ordered: true,
          items: [
            'Collect structured metrics',
            'Render ordered next steps',
            'Present tabular package status',
            'Track checklist completion',
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'table',
        data: {
          columns: ['Block', 'Kind', 'Ready'],
          rows: [
            ['stats', 'structured', 'yes'],
            ['list', 'structured', 'yes'],
            ['table', 'structured', 'yes'],
            ['checklist', 'structured', 'yes'],
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'checklist',
        data: {
          items: [
            { id: createId('chk'), label: 'Stats block', checked: true },
            { id: createId('chk'), label: 'Ordered list', checked: true },
            { id: createId('chk'), label: 'Table block', checked: true },
            { id: createId('chk'), label: 'Checklist block', checked: true },
          ],
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** Determinate + indeterminate ProgressBlock in one assistant message. */
export function progressScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'text',
        data: { content: 'Progress blocks in determinate and indeterminate modes.' },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'progress',
        data: {
          value: 64,
          label: 'Upload coverage',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'progress',
        data: {
          value: 0,
          indeterminate: true,
          label: 'Waiting for host…',
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** ActionsBlock variants + ConfirmationBlock bound to the danger actionId. */
export function actionsScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'markdown',
        data: {
          content: 'Try primary, secondary, and danger actions. Danger requires confirmation.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'actions',
        data: {
          items: [
            {
              id: 'export_demo',
              label: 'Export',
              variant: 'primary',
            },
            {
              id: 'retry_demo',
              label: 'Retry',
              variant: 'secondary',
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
        id: createId('blk'),
        type: 'confirmation',
        data: {
          actionId: 'delete_demo',
          title: 'Delete this sample?',
          message: 'Confirms the danger action via the bound ConfirmationBlock.',
          confirmLabel: 'Yes, delete',
          cancelLabel: 'Keep it',
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/**
 * FallbackBlock + registered product-card + unregistered custom name
 * (CustomBlock default preview for unknown-widget).
 */
export function edgeScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'fallback',
        data: {
          reason: 'unsupported_block',
          originalType: 'legacy-banner',
          message: 'Unknown or unsupported block was replaced with a safe fallback.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'custom',
        data: {
          name: 'product-card',
          payload: {
            title: 'Ardósia folio',
            price: '$32',
            description: 'Registered custom block rendered by ProductCard.',
            sku: 'ARD-FL-02',
          },
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'custom',
        data: {
          name: 'unknown-widget',
          payload: {
            note: 'No host component registered for this custom name.',
          },
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** Short structured reply used after the host fetch-loading skeleton clears. */
export function loadingScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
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
        id: createId('blk'),
        type: 'text',
        data: { content: 'Fetch finished. Here is a compact structured reply.' },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'stats',
        data: {
          items: [
            { label: 'Fetch', value: 'ok', hint: 'host' },
            { label: 'Blocks', value: '2' },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'list',
        data: {
          ordered: false,
          items: ['Skeleton cleared', 'Structured stream applied'],
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/**
 * Streaming partial markdown via block.update, then message.complete —
 * useful for MessageActions phase (hidden while streaming, visible after complete).
 */
export function partialScenarioEvents(): StreamEvent[] {
  const messageId = createId('msg')
  const blockId = createId('blk')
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
        id: blockId,
        type: 'markdown',
        data: { content: '## Draft' },
      },
    },
    {
      type: 'block.update',
      messageId,
      blockId,
      patch: {
        content: ['## Draft', '', 'Streaming **partial** markdown…'].join('\n'),
      },
    },
    {
      type: 'block.update',
      messageId,
      blockId,
      patch: {
        content: [
          '## Draft complete',
          '',
          'Streaming **partial** markdown finished.',
          '',
          '- Partial content arrived first',
          '- `message.complete` unlocks MessageActions',
        ].join('\n'),
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}
