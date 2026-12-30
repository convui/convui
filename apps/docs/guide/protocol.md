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

Each block has `id`, `type`, and type-specific `data`.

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

All events are validated before the engine applies them. Out-of-order or invalid events produce validation errors and safe no-ops or fallbacks.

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
| `maxPatchKeys` / `maxPatchDepth` / `maxPatchBytes`         | 64 / 4 / 64_000   |
| `maxObjectKeys`                                            | 64                |
| `maxNdjsonLineBytes` / `maxNdjsonBufferBytes`              | 256_000 / 512_000 |
| `maxStreamEventsPerResponse` / `maxStreamBytesPerResponse` | 500 / 2_000_000   |

Unknown `type` values become a `fallback` block (never executed as code). Invalid blocks are rejected (`strict`) or replaced with `fallback` (`lenient`) via `safeParseMessage`.

Dangerous keys (`__proto__`, `constructor`, `prototype`), circular references, and non-JSON values are rejected on untrusted paths. `block.update` patches cannot mutate `id`/`type`.

## Custom blocks and schemas

- Protocol accepts `custom` blocks with a `name` + payload under size/safety limits.
- Optional **host** schemas are registered on `@convui/core` `BlockRegistry` by `data.name`.
- Schema checks run on append, update, and replace with the same semantics:
  - **strict:** invalid registered schema → event ignored / block rejected
  - **lenient:** invalid registered schema → `fallback` block (same `id`; sole allowed type transition via **internal** recovery — not via an explicit `block.replace` with `type: 'fallback'`)
  - No host schema: protocol validation alone applies
- `data.name` must not equal a native block type (`text`, `markdown`, …, `custom`, `fallback`)
- UI lookup: named component for `data.name` (non-reserved), else default `'custom'` renderer, else headless built-in — never a native type component for `type: 'custom'`

## Security

- No HTML passthrough without host sanitization
- Markdown is data; rendering is the host's responsibility
- Actions are declarations only; execution is owned by the application `ActionRegistry` (authorize + confirmation + optional payload schema). Payload `requiresConfirmation` is a UI hint only.
- Privileged operations still require backend authorization — the client registry is not a server ACL.

## Versioning

`protocolVersion` is an integer. Breaking schema changes bump the version. `@convui/protocol` may support multiple versions with explicit parsers. The playground and docs always show the active version.
