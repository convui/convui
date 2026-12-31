import { MockTransport, createId, type Transport, type TransportSendInput } from '@convui/core'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import {
  actionsScenarioEvents,
  edgeScenarioEvents,
  loadingScenarioEvents,
  markdownScenarioEvents,
  partialScenarioEvents,
  progressScenarioEvents,
  structuredScenarioEvents,
} from './blockScenarioEvents'
import { fullDemoEvents } from './fullDemoEvents'
import {
  generativeApprovalScenarioEvents,
  generativeAttachmentScenarioEvents,
  generativeChartScenarioEvents,
  generativeChoiceScenarioEvents,
  generativeCompositeScenarioEvents,
  generativeCustomRendererScenarioEvents,
  generativeDataTableScenarioEvents,
  generativeEntityScenarioEvents,
  generativeFormScenarioEvents,
  generativeLoadingScenarioEvents,
  generativeReferencesScenarioEvents,
  generativeScheduleScenarioEvents,
  generativeStepsScenarioEvents,
} from './generativeScenarioEvents'

export type PlaygroundScenario =
  | 'overview'
  | 'demo'
  | 'error'
  | 'slow'
  | 'success'
  | 'empty'
  | 'attachments'
  | 'execution'
  | 'long'
  | 'suggestions'
  | 'markdown'
  | 'structured'
  | 'progress'
  | 'actions'
  | 'edge'
  | 'loading'
  | 'partial'
  | 'gen-entity'
  | 'gen-chart'
  | 'gen-form'
  | 'gen-choice'
  | 'gen-attachment'
  | 'gen-references'
  | 'gen-steps'
  | 'gen-approval'
  | 'gen-schedule'
  | 'gen-table'
  | 'gen-custom'
  | 'gen-composite'
  | 'gen-loading'

export type ScenarioOption = {
  id: PlaygroundScenario
  label: string
  description: string
}

export const SCENARIO_OPTIONS: ScenarioOption[] = [
  {
    id: 'overview',
    label: 'Project overview',
    description: 'Status summary with a StatsBlock reply.',
  },
  {
    id: 'demo',
    label: 'Demo all blocks',
    description: 'Streams the full protocol block catalog.',
  },
  {
    id: 'slow',
    label: 'Slow streaming',
    description: 'Same catalog with a slower chunk delay.',
  },
  {
    id: 'error',
    label: 'Error scenario',
    description: 'Streams a partial reply, then fails; Retry on that turn recovers.',
  },
  {
    id: 'success',
    label: 'Short success',
    description: 'A brief assistant reply.',
  },
  {
    id: 'empty',
    label: 'Empty conversation',
    description: 'Clears the session without sending.',
  },
  {
    id: 'attachments',
    label: 'Attachment flow',
    description: 'Prompts a reply that references attachments.',
  },
  {
    id: 'execution',
    label: 'Execution states',
    description: 'Streams a short reply while the host shows ExecutionState.',
  },
  {
    id: 'long',
    label: 'Long conversation',
    description: 'Replays three earlier turns, then streams a reply, for scroll and grouping.',
  },
  {
    id: 'suggestions',
    label: 'Follow-up suggestions',
    description: 'Ends with a short reply suited for suggestion chips.',
  },
  {
    id: 'markdown',
    label: 'Markdown + text',
    description: 'Plain text plus Markdown with headings, bold, lists, and fenced code.',
  },
  {
    id: 'structured',
    label: 'Structured blocks',
    description: 'Stats, ordered list, table, and checklist in one reply.',
  },
  {
    id: 'progress',
    label: 'Progress blocks',
    description: 'Determinate and indeterminate ProgressBlock together.',
  },
  {
    id: 'actions',
    label: 'Actions + confirm',
    description: 'Primary/secondary/danger actions with a bound ConfirmationBlock.',
  },
  {
    id: 'edge',
    label: 'Edge / custom',
    description: 'FallbackBlock, registered product-card, and unknown custom widget.',
  },
  {
    id: 'loading',
    label: 'Fetch loading',
    description: 'Host skeleton placeholder, then a short structured stream.',
  },
  {
    id: 'partial',
    label: 'Partial stream',
    description: 'Markdown streams via block.update, then completes for MessageActions.',
  },
  {
    id: 'gen-entity',
    label: 'Generative · Entity cards',
    description: 'Project and Service EntityCard custom blocks.',
  },
  {
    id: 'gen-chart',
    label: 'Generative · Chart',
    description: 'Accessible bar chart with typed series (no chart library).',
  },
  {
    id: 'gen-form',
    label: 'Generative · Form',
    description: 'Host-controlled conversational form (Ready state).',
  },
  {
    id: 'gen-choice',
    label: 'Generative · Choice',
    description: 'Single-select Choice with Continue intent.',
  },
  {
    id: 'gen-attachment',
    label: 'Generative · Attachment',
    description: 'Message-embedded attachment block in Ready state.',
  },
  {
    id: 'gen-references',
    label: 'Generative · References',
    description: 'Citation list with safe http(s) links.',
  },
  {
    id: 'gen-steps',
    label: 'Generative · Steps',
    description: 'Host-owned workflow steps (complete / current / pending).',
  },
  {
    id: 'gen-approval',
    label: 'Generative · Approval',
    description: 'Pending approval UI; consent still uses ActionRegistry.',
  },
  {
    id: 'gen-schedule',
    label: 'Generative · Schedule',
    description: 'Agenda / slot presentation with host intents.',
  },
  {
    id: 'gen-table',
    label: 'Generative · Data table',
    description: 'Structured table with filter/sort/pagination intents.',
  },
  {
    id: 'gen-custom',
    label: 'Generative · Custom renderer',
    description: 'CustomRenderer shell for host-registered components.',
  },
  {
    id: 'gen-composite',
    label: 'Generative · Composite',
    description: 'One reply composed of multiple generative blocks.',
  },
  {
    id: 'gen-loading',
    label: 'Generative · Fetch loading',
    description: 'Host GenerativeBlockSkeleton, then entity stream.',
  },
]

