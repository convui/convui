import { ActionRegistry } from '@convui/core'
import { PROTOCOL_VERSION, type Message } from '@convui/protocol'
import {
  parseGenerativePayload,
  type GenerativeBlockName,
  type GenerativePayloadMap,
} from '@convui/ui'
import type { MessageInteraction } from '@convui/vue'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import * as scenarios from './demo/generativeScenarioEvents'
import { INITIAL_TASKS_QUERY, queryOpenTasks } from './demo/openTasks'
import { createGenerativeHost, type ActionPort } from './generativeHost'

function messageWith(name: GenerativeBlockName, payload: unknown, messageId = 'msg_1'): Message {
  return {
    id: messageId,
    role: 'assistant',
    protocolVersion: PROTOCOL_VERSION,
    blocks: [{ id: 'blk_1', type: 'custom', data: { name, payload } }],
  }
}

function scenarioPayload(events: ReturnType<typeof scenarios.generativeFormScenarioEvents>) {
  for (const event of events) {
    if (event.type === 'block.append' && event.block.type === 'custom') {
      return event.block.data.payload
    }
  }
  throw new Error('No custom block in the scenario')
}

function setup() {
  const deploy = vi.fn(async () => ({
    actionId: 'deploy_prod',
    status: 'ok' as const,
    message: 'Simulated.',
  }))
  const registry = new ActionRegistry()
  registry.register('deploy_prod', { requiresConfirmation: true, handler: deploy })
  registry.register('wipe', { requiresConfirmation: true, handler: deploy })
  const context = { conversationId: 'conv_1' }
  const port: ActionPort = {
    runAction: vi.fn((request) => registry.execute(request, context)),
    confirmAction: vi.fn(async (invocationId) => {
      const binding = registry.getInvocation(invocationId)
      if (!binding) return { actionId: 'unknown', status: 'error' as const, message: 'Unknown' }
      return registry.execute(
        {
          actionId: binding.actionId,
          messageId: binding.messageId,
          ...(binding.blockId === undefined ? {} : { blockId: binding.blockId }),
          payload: binding.payload,
          confirmed: true,
          invocationId,
        },
        context,
      )
    }),
    cancelAction: vi.fn((invocationId) => registry.cancelInvocation(invocationId, context)),
  }
  const log: { label: string; detail: string }[] = []
  const host = createGenerativeHost({
    approvalActionIds: ['deploy_prod'],
    report: (entry) => log.push(entry),
    delayMs: 10,
  })
  const send = (message: Message, intent: string, payload?: unknown) => {
    const block = message.blocks[0]!
    const value: MessageInteraction = {
      messageId: message.id,
      blockId: block.id,
      name: block.type === 'custom' ? block.data.name : '',
      intent,
      ...(payload === undefined ? {} : { payload }),
    }
    return host.handle(value, message, port)
  }
  const state = (message: Message) => host.blockStates(message.id)?.['blk_1']
  function shown<K extends GenerativeBlockName>(message: Message, name: K) {
    const block = host.present(message).blocks[0]!
    const parsed = parseGenerativePayload(
      name,
      block.type === 'custom' ? block.data.payload : undefined,
    )
    if (!parsed.ok) throw new Error('Host produced an invalid payload')
    return parsed.data as GenerativePayloadMap[K]
  }
  return { host, port, deploy, log, send, state, shown }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('scenarios', () => {
  test('every generative scenario payload is valid', () => {
    let blocks = 0
    for (const create of Object.values(scenarios)) {
      for (const event of create()) {
        if (event.type !== 'block.append' || event.block.type !== 'custom') continue
        const { name, payload } = event.block.data
        expect(parseGenerativePayload(name as GenerativeBlockName, payload), name).toMatchObject({
          ok: true,
        })
        blocks += 1
      }
    }
    expect(blocks).toBeGreaterThanOrEqual(11)
  })

  test('the table scenario is the first page of the demo source', () => {
    expect(scenarioPayload(scenarios.generativeDataTableScenarioEvents())).toEqual(
      queryOpenTasks(INITIAL_TASKS_QUERY),
    )
  })
})

describe('form', () => {
  const message = messageWith('form', scenarioPayload(scenarios.generativeFormScenarioEvents()))
  const values = { name: 'Ada', email: 'ada@example.com', topic: 'Demo' }

  test('invalid, then error, then accepted; values are never logged', async () => {
    const { send, state, log } = setup()
    await send(message, 'submit', { values: { ...values, email: 'nope' } })
    expect(state(message)).toEqual({ status: 'submitting' })
    await send(message, 'submit', { values })
    expect(log.at(-1)?.detail).toMatch(/already in progress/)
    vi.runAllTimers()
    expect(state(message)).toMatchObject({ status: 'invalid', errors: { email: /valid/ } })

    await send(message, 'submit', { values: { ...values, topic: 'fail' } })
    vi.runAllTimers()
    expect(state(message)).toMatchObject({ status: 'error' })

    await send(message, 'submit', { values })
    vi.runAllTimers()
    expect(state(message)).toMatchObject({ status: 'submitted' })
    expect(JSON.stringify(log)).not.toContain('ada@example.com')
  })

  test('cancel and reset drop the pending answer', async () => {
    const { send, state, host } = setup()
    await send(message, 'submit', { values })
    await send(message, 'cancel')
    vi.runAllTimers()
    expect(state(message)).toEqual({ status: 'ready' })
    await send(message, 'submit', { values })
    host.reset()
    vi.runAllTimers()
    expect(state(message)).toBeUndefined()
    expect(host.note(message.id)).toBeUndefined()
  })
})

describe('controlled blocks', () => {
  test('choice selection is validated and shown', async () => {
    const { send, shown, host } = setup()
    const message = messageWith(
      'choice',
      scenarioPayload(scenarios.generativeChoiceScenarioEvents()),
    )
    await send(message, 'select', { selected: ['customize'] })
    expect(shown(message, 'choice').selected).toEqual(['customize'])
    await send(message, 'commit', { selected: ['nope'] })
    expect(host.note(message.id)).toMatch(/^Refused/)
    await send(message, 'commit', { selected: ['customize'] })
    expect(host.note(message.id)).toBe('Continuing with: Customize settings.')
    // The transcript itself is untouched.
    expect(JSON.stringify(message)).toContain('"selected":["defaults"]')
  })

  test('attachment remove, browse, cancel and finish', async () => {
    const { send, shown } = setup()
    const message = messageWith(
      'attachment',
      scenarioPayload(scenarios.generativeAttachmentScenarioEvents()),
    )
    await send(message, 'remove', { itemId: 'f1' })
    expect(shown(message, 'attachment').state).toBe('empty')
    await send(message, 'browse')
    expect(shown(message, 'attachment').state).toBe('uploading')
    await send(message, 'cancel', { itemId: 'demo-file' })
    vi.runAllTimers()
    expect(shown(message, 'attachment').state).toBe('empty')
    await send(message, 'browse')
    vi.runAllTimers()
    expect(shown(message, 'attachment')).toMatchObject({
      state: 'ready',
      items: [{ id: 'demo-file' }],
    })
  })

  test('schedule asks for a new time when the date changes', async () => {
    const { send, shown, host } = setup()
    const message = messageWith(
      'schedule',
      scenarioPayload(scenarios.generativeScheduleScenarioEvents()),
    )
    await send(message, 'select-date', { date: '2027-01-14' })
    expect(shown(message, 'schedule').times?.map((slot) => slot.label)).toContain(
      '09:00 · Thu, Jan 14',
    )
    await send(message, 'confirm', { date: '2027-01-14', timeId: 't1' })
    expect(host.note(message.id)).toMatch(/^Refused/)
    await send(message, 'select-time', { timeId: 't1' })
    await send(message, 'confirm', { date: '2027-01-14', timeId: 't1' })
    expect(host.note(message.id)).toMatch(/^Slot chosen: 09:00 · Thu, Jan 14/)
  })

  test('table filter, sort and next query the demo source', async () => {
    const { send, shown, host } = setup()
    const message = messageWith(
      'data-table',
      scenarioPayload(scenarios.generativeDataTableScenarioEvents()),
    )
    await send(message, 'sort', {})
    expect(shown(message, 'data-table').rows[0]?.[0]).toBe('Launch review')
    await send(message, 'filter', {})
    expect(shown(message, 'data-table')).toMatchObject({
      resultSummary: '3 of 4 results',
      pageLabel: 'Page 1 of 2',
    })
    await send(message, 'next')
    expect(shown(message, 'data-table').hasNext).toBe(false)
    await send(message, 'next')
    expect(host.note(message.id)).toMatch(/^Refused: no next page/)
  })

  test('answers are isolated by message', async () => {
    const { send, shown } = setup()
    const payload = scenarioPayload(scenarios.generativeChoiceScenarioEvents())
    const first = messageWith('choice', payload)
    const second = messageWith('choice', payload, 'msg_2')
    await send(first, 'select', { selected: ['customize'] })
    expect(shown(second, 'choice').selected).toEqual(['defaults'])
  })
})

describe('approval', () => {
  const payload = scenarioPayload(scenarios.generativeApprovalScenarioEvents())
  const message = messageWith('approval', payload)

  function invocationOf(state: object | undefined): string {
    if (state && 'invocationId' in state && typeof state.invocationId === 'string') {
      return state.invocationId
    }
    throw new Error('No invocation bound')
  }

  test('opening the request does not execute it, and happens once', async () => {
    const { host, port, deploy, state } = setup()
    await host.bindApprovals(message, port)
    await host.bindApprovals(message, port)
    expect(state(message)).toMatchObject({ status: 'pending' })
    expect(port.runAction).toHaveBeenCalledTimes(1)
    expect(deploy).not.toHaveBeenCalled()
  })

  test('approve executes once; a replay is refused', async () => {
    const { host, port, deploy, send, state } = setup()
    await host.bindApprovals(message, port)
    const invocationId = invocationOf(state(message))
    await Promise.all([
      send(message, 'approve', { invocationId }),
      send(message, 'approve', { invocationId }),
    ])
    await send(message, 'approve', { invocationId })
    expect(deploy).toHaveBeenCalledTimes(1)
    expect(state(message)).toMatchObject({ status: 'approved' })
    expect(host.note(message.id)).toMatch(/^Refused/)
  })

  test('reject cancels the invocation; approving afterwards is refused', async () => {
    const { host, port, deploy, send, state } = setup()
    await host.bindApprovals(message, port)
    const invocationId = invocationOf(state(message))
    await send(message, 'reject', { invocationId })
    expect(state(message)).toMatchObject({ status: 'rejected' })
    await send(message, 'approve', { invocationId })
    expect(port.confirmAction).not.toHaveBeenCalled()
    expect(deploy).not.toHaveBeenCalled()
  })

  test.each([
    ['without a pending request', false, () => ({})],
    ['without an invocation id', true, () => ({})],
    ['with another invocation id', true, () => ({ invocationId: 'inv_forged' })],
  ])('refuses approval %s', async (_label, bind, body) => {
    const { host, port, deploy, send } = setup()
    if (bind) await host.bindApprovals(message, port)
    await send(message, 'approve', body())
    await send(message, 'reject', body())
    expect(host.note(message.id)).toMatch(/^Refused/)
    expect(port.confirmAction).not.toHaveBeenCalled()
    expect(port.cancelAction).not.toHaveBeenCalled()
    expect(deploy).not.toHaveBeenCalled()
  })

  test('an invocation cannot be used from another message', async () => {
    const { host, port, deploy, send, state } = setup()
    const other = messageWith('approval', payload, 'msg_2')
    await host.bindApprovals(message, port)
    await send(other, 'approve', { invocationId: invocationOf(state(message)) })
    expect(deploy).not.toHaveBeenCalled()
  })

  test('Done and Revise leave the invocation pending', async () => {
    const { host, port, send, state } = setup()
    await host.bindApprovals(message, port)
    await send(message, 'done')
    await send(message, 'revise')
    expect(state(message)).toMatchObject({ status: 'pending' })
    expect(port.confirmAction).not.toHaveBeenCalled()
    expect(port.cancelAction).not.toHaveBeenCalled()
  })

  test('actions outside the host list and model results open nothing', async () => {
    const { host, port, state } = setup()
    for (const patch of [{ actionId: 'wipe' }, { state: 'approved' }]) {
      const crafted = messageWith('approval', { ...(payload as object), ...patch })
      await host.bindApprovals(crafted, port)
      expect(state(crafted)).toBeUndefined()
    }
    expect(port.runAction).not.toHaveBeenCalled()
  })

  test('a registry failure is shown as an error, not as approved', async () => {
    const { host, port, deploy, send, state } = setup()
    deploy.mockRejectedValueOnce(new Error('boom'))
    await host.bindApprovals(message, port)
    await send(message, 'approve', { invocationId: invocationOf(state(message)) })
    expect(state(message)).toMatchObject({ status: 'error' })
  })
})
