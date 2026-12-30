# Message

Role-aware message card. Renders protocol blocks through `BlockRenderer`. Role icons match the Convui Organic set (Figma `Conversation / Message`).

Protocol roles: `user`, `assistant`, `system`.

<script setup>
import { Message } from '@convui/ui'

const user = {
  id: 'm1',
  role: 'user',
  protocolVersion: 1,
  blocks: [{ id: 'b1', type: 'text', data: { content: 'How is my project progressing?' } }],
}
const assistant = {
  id: 'm2',
  role: 'assistant',
  protocolVersion: 1,
  blocks: [{ id: 'b2', type: 'text', data: { content: 'Here is the latest overview for this week.' } }],
}
const system = {
  id: 'm3',
  role: 'system',
  protocolVersion: 1,
  blocks: [{ id: 'b3', type: 'text', data: { content: 'Session connected to mock transport.' } }],
}
</script>

<DemoFrame title="Message">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Message :message="user" />
    <Message :message="assistant" />
    <Message :message="system" />
  </div>
</DemoFrame>

## Visual notes

| Role | Surface | Border |
| --- | --- | --- |
| User | `--convui-background` | yes |
| Assistant | `--convui-surface` | none |
| System | `--convui-surface` | yes |
