/**
 * Declarations for @convui/ui public API (copied to `dist/index.d.ts` on build).
 *
 * Props, emits and slots mirror the Vue SFC implementations. Consistency with
 * the SFCs is enforced by `tests/declarations.test.ts` (type-level comparison
 * through vue-tsc + slot-name scan); consumer usage is enforced by the
 * `@convui/api-contracts` fixtures against the compiled entrypoint.
 * Appearance is unchanged by these declarations.
 */
/* eslint-disable @typescript-eslint/no-empty-object-type -- `{}` mirrors Vue's DefineComponent defaults ("no emits / no slots / no bindings"); `Record<string, never>` would add index signatures to `$props`. */
import type { BlockRegistry } from '@convui/core'
import type {
  ActionItem,
  ActionsBlock as ActionsBlockModel,
  Block,
  ChecklistBlock as ChecklistBlockModel,
  ConfirmationBlock as ConfirmationBlockModel,
  CustomBlock as CustomBlockModel,
  FallbackBlock as FallbackBlockModel,
  ListBlock as ListBlockModel,
  MarkdownBlock as MarkdownBlockModel,
  Message,
  ProgressBlock as ProgressBlockModel,
  StatsBlock as StatsBlockModel,
  TableBlock as TableBlockModel,
  TextBlock as TextBlockModel,
} from '@convui/protocol'
import type { BlockComponentRegistry, MessageInteraction } from '@convui/vue'
import type { z } from 'zod'
import type {
  ComponentOptionsMixin,
  DefineComponent,
  EmitsOptions,
  EmitsToProps,
  PublicProps,
  SlotsType,
  VNodeChild,
} from 'vue'

export declare const UI_PACKAGE: '@convui/ui'

export declare const THEME_CLASS: 'convui-theme'
export declare const THEME_VARIANTS: {
  readonly default: 'convui-theme--default'
  readonly dark: 'convui-theme--dark'
}
export type ThemeName = keyof typeof THEME_VARIANTS
export declare function themeClassNames(theme?: ThemeName): string

/**
 * Register the styled protocol block components. Pass a registry for isolation; without
 * one the process-wide default registry is mutated (shared by every request in SSR).
 */
export declare function installDefaultBlockComponents(
  registry?: BlockComponentRegistry,
): BlockComponentRegistry

/**
 * Component type shaped like vue-tsc's output for `<script setup>` SFCs:
 * typed props, emits (as `onX` listener props) and slots for templates, `h()`
 * and TSX consumers.
 */
type ConvuiComponent<
  Props extends object,
  Emits extends EmitsOptions = {},
  Slots extends Record<string, unknown> = {},
  Exposed extends object = {},
> = DefineComponent<
  Props,
  Exposed,
  {},
  {},
  {},
  ComponentOptionsMixin,
  ComponentOptionsMixin,
  Emits,
  string,
  PublicProps,
  Readonly<Props> & Readonly<EmitsToProps<Emits>>,
  {},
  SlotsType<Slots>
>

/** Slot without slot props. */
export type EmptySlot = (props: Record<string, never>) => VNodeChild

/** Shell / chrome */
export type ConversationProps = {
  theme?: ThemeName
  /** Host composition pattern (visual shell only). */
  composition?: 'embedded' | 'floating' | 'fullscreen' | 'split' | 'inline'
}
export type ConversationSlots = {
  header?: EmptySlot
  /** Message area; falls back to the default slot. */
  messages?: EmptySlot
  default?: EmptySlot
  composer?: EmptySlot
  footer?: EmptySlot
}
export declare const Conversation: ConvuiComponent<ConversationProps, {}, ConversationSlots>

export type MessageListProps = {
  messages?: readonly Message[]
  labelledBy?: string
  autoScroll?: boolean
  stickThreshold?: number
  /**
   * Host-driven: a response is streaming into the last message. The log is not live
   * while true; when it turns false the finished response is announced once.
   */
  streaming?: boolean
  /** Text announced when a streamed response finishes (default: its plain text). */
  announcement?: (message: Message) => string
}
export type MessageListSlots = {
  /** Rendered when `messages` is empty. */
  empty?: EmptySlot
  /** Per-message renderer; falls back to the default slot. */
  message?: (props: { message: Message }) => VNodeChild
  /**
   * Per-message fallback (`message` set), or content when the list is empty
   * and no `empty` slot is provided (`message` absent).
   */
  default?: (props: { message?: Message }) => VNodeChild
}
export type MessageListExposed = {
  /** Force scroll to the latest message (ignores stick-to-bottom pause). */
  scrollToBottom: () => Promise<void>
  /** Whether the list is currently pinned near the bottom. */
  isFollowing: () => boolean
}
export declare const MessageList: ConvuiComponent<
  MessageListProps,
  {},
  MessageListSlots,
  MessageListExposed
>

