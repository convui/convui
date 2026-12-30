/**
 * Hand-written declarations for @convui/ui public API.
 * Vue SFC component types are loosely typed as DefineComponent.
 */
import type { BlockComponentRegistry } from '@convui/vue'
import type { DefineComponent } from 'vue'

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

type AnyComponent = DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>

export declare const Conversation: AnyComponent
export declare const MessageList: AnyComponent
export declare const Message: AnyComponent
export declare const Composer: AnyComponent
export declare const StreamingIndicator: AnyComponent
export declare const ErrorState: AnyComponent
export declare const EmptyState: AnyComponent
export declare const Button: AnyComponent
export declare const TextField: AnyComponent
export declare const StatusBadge: AnyComponent
export declare const Selection: AnyComponent
export declare const IconButton: AnyComponent
export declare const Tooltip: AnyComponent
export declare const Menu: AnyComponent
export declare const Skeleton: AnyComponent
export declare const Icon: AnyComponent

export declare const TextBlock: AnyComponent
export declare const MarkdownBlock: AnyComponent
export declare const StatsBlock: AnyComponent
export declare const ListBlock: AnyComponent
export declare const TableBlock: AnyComponent
export declare const ProgressBlock: AnyComponent
export declare const ChecklistBlock: AnyComponent
export declare const ActionsBlock: AnyComponent
export declare const ConfirmationBlock: AnyComponent
export declare const FallbackBlock: AnyComponent
export declare const CustomBlock: AnyComponent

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
