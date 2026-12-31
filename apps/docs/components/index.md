# Components

Styled Vue components from `@convui/ui`, aligned with the [Convui Figma](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4) Foundations and Components pages.

Use them with the headless `@convui/vue` layer, or as standalone primitives in a host app.

## Primitives

Every primitive has its own page with a live props playground, Light and Dark side by
side, variants, sizes and states, the full API (props, emits, slots), public tokens,
copyable examples and accessibility notes. The design tokens behind them are on
[Foundations](../design-system/foundations).

| Component | Purpose |
| --- | --- |
| [Button](./button) | Primary / secondary / ghost / danger actions, icons, loading with stable width |
| [IconButton](./icon-button) | Icon-only actions (ghost, outline, solid · 32 / 40 / 48px) |
| [Icon](./icon) | The 16 authored Convui Organic glyphs, painted with `currentColor` |
| [TextField](./text-field) | Labeled input with description, validation and icons |
| [Selection](./selection) | Native checkbox and radio |
| [StatusBadge](./status-badge) | Neutral / success / warning / danger / info status with optional icon |
| [Menu](./menu) | ARIA menu with full keyboard support |
| [Tooltip](./tooltip) | Hover and focus hint associated with its trigger |
| [Skeleton](./skeleton) | Loading placeholder with the 1800ms opacity pulse; `ProtocolBlockSkeleton` for block-shaped fetch loading |

## Conversation

Conversation pages follow the same catalog pattern as Primitives: a live props
playground, Light and Dark side by side, labeled variants and states, composition
examples that read like a real thread, then Usage, API, tokens and accessibility.

F04 presentation components below are **Implemented**; **Conversation V2 alignment is
pending**. Historical Conversation masters remain linked from each page for reference.

| Component | Purpose | Maturity |
| --- | --- | --- |
| [Conversation](./conversation) | Shell with theme, messages slot, composer slot | Stable |
| [Message](./message) | Role-aware message card with block renderer | Stable |
| [Composer](./composer) | Text entry and send | Stable (V2 redesign pending) |
| [MessageBubble](./message-bubble) | Presentational bubble (user / assistant / system / tool) | Implemented (V2 pending) |
| [MessageActions](./message-actions) | Per-message action toolbar (copy, retry, feedback, …) | Implemented (V2 pending) |
| [AttachmentComposer](./attachment-composer) | Draft attachments; host owns upload | Implemented (V2 pending) |
| [Suggestions](./suggestions) | Follow-up chips / list / cards | Implemented (V2 pending) |
| [ExecutionState](./execution-state) | Action / stream lifecycle presentation | Implemented (V2 pending) |
| [ChatLauncher](./chat-launcher) | Controlled launcher with unread badge (not the panel) | Implemented (V2 pending) |
| [FloatingConversation](./floating-conversation) | Floating panel composing Conversation + ChatLauncher | Implemented (pending visual approval) |
| MessageList | Scrollable message collection | Implemented (pending visual approval) |
| StreamingIndicator / EmptyState / ErrorState | Status surfaces | Implemented (pending visual approval) |

## Protocol Blocks

Styled `@convui/ui` renderers for every `@convui/protocol` block type. Catalog
overview: [Protocol Blocks](../design-system/protocol-blocks). Maturity:
**Implemented** (pending visual approval). Wire schemas remain **Stable**.

| Component | Protocol `type` | Purpose |
| --- | --- | --- |
| [TextBlock](./text-block) | `text` | Plain text |
| [MarkdownBlock](./markdown-block) | `markdown` | Safe markdown subset |
| [StatsBlock](./stats-block) | `stats` | Metric tiles |
| [ListBlock](./list-block) | `list` | Ordered / unordered list |
| [TableBlock](./table-block) | `table` | Tabular data |
| [ProgressBlock](./progress-block) | `progress` | Progress bar |
| [ChecklistBlock](./checklist-block) | `checklist` | Read-only checklist |
| [ActionsBlock](./actions-block) | `actions` | Suggested actions |
| [ConfirmationBlock](./confirmation-block) | `confirmation` | Confirm / cancel UI |
| [FallbackBlock](./fallback-block) | `fallback` | Invalid / unknown stand-in |
| [CustomBlock](./custom-block) | `custom` | Host extension (`name` + `payload`) |

## Generative Blocks

Opt-in generative UI registered with `registerGenerativeBlocks`. Every entry
uses protocol `type: 'custom'` and a generative `data.name`. Catalog overview:
[Generative Blocks](../design-system/generative-blocks). Maturity:
**Implemented** (pending review and visual approval).

| Component | `data.name` | Purpose |
| --- | --- | --- |
| [EntityCard](./entity-card) | `entity-card` | Project / service summary card |
| [Chart](./chart) | `chart` | Simple bar chart + table |
| [Form](./form-block) | `form` | Text / email form shell |
| [Choice](./choice) | `choice` | Single / multiple selection |
| [AttachmentBlock](./attachment-block) | `attachment` | Attachment list states |
| [References](./references) | `references` | Citation / source list |
| [Steps](./steps) | `steps` | Ordered progress steps |
| [Approval](./approval) | `approval` | Approve / reject panel |
| [Schedule](./schedule) | `schedule` | Calendar date/time picker (list fallback) |
| [DataTable](./data-table) | `data-table` | Generative table |
| [CustomRenderer](./custom-renderer) | `custom-renderer` | Extension shell |
| [Skeleton · Generative](./skeleton#generative-blocks) | — | Host fetch-loading mapping |

## Design notes

- Semantic tokens only — no hardcoded brand API on components
- Focus rings use a 2px border matching Figma interaction states
- Icon set is the Convui Organic 16-icon pack under `packages/ui/src/assets/icons`, rendered
  inline with `currentColor`
- A design-system component is complete only with its implementation, tests and
  interactive documentation page here

Light and Dark demos use their own theme, regardless of the site appearance. They stack when the content column is too narrow for both previews.