function textMessageEvents(content: string): StreamEvent[] {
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
        data: { content },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** Partial assistant content then a stream error — keeps the draft for Retry. */
function partialThenErrorEvents(): StreamEvent[] {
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
          content:
            'I started drafting the status update, but the stream interrupted before finishing.',
        },
      },
    },
    {
      type: 'error',
      messageId,
      code: 'mock_error',
      message: 'MockTransport error scenario',
    },
    { type: 'done', messageId },
  ]
}

/**
 * Figma 140:224 specimen — assistant reply with StatsBlock (Tasks 24 / Progress 78%).
 * User turn is the host send prompt; this stream is the assistant response only.
 */
function projectOverviewEvents(): StreamEvent[] {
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
        data: { content: 'Here is your latest overview.' },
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
            { label: 'Tasks', value: '24', hint: 'Completed' },
            { label: 'Progress', value: '78%', hint: 'Sprint goal' },
          ],
        },
      },
    },
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

/** Markdown-only stream; ExecutionState is a presentation component shown by the host. */
function executionStateEvents(): StreamEvent[] {
  return textMessageEvents(
    'Host demo: use the ExecutionState presentation below while streaming, then inspect success/error/cancelled via scenarios and Stop.',
  )
}

/** Earlier turns replayed before the `long` scenario's own reply. */
export const LONG_CONVERSATION_TURNS: readonly { prompt: string; reply: string }[] = [
  {
    prompt: 'Summarize the project status.',
    reply:
      'Design system tokens are stable. Conversation V2 compositions are ready for visual review.',
  },
  {
    prompt: 'Any open risks?',
    reply:
      'Maintainer visual approval is still pending for Playground V2 and a few Figma alignments.',
  },
  {
    prompt: 'What should we validate next?',
    reply:
      'Scroll ownership, floating open/close, Inspector tabs, and attachment upload simulation.',
  },
]

/**
 * Transport that rebuilds a MockTransport per send so demo event ids stay unique.
 * Optional `onStreamEvent` surfaces real protocol events to the Playground Inspector.
 */
export class ScenarioTransport implements Transport {
  delayMs = 80
  onStreamEvent: ((event: StreamEvent) => void) | null = null
  private queued: StreamEvent[] | null = null
  private current: PlaygroundScenario = 'overview'
  /** The `error` scenario fails once; the next attempt (Retry) recovers. */
  private errorFailed = false

  get scenario(): PlaygroundScenario {
    return this.current
  }

  /** Selecting a scenario (again) restarts it, including the error → recovery cycle. */
  set scenario(next: PlaygroundScenario) {
    this.current = next
    this.errorFailed = false
  }

  queueEvents(events: StreamEvent[]): void {
    this.queued = events
  }

