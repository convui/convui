# Protocol Blocks

Styled Vue renderers for every `@convui/protocol` block type shipped by
`@convui/ui`. Each component takes a validated `block` object (`id`, `type`,
`data`) and renders presentation only — hosts own transport, registries, and
authorization.

Register the defaults once with `installDefaultBlockComponents()` (already done
in this VitePress theme). `Message` / `BlockRenderer` then resolve types by
`block.type`, and custom blocks by `data.name`.

**Maturity:** Implemented (pending visual approval). Wire schemas remain
**Stable** in `@convui/protocol`. Do not treat Figma pixel-match as approved
until the maintainer reviews.

**Related:** [Protocol guide](/guide/protocol) · [Custom blocks](/guide/custom-blocks) ·
[Generative Blocks](/design-system/generative-blocks) · [Security](/guide/security) ·
[Message](/components/message)

## Catalog

| Block | Protocol `type` | Purpose |
| --- | --- | --- |
| [TextBlock](/components/text-block) | `text` | Plain text (pre-wrap) |
| [MarkdownBlock](/components/markdown-block) | `markdown` | Safe markdown subset (no raw HTML) |
| [StatsBlock](/components/stats-block) | `stats` | Metric tiles |
| [ListBlock](/components/list-block) | `list` | Ordered or unordered list |
| [TableBlock](/components/table-block) | `table` | Tabular data |
| [ProgressBlock](/components/progress-block) | `progress` | Determinate or indeterminate bar |
| [ChecklistBlock](/components/checklist-block) | `checklist` | Read-only checklist presentation |
| [ActionsBlock](/components/actions-block) | `actions` | Suggested actions (host executes) |
| [ConfirmationBlock](/components/confirmation-block) | `confirmation` | Explicit confirm / cancel UI |
| [FallbackBlock](/components/fallback-block) | `fallback` | Safe stand-in for invalid / unknown blocks |
| [CustomBlock](/components/custom-block) | `custom` | Extension point (`name` + `payload`) |

## Loading placeholders

Protocol block SFCs do **not** expose a skeleton prop and must not gain a
presentation-only `loading` field on wire schemas. Fetch loading is
**host-controlled**.

### Taxonomy

| Mode | Use |
| --- | --- |
| **Fetch loading** | [ProtocolBlockSkeleton](/components/skeleton#protocol-blocks) or [Skeleton](/components/skeleton) shaped like the expected block; 1800ms opacity pulse; reduced-motion static |
| **Action execution** | [Button](/components/button) `loading` (900ms spinner), stable width, disable duplicate activation |
| **Streaming** | Keep already rendered blocks; [StreamingIndicator](/design-system/motion) / [ExecutionState](/components/execution-state) for the active turn |
| **Progress** | [ProgressBlock](/components/progress-block) determinate or indeterminate from protocol data |
| **Confirmation** | Awaiting confirm/cancel is **not** fetch loading |

### Recommended geometry (`ProtocolBlockSkeleton` `kind`)

Master: Figma [Skeleton / Protocol Blocks](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=105-1364)
(pending maintainer visual approval). Bones reuse Skeleton surface tokens and the
1800ms opacity pulse; `prefers-reduced-motion` keeps a static shape.

| Kind | Geometry |
| --- | --- |
| `text` | Single content line |
| `markdown` | Title + paragraph stack |
| `stats` | Two indicator cards |
| `list` | Bullet markers + lines |
| `table` | Bordered surface with header/columns/rows |
| `progress` | Label + bar |
| `checklist` | Square markers + lines |
| `actions` | Button group |
| `confirmation` | Card with title, description, and button |
| `fallback` | Surface + summarized content |
| `custom` | Generic content stack |
| `mixed` | Composition of title, lines, stats, and actions |

```vue
<script setup lang="ts">
import { ProtocolBlockSkeleton } from '@convui/ui'
</script>

<template>
  <ProtocolBlockSkeleton v-if="waitingForBlocks" kind="stats" label="Loading stats" />
</template>
```

Interactive Light/Dark specimens: [Skeleton · Protocol Blocks](/components/skeleton#protocol-blocks).
Playground scenario **Fetch loading** demonstrates host composition before the stream
appends blocks.

## Security notes

- Treat every block payload as untrusted until `@convui/protocol` validation.
- Markdown never executes HTML; see [MarkdownBlock](/components/markdown-block).
- `actions` / `confirmation` UI hints are not authorization —
  `ActionRegistry` and server-side checks remain required.
- AI-generated confirmation is not user consent.
- Custom payloads stay size- and depth-limited by `PROTOCOL_LIMITS`.