export type MessageProps = {
  message: Message
  showRole?: boolean
  /** Host-owned state by block id, for generative blocks that accept `hostState`. */
  blockStates?: Readonly<Record<string, GenerativeHostState>>
  /** Visible role labels in the header, for localization. */
  roleLabels?: Readonly<Partial<Record<Message['role'], string>>>
}
export type MessageEmits = {
  action: (item: ActionItem, block: Block) => void
  confirm: (block: Block) => void
  cancel: (block: Block) => void
  /** UI intent from a custom block. Never an action request or consent by itself. */
  interaction: (interaction: MessageInteraction, block: Block) => void
}
export type MessageSlots = {
  header?: (props: { message: Message; role: Message['role'] }) => VNodeChild
  /** Replaces the whole message body. */
  default?: (props: { message: Message }) => VNodeChild
  /** Per-block renderer inside the default body. */
  block?: (props: { block: Block; message: Message }) => VNodeChild
}
export declare const Message: ConvuiComponent<MessageProps, MessageEmits, MessageSlots>

export type ComposerProps = {
  modelValue?: string
  disabled?: boolean
  placeholder?: string
  sendLabel?: string
  stopLabel?: string
  attachLabel?: string
  streaming?: boolean
  compact?: boolean
  error?: string | boolean
  /**
   * When true, shows Attach only if the host provides `@attach` or `#attach`.
   * Without host integration the control is omitted.
   */
  showAttach?: boolean
  /** Auto-grow ceiling in rows; values below 1 clamp to 1. */
  maxRows?: number
  /** Accessible name of the message field (visually hidden label). Default `'Message'`. */
  inputLabel?: string
  /** Clear the draft after `submit` (default true); false keeps it until the host clears it. */
  clearOnSubmit?: boolean
}
export type ComposerEmits = {
  'update:modelValue': (value: string) => void
  submit: (value: string) => void
  stop: () => void
  attach: () => void
}
export type ComposerSlots = {
  /** Visible content of the send IconButton (defaults to the send icon). */
  'send-label'?: EmptySlot
  /** Visible content of the stop IconButton (defaults to the stop icon). */
  'stop-label'?: EmptySlot
  /** Attachment chips / AttachmentComposer list above the prompt. */
  attachments?: EmptySlot
  /** Replaces the default Attach control in the toolbar. */
  attach?: EmptySlot
  /** Extra toolbar content between attach and the primary action. */
  'toolbar-extra'?: EmptySlot
}
export declare const Composer: ConvuiComponent<ComposerProps, ComposerEmits, ComposerSlots>

export type StreamingIndicatorProps = { label?: string }
export declare const StreamingIndicator: ConvuiComponent<StreamingIndicatorProps>

export type ErrorStateProps = {
  title?: string
  message?: string
  error?: Error | string | null
}
export type ErrorStateSlots = {
  /** Replaces title and detail. */
  default?: EmptySlot
  /** Retry control (ErrorState emits no events; render your own button). */
  retry?: EmptySlot
  /** Additional actions; used when `retry` is not provided. */
  actions?: EmptySlot
}
export declare const ErrorState: ConvuiComponent<ErrorStateProps, {}, ErrorStateSlots>

export type EmptyStateProps = {
  title?: string
  description?: string
  /** Heading level of the title, to fit the host page outline (2–6). Default 2. */
  headingLevel?: 2 | 3 | 4 | 5 | 6
}
export type EmptyStateSlots = {
  /** Replaces title and description. */
  default?: EmptySlot
  action?: EmptySlot
}
export declare const EmptyState: ConvuiComponent<EmptyStateProps, {}, EmptyStateSlots>

export type ButtonProps = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  state?: 'default' | 'focus' | 'disabled' | 'loading'
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  /** Native form fields: submitted with the form when this button submits it. */
  name?: string
  value?: string
  /** Id of the `<form>` this button belongs to, when it is outside the form. */
  form?: string
  loadingLabel?: string
  /** Popup trigger state (e.g. a Menu): rendered as `aria-expanded`. */
  expanded?: boolean
  /** Kind of popup this control opens: rendered as `aria-haspopup`. */
  hasPopup?: 'menu' | 'listbox' | 'dialog' | boolean
  /** Id of the element this control opens or controls: `aria-controls`. */
  controls?: string
  /** Toggle buttons only: rendered as `aria-pressed`. */
  pressed?: boolean
  /** Bundled icon rendered before the label (decorative). */
  iconStart?: IconName
  /** Bundled icon rendered after the label (decorative). */
  iconEnd?: IconName
}
export type ButtonSlots = {
  /**
   * Button label. The content row (icons + label) alone decides the width. While
   * `state` is `loading` it stays in the layout but is hidden (`visibility: hidden`,
   * out of the accessibility tree) and the spinner + `loadingLabel` are laid over it,
   * clipped to the same box: the width never changes, in either direction.
   */
  default?: EmptySlot
  /** Replaces the `iconStart` icon. */
  'icon-start'?: EmptySlot
  /** Replaces the `iconEnd` icon. */
  'icon-end'?: EmptySlot
}
export declare const Button: ConvuiComponent<ButtonProps, {}, ButtonSlots>

