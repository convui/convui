<script setup lang="ts">
import {
  PROTOCOL_VERSION,
  safeParseMessage,
  validateMessage,
  type Message,
  type ValidationError,
} from '@convui/protocol'
import { createId } from '@convui/core'
import { ref } from 'vue'

const emit = defineEmits<{
  inject: [message: Message]
}>()

const SAMPLE: Message = {
  id: createId('msg'),
  role: 'assistant',
  protocolVersion: PROTOCOL_VERSION,
  createdAt: new Date().toISOString(),
  blocks: [
    {
      id: createId('blk'),
      type: 'markdown',
      data: { content: 'Injected via the **message editor**.' },
    },
    {
      id: createId('blk'),
      type: 'stats',
      data: {
        items: [{ label: 'Source', value: 'editor' }],
      },
    },
  ],
}

const draft = ref(JSON.stringify(SAMPLE, null, 2))
const errors = ref<ValidationError[]>([])
const mode = ref<'strict' | 'lenient'>('strict')
const status = ref<'idle' | 'valid' | 'invalid'>('idle')
const lastValid = ref<Message | null>(null)

function runValidate() {
  let parsed: unknown
  try {
    parsed = JSON.parse(draft.value) as unknown
  } catch (err) {
    status.value = 'invalid'
    lastValid.value = null
    errors.value = [
      {
        path: '',
        code: 'invalid_json',
        message: err instanceof Error ? err.message : 'Invalid JSON',
      },
    ]
    return
  }

  if (mode.value === 'lenient') {
    const result = safeParseMessage(parsed, { mode: 'lenient' })
    if (result.success) {
      status.value = 'valid'
      lastValid.value = result.data
      errors.value = result.errors
      draft.value = JSON.stringify(result.data, null, 2)
    } else {
      status.value = 'invalid'
      lastValid.value = null
      errors.value = result.errors
    }
    return
  }

  const result = validateMessage(parsed, 'strict')
  if (result.success) {
    status.value = 'valid'
    lastValid.value = result.data
    errors.value = []
  } else {
    status.value = 'invalid'
    lastValid.value = null
    errors.value = result.errors
  }
}

function inject() {
  runValidate()
  if (status.value === 'valid' && lastValid.value) {
    emit('inject', lastValid.value)
  }
}

function loadSample() {
  draft.value = JSON.stringify(
    {
      ...SAMPLE,
      id: createId('msg'),
      createdAt: new Date().toISOString(),
      blocks: SAMPLE.blocks.map((b) => ({ ...b, id: createId('blk') })),
    },
    null,
    2,
  )
  status.value = 'idle'
  errors.value = []
  lastValid.value = null
}
</script>

<template>
  <div class="message-editor">
    <div class="message-editor__header">
      <h3 class="message-editor__title">message editor</h3>
      <label class="message-editor__mode">
        <span>mode</span>
        <select v-model="mode">
          <option value="strict">strict</option>
          <option value="lenient">lenient</option>
        </select>
      </label>
    </div>

    <textarea
      v-model="draft"
      class="message-editor__textarea"
      spellcheck="false"
      rows="10"
      aria-label="Message JSON"
    />

    <div class="message-editor__actions">
      <button type="button" class="btn" @click="loadSample">sample</button>
      <button type="button" class="btn" @click="runValidate">validate</button>
      <button
        type="button"
        class="btn btn--primary"
        :disabled="status === 'invalid'"
        @click="inject"
      >
        inject
      </button>
    </div>

    <p class="message-editor__status" :data-status="status" role="status">
      <template v-if="status === 'valid'">valid message</template>
      <template v-else-if="status === 'invalid'">validation failed</template>
      <template v-else>paste or edit JSON, then validate</template>
    </p>

    <ul v-if="errors.length" class="message-editor__errors" role="alert">
      <li v-for="(err, index) in errors" :key="index">
        <code v-if="err.path">{{ err.path }}</code>
        {{ err.message }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.message-editor {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.message-editor__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.message-editor__title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: lowercase;
  color: #52606d;
}

.message-editor__mode {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  color: #52606d;
}

.message-editor__mode select {
  border: 1px solid #c8ced6;
  border-radius: 0.25rem;
  padding: 0.15rem 0.35rem;
  font: inherit;
  background: #fff;
  color: #202a36;
}

.message-editor__textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 10rem;
  resize: vertical;
  border: 1px solid #c8ced6;
  border-radius: 0.375rem;
  padding: 0.5rem;
  font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
  font-size: 0.6875rem;
  line-height: 1.45;
  color: #202a36;
  background: #fff;
}

.message-editor__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.btn {
  border: 1px solid #c8ced6;
  border-radius: 0.25rem;
  background: #fff;
  color: #3c526d;
  font: inherit;
  font-size: 0.75rem;
  padding: 0.3rem 0.6rem;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn--primary {
  background: #3c526d;
  border-color: #3c526d;
  color: #f2f1eb;
}

.message-editor__status {
  margin: 0;
  font-size: 0.75rem;
  color: #52606d;
}

.message-editor__status[data-status='valid'] {
  color: #2f6f4e;
}

.message-editor__status[data-status='invalid'] {
  color: #9b2c2c;
}

.message-editor__errors {
  margin: 0;
  padding: 0.5rem 0.5rem 0.5rem 1.25rem;
  border: 1px solid #e8c4c4;
  border-radius: 0.375rem;
  background: #fdf6f6;
  color: #9b2c2c;
  font-size: 0.75rem;
}

.message-editor__errors code {
  font-family: ui-monospace, Menlo, monospace;
  margin-right: 0.25rem;
}
</style>
