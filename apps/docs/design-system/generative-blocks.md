# Generative Blocks

Opt-in `@convui/ui` renderers for generative UI. They ship as protocol
`custom` blocks (`type: 'custom'` + `data.name` + `data.payload`), not as new
wire `type` values. Hosts register schemas and Vue components with
`registerGenerativeBlocks()` on **host-provided** registries — never a
process-wide default.

**Maturity:** Implemented (pending review and visual approval). Payload
schemas live in `@convui/ui` (`generativeSchemas` / Zod). Protocol envelope
validation remains in `@convui/protocol`.

**Related:** [Custom blocks](/guide/custom-blocks) ·
[Protocol Blocks](/design-system/protocol-blocks) ·
[Security](/guide/security) · [CustomBlock](/components/custom-block)

## Envelope

Every generative block uses the same custom envelope:

```json
{
  "id": "blk_entity_1",
  "type": "custom",
  "data": {
    "name": "entity-card",
    "payload": {
      "kind": "project",
      "title": "Website redesign",
      "fields": [{ "label": "Owner", "value": "Design team" }]
    }
  }
}
```

`data.name` must be one of `GENERATIVE_BLOCK_NAMES` (or another host-registered
custom name). Native protocol type names remain reserved.

Standalone demos may pass the typed payload via the component `data` prop
instead of a full `block` envelope. In conversation streams, prefer `block`.

## Registration

```ts
import { BlockRegistry } from '@convui/core'
import { createBlockComponentRegistry } from '@convui/vue'
import { registerGenerativeBlocks } from '@convui/ui'

const blockRegistry = new BlockRegistry()
const blockComponents = createBlockComponentRegistry()

registerGenerativeBlocks({
  blockRegistry,
  blockComponents,
  // Optional allow-list:
  // include: ['entity-card', 'chart', 'approval'],
})
```

- Without `include`, all eleven names are registered. `include: []` registers
  none. An unknown name throws.
- Schema and component are always registered as a pair.
- If your app already registered a different schema or component under one of the
  names, `onConflict` decides:

| `onConflict` | Behavior |
| --- | --- |
| `'error'` (default) | Throws before registering anything |
| `'skip'` | Keeps your schema and component; the name is listed in `skipped` |
| `'replace'` | Overwrites both |

The call returns `{ registered, skipped }`. Calling it again with the same
registries is not a conflict.

**Breaking (F06.1):** collisions used to overwrite your registration silently.

Pass the same registries into `useConversation` / your `BlockRenderer` host.
`installDefaultBlockComponents()` does **not** register generative names —
registration is explicit and opt-in.

## Catalog

| Component | `data.name` | Purpose |
| --- | --- | --- |
| [EntityCard](/components/entity-card) | `entity-card` | Project / service summary card |
| [Chart](/components/chart) | `chart` | Simple bar chart + data table |
| [Form](/components/form-block) | `form` | Text / email fields with submit |
| [Choice](/components/choice) | `choice` | Single or multiple selection |
| [AttachmentBlock](/components/attachment-block) | `attachment` | Attachment list / upload states |
| [References](/components/references) | `references` | Citation / source list |
| [Steps](/components/steps) | `steps` | Ordered progress steps |
| [Approval](/components/approval) | `approval` | Approve / reject panel |
| [Schedule](/components/schedule) | `schedule` | Calendar date/time picker (list fallback) |
| [DataTable](/components/data-table) | `data-table` | Generative tabular data |
| [CustomRenderer](/components/custom-renderer) | `custom-renderer` | Named host-extension shell |