export type TextFieldProps = {
  modelValue?: string
  label: string
  placeholder?: string
  description?: string
  error?: string
  disabled?: boolean
  /**
   * Forces a visual state for documentation and specimens. Real interaction
   * states (focus, filled) come from the input itself; `error` and `disabled`
   * here behave like the `error` / `disabled` props.
   */
  state?: 'empty' | 'filled' | 'focus' | 'error' | 'disabled'
  /** Native input type (text-like types only). */
  type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url'
  /** Native form field name. */
  name?: string
  autocomplete?: string
  required?: boolean
  readonly?: boolean
  /** Decorative icon before the value. */
  iconStart?: IconName
  /** Decorative icon after the value. */
  iconEnd?: IconName
}
export type TextFieldEmits = {
  'update:modelValue': (value: string) => void
}
export type TextFieldSlots = {
  /** Replaces the `iconStart` icon (decorative). */
  'icon-start'?: EmptySlot
  /** Replaces the `iconEnd` icon (e.g. a decorative validation mark). */
  'icon-end'?: EmptySlot
}
/**
 * Native input attributes (`name`, `type`, `autocomplete`, `required`, `id`, …) fall
 * through to the `<input>`; `class` and `style` stay on the root.
 */
export declare const TextField: ConvuiComponent<TextFieldProps, TextFieldEmits, TextFieldSlots>

export type StatusBadgeProps = {
  status?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  /**
   * Optional decorative icon: an icon name, or `true` for the tone's default
   * (neutral/info → info, success → check, warning/danger → alert).
   * The text always carries the meaning; color and icon only reinforce it.
   */
  icon?: IconName | boolean
}
export type StatusBadgeSlots = {
  /** Badge text (required for meaning: never communicate status by color alone). */
  default?: EmptySlot
  /** Replaces the icon (decorative). */
  icon?: EmptySlot
}
export declare const StatusBadge: ConvuiComponent<StatusBadgeProps, {}, StatusBadgeSlots>

export type SelectionProps = {
  modelValue?: boolean
  type?: 'checkbox' | 'radio'
  label: string
  name?: string
  /** Submitted with the form when checked (native default: `on`). */
  value?: string
  required?: boolean
  disabled?: boolean
}
export type SelectionEmits = {
  /** Emits the input's `checked` state. */
  'update:modelValue': (value: boolean) => void
}
/**
 * Native input attributes (`value`, `required`, `form`, `id`, …) fall through to the
 * `<input>`; `class` and `style` stay on the root label. The input stays controlled
 * by `modelValue`.
 */
export declare const Selection: ConvuiComponent<SelectionProps, SelectionEmits>

export type MenuItem = {
  label: string
  value: string
  disabled?: boolean
  /** Decorative icon before the label. */
  icon?: IconName
}
export type MenuProps = {
  items: readonly MenuItem[]
  /** Accessible name of the menu (use `aria-labelledby` as a fall-through alternative). */
  label?: string
}
export type MenuEmits = {
  /** Emits the selected item's `value`. */
  select: (value: string) => void
  /** Escape or Tab: the host should close the menu and return focus to its trigger. */
  close: () => void
}
export type MenuExposed = {
  /** Moves focus into the menu (call after opening it). */
  focus: (position?: 'first' | 'last') => Promise<void>
}
/** ARIA menu: roving focus, Arrow keys, Home/End, typeahead, Escape/Tab emit `close`. */
export declare const Menu: ConvuiComponent<MenuProps, MenuEmits, {}, MenuExposed>

export type SkeletonProps = {
  /** Number of placeholder lines (default 3; clamped to 1–50). */
  lines?: number
  /** Adds a shorter heading bar above the lines. */
  title?: boolean
  /** Accessible name of the loading region. */
  label?: string
  /** Opacity pulse (1800ms). Always off under `prefers-reduced-motion`. */
  animated?: boolean
}
export declare const Skeleton: ConvuiComponent<SkeletonProps>

/** Approximate geometry for host-controlled protocol block fetch loading. */
export type ProtocolBlockSkeletonKind =
  | 'text'
  | 'markdown'
  | 'stats'
  | 'list'
  | 'table'
  | 'progress'
  | 'checklist'
  | 'actions'
  | 'confirmation'
  | 'fallback'
  | 'custom'
  | 'mixed'

export type ProtocolBlockSkeletonProps = {
  /** Approximate geometry for the block that will replace this placeholder. */
  kind?: ProtocolBlockSkeletonKind
  /** Opacity pulse (1800ms). Always off under `prefers-reduced-motion`. */
  animated?: boolean
  /** Accessible name of the loading region. */
  label?: string
}
/** Host-controlled fetch-loading geometry for protocol blocks (no protocol schema field). */
export declare const ProtocolBlockSkeleton: ConvuiComponent<ProtocolBlockSkeletonProps>

export type IconButtonProps = {
  variant?: 'ghost' | 'outline' | 'solid'
  /** 32 px (dense desktop), 40 px (default) or 48 px (touch). */
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  /** Required accessible name. A Tooltip may repeat it, never replace it. */
  label: string
  /** Bundled icon, sized to the button (16 / 20 / 24 px). The default slot wins. */
  icon?: IconName
  type?: 'button' | 'submit' | 'reset'
  /** Popup trigger state (e.g. a Menu): rendered as `aria-expanded`. */
  expanded?: boolean
  /** Kind of popup this control opens: rendered as `aria-haspopup`. */
  hasPopup?: 'menu' | 'listbox' | 'dialog' | boolean
  /** Id of the element this control opens or controls: `aria-controls`. */
  controls?: string
  /** Toggle buttons only: rendered as `aria-pressed`. */
  pressed?: boolean
}
export type IconButtonSlots = {
  /** Icon content (decorative; the accessible name comes from `label`). */
  default?: EmptySlot
}
export declare const IconButton: ConvuiComponent<IconButtonProps, {}, IconButtonSlots>

