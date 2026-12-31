# References

<script setup>
import { GenerativeBlockSkeleton, References } from '@convui/ui'

const specimen = {
  id: 'blk_refs_1',
  type: 'custom',
  data: {
    name: 'references',
    payload: {
      title: 'Sources',
      helper: '',
      items: [
        {
          id: 'r1',
          title: 'Convui Protocol overview',
          source: 'docs.convui.dev/protocol',
          url: 'https://docs.convui.dev/protocol',
        },
        {
          id: 'r2',
          title: 'ActionRegistry security model',
          source: 'docs.convui.dev/security/actions',
          url: 'https://docs.convui.dev/security/actions',
        },
        {
          id: 'r3',
          title: 'Design tokens reference',
          source: 'docs.convui.dev/design-system/tokens',
          url: 'https://docs.convui.dev/design-system/tokens',
        },
      ],
    },
  },
}
</script>

Citation / source list from generative `references` payloads. Only absolute
`http:` / `https:` URLs become links (`target="_blank"`,
`rel="noopener noreferrer"`). **Implemented** (pending review and visual
approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <References :block="specimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_refs_1",
  "type": "custom",
  "data": {
    "name": "references",
    "payload": {
      "title": "Sources",
      "items": [
        {
          "id": "r1",
          "title": "Convui Protocol overview",
          "source": "docs.convui.dev/protocol",
          "url": "https://docs.convui.dev/protocol"
        },
        {
          "id": "r2",
          "title": "ActionRegistry security model",
          "source": "docs.convui.dev/security/actions",
          "url": "https://docs.convui.dev/security/actions"
        },
        {
          "id": "r3",
          "title": "Design tokens reference",
          "source": "docs.convui.dev/design-system/tokens",
          "url": "https://docs.convui.dev/design-system/tokens"
        }
      ]
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { References } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_refs_1',
  type: 'custom',
  data: {
    name: 'references',
    payload: {
      title: 'Sources',
      items: [
        {
          title: 'Convui Protocol overview',
          source: 'docs.convui.dev/protocol',
          url: 'https://docs.convui.dev/protocol',
        },
      ],
    },
  },
}
</script>

<template>
  <References :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `ReferencesPayload` | — | Standalone when `block` is omitted |

`ReferencesPayload`: optional `title` / `helper`, `items[]` (max 50; `title`,
optional `id`, `description`, `source`, `url`). Pass `helper: ''` to hide the
default count line.

### Emits and slots

None. Uses [Icon](./icon) chevron on each row.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` / `--convui-muted` | Title, meta / URL |
| Link / accent tokens | Safe hrefs |

## Accessibility

- List semantics via `ul` / `li`.
- Unsafe or missing URLs render as plain text titles (not clickable).

## Usage guidelines

- Prefer canonical absolute https URLs from a trusted allow-list when possible.
- Keep titles human-readable; put provenance or path in `source`.

## Limitations and security

- `javascript:`, `data:`, relative, and other non-http(s) URLs are **never**
  linked.
- Item and string budgets follow generative Zod schemas.
- Does not fetch or preview remote content.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `references`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="references" label="Loading references" />
</ThemeCompare>
