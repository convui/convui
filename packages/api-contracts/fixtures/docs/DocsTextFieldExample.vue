<script setup lang="ts">
import { computed, ref } from 'vue'
import { TextField } from '@convui/ui'

const email = ref('')
const error = computed(() =>
  email.value && !email.value.includes('@') ? 'Enter a valid email address.' : '',
)
</script>

<template>
  <TextField
    v-model="email"
    label="Email address"
    type="email"
    name="email"
    autocomplete="email"
    placeholder="name@example.com"
    description="We only use it to send the transcript."
    :error="error"
    required
  />
</template>