export type TooltipProps = {
  text: string
  /** Preferred side; flips automatically when there is no room. */
  placement?: 'top' | 'bottom'
  /** Delay before showing on hover, in ms (focus shows immediately). */
  openDelay?: number
  /** Grace period before hiding, so the pointer can move onto the tooltip. */
  closeDelay?: number
  disabled?: boolean
}
export type TooltipSlots = {
  /**
   * The trigger (one focusable element with its own accessible name). Without it the
   * tooltip renders as a static bubble, e.g. for specimens.
   */
  default?: (props: { id: string; describedBy: string }) => VNodeChild
}
export type TooltipExposed = {
  show: () => Promise<void>
  hide: () => void
}
export declare const Tooltip: ConvuiComponent<TooltipProps, {}, TooltipSlots, TooltipExposed>

export type IconName =
  | 'send'
  | 'stop'
  | 'retry'
  | 'check'
  | 'close'
  | 'alert'
  | 'user'
  | 'conversation'
  | 'code'
  | 'report'
  | 'chevron-right'
  | 'copy'
  | 'tool'
  | 'system'
  | 'minus'
  | 'info'

export type IconProps = {
  name: IconName
  size?: 'sm' | 'md' | 'lg'
  /**
   * Accessible name. Omit for decorative icons (hidden from assistive
   * technology); set it only when the icon alone carries meaning.
   */
  label?: string
}
export declare const Icon: ConvuiComponent<IconProps>

/** Conversation presentation components (F04) */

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

export type MessageBubbleProps = {
  variant?: 'user' | 'assistant' | 'system' | 'tool'
  /** Defaults from `variant`: user → outgoing, otherwise incoming. */
  side?: 'incoming' | 'outgoing'
  appearance?: 'filled' | 'outline' | 'plain'
  /** Controls the directional corner radius (Figma grouping). */
  group?: 'single' | 'continued'
  status?: 'default' | 'streaming' | 'completed' | 'error' | 'cancelled'
  author?: string
  /** Host-preformatted display string (rendered as a span, not a datetime). */
  timestamp?: string
  /** CSS length applied as `--convui-message-bubble-max-width`. */
  maxWidth?: string
}
export type MessageBubbleSlots = {
  default?: EmptySlot
  meta?: EmptySlot
  actions?: EmptySlot
  status?: EmptySlot
  header?: EmptySlot
}
export declare const MessageBubble: ConvuiComponent<MessageBubbleProps, {}, MessageBubbleSlots>

export type MessageActionsProps = {
  actions?: readonly MessageActionItem[]
  density?: 'icon' | 'labeled'
  disabled?: boolean
  moreLabel?: string
  /** Accessible name of the toolbar. Default `'Message actions'`. */
  label?: string
}
export type MessageActionsEmits = {
  action: (item: MessageActionItem) => void
}
export type MessageActionsSlots = {
  default?: EmptySlot
}
export declare const MessageActions: ConvuiComponent<
  MessageActionsProps,
  MessageActionsEmits,
  MessageActionsSlots
>

export type AttachmentComposerProps = {
  modelValue?: readonly AttachmentItem[]
  multiple?: boolean
  accept?: string
  maxFiles?: number
  maxFileSize?: number
  disabled?: boolean
  dragAndDrop?: boolean
  attachLabel?: string
  inputLabel?: string
  embedded?: boolean
  hideTrigger?: boolean
  /** Accessible name of the attachment list. Default `'Attachments'`. */
  listLabel?: string
  /** Verb of each remove button; the file name is appended. Default `'Remove'`. */
  removeLabel?: string
  /** Hint next to the Attach button with drag and drop. Default `'or drop files here'`. */
  dropHint?: string
}
export type AttachmentComposerEmits = {
  'update:modelValue': (items: AttachmentItem[]) => void
  add: (items: AttachmentItem[]) => void
  remove: (id: string) => void
  reject: (payload: {
    code: 'type' | 'size' | 'count' | 'disabled'
    message: string
    files: File[]
  }) => void
}
export type AttachmentComposerSlots = {
  default?: EmptySlot
  item?: (props: { item: AttachmentItem; remove: () => void }) => VNodeChild
}
export type AttachmentComposerExposed = {
  /** Opens the hidden file input (no-op when disabled). */
  openPicker: () => void
}
export declare const AttachmentComposer: ConvuiComponent<
  AttachmentComposerProps,
  AttachmentComposerEmits,
  AttachmentComposerSlots,
  AttachmentComposerExposed
>

export type SuggestionsProps = {
  items: readonly SuggestionItem[]
  variant?: 'list' | 'chips' | 'cards'
  heading?: string
  disabled?: boolean
}
export type SuggestionsEmits = {
  select: (item: SuggestionItem) => void
}
export type SuggestionsSlots = {
  default?: EmptySlot
  item?: (props: { item: SuggestionItem }) => VNodeChild
  heading?: EmptySlot
}
export declare const Suggestions: ConvuiComponent<
  SuggestionsProps,
  SuggestionsEmits,
  SuggestionsSlots
