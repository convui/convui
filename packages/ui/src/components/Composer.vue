<script setup lang="ts">
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  useSlots,
  watch,
  type VNodeChild,
} from 'vue'

import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

const inputId = useId()
const errorId = useId()

const props = withDefaults(
  defineProps<{
    modelValue?: string
    disabled?: boolean
    placeholder?: string
    sendLabel?: string
    /** Accessible name for the interrupt control while `streaming` is true. */
    stopLabel?: string
    /** Label for the optional attach control. */
    attachLabel?: string
    /**
     * When true, the primary control is Stop (emits `stop`) instead of Send.
     * Does not invent streaming state — the host drives this flag.
     */
    streaming?: boolean
    /** Narrower shell for compact / mobile specimens. */
    compact?: boolean
    /** Validation or transport error; string is announced via `aria-describedby`. */
    error?: string | boolean
    /**
     * Show the Attach control when the host provides real integration
     * (`@attach` listener or `#attach` slot). Without a host hook the control
     * is omitted so it is not presented as functional.
     */
    showAttach?: boolean
    /**
     * Auto-grow ceiling in CSS rows (approx. line-height multiples).
     * After the limit, the textarea scrolls internally. Values below 1 clamp to 1.
     */
    maxRows?: number
    /** Accessible name of the message field (visually hidden label). */
    inputLabel?: string
    /**
     * Clear the draft after `submit` (default true). Set false to keep the text until
     * the host confirms the send, then clear it through `v-model`; on failure the draft
     * is still there and the host only sets `error`.
     */
    clearOnSubmit?: boolean
  }>(),
  {
    modelValue: '',
    disabled: false,
    placeholder: 'Ask anything…',
    sendLabel: 'Send',
    stopLabel: 'Stop',
    attachLabel: 'Attach',
    streaming: false,
    compact: false,
    error: false,
    showAttach: true,
    maxRows: 8,
    inputLabel: 'Message',
    clearOnSubmit: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: [value: string]
  stop: []
  attach: []
}>()

defineSlots<{
  /** Visible content of the send IconButton (defaults to the send icon). */
  'send-label'?: (props: Record<string, never>) => VNodeChild
  /** Visible content of the stop IconButton (defaults to the stop icon). */
  'stop-label'?: (props: Record<string, never>) => VNodeChild
  /** Attachment chips / AttachmentComposer list above the prompt. */
  attachments?: (props: Record<string, never>) => VNodeChild
  /** Replaces the default Attach control in the toolbar. */
  attach?: (props: Record<string, never>) => VNodeChild
  /** Extra toolbar content between attach and the primary action. */
  'toolbar-extra'?: (props: Record<string, never>) => VNodeChild
}>()

const slots = useSlots()
const draft = ref(props.modelValue)
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const formRef = ref<HTMLElement | null>(null)
const primaryRef = ref<HTMLElement | null>(null)
const composing = ref(false)
const focused = ref(false)
let formResizeObserver: ResizeObserver | null = null

const safeMaxRows = computed(() => {
  const raw = props.maxRows
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) return 1
  return Math.floor(raw)
})

const instance = getCurrentInstance()

/**
 * Host wired `@attach` (also `@attach.once`) or provided an `#attach` slot. Read on
 * every render: vnode props and slots are not reactive, so a `computed` would cache
 * the first answer forever.
 */
function hasAttachIntegration(): boolean {
  if (slots.attach) return true
  const raw = instance?.vnode.props
  return Boolean(
    raw &&
    (Object.prototype.hasOwnProperty.call(raw, 'onAttach') ||
      Object.prototype.hasOwnProperty.call(raw, 'onAttachOnce')),
  )
}

function showDefaultAttach(): boolean {
  return props.showAttach && !slots.attach && hasAttachIntegration()
}

watch(
  () => props.modelValue,
  (value) => {
    if (value !== draft.value) {
      draft.value = value
      void nextTick(resize)
    }
  },
)

const canSend = computed(() => !props.disabled && !props.streaming && draft.value.trim().length > 0)

const hasError = computed(() => {
  if (typeof props.error === 'string') return props.error.length > 0
  return Boolean(props.error)
})

const errorText = computed(() => (typeof props.error === 'string' ? props.error : undefined))

const rootClass = computed(() => [
  'convui-composer',
  {
    'convui-composer--compact': props.compact,
    'convui-composer--disabled': props.disabled,
    'convui-composer--streaming': props.streaming,
    'convui-composer--error': hasError.value,
    'convui-composer--focused': focused.value,
    'convui-composer--empty': draft.value.trim().length === 0,
  },
])

