import { idSchema, type Block } from '@convui/protocol'
import type { MessageInteraction } from '@convui/vue'
import { z } from 'zod'

import { parseGenerativePayload } from './parse'
import { FORM_VALUE_MAX, type GenerativePayloadMap } from './schemas'

const none = <TIntent extends string>(intent: TIntent) =>
  z.strictObject({ intent: z.literal(intent) })

const withPayload = <TIntent extends string, TShape extends z.ZodRawShape>(
  intent: TIntent,
  shape: TShape,
) => z.strictObject({ intent: z.literal(intent), payload: z.strictObject(shape) })

const selection = { selected: z.array(idSchema).max(32) }
/** A decision always answers one invocation. */
const approvalBinding = { invocationId: idSchema }

/**
 * Intent vocabulary of every interactive generative block. Blocks missing here
 * (`chart`, `references`, `steps`, `custom-renderer`) emit nothing;
 * `entity-card` emits a protocol `ActionItem` through `action`.
 */
export const generativeIntentSchemas = {
  form: z.discriminatedUnion('intent', [
    withPayload('submit', { values: z.record(idSchema, z.string().max(FORM_VALUE_MAX)) }),
    none('cancel'),
    none('done'),
  ]),
  choice: z.discriminatedUnion('intent', [
    withPayload('select', selection),
    withPayload('commit', selection),
  ]),
  attachment: z.discriminatedUnion('intent', [
    none('browse'),
    withPayload('cancel', { itemId: idSchema.optional() }),
    withPayload('remove', { itemId: idSchema }),
    withPayload('retry', { itemId: idSchema.optional() }),
  ]),
  approval: z.discriminatedUnion('intent', [
    withPayload('approve', approvalBinding),
    withPayload('reject', approvalBinding),
    none('done'),
    none('revise'),
  ]),
  schedule: z.discriminatedUnion('intent', [
    withPayload('select-date', { date: idSchema }),
    withPayload('select-time', { timeId: idSchema }),
    withPayload('confirm', { date: idSchema, timeId: idSchema.optional() }),
  ]),
  'data-table': z.discriminatedUnion('intent', [
    withPayload('filter', { filterId: idSchema.optional() }),
    withPayload('sort', { sortId: idSchema.optional() }),
    none('next'),
  ]),
} as const

export type InteractiveGenerativeBlockName = keyof typeof generativeIntentSchemas

/** What an interactive generative block emits as `interaction`. */
export type GenerativeIntent<TName extends InteractiveGenerativeBlockName> = z.infer<
  (typeof generativeIntentSchemas)[TName]
>

/** Typed interaction with block and message identity, discriminated by `name` and `intent`. */
export type GenerativeInteraction = {
  [K in InteractiveGenerativeBlockName]: GenerativeIntent<K> & {
    messageId: string
    blockId: string
    name: K
  }
}[InteractiveGenerativeBlockName]

export type ParseGenerativeInteractionResult =
  { ok: true; interaction: GenerativeInteraction } | { ok: false; reason: string }

type ReferenceChecks = {
  [K in InteractiveGenerativeBlockName]: (
    intent: GenerativeIntent<K>,
    payload: GenerativePayloadMap[K],
  ) => string | null
}

function checkSelected(
  selected: readonly string[],
  payload: GenerativePayloadMap['choice'],
): string | null {
  if (new Set(selected).size !== selected.length) return 'Duplicate option'
  if (payload.mode === 'single' && selected.length > 1) return 'Single choice accepts one option'
  const enabled = new Set(payload.options.filter((o) => !o.disabled).map((o) => o.id))
  return selected.every((id) => enabled.has(id)) ? null : 'Unknown or disabled option'
}

/** An omitted id is valid only for the single control that has none. */
function checkControl(
  id: string | undefined,
  controls: readonly { id: string }[] | undefined,
  label: string | undefined,
): boolean {
  if (id === undefined) return !controls?.length && Boolean(label)
  return controls?.some((control) => control.id === id) ?? false
}

