/**
 * Example: Vue UI components with a personalized theme (CSS variables).
 * Appearance tokens stay host-owned; Convui does not require Tailwind.
 */
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import {
  Composer,
  Conversation,
  EmptyState,
  Message,
  MessageList,
  installDefaultBlockComponents,
  themeClassNames,
} from '@convui/ui'

installDefaultBlockComponents()

/**
 * Host CSS (illustrative — apply in your app stylesheet):
 *
 * ```css
 * .my-app.convui-theme {
 *   --convui-color-accent: #3d6b5a;
 *   --convui-radius-md: 12px;
 * }
 * ```
 */
export function createThemedConversation() {
  const transport = new MockTransport({ delayMs: 40, scenario: 'success' })
  const conversation = useConversation({
    transport,
    conversationId: 'themed-demo',
  })

  return {
    conversation,
    themeClass: `${themeClassNames('default')} my-app`,
    components: {
      Conversation,
      MessageList,
      Message,
      Composer,
      EmptyState,
    },
  }
}
