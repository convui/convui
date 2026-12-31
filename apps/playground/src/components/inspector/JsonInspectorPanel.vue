<script setup lang="ts">
import {
  PROTOCOL_VERSION,
  safeParseMessage,
  validateMessage,
  type Message,
  type ValidationError,
} from '@convui/protocol'
import { createId } from '@convui/core'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  message: Message | null
  messages: readonly Message[]
}>()

const emit = defineEmits<{
  inject: [message: Message]
  'select-message': [messageId: string]
}>()

const editing = ref(false)
const draft = ref('')
const mode = ref<'strict' | 'lenient'>('strict')
const status = ref<'idle' | 'valid' | 'invalid'>('idle')
const errors = ref<ValidationError[]>([])
const lastValid = ref<Message | null>(null)
const copyState = ref<'idle' | 'copied' | 'failed'>('idle')

const selectedMeta = computed(() => {
  if (!props.message) return 'No message selected'
  return `${props.message.role} · ${props.message.id}`
})

const previewJson = computed(() => {
  if (!props.message) return 'Select a message in the conversation preview.'
  try {
    return JSON.stringify(props.message, null, 2)
  } catch {
    return 'Unable to serialize message.'
  }
})

/** Follow the inspected message, but never discard an edit in progress. */
watch(
  () => props.message?.id,
  () => {
    if (editing.value) return
    status.value = 'idle'
    errors.value = []
    lastValid.value = null
    if (props.message) {
      draft.value = JSON.stringify(props.message, null, 2)
    }
  },
  { immediate: true },
)

function discardEdit() {
  editing.value = false
  status.value = 'idle'
  errors.value = []
  lastValid.value = null
  draft.value = props.message ? JSON.stringify(props.message, null, 2) : ''
}

async function copyPayload() {
  const text = editing.value ? draft.value : previewJson.value
  try {
    await navigator.clipboard.writeText(text)
    copyState.value = 'copied'
    setTimeout(() => {
      copyState.value = 'idle'
    }, 1600)
  } catch {
    copyState.value = 'failed'
  }
}

function startEdit() {
  if (!props.message) return
  draft.value = JSON.stringify(props.message, null, 2)
  editing.value = true
  status.value = 'idle'
  errors.value = []
}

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
  if (!editing.value) {
    startEdit()
  }
  runValidate()
  if (status.value === 'valid' && lastValid.value) {
    // The edit is done: follow the transcript again (the injected turn).
    editing.value = false
    emit('inject', lastValid.value)
  }
}

function loadSample() {
  const sample: Message = {
    id: createId('msg'),
    role: 'assistant',
    protocolVersion: PROTOCOL_VERSION,
    createdAt: new Date().toISOString(),
    blocks: [
      {
        id: createId('blk'),
        type: 'markdown',
        data: { content: 'Injected via the **JSON inspector**.' },
      },
      {
        id: createId('blk'),
        type: 'stats',
        data: {
          items: [{ label: 'Source', value: 'inspector' }],
        },
      },
    ],
  }
  draft.value = JSON.stringify(sample, null, 2)
  editing.value = true
  status.value = 'idle'
  errors.value = []
  lastValid.value = null
}
</script>