Loading placeholders: [Skeleton · Generative Blocks](/components/skeleton#generative-blocks).

## Interactions

Inside `Message`, blocks report user intents through one event, `interaction`,
with `messageId` and `blockId`. See [Message](/components/message#interactions)
for the handler.

| `name` | `intent` → `payload` |
| --- | --- |
| `form` | `submit` → `{ values }` · `cancel` · `done` |
| `choice` | `select` → `{ selected }` · `commit` → `{ selected }` |
| `attachment` | `browse` · `cancel` → `{ itemId? }` · `remove` → `{ itemId }` · `retry` → `{ itemId? }` |
| `approval` | `approve` → `{ invocationId }` · `reject` → `{ invocationId }` · `done` · `revise` |
| `schedule` | `select-date` → `{ date }` · `select-time` → `{ timeId }` · `confirm` → `{ date, timeId? }` |
| `data-table` | `filter` → `{ filterId? }` · `sort` → `{ sortId? }` · `next` |

`entity-card` emits `action` with an `ActionItem`, handled like
[ActionsBlock](/components/actions-block). `chart`, `references`, `steps` and
`custom-renderer` emit nothing.

`parseGenerativeInteraction(interaction, block)` checks the intent and that every
id it mentions exists, enabled, in `block`. Pass the block your app holds, with
the state the user saw. Success means well-formed, never authorized.

The host answers in one of two ways:

- **Payload**: choice, attachment, schedule and data-table are controlled. Render
  the message with the updated payload.
- **Host state**: form and approval take results through `Message`
  [`block-states`](/components/message#host-state).

Interactions do not run anything. For privileged work the host calls `runAction`
and follows the confirmation flow; see
[Approval](/components/approval#binding-to-an-invocation).

## Loading mapping

Generative SFCs do **not** expose a skeleton prop and must not gain a
presentation-only `loading` field on payloads. Fetch loading is
**host-controlled**. Prefer
[GenerativeBlockSkeleton](/components/skeleton#generative-blocks) with the
matching `kind` (Figma Skeleton / Generative Blocks `105:1499`). Compose
[Skeleton](/components/skeleton) only when a coarser placeholder is enough.

| Generative `data.name` | `GenerativeBlockSkeleton` `kind` |
| --- | --- |
| `entity-card` | `entity-card` |
| `chart` | `chart` |
| `form` | `form` |
| `choice` | `choice` |
| `attachment` | `attachment` |
| `references` | `references` |
| `steps` | `steps` |
| `approval` | `approval` |
| `schedule` | `schedule` |
| `data-table` | `data-table` |
| `custom-renderer` | `custom-renderer` |

Do **not** use these placeholders for submit, approve/reject, or upload
progress — those are component or host states (Button loading, Attachment
`uploading`, Approval result messages).

## Security notes

- Treat every payload as untrusted. Re-parse with `parseGenerativePayload` /
  the matching Zod schema at the renderer boundary.
- Generative string and collection budgets are **stricter** than the protocol
  envelope (`SHORT` / `MEDIUM` / id and array caps in `generativeSchemas`).
- A payload that breaks its own references (repeated ids, an unknown selection, an
  invalid date) is rejected as a whole and shows the fallback.
- `state: 'approved'` in an Approval payload and `state: 'submitted'` in a Form
  payload are shown as unverified. Only `hostState` can present an approval as the
  user's decision or a form as submitted.
- The model writes everything a consent screen shows: title, message, detail and
  button labels. It can label Approve as "Cancel" or describe a different action than
  the pending invocation. Give Approval (and the protocol ConfirmationBlock) the host's
  own `summary` and labels in `hostState`; the decision buttons then ignore the payload
  labels.
- Choice and Schedule accept `hostState` for the user's answer, so a model
  pre-selection is never mistaken for the user's choice.
- Emits (`action`, `submit`, `approve`, …) are UI intents only. Hosts must
  bind them to `ActionRegistry` / engine APIs; AI-generated approval is **not**
  user consent.
- [References](/components/references) allows only absolute `http:` / `https:`
  URLs without credentials (`rel="noopener noreferrer"`) and shows each link's real
  host; other URLs are not linked.
- An unregistered generative name falls back to [CustomBlock](/components/custom-block),
  which shows a neutral notice, never the raw payload (unless `showPreview`).
- Never execute model-supplied JavaScript from payloads.
- Privileged operations still require server-side authorization.
