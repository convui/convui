/**
 * Simulated host for generative blocks: validates every interaction, answers it
 * and keeps the answers outside the transcript. Nothing leaves the page.
 *
 * Approvals go through the ActionRegistry only. The registry issues the
 * invocation, a click on the bound block resolves it, and the block shows what
 * the registry returned.
 */
import type { ActionResult, Block, Message } from '@convui/protocol'
import {
  parseGenerativeInteraction,
  parseGenerativePayload,
  type AttachmentPayload,
  type GenerativeHostState,
  type GenerativeInteraction,
  type InteractiveGenerativeBlockName,
  type SchedulePayload,
} from '@convui/ui'
import type { MessageInteraction } from '@convui/vue'
import { shallowReactive } from 'vue'

import {
  describeTasksQuery,
  INITIAL_TASKS_QUERY,
  nextTasksQuery,
  OPEN_TASKS_TITLE,
  queryOpenTasks,
  type OpenTasksQuery,
} from './demo/openTasks'
import {
  createPendingConfirmation,
  matchesConfirmationControl,
  type PendingConfirmation,
} from './pendingConfirmation'

/** The part of the conversation API that resolves privileged actions. */
export type ActionPort = {
  runAction: (request: {
    actionId: string
    messageId: string
    blockId?: string
  }) => Promise<ActionResult>
  confirmAction: (invocationId: string) => Promise<ActionResult>
  cancelAction: (invocationId: string) => ActionResult | null
}

export type GenerativeHostOptions = {
  /** Session log. Entries never include values typed by the user. */
  report: (entry: { label: string; detail: string }) => void
  /**
   * Actions an approval block may ask for. The payload names an action; only
   * this list decides whether the host opens a pending invocation for it.
   */
  approvalActionIds: readonly string[]
  /** Simulated latency of one host answer. */
  delayMs?: number
}

type InteractionOf<TName extends InteractiveGenerativeBlockName> = Extract<
  GenerativeInteraction,
  { name: TName }
>

const DEFAULT_DELAY_MS = 600
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function keyOf(messageId: string, blockId: string): string {
  return JSON.stringify([messageId, blockId])
}

const dayFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function formatDay(date: string): string {
  return dayFormat.format(new Date(`${date}T00:00:00Z`))
}

