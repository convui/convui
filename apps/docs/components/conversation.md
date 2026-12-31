# Conversation

Theme-aware Conversation V2 shell for a message thread and composer. Pair it
with `MessageList`, [Message](./message), [Composer](./composer) and
[MessageBubble](./message-bubble). Composition patterns (embedded, floating,
fullscreen, split, inline) reuse this same shell.

<script setup>
import { Conversation, EmptyState, Composer, Suggestions } from '@convui/ui'

const suggestions = [
  { id: 'a', label: 'Review upcoming tasks' },
  { id: 'b', label: 'Summarize status' },
]
</script>

The shell owns no conversation state. It applies the selected theme, lays out
header, messages, composer and footer regions, and exposes the host's state
through slots.

**Figma:** [Conversation Shell](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=88-1175) ·
[Compositions](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=88-1176)

## Playground

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread" style="min-height: 18rem; padding: 0; overflow: hidden;">
    <Conversation :theme="theme" composition="embedded">
      <template v-slot:header>
        <div style="display:flex;flex-direction:column;gap:0.25rem;flex:1;min-width:0;">
          <strong style="font-size:var(--convui-font-size-h3);line-height:var(--convui-line-height-h3);">Conversation</strong>
          <span style="color:var(--convui-muted);font-size:var(--convui-font-size-small);">Project assistant</span>
        </div>
      </template>
      <template v-slot:messages>
        <EmptyState
          title="Start a conversation"
          description="Ask a question to see structured blocks."
        />
      </template>
      <template v-slot:composer>
        <Suggestions variant="chips" :items="suggestions" />
        <Composer />
      </template>
    </Conversation>
  </div>
</ThemeCompare>

## Compositions

The `composition` prop sets shell chrome only. Hosts place the same Conversation
masters into embedded, floating, fullscreen, split, or inline layouts — do not
fork five independent Conversation implementations.

| Value | Notes |
| --- | --- |
| `embedded` | Bordered surface shell (default) |
| `floating` | Adds floating elevation; pair with [ChatLauncher](./chat-launcher) |
| `fullscreen` | Borderless; host centers the shell |
| `split` | Same shell; host adds a contextual pane |
| `inline` | Borderless for inline generated UI |

## Composition example

Use the `header`, `messages`, `composer` and `footer` slots for explicit regions.
The default slot is a fallback for `messages`.

```vue
<Conversation theme="default" composition="embedded">
  <template #header>
    <h2>Design review</h2>
  </template>

  <template #messages>
    <MessageList :messages="messages">
      <!-- Host-owned message rendering -->
    </MessageList>
  </template>

  <template #composer>
    <Suggestions variant="chips" :items="items" @select="onSuggest" />
    <Composer v-model="draft" :streaming="streaming" @submit="send" @stop="stop" />
  </template>
</Conversation>
```

## Usage

Wire `useConversation` from `@convui/vue` for live state. The following example
shows only the shell contract; transport and protocol state belong to the host.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Composer, Conversation, MessageList } from '@convui/ui'

const draft = ref('')
const send = (value: string) => {
  console.log(value)
}
</script>

<template>
  <Conversation theme="default" composition="embedded">
    <template #messages>
      <MessageList />
    </template>
    <template #composer>
      <Composer v-model="draft" @submit="send" />
    </template>
  </Conversation>
</template>
```

See the main Playground at `/` for live composition switching, and
[Getting started](/guide/getting-started).

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `theme` | `'default' \| 'dark'` | `'default'` | Applies an isolated `convui-theme` scope |
| `composition` | `'embedded' \| 'floating' \| 'fullscreen' \| 'split' \| 'inline'` | `'embedded'` | Visual shell pattern only |

### Emits

None.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `header` | — | Optional conversation header |
| `messages` | — | Message region; uses `default` as fallback |
| `default` | — | Fallback content for `messages` |
| `composer` | — | Optional composer region (suggestions + Composer) |
| `footer` | — | Optional footer region |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface` | Shell background |
| `--convui-background` | Fullscreen / inline page canvas |
| `--convui-border` | Shell outline and header divider |
| `--convui-shadow-floating` | Floating composition elevation |
| `--convui-radius-lg` | Shell corner radius |

## MessageList

`MessageList` owns the internal scroll region. Auto-scroll follows the stream
while the user is near the bottom, including **in-place** growth of the last
message during streaming. Scrolling up pauses follow until the user returns
near the bottom. Set `autoScroll={false}` to opt out.

### MessageList props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `messages` | `readonly Message[]` | `[]` | Protocol messages |
| `labelledBy` | `string` | — | `aria-labelledby` |
| `autoScroll` | `boolean` | `true` | Stick to bottom while following |
| `stickThreshold` | `number` | `96` | Distance from bottom (px) that counts as following |

### MessageList exposed

| Method | Returns | Description |
| --- | --- | --- |
| `scrollToBottom()` | `Promise<void>` | Force scroll to the latest message |
| `isFollowing()` | `boolean` | Whether the list is pinned near the bottom |

## Accessibility

- Keep a single internal scroll region for the message list; avoid page scroll
  when the shell should contain overflow.
- Header actions (close, menu) must use IconButton accessible names.
- Pair floating shells with [ChatLauncher](./chat-launcher) `aria-expanded` /
  `aria-controls`.

## Usage guidelines

- Reuse one Conversation master across compositions.
- Do not couple the shell to an AI provider.
- Prefer MessageBubble for text surfaces and keep Message for protocol blocks.
- Status: evolving with Conversation V2 alignment (pending maintainer review).

## Limitations

- Focus trap, Escape-to-close, and panel lifecycle for floating widgets remain
  host responsibilities (ChatLauncher is the trigger only).
- Auto-scroll lives on MessageList when it is the scroll container inside the
  messages region.
