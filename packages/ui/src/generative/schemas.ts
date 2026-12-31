import { isDangerousKey } from '@convui/protocol'
import { z } from 'zod'

import type { GenerativeBlockName } from './names'

/** Tight string budgets for generative payloads (stricter than protocol envelope). */
const SHORT = 200
const MEDIUM = 2_000
const ID = 128

/** Longest value a form field accepts, from the payload and from the user. */
export const FORM_VALUE_MAX = SHORT

const idString = z
  .string()
  .min(1)
  .max(ID)
  .refine((id) => !id.includes('\0') && !isDangerousKey(id), { message: 'Unsafe id' })
const shortString = z.string().max(SHORT)
const requiredShort = z.string().min(1).max(SHORT)
const mediumString = z.string().max(MEDIUM)

/** Report entries whose id was already used; entries without an id are skipped. */
function checkUniqueIds(
  entries: readonly { id?: string | undefined }[] | undefined,
  path: string,
  ctx: z.RefinementCtx,
): void {
  const seen = new Set<string>()
  entries?.forEach(({ id }, index) => {
    if (id === undefined) return
    if (seen.has(id)) {
      ctx.addIssue({ code: 'custom', path: [path, index, 'id'], message: `Duplicate id "${id}"` })
    }
    seen.add(id)
  })
}

export const entityCardSchema = z.object({
  kind: z.enum(['project', 'service']),
  title: requiredShort,
  subtitle: shortString.optional(),
  fields: z
    .array(
      z.object({
        label: requiredShort,
        value: shortString,
      }),
    )
    .max(24),
  action: z
    .object({
      id: idString,
      label: requiredShort,
    })
    .optional(),
})

export const chartSchema = z.object({
  title: requiredShort,
  subtitle: shortString.optional(),
  points: z
    .array(
      z.object({
        label: requiredShort,
        value: z.number().finite(),
      }),
    )
    .max(24),
  summary: mediumString.optional(),
  maxBars: z.number().int().min(1).max(24).optional(),
})

export const formFieldSchema = z.object({
  id: idString,
  label: requiredShort,
  type: z.enum(['text', 'email']).optional(),
  value: shortString.optional(),
  required: z.boolean().optional(),
  disabled: z.boolean().optional(),
})

export const formSchema = z
  .object({
    title: requiredShort,
    description: mediumString.optional(),
    fields: z.array(formFieldSchema).max(20),
    submitLabel: shortString.optional(),
    cancelLabel: shortString.optional(),
    doneLabel: shortString.optional(),
    state: z.enum(['ready', 'invalid', 'submitted']).optional(),
    /** Field errors; every key must be the id of a field in `fields`. */
    errors: z.record(z.string().max(ID), shortString).optional(),
    successMessage: mediumString.optional(),
  })
  .superRefine((data, ctx) => {
    checkUniqueIds(data.fields, 'fields', ctx)
    const ids = new Set(data.fields.map((field) => field.id))
    for (const key of Object.keys(data.errors ?? {})) {
      if (!ids.has(key)) {
        ctx.addIssue({ code: 'custom', path: ['errors', key], message: 'Unknown field id' })
      }
    }
  })

export const choiceOptionSchema = z.object({
  id: idString,
  label: requiredShort,
  description: mediumString.optional(),
  disabled: z.boolean().optional(),
})

export const choiceSchema = z
  .object({
    title: requiredShort,
    description: mediumString.optional(),
    mode: z.enum(['single', 'multiple']),
    options: z.array(choiceOptionSchema).max(32),
    /** Ids of enabled options, without repeats; at most one when `mode` is `single`. */
    selected: z.array(idString).max(32).optional(),
    continueLabel: shortString.optional(),
    invalid: z.boolean().optional(),
    invalidMessage: mediumString.optional(),
  })
  .superRefine((data, ctx) => {
    checkUniqueIds(data.options, 'options', ctx)
    const selected = data.selected ?? []
    if (data.mode === 'single' && selected.length > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['selected'],
        message: 'Single choice accepts at most one selected option',
      })
    }
    if (new Set(selected).size !== selected.length) {
      ctx.addIssue({ code: 'custom', path: ['selected'], message: 'Duplicate selection' })
    }
    const enabled = new Set(data.options.filter((o) => !o.disabled).map((o) => o.id))
    selected.forEach((id, index) => {
      if (!enabled.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['selected', index],
          message: 'Selection refers to an unknown or disabled option',
        })
      }
    })
  })