export function createGenerativeHost(options: GenerativeHostOptions) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS

  /** Payloads the host updated in answer to an interaction, by message and block. */
  const payloads = shallowReactive(new Map<string, unknown>())
  const states = shallowReactive(new Map<string, Readonly<Record<string, GenerativeHostState>>>())
  const notes = shallowReactive(new Map<string, string>())
  const approvals = new Map<string, PendingConfirmation>()
  const tableQueries = new Map<string, OpenTasksQuery>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  /** Bumped on reset, so answers to a cleared conversation are dropped. */
  let session = 0

  function setState(messageId: string, blockId: string, state: GenerativeHostState) {
    states.set(messageId, { ...states.get(messageId), [blockId]: state })
  }

  function stopTimer(key: string) {
    clearTimeout(timers.get(key))
    timers.delete(key)
  }

  function later(key: string, run: () => void) {
    stopTimer(key)
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key)
        run()
      }, delayMs),
    )
  }

  function presentBlock(messageId: string, block: Block): Block {
    if (block.type !== 'custom') return block
    const key = keyOf(messageId, block.id)
    if (!payloads.has(key)) return block
    return { ...block, data: { ...block.data, payload: payloads.get(key) } }
  }

  /** The message as the user sees it: transcript plus host answers. */
  function present(message: Message): Message {
    const blocks = message.blocks.map((block) => presentBlock(message.id, block))
    return blocks.some((block, index) => block !== message.blocks[index])
      ? { ...message, blocks }
      : message
  }

  function report(interaction: MessageInteraction, detail: string) {
    options.report({ label: `${interaction.name}.${interaction.intent}`, detail })
  }

  /** Show the result under the turn and log it. */
  function answer(interaction: MessageInteraction, text: string) {
    notes.set(interaction.messageId, text)
    report(interaction, text)
  }

  function refuse(interaction: MessageInteraction, reason: string) {
    answer(interaction, `Refused: ${reason}.`)
  }

  function onForm(interaction: InteractionOf<'form'>, block: Block) {
    const { messageId, blockId } = interaction
    const key = keyOf(messageId, blockId)
    if (interaction.intent === 'cancel') {
      stopTimer(key)
      setState(messageId, blockId, { status: 'ready' })
      answer(interaction, 'Form cancelled. Nothing was sent.')
      return
    }
    if (interaction.intent === 'done') {
      answer(interaction, 'Form closed.')
      return
    }
    if (timers.has(key)) {
      refuse(interaction, 'a submission is already in progress')
      return
    }
    const parsed = block.type === 'custom' && parseGenerativePayload('form', block.data.payload)
    if (!parsed || !parsed.ok) return
    const { values } = interaction.payload
    const { fields } = parsed.data

    setState(messageId, blockId, { status: 'submitting' })
    report(interaction, `${Object.keys(values).length} fields received`)
    later(key, () => {
      // The host validates again: a client check is a convenience, not a guarantee.
      const errors: Record<string, string> = {}
      for (const field of fields) {
        const value = values[field.id]?.trim()
        if (value === undefined) continue
        if (field.required && !value) errors[field.id] = `${field.label} is required.`
        else if (field.type === 'email' && value && !EMAIL.test(value)) {
          errors[field.id] = 'Enter a valid email address.'
        }
      }
      if (Object.keys(errors).length > 0) {
        setState(messageId, blockId, { status: 'invalid', errors })
        answer(interaction, 'The host rejected the form. Correct the field and submit again.')
        return
      }
      if (Object.values(values).some((value) => value.trim().toLowerCase() === 'fail')) {
        const message = 'The demo host failed on purpose. Change the value and submit again.'
        setState(messageId, blockId, { status: 'error', message })
        answer(interaction, message)
        return
      }
      setState(messageId, blockId, {
        status: 'submitted',
        message: 'Received by the demo host. No email was sent.',
      })
      answer(interaction, 'Form accepted by the demo host.')
    })
  }

  function onChoice(interaction: InteractionOf<'choice'>, block: Block) {
    const parsed = block.type === 'custom' && parseGenerativePayload('choice', block.data.payload)
    if (!parsed || !parsed.ok) return
    const { selected } = interaction.payload
    payloads.set(keyOf(interaction.messageId, interaction.blockId), { ...parsed.data, selected })
    const labels = parsed.data.options
      .filter((option) => selected.includes(option.id))
      .map((option) => option.label)
      .join(', ')
    answer(
      interaction,
      interaction.intent === 'commit'
        ? `Continuing with: ${labels || 'no option'}.`
        : `Selected: ${labels || 'no option'}.`,
    )
  }

  function onAttachment(interaction: InteractionOf<'attachment'>, block: Block) {
    const parsed =
      block.type === 'custom' && parseGenerativePayload('attachment', block.data.payload)
    if (!parsed || !parsed.ok) return
    const key = keyOf(interaction.messageId, interaction.blockId)
    const base = parsed.data
    const update = (patch: Pick<AttachmentPayload, 'state' | 'items'>) =>
      payloads.set(key, { ...base, ...patch })

    const upload = (file: { id: string; name: string; sizeLabel?: string | undefined }) => {
      const step = (progress: number) => {
        if (progress >= 100) {
          update({ state: 'ready', items: [file] })
          answer(interaction, `${file.name} is ready. The upload was simulated.`)
          return
        }
        update({ state: 'uploading', items: [{ ...file, progress }] })
        later(key, () => step(progress + 30))
      }
      step(10)
      answer(interaction, `Uploading ${file.name}. The upload is simulated.`)
    }

    switch (interaction.intent) {
      case 'browse':
        upload({ id: 'demo-file', name: 'brief.pdf', sizeLabel: '420 KB' })
        return
      case 'retry': {
        const { itemId } = interaction.payload
        const item = base.items?.find((entry) => entry.id === itemId)
        upload(item ?? { id: 'demo-file', name: 'brief.pdf' })
        return
      }
      case 'cancel':
        stopTimer(key)
        update({ state: 'empty', items: [] })
        answer(interaction, 'Upload cancelled.')
        return
      case 'remove': {
        const { itemId } = interaction.payload
        const items = (base.items ?? []).filter((entry) => entry.id !== itemId)
        update({ state: items.length > 0 ? base.state : 'empty', items })
        answer(interaction, 'File removed.')
      }
    }
  }

  function onSchedule(interaction: InteractionOf<'schedule'>, block: Block) {
    const parsed = block.type === 'custom' && parseGenerativePayload('schedule', block.data.payload)
    if (!parsed || !parsed.ok) return
    const key = keyOf(interaction.messageId, interaction.blockId)
    const base: SchedulePayload = parsed.data

    if (interaction.intent === 'select-date') {
      const { date } = interaction.payload
      const day = formatDay(date)
      payloads.set(key, {
        ...base,
        days: base.days?.map((entry) => ({ ...entry, selected: entry.date === date })),
        // Slots belong to a day, so a new day needs a new choice of time.
        times: base.times?.map((slot) => ({
          ...slot,
          selected: false,
          label: slot.label.includes(' · ') ? `${slot.label.split(' · ')[0]} · ${day}` : slot.label,
        })),
      })
      answer(interaction, `Showing times for ${day}.`)
      return
    }
    const { timeId } = interaction.payload
    const slotLabel = base.times?.find((slot) => slot.id === timeId)?.label
    if (interaction.intent === 'select-time') {
      payloads.set(key, {
        ...base,
        times: base.times?.map((slot) => ({ ...slot, selected: slot.id === timeId })),
      })
      answer(interaction, `Selected ${slotLabel}.`)
      return
    }
    answer(
      interaction,
      `Slot chosen: ${slotLabel ?? formatDay(interaction.payload.date)}. No calendar was changed.`,
    )
  }

  function onDataTable(interaction: InteractionOf<'data-table'>, block: Block) {
    const parsed =
      block.type === 'custom' && parseGenerativePayload('data-table', block.data.payload)
    if (!parsed || !parsed.ok) return
    if (parsed.data.title !== OPEN_TASKS_TITLE) {
      answer(interaction, 'This table has no demo data source, so nothing changed.')
      return
    }
    const key = keyOf(interaction.messageId, interaction.blockId)
    const query = nextTasksQuery(tableQueries.get(key) ?? INITIAL_TASKS_QUERY, interaction.intent)
    tableQueries.set(key, query)
    payloads.set(key, queryOpenTasks(query))
    answer(interaction, describeTasksQuery(query))
  }

  /**
   * Open a pending invocation for the approval blocks of a completed message.
   * This grants nothing: the action runs only after the user approves.
   */
  async function bindApprovals(message: Message, actions: ActionPort): Promise<void> {
    const current = session
    for (const block of message.blocks) {
      if (block.type !== 'custom' || block.data.name !== 'approval') continue
      if (states.get(message.id) && Object.hasOwn(states.get(message.id)!, block.id)) continue
      const parsed = parseGenerativePayload('approval', block.data.payload)
      if (!parsed.ok || parsed.data.state !== 'pending') continue
      const { actionId } = parsed.data
      if (!actionId || !options.approvalActionIds.includes(actionId)) continue

      const request = { actionId, messageId: message.id, blockId: block.id }
      const result = await actions.runAction(request)
      if (session !== current) return
      if (result.status !== 'pending_confirmation' || !result.invocationId) {
        options.report({ label: 'approval.bind', detail: `${actionId}: ${result.status}` })
        continue
      }
      approvals.set(
        keyOf(message.id, block.id),
        createPendingConfirmation({
          ...request,
          invocationId: result.invocationId,
          confirmationBlockId: block.id,
        }),
      )
      setState(message.id, block.id, { status: 'pending', invocationId: result.invocationId })
      options.report({ label: 'approval.bind', detail: `${actionId}: waiting for the user` })
    }
  }

  async function onApproval(
    interaction: InteractionOf<'approval'>,
    block: Block,
    actions: ActionPort,
  ): Promise<void> {
    const { messageId, blockId } = interaction
    if (interaction.intent === 'done' || interaction.intent === 'revise') {
      answer(
        interaction,
        interaction.intent === 'done'
          ? 'Approval closed. No action was affected.'
          : 'Revision requested. No action was affected.',
      )
      return
    }

    const key = keyOf(messageId, blockId)
    const pending = approvals.get(key)
    const parsed = block.type === 'custom' && parseGenerativePayload('approval', block.data.payload)
    const actionId = parsed && parsed.ok ? parsed.data.actionId : undefined
    const { invocationId } = interaction.payload
    if (
      !pending ||
      !actionId ||
      invocationId !== pending.invocationId ||
      !matchesConfirmationControl(pending, { actionId, messageId, confirmationBlockId: blockId })
    ) {
      refuse(interaction, 'no pending request matches this approval')
      return
    }
    // One decision per invocation, even if a second click arrives first.
    approvals.delete(key)

    if (interaction.intent === 'reject') {
      const result = actions.cancelAction(invocationId)
      if (result?.status === 'cancelled') {
        setState(messageId, blockId, { status: 'rejected', invocationId })
        answer(interaction, `${actionId} rejected. Nothing was executed.`)
      } else {
        const message = result?.message ?? 'The request is no longer pending.'
        setState(messageId, blockId, { status: 'error', message })
        answer(interaction, message)
      }
      return
    }

    const current = session
    setState(messageId, blockId, { status: 'executing', invocationId })
    const result = await actions.confirmAction(invocationId)
    if (session !== current) return
    if (result.status === 'ok') {
      setState(messageId, blockId, { status: 'approved', invocationId })
      answer(interaction, result.message ?? `${actionId} completed.`)
    } else {
      const message = result.message ?? `The action ended with status ${result.status}.`
      setState(messageId, blockId, { status: 'error', message })
      answer(interaction, message)
    }
  }

  /** Answer an interaction coming from `message`, the transcript entry the host holds. */
  async function handle(
    value: MessageInteraction,
    message: Message,
    actions: ActionPort,
  ): Promise<void> {
    const block = present(message).blocks.find((entry) => entry.id === value.blockId)
    if (value.messageId !== message.id || !block) {
      refuse(value, 'unknown block')
      return
    }
    const parsed = parseGenerativeInteraction(value, block)
    if (!parsed.ok) {
      refuse(value, parsed.reason.toLowerCase())
      return
    }
    const { interaction } = parsed
    switch (interaction.name) {
      case 'form':
        return onForm(interaction, block)
      case 'choice':
        return onChoice(interaction, block)
      case 'attachment':
        return onAttachment(interaction, block)
      case 'schedule':
        return onSchedule(interaction, block)
      case 'data-table':
        return onDataTable(interaction, block)
      case 'approval':
        return onApproval(interaction, block, actions)
    }
  }

  /** Forget every answer. Pending invocations end with the conversation. */
  function reset() {
    session += 1
    for (const key of [...timers.keys()]) stopTimer(key)
    payloads.clear()
    states.clear()
    notes.clear()
    approvals.clear()
    tableQueries.clear()
  }

  return {
    present,
    blockStates: (messageId: string) => states.get(messageId),
    note: (messageId: string) => notes.get(messageId),
    bindApprovals,
    handle,
    reset,
  }
}

export type GenerativeHost = ReturnType<typeof createGenerativeHost>