function resize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  const styles = typeof window !== 'undefined' ? window.getComputedStyle(el) : null
  const lineHeight = styles ? Number.parseFloat(styles.lineHeight) || 26 : 26
  const maxHeight = Math.max(lineHeight, safeMaxRows.value * lineHeight)
  const next = Math.min(el.scrollHeight, maxHeight)
  el.style.height = `${next}px`
  el.style.overflowY = el.scrollHeight > maxHeight + 0.5 ? 'auto' : 'hidden'
}

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  draft.value = target.value
  emit('update:modelValue', draft.value)
  resize()
}

/**
 * The primary control turns disabled when the draft empties or streaming ends. If it
 * had keyboard focus, focus would fall to the document body; move it to the field.
 */
function keepFocusInComposer() {
  if (typeof document === 'undefined') return
  const button = primaryRef.value?.querySelector('button') ?? null
  if (button && document.activeElement === button && button.disabled) textareaRef.value?.focus()
}

function submit() {
  if (!canSend.value) return
  const value = draft.value.trim()
  emit('submit', value)
  if (props.clearOnSubmit) {
    draft.value = ''
    emit('update:modelValue', '')
  }
  void nextTick(() => {
    resize()
    keepFocusInComposer()
  })
}

function onPrimaryClick(event: MouseEvent) {
  if (!props.streaming) return
  // Stop is a plain button: never submit the form.
  event.preventDefault()
  onStop()
}

function onStop() {
  if (props.disabled || !props.streaming) return
  emit('stop')
}

watch(
  () => [props.streaming, props.disabled, canSend.value],
  () => {
    void nextTick(keepFocusInComposer)
  },
)

function onAttach() {
  if (props.disabled || props.streaming) return
  emit('attach')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey) return
  if (composing.value || event.isComposing) return
  event.preventDefault()
  if (props.streaming) return
  submit()
}

function onCompositionStart() {
  composing.value = true
}

function onCompositionEnd() {
  composing.value = false
}

function onWindowResize() {
  resize()
}

onMounted(() => {
  resize()
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onWindowResize, { passive: true })
  }
  const form = formRef.value
  if (form && typeof ResizeObserver !== 'undefined') {
    formResizeObserver = new ResizeObserver(() => {
      resize()
    })
    formResizeObserver.observe(form)
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', onWindowResize)
  }
  formResizeObserver?.disconnect()
  formResizeObserver = null
})

watch(safeMaxRows, () => {
  void nextTick(resize)
})
</script>

<template>
  <form
    ref="formRef"
    :class="rootClass"
    data-convui-composer
    :data-streaming="streaming ? 'true' : undefined"
    :data-compact="compact ? 'true' : undefined"
    @submit.prevent="submit"
  >
    <div v-if="$slots.attachments" class="convui-composer__attachments">
      <slot name="attachments" />
    </div>

    <label class="convui-sr-only" :for="inputId">{{ inputLabel }}</label>
    <textarea
      :id="inputId"
      ref="textareaRef"
      class="convui-composer__input"
      :value="draft"
      :disabled="disabled"
      :placeholder="placeholder"
      rows="1"
      :aria-invalid="hasError ? 'true' : undefined"
      :aria-describedby="errorText ? errorId : undefined"
      @input="onInput"
      @keydown="onKeydown"
      @compositionstart="onCompositionStart"
      @compositionend="onCompositionEnd"
      @focus="focused = true"
      @blur="focused = false"
    />

    <p v-if="errorText" :id="errorId" class="convui-composer__error" role="alert">
      {{ errorText }}
    </p>

    <div class="convui-composer__toolbar">
      <div class="convui-composer__toolbar-start">
        <slot name="attach">
          <button
            v-if="showDefaultAttach()"
            type="button"
            class="convui-composer__attach"
            :disabled="disabled || streaming"
            :aria-label="attachLabel"
            @click="onAttach"
          >
            <!-- Figma Composer V2: Icons / System (15:445) -->
            <Icon name="system" size="sm" />
            <span class="convui-composer__attach-label">{{ attachLabel }}</span>
          </button>
        </slot>
        <slot name="toolbar-extra" />
      </div>

      <!--
        One primary control that switches between Send and Stop, so a focused button is
        never unmounted when streaming starts or ends.
      -->
      <div ref="primaryRef" class="convui-composer__toolbar-end">
        <IconButton
          :type="streaming ? 'button' : 'submit'"
          variant="solid"
          size="md"
          :icon="streaming ? 'stop' : 'send'"
          :label="streaming ? stopLabel : sendLabel"
          :disabled="streaming ? disabled : !canSend"
          :data-composer-action="streaming ? 'stop' : 'send'"
          @click="onPrimaryClick"
        >
          <slot v-if="streaming" name="stop-label">
            <Icon name="stop" size="sm" />
          </slot>
          <slot v-else name="send-label">
            <Icon name="send" size="sm" />
          </slot>
        </IconButton>
      </div>
    </div>
  </form>
</template>
