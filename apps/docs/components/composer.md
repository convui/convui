# Composer

Text entry with send. Empty and disabled keep the send control muted; a ready draft activates the primary send treatment (Figma `Conversation / Composer`).

<script setup>
import { ref } from 'vue'
import { Composer } from '@convui/ui'

const empty = ref('')
const ready = ref('Summarize the latest sprint')
const last = ref('')
</script>

<DemoFrame title="Composer">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <p class="convui-demo__meta">Empty</p>
    <Composer v-model="empty" @submit="(v) => { last = v }" />
    <p class="convui-demo__meta">Ready</p>
    <Composer v-model="ready" @submit="(v) => { last = v }" />
    <p class="convui-demo__meta">Disabled</p>
    <Composer model-value="" disabled placeholder="Ask anything…" />
    <p class="convui-demo__meta" v-if="last">Last submit: {{ last }}</p>
  </div>
</DemoFrame>
