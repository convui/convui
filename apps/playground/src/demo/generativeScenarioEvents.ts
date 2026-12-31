/**
 * F06 Generative UI MockTransport scenarios.
 * Wire: type 'custom' + stable generative data.name values.
 */
import { createId } from '@convui/core'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

function envelope(messageId: string, name: string, payload: Record<string, unknown>): StreamEvent {
  return {
    type: 'block.append',
    messageId,
    block: {
      id: createId('blk'),
      type: 'custom',
      data: { name, payload },
    },
  }
}

function wrap(blocks: (messageId: string) => StreamEvent[]): StreamEvent[] {
  const messageId = createId('msg')
  return [
    {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    ...blocks(messageId),
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

export function generativeEntityScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'text',
        data: { content: 'Here are matching entities from your workspace.' },
      },
    },
    envelope(messageId, 'entity-card', {
      kind: 'project',
      title: 'Website redesign',
      subtitle: 'Project · Q1 release',
      fields: [
        { label: 'Owner', value: 'Design team' },
        { label: 'Status', value: 'In progress' },
        { label: 'Due', value: 'Jan 28' },
      ],
      action: { id: 'open-project', label: 'Open project' },
    }),
    envelope(messageId, 'entity-card', {
      kind: 'service',
      title: 'Managed onboarding',
      subtitle: 'Service · 60 minutes',
      fields: [
        { label: 'SLA', value: '2 business days' },
        { label: 'Channels', value: 'Chat + email' },
        { label: 'Owner', value: 'Success team' },
      ],
      action: { id: 'view-service', label: 'View service' },
    }),
  ])
}

export function generativeChartScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'chart', {
      title: 'Weekly active seats',
      subtitle: 'Last 6 weeks',
      points: [
        { label: 'W1', value: 128 },
        { label: 'W2', value: 142 },
        { label: 'W3', value: 155 },
        { label: 'W4', value: 149 },
        { label: 'W5', value: 168 },
        { label: 'W6', value: 181 },
      ],
      summary: 'Active seats grew 41% over six weeks · peak in W6.',
      maxBars: 6,
    }),
  ])
}

export function generativeFormScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'form', {
      title: 'Schedule a consultation',
      description: "We'll confirm by email within one business day.",
      state: 'ready',
      fields: [
        { id: 'name', label: 'Name', value: 'Alex Rivera', required: true },
        { id: 'email', label: 'Email', type: 'email', value: 'alex@acme.com', required: true },
        { id: 'topic', label: 'Topic', value: 'Product onboarding' },
      ],
      submitLabel: 'Submit',
      cancelLabel: 'Cancel',
    }),
  ])
}

export function generativeChoiceScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'choice', {
      title: 'How should we proceed?',
      mode: 'single',
      options: [
        {
          id: 'defaults',
          label: 'Continue with defaults',
          description: 'Uses the recommended plan and starts immediately.',
        },
        {
          id: 'customize',
          label: 'Customize settings',
          description: 'Review channels, roles, and notifications first.',
        },
      ],
      selected: ['defaults'],
      continueLabel: 'Continue',
    }),
  ])
}

export function generativeAttachmentScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'attachment', {
      title: 'Attach a file',
      description: 'PDF or PNG up to 10 MB.',
      state: 'ready',
      items: [{ id: 'f1', name: 'brief.pdf', sizeLabel: '420 KB' }],
    }),
  ])
}

export function generativeReferencesScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'references', {
      title: 'Sources',
      helper: '',
      items: [
        {
          id: 'r1',
          title: 'Convui Protocol overview',
          source: 'docs.convui.dev/protocol',
          url: 'https://docs.convui.dev/protocol',
        },
        {
          id: 'r2',
          title: 'ActionRegistry security model',
          source: 'docs.convui.dev/security/actions',
          url: 'https://docs.convui.dev/security/actions',
        },
        {
          id: 'r3',
          title: 'Design tokens reference',
          source: 'docs.convui.dev/design-system/tokens',
          url: 'https://docs.convui.dev/design-system/tokens',
        },
      ],
    }),
  ])
}

export function generativeStepsScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'steps', {
      title: 'Onboarding checklist',
      steps: [
        { id: '1', label: 'Collect workspace details', status: 'complete' },
        { id: '2', label: 'Invite your team', status: 'current' },
        { id: '3', label: 'Connect integrations', status: 'pending' },
        { id: '4', label: 'Publish go-live', status: 'pending' },
      ],
    }),
  ])
}

export function generativeApprovalScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'approval', {
      state: 'pending',
      title: 'Deploy to production?',
      message: 'This will roll out build 1.4.2 to the edge fleet.',
      approveLabel: 'Approve',
      rejectLabel: 'Reject',
      actionId: 'deploy_prod',
    }),
  ])
}

