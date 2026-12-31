<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, type VNodeChild } from 'vue'

import type { AttachmentItem } from '../conversationTypes'
import Button from './Button.vue'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

export type { AttachmentItem }

const PREVIEWABLE = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

const props = withDefaults(
  defineProps<{
    modelValue?: readonly AttachmentItem[]
    multiple?: boolean
    accept?: string
    maxFiles?: number
    maxFileSize?: number
    disabled?: boolean
    dragAndDrop?: boolean
    attachLabel?: string
    inputLabel?: string
    /**
     * Drop outer dashed chrome for composition inside Composer V2.
     * Attach trigger can stay hidden when the host uses Composer’s Attach.
     */
    embedded?: boolean
    /** Hide the built-in Attach button (Composer toolbar owns the trigger). */
    hideTrigger?: boolean
    /** Accessible name of the attachment list. */
    listLabel?: string
    /** Verb of each chip's remove button; the file name is appended ("Remove report.pdf"). */
    removeLabel?: string
    /** Hint next to the Attach button when drag and drop is enabled. */
    dropHint?: string
  }>(),
  {
    modelValue: undefined,
    multiple: true,
    accept: undefined,
    maxFiles: undefined,
    maxFileSize: undefined,
    disabled: false,
    dragAndDrop: true,
    attachLabel: 'Attach',
    inputLabel: 'Choose files to attach',
    embedded: false,
    hideTrigger: false,
    listLabel: 'Attachments',
    removeLabel: 'Remove',
    dropHint: 'or drop files here',
  },
)

const emit = defineEmits<{
  'update:modelValue': [items: AttachmentItem[]]
  add: [items: AttachmentItem[]]
  remove: [id: string]
  reject: [
    {
      code: 'type' | 'size' | 'count' | 'disabled'
      message: string
      files: File[]
    },
  ]
}>()

defineSlots<{
  default?: (props: Record<string, never>) => VNodeChild
  item?: (props: { item: AttachmentItem; remove: () => void }) => VNodeChild
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const rootRef = ref<HTMLElement | null>(null)
const inputId = useId()
const dragging = ref(false)
const ownedUrls = new Set<string>()
const internalItems = ref<AttachmentItem[]>([])
let idCounter = 0

/** Present when the host passes `modelValue` (including `[]`). */
const isControlled = computed(() => props.modelValue !== undefined)

const items = computed((): readonly AttachmentItem[] =>
  isControlled.value ? (props.modelValue ?? []) : internalItems.value,
)

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  idCounter += 1
  return `convui-attachment-${idCounter}`
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`
  }
  const mb = bytes / (1024 * 1024)
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`
}

function matchesAccept(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token)
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1)
      return type.startsWith(prefix)
    }
    return type === token
  })
}

function revokeOwned(url: string | undefined) {
  if (!url || !ownedUrls.has(url)) return
  URL.revokeObjectURL(url)
  ownedUrls.delete(url)
}

/**
 * Revoke composer-owned object URLs that are no longer referenced by the
 * effective item list. Host-supplied `previewUrl` values are never tracked in
 * `ownedUrls`, so they are never revoked here.
 */
function revokeOrphanedOwnedUrls() {
  const live = new Set(
    items.value.map((item) => item.previewUrl).filter((url): url is string => Boolean(url)),
  )
  for (const url of [...ownedUrls]) {
    if (!live.has(url)) revokeOwned(url)
  }
}

function previewFor(file: File): string | undefined {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return undefined
  if (!PREVIEWABLE.has(file.type)) return undefined
  const url = URL.createObjectURL(file)
  ownedUrls.add(url)
  return url
}

function openPicker() {
  if (props.disabled) return
  inputRef.value?.click()
}

/**
 * Effective capacity. `multiple: false` caps at 1 and still respects a tighter
 * host `maxFiles`. Existing host items are never removed to make room.
 */
function effectiveCapacity(): number {
  if (props.multiple === false) {
    if (props.maxFiles === undefined) return 1
    return Math.max(0, Math.min(1, props.maxFiles))
  }
  if (props.maxFiles === undefined) return Number.POSITIVE_INFINITY
  return Math.max(0, props.maxFiles)
}

/**
 * Commit the next draft list.
 *
 * Controlled acceptance cycle:
 * - Prefer synchronous host acceptance: update `modelValue` inside the
 *   `update:modelValue` handler (or the same tick). Composer-owned preview
 *   URLs stay live only when they appear on the effective `items` after that.
 * - After emit, a `nextTick` reconcile revokes owned URLs that never landed in
 *   (or left) the effective list — covering host-rejected adds and removes.
 * - Asynchronous hosts that defer accepting an add must supply their own
 *   `previewUrl` (or recreate one); provisional composer URLs may already be
 *   revoked when the delayed update arrives.
 */
