# TextField

Labeled field with empty, filled, focus, error, and disabled states.

<script setup>
import { ref } from 'vue'
import { TextField } from '@convui/ui'

const email = ref('jose@example.com')
</script>

<DemoFrame title="TextField">
  <div class="convui-demo__stack">
    <TextField v-model="email" label="Email address" placeholder="name@example.com" />
    <TextField
      model-value="name@"
      label="Email address"
      state="error"
      error="Enter a valid email address."
    />
    <TextField
      model-value="jose@example.com"
      label="Email address"
      state="disabled"
      description="This field is read-only."
    />
  </div>
</DemoFrame>