/** Every id an intent mentions must exist, enabled, in the block the user saw. */
const referenceChecks: ReferenceChecks = {
  form: (intent, payload) => {
    if (intent.intent !== 'submit') return null
    const enabled = payload.fields.filter((field) => !field.disabled).map((field) => field.id)
    const sent = Object.keys(intent.payload.values)
    return sent.length === enabled.length && enabled.every((id) => sent.includes(id))
      ? null
      : 'Submitted values do not match the enabled fields'
  },
  choice: (intent, payload) => {
    const { selected } = intent.payload
    if (intent.intent === 'commit' && payload.mode === 'single' && selected.length === 0) {
      return 'Nothing selected'
    }
    return checkSelected(selected, payload)
  },
  attachment: (intent, payload) => {
    if (intent.intent === 'browse') return null
    const { itemId } = intent.payload
    if (itemId === undefined) return null
    return payload.items?.some((item) => item.id === itemId) ? null : 'Unknown attachment'
  },
  // The invocation id is host data: the host compares it with its own pending binding.
  approval: () => null,
  schedule: (intent, payload) => {
    if (intent.intent !== 'select-time') {
      const day = payload.days?.find((entry) => entry.date === intent.payload.date)
      if (!day || !day.label || day.available === false) return 'Unknown or unavailable date'
      if (intent.intent === 'confirm' && !day.selected) return 'Date is not selected'
    }
    if (intent.intent === 'select-date') return null
    const { timeId } = intent.payload
    if (timeId === undefined) return payload.times?.length ? 'No time selected' : null
    const slot = payload.times?.find((entry) => entry.id === timeId)
    if (!slot || slot.disabled) return 'Unknown or disabled time'
    return intent.intent === 'confirm' && !slot.selected ? 'Time is not selected' : null
  },
  'data-table': (intent, payload) => {
    if (intent.intent === 'next') return payload.hasNext ? null : 'No next page'
    const valid =
      intent.intent === 'filter'
        ? checkControl(intent.payload.filterId, payload.filters, payload.filterLabel)
        : checkControl(intent.payload.sortId, payload.sorts, payload.sortLabel)
    return valid ? null : 'Unknown table control'
  },
}

export function isInteractiveGenerativeBlockName(
  value: string,
): value is InteractiveGenerativeBlockName {
  return Object.hasOwn(generativeIntentSchemas, value)
}

function parseFor<TName extends InteractiveGenerativeBlockName>(
  name: TName,
  body: unknown,
  rawPayload: unknown,
): { ok: true; intent: GenerativeIntent<TName> } | { ok: false; reason: string } {
  const payload = parseGenerativePayload(name, rawPayload)
  if (!payload.ok) return { ok: false, reason: 'Invalid block payload' }
  const parsed = generativeIntentSchemas[name].safeParse(body)
  if (!parsed.success) return { ok: false, reason: 'Unknown or malformed intent' }
  // TypeScript does not correlate the schema and check maps through `TName`.
  const intent = parsed.data as GenerativeIntent<TName>
  const problem = referenceChecks[name](intent, payload.data)
  return problem === null ? { ok: true, intent } : { ok: false, reason: problem }
}

/**
 * Validate an interaction received from `Message` against the block it claims
 * to come from. Pass the block the **host** holds for that id. A successful
 * parse means "well-formed and consistent", never "authorized".
 */
export function parseGenerativeInteraction(
  value: MessageInteraction,
  block: Block,
): ParseGenerativeInteractionResult {
  if (
    block.type !== 'custom' ||
    block.id !== value.blockId ||
    block.data.name !== value.name ||
    !idSchema.safeParse(value.messageId).success
  ) {
    return { ok: false, reason: 'Interaction does not match the block' }
  }
  const { name } = value
  if (!isInteractiveGenerativeBlockName(name)) {
    return { ok: false, reason: 'Not an interactive generative block' }
  }
  const body =
    value.payload === undefined
      ? { intent: value.intent }
      : { intent: value.intent, payload: value.payload }
  const result = parseFor(name, body, block.data.payload)
  if (!result.ok) return result
  return {
    ok: true,
    interaction: {
      ...result.intent,
      messageId: value.messageId,
      blockId: value.blockId,
      name,
    } as GenerativeInteraction,
  }
}
