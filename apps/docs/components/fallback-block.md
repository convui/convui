# FallbackBlock

<script setup>
import { ProtocolBlockSkeleton, FallbackBlock } from '@convui/ui'

const specimen = {
  id: 'blk_fallback_1',
  type: 'fallback',
  data: {
    reason: 'invalid_or_unknown_block',
    originalType: 'chart',
    message: 'This block type is not supported in the current protocol version.',
  },
}
</script>

Safe stand-in for unknown or invalid protocol blocks. Produced by validation
helpers such as `createFallbackBlock` when a payload fails schema checks or
uses an unrecognized type. **Implemented** (pending visual approval).

[Protocol Blocks overview](/design-system/protocol-blocks) ·
[Protocol guide](/guide/protocol).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <FallbackBlock :block="specimen" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_fallback_1",
  "type": "fallback",
  "data": {
    "reason": "invalid_or_unknown_block",
    "originalType": "chart",
    "message": "This block type is not supported in the current protocol version."
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { FallbackBlock } from '@convui/ui'
import type { FallbackBlock as FallbackBlockModel } from '@convui/protocol'

const block: FallbackBlockModel = {
  id: 'blk_fallback_1',
  type: 'fallback',
  data: {
    reason: 'invalid_or_unknown_block',
    originalType: 'chart',
    message: 'Unsupported block type.',
  },
}
</script>

<template>
  <FallbackBlock :block="block" />
</template>
```

Hosts rarely construct fallback blocks by hand — prefer engine / validation
paths so invalid wire data never reaches a privileged renderer.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `FallbackBlock` (`@convui/protocol`) | required | `reason` required; optional `originalType`, `message` |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-warning` | Dashed outline |
| `--convui-space-3` / `--convui-radius-md` | Padding and corners |

## Accessibility

- Static text, not a live region: fallbacks also appear when history loads, where an
  alert per unsupported block would interrupt the user for old content.
- Keep `reason` / `message` human-readable; avoid dumping raw JSON errors into the UI.

## Usage guidelines

- Treat fallback as a safety net, not a feature surface for new block types.
- Register intentional extensions as [CustomBlock](./custom-block) with schemas instead of relying on fallback.

## Limitations and security

- Does not re-render the original invalid payload as HTML or executable content.
- String fields respect `PROTOCOL_LIMITS`.
- No skeleton prop — fallback itself is the degraded UI.

## Loading

Not a loading state for failures. For in-flight content use ProtocolBlockSkeleton or streaming indicators; reserve FallbackBlock for validation / unknown-type failures.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="fallback" label="Loading fallback" />
</ThemeCompare>

