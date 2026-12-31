# Protocol

Status: **MVP draft** — implemented in `@convui/protocol` as version `1`.

## Goals

- Represent composite assistant/user/system messages as structured blocks
- Validate untrusted AI output at runtime
- Support streaming updates and actions with confirmation
- Remain JSON-serializable and framework-agnostic

## Message envelope

```json
{
  "id": "msg_01HZX...",
  "role": "assistant",
  "protocolVersion": 1,
  "createdAt": "2026-12-30T12:00:00.000Z",
  "blocks": []
}
```

| Field             | Type                                | Notes                  |
| ----------------- | ----------------------------------- | ---------------------- |
| `id`              | string                              | Stable message id      |
| `role`            | `"user" \| "assistant" \| "system"` | Emitter role           |
| `protocolVersion` | number                              | Currently `1`          |
| `createdAt`       | ISO string (optional)               | Creation time          |
| `blocks`          | `Block[]`                           | Ordered content blocks |
| `meta`            | object (optional)                   | Host-defined metadata  |

## Blocks (v1)

Each block has `id`, `type`, and type-specific `data`. Block ids must be unique within a message, and `actions` / `checklist` item ids must be unique within their block: duplicates are rejected in both validation modes.

| Type           | Purpose                                          |
| -------------- | ------------------------------------------------ |
| `text`         | Plain text                                       |
| `markdown`     | Markdown source (rendered by host; not raw HTML) |
| `stats`        | Metric tiles                                     |
| `list`         | Ordered or unordered list                        |
| `table`        | Tabular data                                     |
| `progress`     | Progress indicator                               |
| `checklist`    | Checklist items                                  |
| `actions`      | Suggested / available actions                    |
| `confirmation` | Explicit confirmation UI for sensitive actions   |
| `custom`       | Extension point (`name` + validated payload)     |
| `fallback`     | Safe stand-in for unknown or invalid blocks      |

### Example: mixed assistant message

```json
{
  "id": "msg_demo_1",
  "role": "assistant",
  "protocolVersion": 1,
  "blocks": [
    {
      "id": "b1",
      "type": "markdown",
      "data": { "content": "Here is a summary of your queue." }
    },
    {
      "id": "b2",
      "type": "stats",
      "data": {
        "items": [
          { "label": "Revenue", "value": "$12.4k", "hint": "+8%" },
          { "label": "Orders", "value": "318" }
        ]
      }
    },
    {
      "id": "b3",
      "type": "actions",
      "data": {
        "items": [
          {
            "id": "export_csv",
            "label": "Export CSV",
            "variant": "primary",
            "requiresConfirmation": false
          },
          {
            "id": "delete_report",
            "label": "Delete report",
            "variant": "danger",
            "requiresConfirmation": true
          }
        ]
      }
    }
  ]
}
```

## Streaming events

Transports emit events such as:

- `message.start`
- `block.append` / `block.update` / `block.replace`
- `message.complete`
- `error`
- `done`

All events are validated (`validateStreamEvent`) by `ConversationEngine` before they are applied, whatever the transport. Invalid events emit `validation.failed` and are dropped (a safe no-op); the stream keeps going. Only an `error` event (or a transport throw / budget breach) ends a response with status `error`.

Event rules in v1:

| Event | Rule |
| ----- | ---- |
| `message.start` | Creates a message owned by the active response. `role` must be in the engine's `allowedStreamRoles` (default `['assistant']`), so model output cannot add messages that render as the user or the system. Reusing a transcript id is rejected. Without `protocolVersion` the event is read as the current version. |
| `block.append` | Adds a block. An exact replay of an existing block is ignored; reusing an id with different content is ignored and reported (`duplicate_id`) — use `block.replace`. |
| `block.update` | Shallow-merges `patch` into the block's `data`, then re-validates the whole block **strictly** (protocol + host schema) in both modes. An invalid patch is rejected and the last valid block is kept; it never turns into a `fallback`. |
| `block.replace` | Replaces the block with the same `id`, or appends it when no block has that id (upsert). |
| `message.complete` | Informational in v1: it does not lock the message; later events for it are still applied until `done`. |
| `error` / `done` | Terminal for the response. |

Block identity is immutable on `block.update` and `block.replace`: `id`, `type`, and the fields that act as identity — `custom.data.name` (selects renderer and host schema) and `confirmation.data.actionId` (selects the action being confirmed).

### Validation modes on the stream

- **strict** (default): an unknown block type or invalid block data in `block.append` / `block.replace` rejects the event.
- **lenient**: the same event is still reported with `validation.failed`, and its block becomes a `fallback` block with the same `id` (`data.originalType` keeps the sanitized original type), so content from a newer backend is visible instead of disappearing. The envelope must still be valid: a valid `messageId`, and a block object with a valid `id` and a string `type`. A lenient `block.replace` that would turn an existing block of another type into a fallback is rejected (identity), keeping the last valid block.

