# FloatingConversation

<script setup>
import { ref } from 'vue'
import { FloatingConversation, EmptyState, Composer } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'unreadCount', type: 'number', default: 3, min: 0, max: 120 },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'closeOnEscape', type: 'boolean', default: true },
  { prop: 'closeOnOutside', type: 'boolean', default: false },
  { prop: 'launcherLabel', type: 'text', default: 'Chat with us' },
  { prop: 'closeLabel', type: 'text', default: 'Close chat' },
]
const values = ref(initialValues(controls))

const openPlayground = ref({ default: false, dark: false })
const openClosed = ref({ default: false, dark: false })
const openUnread = ref({ default: false, dark: false })
const openOpen = ref({ default: true, dark: true })
const openComposition = ref({ default: true, dark: true })
</script>

Public floating composition that pairs [Conversation](./conversation) (`composition="floating"`)
with [ChatLauncher](./chat-launcher) (`shape="icon"`, `placement="inline"`). **Implemented**;
**Conversation V2 alignment pending visual approval**. Figma master:
[FloatingConversation](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=148-3152).

Docs demos keep `placement="contained"` inside a relative stage so the panel stays in the
specimen. Prefer `fixed-end` / `fixed-start` in product shells.

## Playground

<PropsPlayground
  v-model="values"
  class="convui-component-playground"
  component="FloatingConversation"
  :controls="controls"
  direction="column"
  :snippet-attrs="['placement=&quot;contained&quot;', 'v-model=&quot;open&quot;']"
>
  <template #default="{ props, theme }">
    <div class="convui-floating-stage" role="group" :aria-label="`FloatingConversation playground (${theme})`">
      <FloatingConversation
        v-bind="props"
        v-model="openPlayground[theme]"
        placement="contained"
        :theme="theme"
        :panel-id="`docs-floating-playground-${theme}`"
      >
        <template #header>
          <strong style="font-size:var(--convui-font-size-h3);line-height:var(--convui-line-height-h3);">Assistant</strong>
        </template>
        <template #messages>
          <EmptyState
            title="Start a conversation"
            description="Open the launcher or send a message from the host."
          />
        </template>
        <template #composer>
          <Composer placeholder="Ask anything…" />
        </template>
      </FloatingConversation>
    </div>
    <p class="convui-demo__meta" role="status">
      open={{ openPlayground[theme] }} · unread={{ props.unreadCount }}
    </p>
  </template>
</PropsPlayground>

## States

Closed shows the launcher (and unread badge when `unreadCount > 0`). Open reveals the floating
Conversation panel above the launcher. Counts above 99 render as `99+` on the launcher while closed.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-demo__stack convui-demo__stack--thread" role="group" aria-label="FloatingConversation states">
    <div>
      <p class="convui-conversation-thread__title">Closed</p>
      <div class="convui-floating-stage convui-floating-stage--compact">
        <FloatingConversation
          v-model="openClosed[theme]"
          placement="contained"
          :theme="theme"
          :unread-count="0"
          :panel-id="`docs-floating-closed-${theme}`"
        >
          <template #messages>
            <EmptyState title="Closed panel" description="Hidden until the launcher opens." />
          </template>
        </FloatingConversation>
      </div>
    </div>
    <div>
      <p class="convui-conversation-thread__title">Unread</p>
      <div class="convui-floating-stage convui-floating-stage--compact">
        <FloatingConversation
          v-model="openUnread[theme]"
          placement="contained"
          :theme="theme"
          :unread-count="openUnread[theme] ? 0 : 12"
          :panel-id="`docs-floating-unread-${theme}`"
        >
          <template #messages>
            <EmptyState title="Unread cleared on open" description="Host owns unread policy." />
          </template>
        </FloatingConversation>
      </div>
    </div>
    <div>
      <p class="convui-conversation-thread__title">Open</p>
      <div class="convui-floating-stage">
        <FloatingConversation
          v-model="openOpen[theme]"
          placement="contained"
          :theme="theme"
          :unread-count="0"
          :panel-id="`docs-floating-open-${theme}`"
        >
          <template #header>
            <strong style="font-size:var(--convui-font-size-h3);line-height:var(--convui-line-height-h3);">Open</strong>
          </template>
          <template #messages>
            <EmptyState title="Panel visible" description="Launcher shows the close affordance." />
          </template>
          <template #composer>
            <Composer placeholder="Ask anything…" />
          </template>
        </FloatingConversation>
      </div>
    </div>
  </div>
</ThemeCompare>

## Contained positioning

`placement="contained"` positions the shell absolutely inside a relative host. Use it in docs
specimens and preview stages (Playground V2). Product shells typically use `fixed-end` or
`fixed-start` with safe-area insets.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-floating-stage" role="group" :aria-label="`Contained FloatingConversation (${theme})`">
    <p class="convui-conversation-thread__title">Relative host stage</p>
    <FloatingConversation
      v-model="openComposition[theme]"
      placement="contained"
      :theme="theme"
      :unread-count="openComposition[theme] ? 0 : 2"
      launcher-label="Open assistant"
      close-label="Close assistant"
      :panel-id="`docs-floating-contained-${theme}`"
    >
      <template #header>
        <div style="display:flex;flex-direction:column;gap:0.25rem;flex:1;min-width:0;">
          <strong style="font-size:var(--convui-font-size-h3);line-height:var(--convui-line-height-h3);">Project assistant</strong>
          <span style="color:var(--convui-muted);font-size:var(--convui-font-size-small);">Contained placement</span>
        </div>
      </template>
      <template #messages>
        <EmptyState
          title="Start a conversation"
          description="Wire MessageList, transport, and actions in the host."
        />
      </template>
      <template #composer>
        <Composer placeholder="Ask anything…" />
      </template>
    </FloatingConversation>
  </div>
