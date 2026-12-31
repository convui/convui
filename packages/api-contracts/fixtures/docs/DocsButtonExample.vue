<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@convui/ui'

const saving = ref(false)

async function save(): Promise<void> {
  saving.value = true
  try {
    await new Promise((resolve) => setTimeout(resolve, 800))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Button
    icon-start="check"
    :state="saving ? 'loading' : 'default'"
    loading-label="Saving"
    @click="save"
  >
    Save changes
  </Button>
  <Button variant="secondary">Cancel</Button>
</template>