>

export type ExecutionStateProps = {
  state: ExecutionStateValue
  label?: string
  description?: string
  /** Determinate progress 0–100; omit or null for no bar fill value. */
  progress?: number | null
  /** Show an indeterminate bar (do not invent percentages). */
  indeterminate?: boolean
  showCancel?: boolean
  showRetry?: boolean
  cancelLabel?: string
  retryLabel?: string
}
export type ExecutionStateEmits = {
  cancel: () => void
  retry: () => void
}
export type ExecutionStateSlots = {
  default?: EmptySlot
  icon?: EmptySlot
  actions?: EmptySlot
}
export declare const ExecutionState: ConvuiComponent<
  ExecutionStateProps,
  ExecutionStateEmits,
  ExecutionStateSlots
>

export type ChatLauncherProps = {
  open?: boolean
  shape?: 'icon' | 'label'
  label?: string
  closeLabel?: string
  disabled?: boolean
  unreadCount?: number
  placement?: 'inline' | 'fixed-end' | 'fixed-start'
  /** Id of the controlled chat surface (`aria-controls`). */
  controls?: string
  /** Accessible name suffix with unread messages; `{count}` is the badge text. */
  unreadLabel?: string
}
export type ChatLauncherEmits = {
  'update:open': (open: boolean) => void
  toggle: (open: boolean) => void
}
export type ChatLauncherSlots = {
  icon?: EmptySlot
  'close-icon'?: EmptySlot
}
export declare const ChatLauncher: ConvuiComponent<
  ChatLauncherProps,
  ChatLauncherEmits,
  ChatLauncherSlots
>

export type FloatingConversationProps = {
  /** Controlled open state; omit for uncontrolled. */
  modelValue?: boolean
  /** Uncontrolled initial open (ignored when `modelValue` is provided). */
  defaultOpen?: boolean
  unreadCount?: number
  disabled?: boolean
  theme?: ThemeName
  placement?: 'fixed-start' | 'fixed-end' | 'contained'
  closeOnEscape?: boolean
  /** Non-modal outside dismiss (default off). */
  closeOnOutside?: boolean
  launcherLabel?: string
  closeLabel?: string
  /** Id for the panel (`aria-controls`); auto-generated when omitted. */
  panelId?: string
  /** Accessible name of the panel region. Default `'Conversation'`. */
  panelLabel?: string
  /** Move focus into the panel when the launcher opens it. Default true. */
  focusOnOpen?: boolean
}
export type FloatingConversationEmits = {
  'update:modelValue': (open: boolean) => void
  open: () => void
  close: () => void
}
export type FloatingConversationSlots = {
  header?: EmptySlot
  messages?: EmptySlot
  default?: EmptySlot
  composer?: EmptySlot
  footer?: EmptySlot
  'launcher-icon'?: EmptySlot
  'launcher-close-icon'?: EmptySlot
}
export declare const FloatingConversation: ConvuiComponent<
  FloatingConversationProps,
  FloatingConversationEmits,
  FloatingConversationSlots
>

/** Block renderers */
export type BlockComponentProps<TBlock extends Block> = { block: TBlock }

export declare const TextBlock: ConvuiComponent<BlockComponentProps<TextBlockModel>>
export declare const MarkdownBlock: ConvuiComponent<BlockComponentProps<MarkdownBlockModel>>
export declare const StatsBlock: ConvuiComponent<BlockComponentProps<StatsBlockModel>>
export declare const ListBlock: ConvuiComponent<BlockComponentProps<ListBlockModel>>
export type TableBlockProps = BlockComponentProps<TableBlockModel> & {
  /** Accessible name of the table and its scrollable region. Default `'Table'`. */
  label?: string
}
export declare const TableBlock: ConvuiComponent<TableBlockProps>
export declare const ProgressBlock: ConvuiComponent<BlockComponentProps<ProgressBlockModel>>
export declare const ChecklistBlock: ConvuiComponent<BlockComponentProps<ChecklistBlockModel>>

export type ActionsBlockEmits = {
  action: (item: ActionItem) => void
}
export type ActionsBlockProps = BlockComponentProps<ActionsBlockModel> & {
  /** Host-owned state (also read from `Message` `block-states`). */
  hostState?: ActionsHostState
}
export declare const ActionsBlock: ConvuiComponent<ActionsBlockProps, ActionsBlockEmits>

export type ConfirmationBlockEmits = {
  confirm: () => void
  cancel: () => void
}
export type ConfirmationBlockProps = BlockComponentProps<ConfirmationBlockModel> & {
  /** Host-owned state (also read from `Message` `block-states`). */
  hostState?: ConfirmationHostState
}
export declare const ConfirmationBlock: ConvuiComponent<
  ConfirmationBlockProps,
  ConfirmationBlockEmits
>

export declare const FallbackBlock: ConvuiComponent<BlockComponentProps<FallbackBlockModel>>

