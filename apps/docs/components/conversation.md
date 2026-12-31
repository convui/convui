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
| `floating` | Adds floating elevation; floating hosts should use [FloatingConversation](./floating-conversation) rather than composing [ChatLauncher](./chat-launcher) alone |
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

## Errors and recovery

Keep fetch / stream feedback distinct from action execution:

| Situation | Presentation | Retry |
| --- | --- | --- |
| Streaming in progress | [ExecutionState](./execution-state) `streaming` (or `StreamingIndicator`) | Host `stop` on Composer |
| Individual response failure (stream error after `message.start`) | Keep any partial assistant blocks; place [ErrorState](../guide/loading-feedback) under that turn with Retry | Host `conversation.retry()` — engine drops the failed owned assistant draft and re-sends the last user turn |
| Conversation-level failure (no assistant turn to attach) | Rail-aligned `ErrorState` beside `MessageList` (same max width as the Composer rail) | Host `retry` when `lastUserInput` exists |
| Action execution failure | [ExecutionState](./execution-state) `error` with optional Retry | Host re-runs the authorized action |

Do not stack a conversation-level `ErrorState` on top of a response-scoped one
for the same failure. Keep Composer available. Hide [MessageActions](./message-actions)
copy / feedback when the assistant turn has no content. Suppress contextual
[Suggestions](./suggestions) until a successful assistant response exists.

`--convui-conversation-rail-width` (falls back to `--convui-message-max-width`)
sizes conversation-level `ErrorState` / `ExecutionState` siblings of
`MessageList` so they share the centered content rail with messages and Composer.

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
| `streaming` | `boolean` | `false` | Host-driven: a response is streaming into the last message (see [Announcements](#announcements)) |
| `announcement` | `(message: Message) => string` | — | Text announced when a streamed response finishes; defaults to the plain text of the last assistant message |

### MessageList slots

| Slot | Props | Description |
| --- | --- | --- |
| `empty` | — | Rendered when `messages` is empty |
| `message` | `{ message }` | Renderer for each message; falls back to `default` |
| `default` | `{ message? }` | Per-message fallback (with `message`), or content of an empty list without `empty` |

### Announcements

The list is a `role="log"`. While `streaming` is `true` it is not live
(`aria-live="off"`, `aria-busy="true"`): screen readers would otherwise announce only
the first tokens, because later tokens change existing text instead of adding nodes.
When `streaming` turns `false`, the finished response is announced once in a visually
hidden `role="status"` region inside the list. Messages that arrive complete (no
`streaming`) are announced by the log as additions. Drive `streaming` from the same
engine state as the Composer's `streaming` prop. Screen readers differ; verify the
result with NVDA, JAWS and VoiceOver in your product.

Follow-to-bottom observes the size of each message item (images, expanding generative
blocks and font loading also keep the view pinned) and watches a cheap signature of
the conversation (message count, last message id and the size of its text), not a deep
watch of every block on every token.

### MessageList exposed

| Method | Returns | Description |
| --- | --- | --- |
| `scrollToBottom()` | `Promise<void>` | Force scroll to the latest message |
| `isFollowing()` | `boolean` | Whether the list is pinned near the bottom |

## Status surfaces

`StreamingIndicator`, `EmptyState` and `ErrorState` fill the messages region while a
response streams, before the first message, or after a failure. See
[Loading & feedback](../guide/loading-feedback) for when to use each.

### StreamingIndicator

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | `'Assistant is responding'` | Text of the polite `role="status"` region (read by screen readers; the dots are decorative) |

No emits or slots.

### EmptyState

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | `'No messages yet'` | Heading text |
| `description` | `string` | `'Start the conversation by sending a message.'` | Supporting text; empty hides it |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `2` | Heading level of the title, to fit the host page outline |

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Replaces title and description |
| `action` | — | Optional call to action below the text |

Static content (no live region): an empty list is not news.

### ErrorState

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | `'Something went wrong'` | Title text |
| `message` | `string` | `''` | Detail; wins over `error` |
| `error` | `Error \| string \| null` | `null` | Detail from an error when `message` is empty |

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Replaces title and detail |
| `retry` | — | Retry control (ErrorState emits no events; render your own button) |
| `actions` | — | Fallback for `retry`: other recovery actions |

Only the title and detail are the `role="alert"`; the retry and action buttons sit
outside it, so they are not read as part of the alert.

## Accessibility

- Keep a single internal scroll region for the message list; avoid page scroll
  when the shell should contain overflow.
- Header actions (close, menu) must use IconButton accessible names.
- Pair floating shells with [FloatingConversation](./floating-conversation) (or
  [ChatLauncher](./chat-launcher) `aria-expanded` / `aria-controls` when composing manually).

## Usage guidelines

- Reuse one Conversation master across compositions.
- Do not couple the shell to an AI provider.
- Prefer MessageBubble for text surfaces and keep Message for protocol blocks.
- Status: evolving with Conversation V2 alignment (pending maintainer review).

## Limitations

- For a full floating panel, prefer [FloatingConversation](./floating-conversation)
  (Escape / optional outside dismiss + launcher). ChatLauncher alone is the trigger;
  modal focus traps remain a host responsibility when required.
- Auto-scroll lives on MessageList when it is the scroll container inside the
  messages region.
