# MarkdownBlock

<script setup>
import { ProtocolBlockSkeleton, MarkdownBlock } from '@convui/ui'

const specimen = {
  id: 'blk_md_1',
  type: 'markdown',
  data: {
    content: `# Summary

Here is a **bold** note with *italic* and \`inline code\`.

## Next steps

1. Review the diff
2. Run the checks

- Keep payloads validated
- Prefer semantic tokens

\`\`\`
pnpm test
\`\`\`
`,
  },
}
</script>

Safe markdown renderer for protocol `markdown` blocks. Parses a **restricted
subset** into a Vue AST — angle brackets stay text; raw HTML is never executed.
**Implemented** (pending visual approval).

Parser: `parseSafeMarkdown` from `@convui/ui`. Overview:
[Protocol Blocks](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <MarkdownBlock :block="specimen" />
  </div>
</ThemeCompare>

## Supported subset

| Supported | Unsupported |
| --- | --- |
| Paragraphs | Links (`[text](url)`) |
| ATX headings `h1`–`h3` | Blockquotes |
| Bold (`**…**`) and italic (`*…*`) | Raw / unrestricted HTML |
| Inline code (`` `…` ``) | Images |
| Fenced code blocks | Tables-in-markdown |
| Ordered and unordered lists | Nested rich HTML structures |

Unsupported constructs are not interpreted as markup (for example, HTML tags
remain visible as characters). Prefer protocol [TableBlock](./table-block) for
tables and host-owned UI for links when needed.

## Protocol payload

```json
{
  "id": "blk_md_1",
  "type": "markdown",
  "data": {
    "content": "## Status\n\nBuild **passed** with `0` failures."
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { MarkdownBlock } from '@convui/ui'
import type { MarkdownBlock as MarkdownBlockModel } from '@convui/protocol'

const block: MarkdownBlockModel = {
  id: 'blk_md_1',
  type: 'markdown',
  data: { content: '## Status\n\nBuild **passed**.' },
}
</script>

<template>
  <MarkdownBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `MarkdownBlock` (`@convui/protocol`) | required | `data.content` is markdown source only |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` | Body and heading ink |
| `--convui-font-size-body` / `--convui-line-height-body` | Paragraphs |
| `--convui-font-size-h3` / `--convui-font-size-button` / `--convui-font-size-sm` | Heading levels (h1 22/28, h2 15/20, h3 13/19) |
| `--convui-font-mono` | Inline and fenced code |
| `--convui-background` / `--convui-border` | Fenced code surface |
| `--convui-space-2` / `--convui-space-3` | Stack and code padding |
| `--convui-radius-sm` / `--convui-radius-md` | Code corners |

## Accessibility

- Headings use native `h1`–`h3` in document order inside the block.
- Lists use native `ul` / `ol` / `li`.
- Fenced code uses `pre` > `code` (copyable as text).

## Usage guidelines

- Prefer MarkdownBlock for structured assistant prose; use [TextBlock](./text-block)
  for plain copy without emphasis.
- Do not rely on links or HTML in model output for navigation or scripting.
- Keep heading levels sensible inside a message (often start at `h2` / `h3`).

## Limitations and security

- Protocol comment: hosts must sanitize if they render markdown elsewhere as HTML;
  this SFC never uses `v-html` or `innerHTML`.
- Content length capped by `PROTOCOL_LIMITS.maxStringLength`.
- No skeleton prop — compose [Skeleton](./skeleton) in the host while streaming.

## Loading

Use ProtocolBlockSkeleton or streaming indicators in the conversation shell until the markdown block is appended or updated.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="markdown" label="Loading markdown" />
</ThemeCompare>