</ThemeCompare>

## Composition

Forward Conversation regions through `header`, `messages`, `composer`, and `footer`. The default
slot falls through to Conversation messages. Launcher glyphs use `launcher-icon` /
`launcher-close-icon`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  FloatingConversation,
  EmptyState,
  Composer,
  MessageList,
} from '@convui/ui'

const open = ref(false)
</script>

<template>
  <div class="host-stage" style="position: relative; height: 28rem;">
    <FloatingConversation
      v-model="open"
      placement="contained"
      :unread-count="open ? 0 : 3"
      launcher-label="Chat with us"
      close-label="Close chat"
    >
      <template #header>
        <h2>Assistant</h2>
      </template>
      <template #messages>
        <MessageList>
          <template #empty>
            <EmptyState
              title="Start a conversation"
              description="Ask a question to begin."
            />
          </template>
        </MessageList>
      </template>
      <template #composer>
        <Composer />
      </template>
    </FloatingConversation>
  </div>
</template>
```

## Usage

Controlled open uses `v-model` (`modelValue`). Omit `modelValue` and set `defaultOpen` for
uncontrolled. The host owns engine, transport, unread policy, uploads, and actions.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { FloatingConversation, EmptyState, Composer } from '@convui/ui'

const open = ref(false)
</script>

<template>
  <FloatingConversation
    v-model="open"
    placement="fixed-end"
    theme="default"
    :unread-count="open ? 0 : 3"
    :close-on-escape="true"
    :close-on-outside="false"
    launcher-label="Chat with us"
    close-label="Close chat"
    panel-id="app-chat-panel"
  >
    <template #messages>
      <EmptyState title="No messages" description="Send a message to begin." />
    </template>
    <template #composer>
      <Composer />
    </template>
  </FloatingConversation>
</template>
```

See [Playground V2](/guide/playground) for the live floating composition, and
[Conversation](./conversation) / [ChatLauncher](./chat-launcher) for the composed parts.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `boolean` | — | Controlled open; omit for uncontrolled. Use `v-model` |
| `defaultOpen` | `boolean` | `false` | Uncontrolled initial open (ignored when `modelValue` is set) |
| `unreadCount` | `number` | `0` | Badge on launcher while closed; `> 99` → `99+` |
| `disabled` | `boolean` | `false` | Blocks opening via the launcher |
| `theme` | `'default' \| 'dark'` | `'default'` | Theme scope on the shell and Conversation |
| `placement` | `'fixed-start' \| 'fixed-end' \| 'contained'` | `'fixed-end'` | Fixed uses viewport + safe-area; contained needs a relative host |
| `closeOnEscape` | `boolean` | `true` | Dismiss on Escape while open |
| `closeOnOutside` | `boolean` | `false` | Non-modal outside dismiss (off by default) |
| `launcherLabel` | `string` | `'Chat with us'` | Closed accessible / visible name |
| `closeLabel` | `string` | `'Close chat'` | Open accessible / visible name |
| `panelId` | `string` | auto | Panel id for `aria-controls`; generated when omitted |

### Emits

| Event | Payload |
| --- | --- |
| `update:modelValue` | `boolean` |
| `open` | — |
| `close` | — |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `header` | — | Conversation header |
| `messages` | — | Message region |
| `default` | — | Fallback content for Conversation messages |
| `composer` | — | Composer region |
| `footer` | — | Optional footer |
| `launcher-icon` | — | Closed launcher glyph |
| `launcher-close-icon` | — | Open launcher glyph |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-floating-panel-width` | Panel width (default `32.5rem` / 520px) |
| `--convui-chat-launcher-size` | Launcher diameter (default `3.5rem` / 56px) |
| `--convui-space-3` | Gap between panel and launcher (12px) |
| `--convui-shadow-floating` | Elevation on Conversation floating composition |
| `--convui-chat-launcher-z-index` | Stacking for fixed placements (default `900`) |

Override panel width or stacking from the host:

```css
.convui-floating-conversation {
  --convui-floating-panel-width: 28rem;
  --convui-chat-launcher-z-index: 1200;
}
```

## Accessibility

- ChatLauncher exposes `aria-expanded` and `aria-controls` for the panel id (`panelId` or auto).
- Escape closes when `closeOnEscape` is true and restores focus to the launcher.
- Non-modal by default: no focus trap; `closeOnOutside` is opt-in.
- Opening the panel is not fetch loading — use [Skeleton](./skeleton) in messages for unloaded
  content, and [ExecutionState](./execution-state) for streaming. Do not treat panel visibility
  as a loading state.

## Usage guidelines

- Prefer FloatingConversation for floating hosts instead of composing ChatLauncher alone.
- Clear or hide unread when the panel opens if those messages are now visible (host policy).
- Keep engine, transport, uploads, and action authorization in the host.
- Use `contained` inside relative preview stages; use `fixed-end` / `fixed-start` in product UI.

## Limitations

- Visual Conversation V2 alignment awaits maintainer approval; do not claim Stable yet.
- No modal focus trap; hosts that need modal dialogs should own that behavior separately.
- Panel stays mounted (`v-show`) so slot state survives reopen; hosts still own session lifecycle.
- Fixed placements attach to the viewport — avoid them inside docs specimens.