`validateStreamEvent(input, mode)` exposes the same behavior; `mode` defaults to `'strict'`.

## Validation limits (defaults)

Exported as `PROTOCOL_LIMITS` in `@convui/protocol` (single source of truth, including transport budgets):

| Limit                                                      | Default           |
| ---------------------------------------------------------- | ----------------- |
| `maxBlocksPerMessage`                                      | 50                |
| `maxStringLength`                                          | 50_000            |
| `maxListItems`                                             | 200               |
| `maxTableRows`                                             | 100               |
| `maxTableColumns`                                          | 30                |
| `maxStatsItems`                                            | 24                |
| `maxChecklistItems`                                        | 100               |
| `maxActions`                                               | 20                |
| `maxCustomPayloadBytes`                                    | 100_000           |
| `maxActionPayloadBytes`                                    | 100_000           |
| `maxActionResultDataBytes`                                 | 100_000           |
| `maxIdLength`                                              | 128               |
| `maxMetaDepth`                                             | 4                 |
| `maxMetaKeys`                                              | 64                |
| `maxMessageBytes`                                          | 512_000           |
| `maxStreamEventBytes`                                      | 256_000           |
| `maxPatchKeys` / `maxPatchDepth` / `maxPatchBytes`         | 64 / 7 / 256_000  |
| `maxObjectKeys`                                            | 64                |
| `maxNdjsonLineBytes` / `maxNdjsonBufferBytes`              | 256_000 / 512_000 |
| `maxStreamEventsPerResponse` / `maxStreamBytesPerResponse` | 500 / 2_000_000   |

`PROTOCOL_LIMITS` is frozen at runtime (schemas capture its values at import, so it cannot be tuned by mutation). Patch limits are large enough for every field a block accepts (the deepest is `actions.items[].payload`); the merged block is always re-validated against its own limits.

Unknown `type` values become a `fallback` block (never executed as code). Invalid blocks are rejected (`strict`) or replaced with `fallback` (`lenient`) by `safeParseMessage`, `validateMessage(…, 'lenient')`, and stream validation in lenient mode.

Validation entry points and their default modes:

| Function | Default mode |
| -------- | ------------ |
| `validateMessage(input, mode?)` | `strict` |
| `safeParseMessage(input, { mode? })` | `lenient` |
| `validateBlock(input, mode?)` | `strict` |
| `validateStreamEvent(input, mode?)` | `strict` |

Unknown keys on the message envelope are stripped (not rejected) in both modes.

Dangerous keys (`__proto__`, `constructor`, `prototype`), circular references, and non-JSON values are rejected on untrusted paths. Object properties whose value is `undefined` are ignored, like `JSON.stringify` does (an in-process transport may yield `{ type: 'done', messageId: undefined }`); `undefined` as a root value or array element is rejected. `block.update` patches cannot mutate `id`/`type` (nor `custom.data.name` / `confirmation.data.actionId`).

## Custom blocks and schemas

- Protocol accepts `custom` blocks with a `name` + payload under size/safety limits.
- Optional **host** schemas are registered on `@convui/core` `BlockRegistry` by `data.name`.
- Schema checks run on append, update, and replace:
  - **strict:** invalid registered schema → event ignored / block rejected
  - **lenient:** invalid registered schema on append / replace → `fallback` block (same `id`; sole allowed type transition via **internal** recovery — not via an explicit `block.replace` with `type: 'fallback'`)
  - `block.update` is always checked strictly: an invalid patch is rejected and the block keeps its last valid state
  - No host schema: protocol validation alone applies
- `data.name` cannot change for an existing block (update or replace)
- `data.name` must not equal a native block type (`text`, `markdown`, …, `custom`, `fallback`)
- UI lookup: named component for `data.name` (non-reserved), else default `'custom'` renderer, else headless built-in — never a native type component for `type: 'custom'`

## Security

- No HTML passthrough without host sanitization
- Markdown is data; rendering is the host's responsibility
- Actions are declarations only; execution is owned by the application `ActionRegistry` (authorize + confirmation + optional payload schema). Payload `requiresConfirmation` is a UI hint only.
- Privileged operations still require backend authorization — the client registry is not a server ACL.

## Versioning

`protocolVersion` is an integer. Breaking schema changes bump the version. The playground and docs always show the active version.

Current (MVP) limits of versioning:

- Only version `1` exists, and only one parser is implemented. Messages must carry `protocolVersion: 1`.
- On the stream, only `message.start` carries a version, and it is optional: an event without it is read as the current version.
- `HttpNdjsonTransport` does not send a client protocol version in its request body.

Multi-version support (explicit parsers per version, version negotiation) is future work.
