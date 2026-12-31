# ChatLauncher

<script setup>
import { ref } from 'vue'
import { ChatLauncher } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'shape', type: 'select', options: ['icon', 'label'], default: 'icon' },
  { prop: 'label', type: 'text', default: 'Chat with us' },
  { prop: 'closeLabel', type: 'text', default: 'Close chat' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'unreadCount', type: 'number', default: 3, min: 0, max: 120 },
  { prop: 'placement', type: 'select', options: ['inline', 'fixed-end', 'fixed-start'], default: 'inline' },
]
const values = ref(initialValues(controls))

const openPlayground = ref({ default: false, dark: false })
const openIcon = ref({ default: false, dark: false })
const openLabel = ref({ default: false, dark: false })
const openUnread = ref({ default: false, dark: false })
</script>

Launcher control that toggles a host-owned chat surface. **Implemented**;
**Conversation V2 alignment pending**. Historical master:
[Conversation / ChatLauncher](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=59-945).
**Only the launcher**: it is not a floating window. Unread badge shows while closed.
`open` is controlled by the host (`v-model:open`). For the full floating panel
(Conversation + launcher), use [FloatingConversation](./floating-conversation), which
composes ChatLauncher.

## Playground

Docs demos keep `placement="inline"` so the control stays in the specimen. Prefer
`fixed-end` / `fixed-start` in the product shell.

<PropsPlayground v-model="values" class="convui-component-playground" component="ChatLauncher" :controls="controls">
  <template #default="{ props, theme }">
    <div class="convui-demo__stack">
      <ChatLauncher
        v-bind="{ ...props, placement: 'inline' }"
        v-model:open="openPlayground[theme]"
        controls="docs-chat-surface"
      />
      <p class="convui-demo__meta" role="status">
        open={{ openPlayground[theme] }} · unread={{ props.unreadCount }}
      </p>
    </div>
  </template>
</PropsPlayground>

## Variants

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-launcher-stage" role="group" aria-label="ChatLauncher variants">
    <div class="convui-launcher-stage__cell">
      <ChatLauncher v-model:open="openIcon[theme]" shape="icon" :unread-count="2" />
      <span>Icon</span>
    </div>
    <div class="convui-launcher-stage__cell">
      <ChatLauncher v-model:open="openLabel[theme]" shape="label" label="Chat with us" />
      <span>Label</span>
    </div>
  </div>
</ThemeCompare>

## States

Unread badge appears only while closed. Disabled keeps the control inert. Counts above 99
render as `99+`.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-launcher-stage" role="group" aria-label="ChatLauncher states">
    <div class="convui-launcher-stage__cell">
      <ChatLauncher v-model:open="openUnread[theme]" :unread-count="12" />
      <span>Unread</span>
    </div>
    <div class="convui-launcher-stage__cell">
      <ChatLauncher :open="false" :unread-count="120" />
      <span>99+</span>
    </div>
    <div class="convui-launcher-stage__cell">
      <ChatLauncher open />
      <span>Open</span>
    </div>
    <div class="convui-launcher-stage__cell">
      <ChatLauncher disabled :unread-count="4" />
      <span>Disabled</span>
    </div>
  </div>
</ThemeCompare>

## Composition

Controlled open with `aria-controls` pointing at the host surface id.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Host-controlled surface</p>
    <div class="convui-launcher-stage">
      <div class="convui-launcher-stage__cell">
        <ChatLauncher
          v-model:open="openUnread[theme]"
          shape="label"
          label="Open assistant"
          close-label="Close assistant"
          :unread-count="openUnread[theme] ? 0 : 5"
          :controls="`host-chat-panel-${theme}`"
        />
      </div>
    </div>
    <div
      :id="`host-chat-panel-${theme}`"
      class="convui-demo__meta"
      role="region"
      aria-label="Assistant panel"
    >
      Host panel · {{ openUnread[theme] ? 'visible' : 'hidden' }}
    </div>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ChatLauncher } from '@convui/ui'

const open = ref(false)
</script>

<template>
  <ChatLauncher
    v-model:open="open"
    shape="icon"
    label="Chat with us"
    close-label="Close chat"
    :unread-count="open ? 0 : 3"
    placement="fixed-end"
    controls="app-chat-panel"
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `boolean` | `false` | Controlled; use `v-model:open` |
| `shape` | `'icon' \| 'label'` | `'icon'` | |
| `label` | `string` | `'Chat with us'` | Closed accessible / visible name |
| `closeLabel` | `string` | `'Close chat'` | Open accessible / visible name |
| `disabled` | `boolean` | `false` | |
| `unreadCount` | `number` | `0` | Badge while closed; `> 99` → `99+` |
| `placement` | `'inline' \| 'fixed-end' \| 'fixed-start'` | `'inline'` | Fixed uses safe-area insets |
| `controls` | `string` | — | Id of the controlled surface → `aria-controls` |
| `unreadLabel` | `string` | `'{count} unread'` | Appended to the accessible name with unread messages; `{count}` is the badge text |

### Emits

| Event | Payload |
| --- | --- |
| `update:open` | `boolean` |
| `toggle` | `boolean` (next open value) |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `icon` | — | Closed glyph (default conversation icon) |
| `close-icon` | — | Open glyph (default close icon) |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-primary`, `--convui-primary-foreground` | Default fill / ink |
| `--convui-action-solid-hover`, `--convui-action-solid-pressed` | Interaction |
| `--convui-accent`, `--convui-accent-foreground` | Unread badge |
| `--convui-shadow-floating` | Elevation |
| `--convui-chat-launcher-size` | Diameter (default `3.5rem`) |
| `--convui-chat-launcher-z-index` | Fixed stacking (default `900`) |
| `--convui-focus`, `--convui-surface` | Focus ring |
| `--convui-disabled-surface`, `--convui-disabled-foreground` | Disabled |

Override size or stacking from the host:

```css
.convui-chat-launcher {
  --convui-chat-launcher-size: 3rem;
  --convui-chat-launcher-z-index: 1200;
}
```

## Accessibility

- Native `<button>` with `aria-expanded` reflecting `open`.
- `aria-controls` links to the host chat surface when `controls` is set.
- Accessible name switches between `label` and `closeLabel`; unread count is included in
  the name while closed (`Chat with us, 3 unread`). The visible badge is `aria-hidden`.
- Prefer a 56px target (`--convui-chat-launcher-size`) for touch layouts.

## Usage guidelines

- Own the panel, focus trap and escape handling in the host when using ChatLauncher alone.
  Prefer [FloatingConversation](./floating-conversation) for the composed floating panel
  (it wires Escape, optional outside dismiss, and `aria-controls`).
- Clear or hide unread when the panel opens if those messages are now visible.
- Use `fixed-end` / `fixed-start` in product shells; keep `inline` for toolbars and docs
  specimens.
