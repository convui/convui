/** F06.1 R1 / R5 / R7 — generative blocks inside real messages, registries, SSR. */
import { ActionRegistry, BlockRegistry, ConversationEngine, MockTransport } from '@convui/core'
import {
  PROTOCOL_VERSION,
  type Block,
  type Message as MessageModel,
  type StreamEvent,
} from '@convui/protocol'
import {
  BlockComponentRegistry,
  blockComponentsKey,
  registerBlock,
  type MessageInteraction,
} from '@convui/vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { z } from 'zod'

import {
  Conversation,
  GENERATIVE_BLOCK_NAMES,
  generativeSchemas,
  installDefaultBlockComponents,
  Message,
  MessageList,
  parseGenerativeInteraction,
  parseGenerativePayload,
  registerGenerativeBlocks,
  type GenerativeBlockName,
  type GenerativeHostState,
} from '../src/index'

const PAYLOADS: Record<GenerativeBlockName, unknown> = {
  'entity-card': {
    kind: 'project',
    title: 'Redesign',
    fields: [{ label: 'Owner', value: 'Design' }],
    action: { id: 'open-project', label: 'Open' },
  },
  chart: {
    title: 'Net change',
    points: [
      { label: 'W1', value: 7 },
      { label: 'W2', value: -3 },
    ],
  },
  form: { title: 'Contact', fields: [{ id: 'name', label: 'Name', value: 'Ada' }] },
  choice: {
    title: 'Format',
    mode: 'single',
    options: [
      { id: 'pdf', label: 'PDF' },
      { id: 'csv', label: 'CSV' },
    ],
    selected: ['pdf'],
  },
  attachment: { state: 'ready', items: [{ id: 'f1', name: 'brief.pdf' }] },
  references: { items: [{ title: 'Docs', url: 'https://example.com' }] },
  steps: { steps: [{ label: 'One', status: 'current' }] },
  approval: { state: 'pending', title: 'Deploy?', actionId: 'deploy' },
  schedule: {
    monthLabel: 'January 2027',
    days: [
      { date: '2027-01-11', label: '11' },
      { date: '2027-01-12', label: '12', selected: true },
    ],
    times: [{ id: 't1', label: '09:00', selected: true }],
  },
  'data-table': {
    columns: ['Task'],
    rows: [['QA']],
    filterLabel: 'Filter',
    sorts: [{ id: 'due', label: 'Sort by due' }],
    hasNext: true,
  },
  'custom-renderer': { title: 'Shell', name: 'x' },
}

function customBlock(name: GenerativeBlockName): Block {
  return { id: `blk_${name}`, type: 'custom', data: { name, payload: PAYLOADS[name] } }
}

function registries() {
  const blockRegistry = new BlockRegistry()
  const blockComponents = installDefaultBlockComponents(new BlockComponentRegistry())
  registerGenerativeBlocks({ blockRegistry, blockComponents })
  return { blockRegistry, blockComponents }
}

