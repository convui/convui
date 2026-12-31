/**
 * Example: Vue UI components with a personalized theme (CSS variables).
 * Appearance tokens stay host-owned; Convui does not require Tailwind.
 */
import type { Message as MessageModel } from '@convui/protocol'
import { MockTransport } from '@convui/core'
import { blockComponentsKey, createBlockComponentRegistry, useConversation } from '@convui/vue'
import {
  Composer,
  Conversation,
  EmptyState,
  Message,
  MessageList,
  installDefaultBlockComponents,
  themeClassNames,
} from '@convui/ui'
import { defineComponent, h, provide } from 'vue'

/** One component registry for this app instead of the process-wide default. */
const blockComponents = installDefaultBlockComponents(createBlockComponentRegistry())

/**
 * Host CSS (illustrative — apply in your app stylesheet). Override semantic
 * tokens, never the primitive `--convui-color-*` palette, and pair each
 * background with its foreground:
 *
 * ```css
 * .my-app.convui-theme {
 *   --convui-accent: #3d6b5a;
 *   --convui-accent-foreground: #ffffff;
 *   --convui-radius-md: 12px;
 * }
 * ```
 */
export const ThemedConversation = defineComponent({
  name: 'ThemedConversation',
  setup() {
    // Inside setup: the engine subscription is released (and the engine this
    // composable created is stopped) when the component unmounts.
    const conversation = useConversation({
      transport: new MockTransport({ delayMs: 40, scenario: 'success' }),
      conversationId: 'themed-demo',
      blockComponents,
    })
    // `Message` renders blocks with the nearest provided component registry.
    provide(blockComponentsKey, blockComponents)

    return () =>
      h(
        Conversation,
        { class: `${themeClassNames('default')} my-app` },
        {
          messages: () =>
            h(
              MessageList,
              { messages: conversation.messages.value },
              {
                empty: () => h(EmptyState, { title: 'No messages yet' }),
                message: ({ message }: { message: MessageModel }) => h(Message, { message }),
              },
            ),
          composer: () =>
            h(Composer, {
              disabled: conversation.isStreaming.value,
              onSubmit: (value: string) => void conversation.send(value),
            }),
        },
      )
  },
})
