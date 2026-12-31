import type { IconName } from './components/Icon.vue'

export type MessageActionItem = {
  id: string
  label: string
  icon?: IconName
  disabled?: boolean
  /** Toggle buttons only: rendered as `aria-pressed`. */
  active?: boolean
  /** When true, the action is shown in the overflow Menu instead of the primary row. */
  overflow?: boolean
}

export type AttachmentItem = {
  id: string
  name: string
  size: number
  type: string
  /** Host may keep the File for upload; optional for controlled reconstruction. */
  file?: File
  previewUrl?: string
  status?: 'pending' | 'uploading' | 'ready' | 'error'
  error?: string
  /** Host-controlled 0–100; the composer does not invent progress. */
  progress?: number
}

export type SuggestionItem = {
  id: string
  label: string
  description?: string
  icon?: IconName
  disabled?: boolean
}

export type ExecutionStateValue =
  | 'queued'
  | 'processing'
  | 'streaming'
  | 'awaiting-confirmation'
  | 'success'
  | 'error'
  | 'cancelled'
