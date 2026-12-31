<script setup lang="ts">
/**
 * Positive consumer fixture (F03.1 R4): real template usage of @convui/ui and
 * @convui/vue through the compiled entrypoints, checked by vue-tsc with
 * `strictTemplates`. Props, emit payloads and slot props must all typecheck.
 */
import { MockTransport } from '@convui/core'
import type { ActionItem, Block, Message as MessageModel } from '@convui/protocol'
import {
  Button,
  Composer,
  ConfirmationBlock,
  Conversation,
  CustomBlock,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Menu,
  Message,
  MessageList,
  Selection,
  Skeleton,
  StatusBadge,
  TextField,
  Tooltip,
  type MenuItem,
} from '@convui/ui'
import { ConversationProvider } from '@convui/vue'
import { ref } from 'vue'

const transport = new MockTransport({ delayMs: 0 })
const messages = ref<readonly MessageModel[]>([])
const draft = ref('')
const checked = ref(false)
const name = ref('')
const items: readonly MenuItem[] = [{ label: 'Copy', value: 'copy' }]

function onSubmit(value: string): void {
  draft.value = value
}
function onAction(item: ActionItem, block: Block): void {
  void item.id
  void block.id
}
function onBlock(block: Block): void {
  void block.type
}
function onSelect(value: string): void {
  void value
}
function onChecked(value: boolean): void {
  checked.value = value
}
const menuRef = ref<InstanceType<typeof Menu> | null>(null)
function openMenu(): void {
  void menuRef.value?.focus('first')
}
</script>

<template>
  <ConversationProvider :transport="transport" conversation-id="fixture">
    <template #default="{ conversation }">
      <Conversation theme="dark">
        <template #header>
          <StatusBadge status="success">{{ conversation.status.value }}</StatusBadge>
        </template>
        <template #messages>
          <ErrorState title="Oops" :error="conversation.error.value">
            <template #retry>
              <Button variant="secondary" size="sm" @click="conversation.retry()">Retry</Button>
            </template>
          </ErrorState>
          <MessageList :messages="messages" labelled-by="title">
            <template #empty>
              <EmptyState title="Empty" description="Say hi">
                <template #action><Button>Start</Button></template>
              </EmptyState>
            </template>
            <template #message="{ message }">
              <Message
                :message="message"
                :show-role="false"
                @action="onAction"
                @confirm="onBlock"
                @cancel="onBlock"
              >
                <template #header="{ role }">{{ role }}</template>
                <template #block="{ block, message: owner }"
                  >{{ block.id }} {{ owner.id }}</template
                >
              </Message>
            </template>
            <template #default="{ message }">{{ message?.id }}</template>
          </MessageList>
          <Skeleton :lines="2" />
        </template>
        <template #composer>
          <Composer v-model="draft" placeholder="Ask" send-label="Go" @submit="onSubmit">
            <template #send-label>Go</template>
          </Composer>
          <TextField v-model="name" label="Name" state="filled" />
          <Selection
            v-model="checked"
            label="Agree"
            type="checkbox"
            @update:model-value="onChecked"
          />
          <Menu :items="items" @select="onSelect" />
          <IconButton label="Close" variant="outline">x</IconButton>
          <Tooltip text="Help" />
          <!-- F04 Primitives -->
          <Button
            icon-start="send"
            icon-end="chevron-right"
            type="submit"
            name="intent"
            value="send"
          >
            Send
            <template #icon-end><Icon name="chevron-right" size="sm" /></template>
          </Button>
          <Tooltip text="Copy message" placement="bottom">
            <IconButton label="Copy" icon="copy" size="lg" @click="openMenu" />
          </Tooltip>
          <Tooltip text="More actions">
            <template #default="{ describedBy }">
              <button type="button" aria-label="More" :aria-describedby="describedBy">…</button>
            </template>
          </Tooltip>
          <TextField
            v-model="name"
            label="Email"
            icon-start="user"
            type="email"
            name="email"
            autocomplete="email"
            required
          >
            <template #icon-end><Icon name="check" size="sm" /></template>
          </TextField>
          <StatusBadge status="warning" :icon="true">Needs review</StatusBadge>
          <StatusBadge status="info" icon="info">
            Info
            <template #icon><Icon name="info" size="sm" /></template>
          </StatusBadge>
          <Menu
            ref="menuRef"
            :items="[{ label: 'Copy', value: 'copy', icon: 'copy' }]"
            label="Actions"
            @select="onSelect"
            @close="() => undefined"
          />
          <Skeleton :lines="3" title label="Loading messages" :animated="false" />
          <Selection v-model="checked" label="News" name="news" value="weekly" required />
        </template>
        <template #footer>
          <ConfirmationBlock
            :block="{ id: 'blk_1', type: 'confirmation', data: { actionId: 'a', title: 'Sure?' } }"
            @confirm="() => undefined"
            @cancel="() => undefined"
          />
          <CustomBlock :block="{ id: 'blk_2', type: 'custom', data: { name: 'x', payload: 1 } }">
            <template #default="{ block, payload }"
              >{{ block.data.name }} {{ String(payload) }}</template
            >
          </CustomBlock>
        </template>
      </Conversation>
    </template>
  </ConversationProvider>
</template>