export const attachmentItemSchema = z.object({
  id: idString,
  name: requiredShort,
  sizeLabel: shortString.optional(),
  progress: z.number().min(0).max(100).optional(),
  error: mediumString.optional(),
})

export const attachmentSchema = z
  .object({
    title: shortString.optional(),
    description: mediumString.optional(),
    state: z.enum(['empty', 'uploading', 'ready', 'failed']),
    items: z.array(attachmentItemSchema).max(20).optional(),
    acceptHint: shortString.optional(),
    browseLabel: shortString.optional(),
    emptyMessage: mediumString.optional(),
  })
  .superRefine((data, ctx) => checkUniqueIds(data.items, 'items', ctx))

export const referenceItemSchema = z.object({
  id: idString.optional(),
  title: requiredShort,
  description: mediumString.optional(),
  source: shortString.optional(),
  url: z.string().max(MEDIUM).optional(),
})

export const referencesSchema = z.object({
  title: shortString.optional(),
  /** Helper count line under the title (defaults to “N references used…”). */
  helper: mediumString.optional(),
  items: z.array(referenceItemSchema).max(50),
})

export const stepItemSchema = z.object({
  id: idString.optional(),
  label: requiredShort,
  /** Optional status line override; defaults to Complete / In progress / Upcoming. */
  description: mediumString.optional(),
  status: z.enum(['pending', 'current', 'complete']),
})

export const stepsSchema = z.object({
  title: shortString.optional(),
  /** Optional “Step N of M” override. */
  progressLabel: shortString.optional(),
  steps: z.array(stepItemSchema).max(24),
})

const approvalMetaSchema = z.union([
  shortString,
  z.record(z.string().max(ID), z.union([z.string().max(SHORT), z.number(), z.boolean()])),
])

export const approvalSchema = z.object({
  state: z.enum(['pending', 'approved', 'rejected']),
  title: requiredShort,
  message: mediumString.optional(),
  detail: z
    .object({
      code: idString,
      meta: approvalMetaSchema.optional(),
    })
    .optional(),
  approvedMessage: mediumString.optional(),
  rejectedMessage: mediumString.optional(),
  approveLabel: shortString.optional(),
  rejectLabel: shortString.optional(),
  doneLabel: shortString.optional(),
  reviseLabel: shortString.optional(),
  actionId: idString.optional(),
})

export const scheduleItemSchema = z.object({
  id: idString.optional(),
  title: requiredShort,
  whenLabel: requiredShort,
  meta: shortString.optional(),
})

/** True for a real calendar date written as `YYYY-MM-DD`. */
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export const scheduleDaySchema = z.object({
  /** `YYYY-MM-DD`. Leading blank cells (empty `label`) may use any unique id. */
  date: idString,
  label: shortString,
  available: z.boolean().optional(),
  selected: z.boolean().optional(),
})

export const scheduleTimeSchema = z.object({
  id: idString,
  label: requiredShort,
  selected: z.boolean().optional(),
  disabled: z.boolean().optional(),
})

export const scheduleSchema = z
  .object({
    title: shortString.optional(),
    description: mediumString.optional(),
    timezoneLabel: shortString.optional(),
    monthLabel: shortString.optional(),
    weekdays: z.array(requiredShort).min(7).max(7).optional(),
    days: z.array(scheduleDaySchema).max(42).optional(),
    times: z.array(scheduleTimeSchema).max(48).optional(),
    timesLabel: shortString.optional(),
    confirmLabel: shortString.optional(),
    /** Backward-compatible list presentation when calendar fields are absent. */
    items: z.array(scheduleItemSchema).max(40).optional(),
    emptyMessage: mediumString.optional(),
  })
  .superRefine((data, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message })
    const days = data.days ?? []
    const times = data.times ?? []

    checkUniqueIds(
      days.map((day) => ({ id: day.date })),
      'days',
      ctx,
    )
    checkUniqueIds(times, 'times', ctx)
    days.forEach((day, index) => {
      if (day.label && !isIsoDate(day.date)) {
        issue(['days', index, 'date'], 'Expected a calendar date (YYYY-MM-DD)')
      }
      if (day.selected && (!day.label || day.available === false)) {
        issue(['days', index, 'selected'], 'An unavailable day cannot be selected')
      }
    })
    times.forEach((slot, index) => {
      if (slot.selected && slot.disabled) {
        issue(['times', index, 'selected'], 'A disabled time cannot be selected')
      }
    })
    if (days.filter((day) => day.selected).length > 1) issue(['days'], 'Select at most one day')
    if (times.filter((slot) => slot.selected).length > 1)
      issue(['times'], 'Select at most one time')
  })