export type CustomBlockSlots = {
  /** Host renderer for the (untrusted, already schema-checked) payload. */
  default?: (props: { block: CustomBlockModel; payload: unknown }) => VNodeChild
}
export type CustomBlockProps = BlockComponentProps<CustomBlockModel> & {
  /** Development aid: show the block name and a JSON preview. Default false. */
  showPreview?: boolean
  /** Text shown when no renderer is registered and the preview is off. */
  fallbackLabel?: string
}
export declare const CustomBlock: ConvuiComponent<CustomBlockProps, {}, CustomBlockSlots>

/** Generative UI (F06) — custom blocks via `type: 'custom'` + `data.name`. */
export declare const GENERATIVE_BLOCK_NAMES: readonly [
  'entity-card',
  'chart',
  'form',
  'choice',
  'attachment',
  'references',
  'steps',
  'approval',
  'schedule',
  'data-table',
  'custom-renderer',
]
export type GenerativeBlockName = (typeof GENERATIVE_BLOCK_NAMES)[number]
export declare function isGenerativeBlockName(value: string): value is GenerativeBlockName

export type EntityCardPayload = {
  kind: 'project' | 'service'
  title: string
  subtitle?: string
  fields: { label: string; value: string }[]
  action?: { id: string; label: string }
}
export type ChartPayload = {
  title: string
  subtitle?: string
  points: { label: string; value: number }[]
  summary?: string
  maxBars?: number
}
export type FormPayload = {
  title: string
  description?: string
  fields: {
    id: string
    label: string
    type?: 'text' | 'email'
    value?: string
    required?: boolean
    disabled?: boolean
  }[]
  submitLabel?: string
  cancelLabel?: string
  doneLabel?: string
  state?: 'ready' | 'invalid' | 'submitted'
  errors?: Record<string, string>
  successMessage?: string
}
export type ChoicePayload = {
  title: string
  description?: string
  mode: 'single' | 'multiple'
  options: { id: string; label: string; description?: string; disabled?: boolean }[]
  selected?: string[]
  continueLabel?: string
  invalid?: boolean
  invalidMessage?: string
}
export type AttachmentPayload = {
  title?: string
  description?: string
  state: 'empty' | 'uploading' | 'ready' | 'failed'
  items?: { id: string; name: string; sizeLabel?: string; progress?: number; error?: string }[]
  acceptHint?: string
  browseLabel?: string
  emptyMessage?: string
}
export type ReferencesPayload = {
  title?: string
  /** Helper count line under the title (defaults to “N references used…”). */
  helper?: string
  items: { id?: string; title: string; description?: string; source?: string; url?: string }[]
}
export type StepsPayload = {
  title?: string
  /** Optional “Step N of M” override. */
  progressLabel?: string
  steps: {
    id?: string
    label: string
    description?: string
    status: 'pending' | 'current' | 'complete'
  }[]
}
export type ApprovalPayload = {
  state: 'pending' | 'approved' | 'rejected'
  title: string
  message?: string
  detail?: {
    code: string
    meta?: string | Record<string, string | number | boolean>
  }
  approvedMessage?: string
  rejectedMessage?: string
  approveLabel?: string
  rejectLabel?: string
  doneLabel?: string
  reviseLabel?: string
  actionId?: string
}
export type SchedulePayload = {
  title?: string
  description?: string
  timezoneLabel?: string
  monthLabel?: string
  weekdays?: string[]
  days?: { date: string; label: string; available?: boolean; selected?: boolean }[]
  times?: { id: string; label: string; selected?: boolean; disabled?: boolean }[]
  timesLabel?: string
  confirmLabel?: string
  items?: { id?: string; title: string; whenLabel: string; meta?: string }[]
  emptyMessage?: string
}
export type DataTablePayload = {
  title?: string
  columns: string[]
  rows: (string | number | boolean | null)[][]
  caption?: string
  resultSummary?: string
  filterLabel?: string
  sortLabel?: string
  filters?: { id: string; label: string }[]
  sorts?: { id: string; label: string }[]
  pageLabel?: string
  hasNext?: boolean
  nextLabel?: string
  statusTokens?: Record<string, 'success' | 'warning' | 'danger' | 'muted' | 'info'>
}
export type CustomRendererPayload = {
  title?: string
  description?: string
  name?: string
  note?: string
  preview?: string
}

export type GenerativePayloadMap = {
  'entity-card': EntityCardPayload
  chart: ChartPayload
  form: FormPayload
  choice: ChoicePayload
  attachment: AttachmentPayload
  references: ReferencesPayload
  steps: StepsPayload
  approval: ApprovalPayload
  schedule: SchedulePayload
  'data-table': DataTablePayload
  'custom-renderer': CustomRendererPayload
}

export declare const entityCardSchema: z.ZodType<EntityCardPayload>
export declare const chartSchema: z.ZodType<ChartPayload>
export declare const formSchema: z.ZodType<FormPayload>
export declare const choiceSchema: z.ZodType<ChoicePayload>
export declare const attachmentSchema: z.ZodType<AttachmentPayload>
export declare const referencesSchema: z.ZodType<ReferencesPayload>
export declare const stepsSchema: z.ZodType<StepsPayload>
export declare const approvalSchema: z.ZodType<ApprovalPayload>
export declare const scheduleSchema: z.ZodType<SchedulePayload>
export declare const dataTableSchema: z.ZodType<DataTablePayload>
export declare const customRendererSchema: z.ZodType<CustomRendererPayload>
export declare const generativeSchemas: {
  readonly [K in GenerativeBlockName]: z.ZodType<GenerativePayloadMap[K]>
}