function commit(next: AttachmentItem[]) {
  if (!isControlled.value) {
    internalItems.value = next
  }
  emit('update:modelValue', next)
  void nextTick(() => {
    revokeOrphanedOwnedUrls()
  })
}

function processFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList)
  if (!files.length) return

  if (props.disabled) {
    emit('reject', {
      code: 'disabled',
      message: 'Attachments are disabled.',
      files,
    })
    return
  }

  const accepted: AttachmentItem[] = []
  const typeRejected: File[] = []
  const sizeRejected: File[] = []
  const countRejected: File[] = []
  let remaining = Math.max(0, effectiveCapacity() - items.value.length)

  for (const file of files) {
    if (remaining <= 0) {
      countRejected.push(file)
      continue
    }
    if (props.accept && !matchesAccept(file, props.accept)) {
      typeRejected.push(file)
      continue
    }
    if (props.maxFileSize !== undefined && file.size > props.maxFileSize) {
      sizeRejected.push(file)
      continue
    }
    accepted.push({
      id: createId(),
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      file,
      previewUrl: previewFor(file),
      status: 'pending',
    })
    remaining -= 1
  }

  if (typeRejected.length) {
    emit('reject', {
      code: 'type',
      message: 'One or more files do not match the accepted types.',
      files: typeRejected,
    })
  }
  if (sizeRejected.length) {
    emit('reject', {
      code: 'size',
      message: 'One or more files exceed the maximum size.',
      files: sizeRejected,
    })
  }
  if (countRejected.length) {
    emit('reject', {
      code: 'count',
      message: 'Too many files selected.',
      files: countRejected,
    })
  }

  if (!accepted.length) return
  const next = [...items.value, ...accepted]
  commit(next)
  emit('add', accepted)
}

function onInputChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLInputElement) || !target.files) return
  processFiles(target.files)
  target.value = ''
}

function removeItem(id: string) {
  if (props.disabled) return
  const index = items.value.findIndex((item) => item.id === id)
  const hadFocus =
    typeof document !== 'undefined' &&
    (rootRef.value
      ?.querySelectorAll('.convui-attachment-composer__chip')
      [index]?.contains(document.activeElement) ??
      false)
  // Do not revoke here. Owned URLs are revoked only after the item leaves the
  // effective `items` list (accepted remove / unmount). Rejected controlled
  // removes keep the preview intact.
  commit(items.value.filter((item) => item.id !== id))
  emit('remove', id)
  if (hadFocus) void nextTick(() => focusAfterRemove(index))
}

/**
 * The removed chip took the focused button with it: move focus to the chip now at
 * that position (or the previous one), else to the Attach button.
 */
function focusAfterRemove(index: number) {
  const root = rootRef.value
  if (!root || (document.activeElement && root.contains(document.activeElement))) return
  const buttons = [
    ...root.querySelectorAll<HTMLButtonElement>(
      '.convui-attachment-composer__chip button:not(:disabled)',
    ),
  ]
  const target =
    buttons[Math.min(index, buttons.length - 1)] ??
    root.querySelector<HTMLButtonElement>('.convui-attachment-composer__actions button')
  target?.focus()
}

function onDragEnter(event: DragEvent) {
  if (!props.dragAndDrop || props.disabled) return
  event.preventDefault()
  dragging.value = true
}

function onDragOver(event: DragEvent) {
  if (!props.dragAndDrop || props.disabled) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dragging.value = true
}

function onDragLeave(event: DragEvent) {
  if (!props.dragAndDrop) return
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as Node | null)?.contains(next)) return
  dragging.value = false
}

function onDrop(event: DragEvent) {
  if (!props.dragAndDrop) return
  event.preventDefault()
  dragging.value = false
  const list = event.dataTransfer?.files
  if (list?.length) processFiles(list)
}

watch(
  () => props.modelValue,
  (next, prev) => {
    // Controlled → uncontrolled: keep the last host list as the internal draft.
    if (prev !== undefined && next === undefined) {
      internalItems.value = [...prev]
    }
  },
)

watch(
  items,
  () => {
    revokeOrphanedOwnedUrls()
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  for (const url of [...ownedUrls]) revokeOwned(url)
})

function showPreview(item: AttachmentItem): boolean {
  return Boolean(item.previewUrl && PREVIEWABLE.has(item.type))
}

