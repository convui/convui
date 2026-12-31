import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import { effectScope } from 'vue'

const scope = effectScope()
const conversation = scope.run(() => useConversation({ transport: new MockTransport() }))
// …
scope.stop() // unsubscribes; an engine created by useConversation is also stopped
void conversation
