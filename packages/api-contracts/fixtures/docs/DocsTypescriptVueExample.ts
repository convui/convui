import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import { defineComponent, h } from 'vue'

export const Chat = defineComponent({
  setup() {
    // OK
    const conversation = useConversation({ transport: new MockTransport() })

    // Type error: cannot pass both
    // useConversation({ transport: new MockTransport(), engine })

    // Type error: the state refs are read-only
    // conversation.status.value = 'idle'

    return () => h('p', conversation.status.value)
  },
})