const tableCellSchema = z.union([z.string().max(MEDIUM), z.number(), z.boolean(), z.null()])

const tableControlSchema = z.object({
  id: idString,
  label: requiredShort,
})

const statusTokenSchema = z.enum(['success', 'warning', 'danger', 'muted', 'info'])

export const dataTableSchema = z
  .object({
    title: shortString.optional(),
    columns: z.array(requiredShort).max(30),
    rows: z.array(z.array(tableCellSchema).max(30)).max(100),
    caption: mediumString.optional(),
    resultSummary: shortString.optional(),
    /** Single Filter button; ignored when `filters` has entries. */
    filterLabel: shortString.optional(),
    /** Single Sort button; ignored when `sorts` has entries. */
    sortLabel: shortString.optional(),
    /** Filter controls. Always filters, whatever the id says. */
    filters: z.array(tableControlSchema).max(12).optional(),
    /** Sort controls. */
    sorts: z.array(tableControlSchema).max(12).optional(),
    pageLabel: shortString.optional(),
    hasNext: z.boolean().optional(),
    nextLabel: shortString.optional(),
    /** Map cell text → status token class for optional colored status cells. */
    statusTokens: z.record(z.string().max(SHORT), statusTokenSchema).optional(),
  })
  .superRefine((data, ctx) => {
    checkUniqueIds(data.filters, 'filters', ctx)
    checkUniqueIds(data.sorts, 'sorts', ctx)
    const columnCount = data.columns.length
    for (let i = 0; i < data.rows.length; i += 1) {
      const row = data.rows[i]
      if (row !== undefined && row.length !== columnCount) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', i],
          message: `Row length ${row.length} does not match column count ${columnCount}`,
        })
      }
    }
  })

export const customRendererSchema = z.object({
  title: shortString.optional(),
  description: mediumString.optional(),
  name: shortString.optional(),
  note: mediumString.optional(),
  /** Host-provided mono preview text (JSON or similar). Never executed. */
  preview: mediumString.optional(),
})

export const generativeSchemas = {
  'entity-card': entityCardSchema,
  chart: chartSchema,
  form: formSchema,
  choice: choiceSchema,
  attachment: attachmentSchema,
  references: referencesSchema,
  steps: stepsSchema,
  approval: approvalSchema,
  schedule: scheduleSchema,
  'data-table': dataTableSchema,
  'custom-renderer': customRendererSchema,
} as const satisfies Record<GenerativeBlockName, z.ZodType>

export type EntityCardPayload = z.infer<typeof entityCardSchema>
export type ChartPayload = z.infer<typeof chartSchema>
export type FormPayload = z.infer<typeof formSchema>
export type ChoicePayload = z.infer<typeof choiceSchema>
export type AttachmentPayload = z.infer<typeof attachmentSchema>
export type ReferencesPayload = z.infer<typeof referencesSchema>
export type StepsPayload = z.infer<typeof stepsSchema>
export type ApprovalPayload = z.infer<typeof approvalSchema>
export type SchedulePayload = z.infer<typeof scheduleSchema>
export type DataTablePayload = z.infer<typeof dataTableSchema>
export type CustomRendererPayload = z.infer<typeof customRendererSchema>

export type GenerativePayloadMap = {
  [K in GenerativeBlockName]: z.infer<(typeof generativeSchemas)[K]>
}
