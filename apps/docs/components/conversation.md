# Conversation

Shell that applies theme classes and lays out messages + composer slots.

<script setup>
import { Conversation, EmptyState, Composer } from '@convui/ui'
</script>

<DemoFrame v-slot="{ theme }" title="Conversation shell">
  <div style="height: 280px; border: 1px solid var(--convui-border); border-radius: 12px; overflow: hidden;">
    <Conversation :theme="theme">
      <template #messages>
        <EmptyState title="Start a conversation" description="Ask a question to see structured blocks." />
      </template>
      <template #composer>
        <Composer />
      </template>
    </Conversation>
  </div>
</DemoFrame>

Wire `useConversation` from `@convui/vue` for live state. See [Getting started](/guide/getting-started).
