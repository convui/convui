/**
 * Declarations for @convui/ui public API.
 * Props/emits mirror the Vue SFC implementations (appearance unchanged).
 */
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
import type { DefineComponent, PublicProps } from 'vue'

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

type VueComponent<Props = Record<string, unknown>, Emits = Record<string, never>> = DefineComponent<
  Props,
  object,
  unknown,
  object,
  object,
  object,
  object,
  Emits
> &
  PublicProps

/** Shell / chrome */
export type ConversationProps = { theme?: ThemeName }
export declare const Conversation: VueComponent<ConversationProps>

export type MessageListProps = {
  messages?: readonly Message[]
  labelledBy?: string
}
export declare const MessageList: VueComponent<MessageListProps>

export type MessageProps = {
  message: Message
  showRole?: boolean
}
export type MessageEmits = {
  action: (item: ActionItem, block: Block) => void
  confirm: (block: Block) => void
  cancel: (block: Block) => void
}
export declare const Message: VueComponent<MessageProps, MessageEmits>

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
export declare const Composer: VueComponent<ComposerProps, ComposerEmits>

export type StreamingIndicatorProps = { label?: string }
export declare const StreamingIndicator: VueComponent<StreamingIndicatorProps>

export type ErrorStateProps = {
  title?: string
  message?: string
  error?: Error | string | null
}
export declare const ErrorState: VueComponent<ErrorStateProps>

export type EmptyStateProps = {
  title?: string
  description?: string
}
export declare const EmptyState: VueComponent<EmptyStateProps>

export type ButtonProps = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  state?: 'default' | 'focus' | 'disabled' | 'loading'
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  loadingLabel?: string
}
export declare const Button: VueComponent<ButtonProps>

export type TextFieldProps = {
  modelValue?: string
  label: string
  placeholder?: string
  description?: string
  error?: string
  disabled?: boolean
  state?: 'empty' | 'filled' | 'focus' | 'error' | 'disabled'
}
export type TextFieldEmits = {
  'update:modelValue': (value: string) => void
}
export declare const TextField: VueComponent<TextFieldProps, TextFieldEmits>

export type StatusBadgeProps = {
  status?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
}
export declare const StatusBadge: VueComponent<StatusBadgeProps>

export declare const Selection: VueComponent
export declare const Menu: VueComponent
export declare const Skeleton: VueComponent

export type IconButtonProps = {
  variant?: 'ghost' | 'outline' | 'solid'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  label: string
}
export declare const IconButton: VueComponent<IconButtonProps>

export declare const Tooltip: VueComponent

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
}
export declare const Icon: VueComponent<IconProps>

/** Block renderers */
export declare const TextBlock: VueComponent<{ block: TextBlockModel }>
export declare const MarkdownBlock: VueComponent<{ block: MarkdownBlockModel }>
export declare const StatsBlock: VueComponent<{ block: StatsBlockModel }>
export declare const ListBlock: VueComponent<{ block: ListBlockModel }>
export declare const TableBlock: VueComponent<{ block: TableBlockModel }>
export declare const ProgressBlock: VueComponent<{ block: ProgressBlockModel }>
export declare const ChecklistBlock: VueComponent<{ block: ChecklistBlockModel }>
export declare const ActionsBlock: VueComponent<
  { block: ActionsBlockModel },
  { action: (item: ActionItem) => void }
>
export declare const ConfirmationBlock: VueComponent<
  { block: ConfirmationBlockModel },
  { confirm: () => void; cancel: () => void }
>
export declare const FallbackBlock: VueComponent<{ block: FallbackBlockModel }>
export declare const CustomBlock: VueComponent<{ block: CustomBlockModel }>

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