  /** Next send answers with this text immediately (used to replay earlier turns). */
  queueReply(content: string): void {
    this.queueEvents(textMessageEvents(content))
  }

  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    if (this.queued) {
      const events = this.queued
      this.queued = null
      yield* this.forward(new MockTransport({ events, delayMs: 0 }), input)
      return
    }

    if (this.scenario === 'overview') {
      yield* this.forward(
        new MockTransport({ events: projectOverviewEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'demo') {
      yield* this.forward(
        new MockTransport({ events: fullDemoEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'slow') {
      yield* this.forward(
        new MockTransport({
          events: fullDemoEvents(),
          delayMs: Math.max(this.delayMs, 220),
        }),
        input,
      )
      return
    }

    if (this.scenario === 'error') {
      const events = this.errorFailed
        ? textMessageEvents('Recovered: the retry reached the service and completed.')
        : partialThenErrorEvents()
      this.errorFailed = !this.errorFailed
      yield* this.forward(new MockTransport({ events, delayMs: this.delayMs }), input)
      return
    }

    if (this.scenario === 'success') {
      yield* this.forward(new MockTransport({ scenario: 'success', delayMs: this.delayMs }), input)
      return
    }

    if (this.scenario === 'attachments') {
      yield* this.forward(
        new MockTransport({
          events: textMessageEvents(
            'Attachment simulation is host-controlled. Add files in the composer to see upload progress.',
          ),
          delayMs: this.delayMs,
        }),
        input,
      )
      return
    }

    if (this.scenario === 'execution') {
      yield* this.forward(
        new MockTransport({ events: executionStateEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'long' || this.scenario === 'suggestions') {
      yield* this.forward(
        new MockTransport({
          events: textMessageEvents(
            this.scenario === 'long'
              ? 'This turn continues the longer thread so MessageList stick-to-bottom stays easy to verify.'
              : 'Here is a concise reply. Use the suggestion chips for a follow-up.',
          ),
          delayMs: this.delayMs,
        }),
        input,
      )
      return
    }

    if (this.scenario === 'markdown') {
      yield* this.forward(
        new MockTransport({ events: markdownScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'structured') {
      yield* this.forward(
        new MockTransport({ events: structuredScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'progress') {
      yield* this.forward(
        new MockTransport({ events: progressScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'actions') {
      yield* this.forward(
        new MockTransport({ events: actionsScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'edge') {
      yield* this.forward(
        new MockTransport({ events: edgeScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'loading') {
      yield* this.forward(
        new MockTransport({ events: loadingScenarioEvents(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    if (this.scenario === 'partial') {
      yield* this.forward(
        new MockTransport({
          events: partialScenarioEvents(),
          delayMs: Math.max(this.delayMs, 160),
        }),
        input,
      )
      return
    }

    const generativeHandlers: Partial<Record<PlaygroundScenario, () => StreamEvent[]>> = {
      'gen-entity': generativeEntityScenarioEvents,
      'gen-chart': generativeChartScenarioEvents,
      'gen-form': generativeFormScenarioEvents,
      'gen-choice': generativeChoiceScenarioEvents,
      'gen-attachment': generativeAttachmentScenarioEvents,
      'gen-references': generativeReferencesScenarioEvents,
      'gen-steps': generativeStepsScenarioEvents,
      'gen-approval': generativeApprovalScenarioEvents,
      'gen-schedule': generativeScheduleScenarioEvents,
      'gen-table': generativeDataTableScenarioEvents,
      'gen-custom': generativeCustomRendererScenarioEvents,
      'gen-composite': generativeCompositeScenarioEvents,
      'gen-loading': generativeLoadingScenarioEvents,
    }
    const generativeFactory = generativeHandlers[this.scenario]
    if (generativeFactory) {
      yield* this.forward(
        new MockTransport({ events: generativeFactory(), delayMs: this.delayMs }),
        input,
      )
      return
    }

    // empty — callers should clear without sending; fall through to a no-op reply.
    yield* this.forward(
      new MockTransport({
        events: textMessageEvents('Conversation is ready.'),
        delayMs: this.delayMs,
      }),
      input,
    )
  }

  private async *forward(
    transport: MockTransport,
    input: TransportSendInput,
  ): AsyncIterable<StreamEvent> {
    for await (const event of transport.send(input)) {
      this.onStreamEvent?.(event)
      yield event
    }
  }
}
