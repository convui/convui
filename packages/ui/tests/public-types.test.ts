/**
 * The hand-written public declarations (`src/public.d.ts`, shipped as
 * `dist/index.d.ts`) redeclare payload, host-state and markdown types that the
 * source derives elsewhere (mostly `z.infer<typeof …Schema>`). These checks are
 * type-level (run by `vue-tsc` in `pnpm typecheck`): any drift between the
 * published type and the source type fails the typecheck.
 *
 * `Equal` is strict identity, so a single field that becomes `any` (which plain
 * mutual assignability would accept) also fails.
 */
import { describe, expect, test } from 'vitest'
import type { z } from 'zod'

import type * as D from '../src/public'
import type * as Schemas from '../src/generative/schemas'
import type * as HostState from '../src/generative/hostState'
import type * as Interactions from '../src/generative/interactions'
import type * as Names from '../src/generative/names'
import type * as Markdown from '../src/utils/safeMarkdown'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

/** Output type of a declared schema constant (`z.ZodType<T>` in the d.ts). */
type SchemaOutput<S> = S extends z.ZodType<infer T> ? T : never

// --- Generative payloads (d.ts literal types vs z.infer of the source schemas) ---
export type PayloadChecks = [
  Expect<Equal<D.EntityCardPayload, Schemas.EntityCardPayload>>,
  Expect<Equal<D.ChartPayload, Schemas.ChartPayload>>,
  Expect<Equal<D.FormPayload, Schemas.FormPayload>>,
  Expect<Equal<D.ChoicePayload, Schemas.ChoicePayload>>,
  Expect<Equal<D.AttachmentPayload, Schemas.AttachmentPayload>>,
  Expect<Equal<D.ReferencesPayload, Schemas.ReferencesPayload>>,
  Expect<Equal<D.StepsPayload, Schemas.StepsPayload>>,
  Expect<Equal<D.ApprovalPayload, Schemas.ApprovalPayload>>,
  Expect<Equal<D.SchedulePayload, Schemas.SchedulePayload>>,
  Expect<Equal<D.DataTablePayload, Schemas.DataTablePayload>>,
  Expect<Equal<D.CustomRendererPayload, Schemas.CustomRendererPayload>>,
  Expect<Equal<D.GenerativePayloadMap, Schemas.GenerativePayloadMap>>,
]

// --- Declared schema constants produce the declared payloads ---------------------
export type SchemaChecks = [
  Expect<Equal<SchemaOutput<typeof Schemas.entityCardSchema>, D.EntityCardPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.chartSchema>, D.ChartPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.formSchema>, D.FormPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.choiceSchema>, D.ChoicePayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.attachmentSchema>, D.AttachmentPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.referencesSchema>, D.ReferencesPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.stepsSchema>, D.StepsPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.approvalSchema>, D.ApprovalPayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.scheduleSchema>, D.SchedulePayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.dataTableSchema>, D.DataTablePayload>>,
  Expect<Equal<SchemaOutput<typeof Schemas.customRendererSchema>, D.CustomRendererPayload>>,
]

// --- Host state, interactions and names ----------------------------------------
export type HostStateChecks = [
  Expect<Equal<D.FormHostState, HostState.FormHostState>>,
  Expect<Equal<D.ApprovalHostState, HostState.ApprovalHostState>>,
  Expect<Equal<D.GenerativeHostState, HostState.GenerativeHostState>>,
  Expect<Equal<D.GenerativeInteraction, Interactions.GenerativeInteraction>>,
  Expect<Equal<D.ParseGenerativeInteractionResult, Interactions.ParseGenerativeInteractionResult>>,
  Expect<Equal<D.GenerativeBlockName, Names.GenerativeBlockName>>,
]

// --- Safe markdown AST ----------------------------------------------------------
export type MarkdownChecks = [
  Expect<Equal<D.MdInline, Markdown.MdInline>>,
  // Known drift: `parseSafeMarkdown` (src/utils/safeMarkdown.ts) also returns
  // `{ type: 'heading'; level: 1 | 2 | 3; children: MdInline[] }`, which the published
  // `MdBlock` in public.d.ts does not declare. Remove this directive when public.d.ts
  // adds the heading variant; vue-tsc then reports it as unused.
  // @ts-expect-error -- published MdBlock is missing the `heading` variant
  Expect<Equal<D.MdBlock, Markdown.MdBlock>>,
]

describe('public.d.ts type parity', () => {
  test('type-level assertions are compiled by vue-tsc (pnpm typecheck)', () => {
    // The assertions above are types only; this keeps the file a valid test suite.
    expect(true).toBe(true)
  })
})