export function generativeScheduleScenarioEvents(): StreamEvent[] {
  // January 2027 starts Friday — Mo–Th empty pads for a Monday-start grid (Figma 34:325).
  const availableDays = new Set([11, 12, 13, 14, 15, 18, 19])
  const days: {
    date: string
    label: string
    available?: boolean
    selected?: boolean
  }[] = [
    { date: 'pad-0', label: '', available: false },
    { date: 'pad-1', label: '', available: false },
    { date: 'pad-2', label: '', available: false },
    { date: 'pad-3', label: '', available: false },
  ]
  for (let d = 1; d <= 31; d += 1) {
    const date = `2027-01-${String(d).padStart(2, '0')}`
    days.push({
      date,
      label: String(d),
      available: availableDays.has(d),
      selected: d === 12,
    })
  }
  return wrap((messageId) => [
    envelope(messageId, 'schedule', {
      title: 'Choose a date',
      monthLabel: 'January 2027',
      days,
      times: [
        { id: 't1', label: '09:00 · Tue, Jan 12' },
        { id: 't2', label: '10:30 · Tue, Jan 12', selected: true },
        { id: 't3', label: '14:00 · Tue, Jan 12' },
      ],
      confirmLabel: 'Confirm slot',
    }),
  ])
}

export function generativeDataTableScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'data-table', {
      title: 'Open tasks',
      resultSummary: '3 of 12 results',
      columns: ['Task', 'Due', 'Status'],
      rows: [
        ['API review', 'Jan 04', 'Ready'],
        ['Design QA', 'Jan 07', 'In review'],
        ['Release notes', 'Jan 12', 'Pending'],
      ],
      pageLabel: 'Page 1 of 4',
      hasNext: true,
      filterLabel: 'Filter',
      sortLabel: 'Sort',
      statusTokens: {
        Ready: 'success',
        'In review': 'warning',
        Pending: 'muted',
      },
    }),
  ])
}

export function generativeCustomRendererScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    envelope(messageId, 'custom-renderer', {
      title: 'Custom renderer',
      description: 'Host-defined component · validated payload',
      name: 'workspace.summary.v1',
      note: 'Render the registered component or a safe fallback when unsupported.',
    }),
  ])
}

/** Composite reply with several generative blocks. */
export function generativeCompositeScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'text',
        data: { content: 'Composite generative reply for the Q1 redesign.' },
      },
    },
    envelope(messageId, 'entity-card', {
      kind: 'project',
      title: 'Website redesign',
      subtitle: 'Project · Q1 release',
      fields: [
        { label: 'Owner', value: 'Design team' },
        { label: 'Status', value: 'In progress' },
        { label: 'Due', value: 'Jan 28' },
      ],
      action: { id: 'open-project', label: 'Open project' },
    }),
    envelope(messageId, 'chart', {
      title: 'Weekly active seats',
      subtitle: 'Last 6 weeks',
      points: [
        { label: 'W1', value: 128 },
        { label: 'W2', value: 142 },
        { label: 'W3', value: 155 },
        { label: 'W4', value: 149 },
        { label: 'W5', value: 168 },
        { label: 'W6', value: 181 },
      ],
      summary: 'Active seats grew 41% over six weeks · peak in W6.',
      maxBars: 6,
    }),
    envelope(messageId, 'steps', {
      title: 'Onboarding checklist',
      steps: [
        { id: '1', label: 'Collect workspace details', status: 'complete' },
        { id: '2', label: 'Invite your team', status: 'current' },
        { id: '3', label: 'Connect integrations', status: 'pending' },
        { id: '4', label: 'Publish go-live', status: 'pending' },
      ],
    }),
    envelope(messageId, 'references', {
      title: 'Sources',
      helper: '',
      items: [
        {
          title: 'Convui Protocol overview',
          source: 'docs.convui.dev/protocol',
          url: 'https://docs.convui.dev/protocol',
        },
      ],
    }),
  ])
}

export function generativeLoadingScenarioEvents(): StreamEvent[] {
  return wrap((messageId) => [
    {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'text',
        data: { content: 'Generative fetch finished.' },
      },
    },
    envelope(messageId, 'entity-card', {
      kind: 'service',
      title: 'Managed onboarding',
      subtitle: 'Service · 60 minutes',
      fields: [
        { label: 'SLA', value: '2 business days' },
        { label: 'Channels', value: 'Chat + email' },
        { label: 'Owner', value: 'Success team' },
      ],
      action: { id: 'view-service', label: 'View service' },
    }),
  ])
}