/** Streams the blocks through the engine, then renders the resulting message. */
async function mountConversation(
  blocks: Block[],
  blockStates?: Record<string, GenerativeHostState>,
) {
  const { blockRegistry, blockComponents } = registries()
  const events: StreamEvent[] = [
    {
      type: 'message.start',
      messageId: 'msg_1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    ...blocks.map((block): StreamEvent => ({ type: 'block.append', messageId: 'msg_1', block })),
    { type: 'message.complete', messageId: 'msg_1' },
    { type: 'done', messageId: 'msg_1' },
  ]
  const engine = new ConversationEngine({
    transport: new MockTransport({ events, delayMs: 0 }),
    blockRegistry,
    actionRegistry: new ActionRegistry(),
    validationMode: 'strict',
  })
  await engine.send('go')

  const received = {
    interactions: [] as MessageInteraction[],
    actions: [] as unknown[],
    confirmations: [] as string[],
  }
  const wrapper = mount(
    () =>
      h(Conversation, null, {
        messages: () =>
          h(
            MessageList,
            { messages: engine.getSnapshot().messages },
            {
              message: ({ message }: { message: MessageModel }) =>
                h(Message, {
                  message,
                  blockStates,
                  onInteraction: (interaction) => received.interactions.push(interaction),
                  onAction: (item) => received.actions.push(item),
                  onConfirm: () => received.confirmations.push('confirm'),
                  onCancel: () => received.confirmations.push('cancel'),
                }),
            },
          ),
      }),
    { global: { provide: { [blockComponentsKey as symbol]: blockComponents } } },
  )
  const messageEl = wrapper.find('[data-message-id="msg_1"]')
  return { wrapper, messageEl, received }
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('generative blocks inside Conversation', () => {
  const CASES: [GenerativeBlockName, string, string, unknown][] = [
    ['form', 'button.convui-button--secondary', 'cancel', undefined],
    ['choice', '.convui-gblock-choice__actions button', 'commit', { selected: ['pdf'] }],
    ['attachment', '.convui-gblock-attachment__actions button', 'remove', { itemId: 'f1' }],
    ['approval', '[data-approval-approve]', 'approve', { invocationId: 'inv_1' }],
    ['approval', '[data-approval-reject]', 'reject', { invocationId: 'inv_1' }],
    ['schedule', '[data-schedule-id="2027-01-11"]', 'select-date', { date: '2027-01-11' }],
    ['schedule', '[data-schedule-id="t1"]', 'select-time', { timeId: 't1' }],
    [
      'schedule',
      '.convui-gblock-schedule__actions button',
      'confirm',
      { date: '2027-01-12', timeId: 't1' },
    ],
    ['data-table', '[data-table-control="filter"]', 'filter', {}],
    ['data-table', '[data-table-control="sort"]', 'sort', { sortId: 'due' }],
    ['data-table', '[data-table-control="next"]', 'next', undefined],
  ]

  test.each(CASES)('%s %s → %s', async (name, selector, intent, payload) => {
    const block = customBlock(name)
    const { messageEl, received, wrapper } = await mountConversation([block], {
      blk_approval: { status: 'pending', invocationId: 'inv_1' },
    })
    await messageEl.find(selector).trigger('click')

    const expected = {
      messageId: 'msg_1',
      blockId: `blk_${name}`,
      name,
      intent,
      ...(payload === undefined ? {} : { payload }),
    }
    expect(received.interactions).toEqual([expected])
    // UI intents are neither actions nor confirmation answers.
    expect(received.actions).toEqual([])
    expect(received.confirmations).toEqual([])
    expect(parseGenerativeInteraction(received.interactions[0]!, block)).toEqual({
      ok: true,
      interaction: expected,
    })
    wrapper.unmount()
  })

  test('form submit and choice select', async () => {
    const { messageEl, received } = await mountConversation([
      customBlock('form'),
      customBlock('choice'),
    ])
    await messageEl.find('input[name="name"]').setValue('Grace')
    await messageEl.find('form').trigger('submit')
    await messageEl.findAll('input[type="radio"]')[1]!.setValue(true)
    expect(received.interactions).toMatchObject([
      { blockId: 'blk_form', intent: 'submit', payload: { values: { name: 'Grace' } } },
      { blockId: 'blk_choice', intent: 'select', payload: { selected: ['csv'] } },
    ])
    expect(received.actions).toEqual([])
  })

  test('entity card and native confirmation keep the existing events', async () => {
    const { messageEl, received } = await mountConversation([
      customBlock('entity-card'),
      { id: 'blk_c', type: 'confirmation', data: { actionId: 'x', title: 'Sure?' } },
    ])
    await messageEl.find('.convui-gblock-entity-card__action').trigger('click')
    await messageEl.find('[data-confirmation-confirm]').trigger('click')
    expect(received.actions).toEqual([{ id: 'open-project', label: 'Open' }])
    expect(received.confirmations).toEqual(['confirm'])
    expect(received.interactions).toEqual([])
  })

  test('approval Done and Revise never answer an invocation', async () => {
    for (const [status, selector, intent] of [
      ['approved', '[data-approval-done]', 'done'],
      ['rejected', '[data-approval-revise]', 'revise'],
    ] as const) {
      const { messageEl, received, wrapper } = await mountConversation([customBlock('approval')], {
        blk_approval: { status },
      })
      await messageEl.find(selector).trigger('click')
      expect(received.interactions.map((i) => i.intent)).toEqual([intent])
      expect(received.confirmations).toEqual([])
      wrapper.unmount()
    }
  })
})

describe('parseGenerativeInteraction', () => {
  const make = (
    name: GenerativeBlockName,
    intent: string,
    payload?: unknown,
    patch: Partial<MessageInteraction> = {},
  ): MessageInteraction => ({
    messageId: 'msg_1',
    blockId: `blk_${name}`,
    name,
    intent,
    ...(payload === undefined ? {} : { payload }),
    ...patch,
  })

  test.each<[string, GenerativeBlockName, MessageInteraction]>([
    ['another block', 'form', make('form', 'cancel', undefined, { blockId: 'blk_x' })],
    ['another name', 'form', make('form', 'cancel', undefined, { name: 'choice' })],
    ['an empty message id', 'form', make('form', 'cancel', undefined, { messageId: '' })],
    ['an unknown intent', 'form', make('form', 'run')],
    ['extra payload members', 'form', make('form', 'cancel', { admin: true })],
    ['values for unknown fields', 'form', make('form', 'submit', { values: { role: 'admin' } })],
    ['missing values', 'form', make('form', 'submit', { values: {} })],
    ['non-text values', 'form', make('form', 'submit', { values: { name: 1 } })],
    ['an unknown option', 'choice', make('choice', 'commit', { selected: ['zip'] })],
    [
      'two answers in single mode',
      'choice',
      make('choice', 'commit', { selected: ['pdf', 'csv'] }),
    ],
    ['an empty single answer', 'choice', make('choice', 'commit', { selected: [] })],
    ['an unknown attachment', 'attachment', make('attachment', 'remove', { itemId: 'f9' })],
    ['an unknown date', 'schedule', make('schedule', 'select-date', { date: '2030-01-01' })],
    [
      'a date that is not selected',
      'schedule',
      make('schedule', 'confirm', { date: '2027-01-11', timeId: 't1' }),
    ],
    ['a slot without time', 'schedule', make('schedule', 'confirm', { date: '2027-01-12' })],
    ['an unknown sort', 'data-table', make('data-table', 'sort', { sortId: 'name' })],
    ['a sort sent as filter', 'data-table', make('data-table', 'filter', { filterId: 'due' })],
    ['an approval without an invocation', 'approval', make('approval', 'approve', {})],
    ['a block without intents', 'chart', make('chart', 'zoom')],
  ])('rejects %s', (_label, name, interaction) => {
    expect(parseGenerativeInteraction(interaction, customBlock(name)).ok).toBe(false)
  })
})

describe('registerGenerativeBlocks policy', () => {
  const Mine = defineComponent({ render: () => h('div') })

  test('an empty include registers nothing', () => {
    const blockRegistry = new BlockRegistry()
    const blockComponents = new BlockComponentRegistry()
    const result = registerGenerativeBlocks({ blockRegistry, blockComponents, include: [] })
    expect(result).toEqual({ registered: [], skipped: [] })
    expect(blockRegistry.list()).toEqual([])
    expect(blockComponents.list()).toEqual([])
  })

  test('unknown names are rejected', () => {
    expect(() =>
      registerGenerativeBlocks({
        blockRegistry: new BlockRegistry(),
        blockComponents: new BlockComponentRegistry(),
        include: ['charts' as GenerativeBlockName],
      }),
    ).toThrow(/unknown block name "charts"/)
  })

  function withConsumerChart() {
    const blockRegistry = new BlockRegistry()
    const blockComponents = new BlockComponentRegistry()
    const schema = z.object({ mine: z.string() })
    registerBlock('chart', { component: Mine, schema }, blockRegistry, blockComponents)
    return { blockRegistry, blockComponents, schema }
  }

  test('a collision throws before anything is registered', () => {
    const target = withConsumerChart()
    expect(() => registerGenerativeBlocks(target)).toThrow(/"chart" already registered/)
    expect(target.blockComponents.list()).toHaveLength(1)
    expect(target.blockRegistry.list()).toHaveLength(1)
  })

  test('skip keeps the consumer pair, replace overwrites the pair', () => {
    const target = withConsumerChart()
    const result = registerGenerativeBlocks({ ...target, onConflict: 'skip' })
    expect(result.skipped).toEqual(['chart'])
    expect(result.registered).toHaveLength(10)
    expect(target.blockComponents.get('chart')).toBe(Mine)
    expect(target.blockRegistry.get('chart')?.schema).toBe(target.schema)

    registerGenerativeBlocks({ ...target, onConflict: 'replace' })
    expect(target.blockComponents.get('chart')).not.toBe(Mine)
    expect(target.blockRegistry.get('chart')?.schema).toBe(generativeSchemas.chart)
  })

  test('a component registered without schema is also a collision', () => {
    const blockRegistry = new BlockRegistry()
    const blockComponents = new BlockComponentRegistry()
    registerBlock('form', { component: Mine }, undefined, blockComponents)
    expect(() => registerGenerativeBlocks({ blockRegistry, blockComponents })).toThrow(/"form"/)
    registerGenerativeBlocks({ blockRegistry, blockComponents, onConflict: 'skip' })
    expect(blockRegistry.has('form')).toBe(false)
  })

  test('registering twice is idempotent and pairs every name', () => {
    const target = registries()
    expect(() => registerGenerativeBlocks(target)).not.toThrow()
    for (const name of GENERATIVE_BLOCK_NAMES) {
      expect(target.blockRegistry.get(name)?.schema).toBe(generativeSchemas[name])
      expect(target.blockComponents.has(name)).toBe(true)
      expect(parseGenerativePayload(name, PAYLOADS[name]).ok).toBe(true)
    }
  })
})

describe('SSR', () => {
  test('a message with every generative block hydrates without mismatches', async () => {
    const { blockComponents } = registries()
    const message: MessageModel = {
      id: 'msg_1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
      blocks: GENERATIVE_BLOCK_NAMES.map(customBlock),
    }
    const received: MessageInteraction[] = []
    const make = () =>
      createSSRApp({
        render: () =>
          h(Conversation, null, {
            messages: () =>
              h(Message, {
                message,
                blockStates: { blk_approval: { status: 'pending', invocationId: 'inv_1' } },
                onInteraction: (interaction) => received.push(interaction),
              }),
          }),
      }).provide(blockComponentsKey, blockComponents)

    const container = document.createElement('div')
    container.innerHTML = await renderToString(make())
    document.body.appendChild(container)
    expect(container.querySelectorAll('.convui-gblock')).toHaveLength(11)
    expect(container.querySelector('.convui-gblock__fallback')).toBeNull()

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = make()
    app.mount(container)
    expect([...warn.mock.calls, ...error.mock.calls]).toEqual([])
    container.querySelector<HTMLElement>('[data-approval-approve]')!.click()
    expect(received).toMatchObject([{ blockId: 'blk_approval', intent: 'approve' }])
    app.unmount()
  })
})
