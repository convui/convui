<script setup lang="ts">
import { ref } from 'vue'
import { Selection } from '@convui/ui'

const terms = ref(false)
const plan = ref<'monthly' | 'yearly'>('monthly')
</script>

<template>
  <Selection v-model="terms" label="I accept the terms" name="terms" required />
  <Selection
    type="radio"
    name="plan"
    value="monthly"
    label="Monthly"
    :model-value="plan === 'monthly'"
    @update:model-value="(checked) => checked && (plan = 'monthly')"
  />
  <Selection
    type="radio"
    name="plan"
    value="yearly"
    label="Yearly"
    :model-value="plan === 'yearly'"
    @update:model-value="(checked) => checked && (plan = 'yearly')"
  />
</template>