<template>
  <div class="pg-json">
    <label class="pg-field">
      <span class="pg-field__label">Selected message</span>
      <select
        class="pg-field__control"
        :value="message?.id ?? ''"
        aria-label="Selected message"
        @change="emit('select-message', ($event.target as HTMLSelectElement).value)"
      >
        <option disabled value="">Select a message</option>
        <option v-for="entry in messages" :key="entry.id" :value="entry.id">
          {{ entry.role }} · {{ entry.id.slice(0, 12) }}
        </option>
      </select>
      <span class="pg-field__hint">{{ selectedMeta }}</span>
    </label>

    <h3 class="pg-section-title">Payload</h3>
    <textarea
      v-if="editing"
      v-model="draft"
      class="pg-json__editor"
      spellcheck="false"
      aria-label="Message JSON editor"
    />
    <pre v-else class="pg-json__pre">{{ previewJson }}</pre>

    <div class="pg-json__row">
      <button type="button" class="pg-chip" @click="copyPayload">
        {{ copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy' }}
      </button>
      <button type="button" class="pg-chip" :disabled="!message || editing" @click="startEdit">
        Edit
      </button>
      <button type="button" class="pg-chip" @click="loadSample">Sample</button>
      <button v-if="editing" type="button" class="pg-chip" @click="discardEdit">
        Discard edit
      </button>
    </div>

    <label class="pg-field">
      <span class="pg-field__label">Validation mode</span>
      <select v-model="mode" class="pg-field__control" aria-label="Validation mode">
        <option value="strict">Strict</option>
        <option value="lenient">Lenient</option>
      </select>
    </label>

    <button type="button" class="pg-json__primary" :disabled="!editing" @click="runValidate">
      Validate payload
    </button>
    <button type="button" class="pg-json__secondary" @click="inject">Inject message</button>

    <!-- Always mounted, so the result of "Validate payload" is announced. -->
    <div class="pg-json__result" role="status">
      <p v-if="status !== 'idle'" class="pg-json__status" :data-status="status">
        {{ status === 'valid' ? 'Payload valid' : 'Payload invalid' }}
      </p>
      <ul v-if="errors.length" class="pg-json__errors">
        <li v-for="(error, index) in errors" :key="`${error.path}-${index}`">
          <code>{{ error.path || '(root)' }}</code>
          {{ error.message }}
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.pg-json {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-3, 0.75rem);
}

.pg-field {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-2, 0.5rem);
}

.pg-field__label,
.pg-section-title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
}

.pg-section-title {
  font-size: var(--convui-font-size-h3, 1.0625rem);
  font-weight: var(--convui-font-weight-semibold, 600);
}

.pg-field__control {
  box-sizing: border-box;
  width: 100%;
  height: 2.5rem;
  padding: 0 0.75rem;
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-background, #f2f1eb);
  color: var(--convui-foreground, #202a36);
  font: inherit;
  font-size: 0.9375rem;
}

.pg-field__hint {
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  word-break: break-all;
}

.pg-json__pre,
.pg-json__editor {
  margin: 0;
  box-sizing: border-box;
  width: 100%;
  min-height: 12rem;
  max-height: 16rem;
  padding: 0.75rem;
  overflow: auto;
  border: var(--convui-border-width, 1px) solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-foreground, #202a36);
  color: var(--convui-background, #f2f1eb);
  font-family: var(--convui-font-mono, ui-monospace, Menlo, monospace);
  font-size: 0.6875rem;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
  resize: vertical;
}

.pg-json__result {
  display: contents;
}

.pg-json__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--convui-space-2, 0.5rem);
}

.pg-json__primary,
.pg-json__secondary {
  box-sizing: border-box;
  width: 100%;
  height: 2.5rem;
  border-radius: var(--convui-radius-md, 0.5rem);
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 500;
  cursor: pointer;
}

.pg-json__primary {
  border: none;
  background: var(--convui-primary, #3c526d);
  color: var(--convui-primary-foreground, #fff);
}

.pg-json__primary:disabled {
  cursor: not-allowed;
  background: var(--convui-disabled-surface, #e2e4e2);
  color: var(--convui-disabled-foreground, #7b8794);
}

.pg-json__secondary {
  border: 1px solid var(--convui-border, #d9dee0);
  background: var(--convui-surface, #fff);
  color: var(--convui-foreground, #202a36);
}

.pg-json__status[data-status='valid'] {
  margin: 0;
  color: var(--convui-success, #2f6f4e);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}

.pg-json__status[data-status='invalid'] {
  margin: 0;
  color: var(--convui-danger, #9b2c2c);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}

.pg-json__errors {
  margin: 0;
  padding-left: 1.1rem;
  color: var(--convui-danger, #9b2c2c);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}

.pg-json__errors code {
  font-family: var(--convui-font-mono, ui-monospace, Menlo, monospace);
}
</style>
