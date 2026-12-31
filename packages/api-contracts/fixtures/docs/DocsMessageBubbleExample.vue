<script setup lang="ts">
import { MessageBubble } from '@convui/ui'
</script>

<template>
  <MessageBubble variant="user" author="You" timestamp="10:41">
    How is my project progressing?
  </MessageBubble>
  <MessageBubble variant="assistant" author="Assistant" timestamp="10:42">
    Here is the latest overview for this week.
  </MessageBubble>
</template>