export type ParseGenerativeSuccess<TName extends GenerativeBlockName> = {
  ok: true
  data: GenerativePayloadMap[TName]
}
export type ParseGenerativeFailure = { ok: false; data: undefined }
export type ParseGenerativeResult<TName extends GenerativeBlockName> =
  ParseGenerativeSuccess<TName> | ParseGenerativeFailure

export declare function parseGenerativePayload<TName extends GenerativeBlockName>(
  name: TName,
  payload: unknown,
): ParseGenerativeResult<TName>

export type RegisterGenerativeBlocksOptions = {
  blockRegistry: BlockRegistry
  blockComponents: BlockComponentRegistry
  /** Only these names are registered; an empty list registers none. Omit for all. */
  include?: readonly GenerativeBlockName[]
  /**
   * What to do when a name already has a different schema or component:
   * `error` (default) throws before registering anything, `skip` keeps the
   * consumer registration, `replace` overwrites schema and component.
   */
  onConflict?: 'error' | 'skip' | 'replace'
}
export type RegisterGenerativeBlocksResult = {
  registered: readonly GenerativeBlockName[]
  skipped: readonly GenerativeBlockName[]
}
export declare function registerGenerativeBlocks(
  options: RegisterGenerativeBlocksOptions,
): RegisterGenerativeBlocksResult

/** Intents each interactive generative block emits as `interaction`. */
type GenerativeIntentMap = {
  form:
    | { intent: 'submit'; payload: { values: Record<string, string> } }
    | { intent: 'cancel' }
    | { intent: 'done' }
  choice:
    | { intent: 'select'; payload: { selected: string[] } }
    | { intent: 'commit'; payload: { selected: string[] } }
  attachment:
    | { intent: 'browse' }
    | { intent: 'cancel'; payload: { itemId?: string | undefined } }
    | { intent: 'remove'; payload: { itemId: string } }
    | { intent: 'retry'; payload: { itemId?: string | undefined } }
  approval:
    | { intent: 'approve'; payload: { invocationId: string } }
    | { intent: 'reject'; payload: { invocationId: string } }
    | { intent: 'done' }
    | { intent: 'revise' }
  schedule:
    | { intent: 'select-date'; payload: { date: string } }
    | { intent: 'select-time'; payload: { timeId: string } }
    | { intent: 'confirm'; payload: { date: string; timeId?: string | undefined } }
  'data-table':
    | { intent: 'filter'; payload: { filterId?: string | undefined } }
    | { intent: 'sort'; payload: { sortId?: string | undefined } }
    | { intent: 'next' }
}
export type InteractiveGenerativeBlockName = keyof GenerativeIntentMap
export type GenerativeIntent<TName extends InteractiveGenerativeBlockName> =
  GenerativeIntentMap[TName]

/** Typed interaction with block and message identity, discriminated by `name` and `intent`. */
export type GenerativeInteraction = {
  [K in InteractiveGenerativeBlockName]: GenerativeIntent<K> & {
    messageId: string
    blockId: string
    name: K
  }
}[InteractiveGenerativeBlockName]

export type ParseGenerativeInteractionResult =
  { ok: true; interaction: GenerativeInteraction } | { ok: false; reason: string }

/**
 * Validate an interaction received from `Message` against the block the host
 * holds for that id. Success means well-formed and consistent, never authorized.
 */
export declare function parseGenerativeInteraction(
  value: MessageInteraction,
  block: Block,
): ParseGenerativeInteractionResult

/** Lifecycle of a form submission, as decided by the host. */
export type FormHostState = {
  status: 'ready' | 'submitting' | 'invalid' | 'submitted' | 'error'
  /** Success text (`submitted`) or form-level error (`invalid` / `error`). */
  message?: string
  /** Field errors by field id. */
  errors?: Record<string, string>
}
/**
 * State of an approval, derived by the host from `ActionRegistry` results.
 * `pending` and `executing` require the invocation the decision is bound to.
 */
/**
 * Text the host writes for a consent screen, from its own registry entry. When present
 * it is the authoritative description and replaces the payload button labels.
 */
export type ConsentHostText = {
  summary?: string
  approveLabel?: string
  rejectLabel?: string
}
export type ApprovalHostState =
  | ({ status: 'pending' | 'executing'; invocationId: string; message?: string } & ConsentHostText)
  | { status: 'approved' | 'rejected' | 'error'; invocationId?: string; message?: string }
/** State of a protocol ConfirmationBlock, decided by the host. */
export type ConfirmationHostState =
  | {
      status: 'pending' | 'executing'
      summary?: string
      confirmLabel?: string
      cancelLabel?: string
    }
  | { status: 'confirmed' | 'cancelled' | 'error'; message?: string }
