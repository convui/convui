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
[Security](/guide/security) · [Message](/components/message)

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

| Kind | Lines | Title | Notes |
| --- | --- | --- | --- |
| `text` | 3 | no | Plain paragraph stack |
| `markdown` | 4 | yes | Heading + body |
| `stats` | 2 | yes | Metric tiles |
| `list` | 4 | no | Item rows |
| `table` | 5 | yes | Header + rows; keep scroll on the real table later |
| `progress` | 2 | no | Compact bar placeholder |
| `checklist` | 4 | no | Item rows |
| `actions` | 1 | no | Button row width |
| `confirmation` | 3 | yes | Prompt + actions |
| `fallback` | 2 | yes | Warning stand-in |
| `custom` | 3 | yes | Extension placeholder |
| `mixed` | 4 | yes | Default when the next block type is unknown |

```vue
<script setup lang="ts">
import { ProtocolBlockSkeleton } from '@convui/ui'
</script>

<template>
  <ProtocolBlockSkeleton v-if="waitingForBlocks" kind="stats" label="Loading stats" />
</template>
```

See each block page for the same guidance. Playground scenario **Fetch loading**
demonstrates host composition before the stream appends blocks.

## Security notes

- Treat every block payload as untrusted until `@convui/protocol` validation.
- Markdown never executes HTML; see [MarkdownBlock](/components/markdown-block).
- `actions` / `confirmation` UI hints are not authorization —
  `ActionRegistry` and server-side checks remain required.
- AI-generated confirmation is not user consent.
- Custom payloads stay size- and depth-limited by `PROTOCOL_LIMITS`.