function extensionLabel(item: AttachmentItem): string {
  const fromName = item.name.includes('.') ? item.name.split('.').pop() : ''
  if (fromName && fromName.length <= 8) return fromName.toUpperCase()
  if (item.type.includes('/')) {
    const subtype = item.type.split('/')[1]
    if (subtype) return subtype.toUpperCase()
  }
  return 'FILE'
}

/**
 * Normalize host upload progress for label text, bar width, and ARIA.
 * Finite values are clamped to 0–100 (determinate). undefined, NaN,
 * Infinity, and non-numbers are indeterminate (`null`).
 */
function normalizeUploadProgress(progress: unknown): number | null {
  if (typeof progress !== 'number' || !Number.isFinite(progress)) return null
  return Math.max(0, Math.min(100, progress))
}

function progressAriaValue(progress: unknown): number | undefined {
  const normalized = normalizeUploadProgress(progress)
  return normalized === null ? undefined : Math.round(normalized)
}

function progressBarWidth(progress: unknown): string | undefined {
  const normalized = normalizeUploadProgress(progress)
  return normalized === null ? undefined : `${normalized}%`
}

function isIndeterminateProgress(progress: unknown): boolean {
  return normalizeUploadProgress(progress) === null
}

function statusMeta(item: AttachmentItem): string {
  if (item.status === 'error') {
    return item.error?.trim() || 'Upload failed'
  }
  if (item.status === 'uploading') {
    const normalized = normalizeUploadProgress(item.progress)
    if (normalized !== null) {
      return `Uploading · ${Math.round(normalized)}%`
    }
    return 'Uploading…'
  }
  if (item.status === 'pending') return `Pending · ${formatSize(item.size)}`
  return `${formatSize(item.size)} · ${extensionLabel(item)}`
}

defineExpose({
  openPicker,
})
</script>

<template>
  <div
    ref="rootRef"
    class="convui-attachment-composer"
    :class="{
      'convui-attachment-composer--disabled': disabled,
      'convui-attachment-composer--dragging': dragging,
      'convui-attachment-composer--embedded': embedded,
    }"
    :data-dragging="dragging ? 'true' : undefined"
    :data-embedded="embedded ? 'true' : undefined"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div v-if="$slots.default" class="convui-attachment-composer__extra">
      <slot />
    </div>

    <ul v-if="items.length" class="convui-attachment-composer__list" :aria-label="listLabel">
      <li
        v-for="item in items"
        :key="item.id"
        class="convui-attachment-composer__chip"
        :data-status="item.status || 'ready'"
      >
        <slot name="item" :item="item" :remove="() => removeItem(item.id)">
          <span class="convui-attachment-composer__preview" aria-hidden="true">
            <img
              v-if="showPreview(item)"
              class="convui-attachment-composer__thumb"
              :src="item.previewUrl"
              alt=""
            />
            <Icon v-else name="system" size="sm" />
          </span>
          <span class="convui-attachment-composer__meta">
            <span class="convui-attachment-composer__name">{{ item.name }}</span>
            <span
              class="convui-attachment-composer__size"
              :class="{
                'convui-attachment-composer__error': item.status === 'error',
              }"
            >
              {{ statusMeta(item) }}
            </span>
            <span
              v-if="item.status === 'uploading'"
              class="convui-attachment-composer__progress"
              role="progressbar"
              :aria-valuenow="progressAriaValue(item.progress)"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`Upload progress for ${item.name}`"
            >
              <span
                class="convui-attachment-composer__progress-bar"
                :class="{
                  'convui-attachment-composer__progress-bar--indeterminate':
                    isIndeterminateProgress(item.progress),
                }"
                :style="
                  progressBarWidth(item.progress)
                    ? { width: progressBarWidth(item.progress) }
                    : undefined
                "
              />
            </span>
          </span>
          <IconButton
            :label="`${removeLabel} ${item.name}`"
            icon="close"
            size="sm"
            variant="ghost"
            :disabled="disabled"
            @click="removeItem(item.id)"
          />
        </slot>
      </li>
    </ul>

    <input
      :id="inputId"
      ref="inputRef"
      class="convui-attachment-composer__input"
      type="file"
      tabindex="-1"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled"
      :aria-label="inputLabel"
      @change="onInputChange"
    />

    <div v-if="!hideTrigger" class="convui-attachment-composer__actions">
      <Button
        variant="secondary"
        size="sm"
        :disabled="disabled"
        icon-start="system"
        @click="openPicker"
      >
        {{ attachLabel }}
      </Button>
      <span v-if="dragAndDrop && !embedded" class="convui-attachment-composer__hint">
        {{ dropHint }}
      </span>
    </div>
  </div>
</template>