/** State of a protocol ActionsBlock, decided by the host. */
export type ActionsHostState = {
  status: 'ready' | 'executing' | 'done' | 'error'
  actionId?: string
  message?: string
}
/** The user's answer to a Choice block, as recorded by the host. */
export type ChoiceHostState = { selected: string[] }
/** The user's slot in a Schedule block, as recorded by the host. */
export type ScheduleHostState = { date?: string; timeId?: string }
/** State accepted by `Message` `block-states`, keyed by block id. */
export type GenerativeHostState =
  | FormHostState
  | ApprovalHostState
  | ConfirmationHostState
  | ActionsHostState
  | ChoiceHostState
  | ScheduleHostState

export type GenerativeBlockProps<TPayload> = {
  block?: CustomBlockModel
  data?: TPayload
}

export type EntityCardEmits = {
  action: (item: ActionItem) => void
}
export declare const EntityCard: ConvuiComponent<
  GenerativeBlockProps<EntityCardPayload>,
  EntityCardEmits
>

export declare const Chart: ConvuiComponent<GenerativeBlockProps<ChartPayload>>

export type FormEmits = {
  submit: (values: Record<string, string>) => void
  cancel: () => void
  done: () => void
  action: (item: ActionItem) => void
  interaction: (intent: GenerativeIntent<'form'>) => void
}
export type FormProps = GenerativeBlockProps<FormPayload> & {
  /**
   * Host answer to the submission. Any status, `ready` included, replaces the
   * payload `state`, `errors` and `successMessage`.
   */
  hostState?: FormHostState
  /** Milliseconds to wait for a host answer before the form can be sent again. */
  submitTimeout?: number
}
export declare const Form: ConvuiComponent<FormProps, FormEmits>

export type ChoiceEmits = {
  'update:selected': (ids: string[]) => void
  commit: (ids: string[]) => void
  interaction: (intent: GenerativeIntent<'choice'>) => void
}
export type ChoiceProps = GenerativeBlockProps<ChoicePayload> & {
  /** The user's selection as recorded by the host; wins over the payload `selected`. */
  hostState?: ChoiceHostState
}
export declare const Choice: ConvuiComponent<ChoiceProps, ChoiceEmits>

export type AttachmentBlockEmits = {
  browse: () => void
  cancel: () => void
  retry: () => void
  remove: (id: string) => void
  interaction: (intent: GenerativeIntent<'attachment'>) => void
}
export declare const AttachmentBlock: ConvuiComponent<
  GenerativeBlockProps<AttachmentPayload>,
  AttachmentBlockEmits
>

export declare const References: ConvuiComponent<GenerativeBlockProps<ReferencesPayload>>
export declare const Steps: ConvuiComponent<GenerativeBlockProps<StepsPayload>>

export type ApprovalEmits = {
  approve: () => void
  reject: () => void
  done: () => void
  revise: () => void
  interaction: (intent: GenerativeIntent<'approval'>) => void
}
export type ApprovalProps = GenerativeBlockProps<ApprovalPayload> & {
  /**
   * State the host derived from its ActionRegistry. Only this can show an
   * approval as approved, rejected or bound to an invocation.
   */
  hostState?: ApprovalHostState
}
export declare const Approval: ConvuiComponent<ApprovalProps, ApprovalEmits>

export type ScheduleEmits = {
  'select-date': (date: string) => void
  'select-time': (id: string) => void
  /** Slot chosen in the UI. Not a ConfirmationBlock answer. */
  confirm: () => void
  interaction: (intent: GenerativeIntent<'schedule'>) => void
}
export type ScheduleProps = GenerativeBlockProps<SchedulePayload> & {
  /** The user's date and time as recorded by the host; wins over payload `selected`. */
  hostState?: ScheduleHostState
}
export declare const Schedule: ConvuiComponent<ScheduleProps, ScheduleEmits>

export type DataTableEmits = {
  filter: (id?: string) => void
  sort: (id?: string) => void
  next: () => void
  interaction: (intent: GenerativeIntent<'data-table'>) => void
}
export declare const DataTable: ConvuiComponent<
  GenerativeBlockProps<DataTablePayload>,
  DataTableEmits
>
export declare const CustomRenderer: ConvuiComponent<GenerativeBlockProps<CustomRendererPayload>>

/** Approximate geometry for host-controlled generative block fetch loading. */
export type GenerativeBlockSkeletonKind = GenerativeBlockName

export type GenerativeBlockSkeletonProps = {
  /** Approximate geometry for the generative block that will replace this placeholder. */
  kind?: GenerativeBlockSkeletonKind
  /** Opacity pulse (1800ms). Always off under `prefers-reduced-motion`. */
  animated?: boolean
  /** Accessible name of the loading region. */
  label?: string
}
/** Host-controlled fetch-loading geometry for generative blocks (no protocol schema field). */
export declare const GenerativeBlockSkeleton: ConvuiComponent<GenerativeBlockSkeletonProps>

export type MdInline =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: MdInline[] }
  | { type: 'italic'; children: MdInline[] }
  | { type: 'code'; value: string }

export type MdBlock =
  | { type: 'paragraph'; children: MdInline[] }
  | { type: 'code'; value: string }
  | { type: 'ul'; items: MdInline[][] }
  | { type: 'ol'; items: MdInline[][] }

export declare function parseSafeMarkdown(source: string): MdBlock[]
