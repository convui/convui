<script setup lang="ts">
/**
 * Negative consumer fixture (F03.1 R4). Every `@vue-expect-error` must stay an
 * error under vue-tsc `strictTemplates`; an unused directive fails typecheck.
 */
import {
  Approval,
  Button,
  Composer,
  EntityCard,
  IconButton,
  StatusBadge,
  Menu,
  Message,
  MessageList,
  Selection,
  Skeleton,
  Tooltip,
} from '@convui/ui'
import { ConversationProvider } from '@convui/vue'

function wantsNumber(value: number): void {
  void value
}
function wantsString(value: string): void {
  void value
}
</script>

<template>
  <!-- @vue-expect-error invalid variant literal -->
  <Button variant="purple" />
  <!-- @vue-expect-error unknown prop -->
  <Button colour="red" />
  <!-- @vue-expect-error submit emits a string, not a number -->
  <Composer @submit="wantsNumber" />
  <!-- @vue-expect-error Selection emits a boolean -->
  <Selection label="x" @update:model-value="wantsString" />
  <!-- @vue-expect-error Selection requires a label -->
  <Selection />
  <!-- @vue-expect-error Menu requires items -->
  <Menu />
  <!-- @vue-expect-error Menu select emits a string value -->
  <Menu :items="[]" @select="wantsNumber" />
  <!-- @vue-expect-error Skeleton lines is a number -->
  <Skeleton lines="three" />
  <!-- @vue-expect-error Tooltip requires text -->
  <Tooltip />
  <!-- @vue-expect-error IconButton requires a label -->
  <IconButton icon="copy" />
  <!-- @vue-expect-error unknown icon name -->
  <Button icon-start="rocket" />
  <!-- @vue-expect-error StatusBadge icon must be an IconName or boolean -->
  <StatusBadge :icon="3" />
  <!-- @vue-expect-error Menu close emits no payload -->
  <Menu :items="[]" @close="wantsString" />
  <Tooltip text="x">
    <!-- @vue-expect-error Tooltip slot exposes describedBy, not role -->
    <template #default="{ role }">{{ role }}</template>
  </Tooltip>
  <!-- @vue-expect-error Message requires a message -->
  <Message />
  <!-- @vue-expect-error EntityCard action emits an ActionItem, not an id -->
  <EntityCard @action="wantsString" />
  <!-- @vue-expect-error a pending approval needs the invocation it is bound to -->
  <Approval :host-state="{ status: 'pending' }" />
  <!-- @vue-expect-error Approval has no confirm alias -->
  <Approval @confirm="() => {}" />
  <MessageList :messages="[]">
    <!-- @vue-expect-error message slot has no "role" prop -->
    <template #message="{ role }">{{ role }}</template>
  </MessageList>
  <!-- @vue-expect-error ConversationProvider transport must be a Transport -->
  <ConversationProvider :transport="42" />
</template>
