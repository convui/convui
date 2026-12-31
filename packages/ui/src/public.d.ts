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
import type { BlockComponentRegistry } from '@convui/vue'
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
export type ConversationProps = { theme?: ThemeName }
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
export declare const MessageList: ConvuiComponent<MessageListProps, {}, MessageListSlots>

export type MessageProps = {
  message: Message
  showRole?: boolean
}
export type MessageEmits = {
  action: (item: ActionItem, block: Block) => void
  confirm: (block: Block) => void
  cancel: (block: Block) => void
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
}
export type ComposerEmits = {
  'update:modelValue': (value: string) => void
  submit: (value: string) => void
}
export type ComposerSlots = {
  /** Visible content of the send button (defaults to the send icon). */
  'send-label'?: EmptySlot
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

/** Block renderers */
export type BlockComponentProps<TBlock extends Block> = { block: TBlock }

export declare const TextBlock: ConvuiComponent<BlockComponentProps<TextBlockModel>>
export declare const MarkdownBlock: ConvuiComponent<BlockComponentProps<MarkdownBlockModel>>
export declare const StatsBlock: ConvuiComponent<BlockComponentProps<StatsBlockModel>>
export declare const ListBlock: ConvuiComponent<BlockComponentProps<ListBlockModel>>
export declare const TableBlock: ConvuiComponent<BlockComponentProps<TableBlockModel>>
export declare const ProgressBlock: ConvuiComponent<BlockComponentProps<ProgressBlockModel>>
export declare const ChecklistBlock: ConvuiComponent<BlockComponentProps<ChecklistBlockModel>>

export type ActionsBlockEmits = {
  action: (item: ActionItem) => void
}
export declare const ActionsBlock: ConvuiComponent<
  BlockComponentProps<ActionsBlockModel>,
  ActionsBlockEmits
>

export type ConfirmationBlockEmits = {
  confirm: () => void
  cancel: () => void
}
export declare const ConfirmationBlock: ConvuiComponent<
  BlockComponentProps<ConfirmationBlockModel>,
  ConfirmationBlockEmits
>

export declare const FallbackBlock: ConvuiComponent<BlockComponentProps<FallbackBlockModel>>

export type CustomBlockSlots = {
  /** Host renderer for the (untrusted, already schema-checked) payload. */
  default?: (props: { block: CustomBlockModel; payload: unknown }) => VNodeChild
}
export declare const CustomBlock: ConvuiComponent<
  BlockComponentProps<CustomBlockModel>,
  {},
  CustomBlockSlots
>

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
