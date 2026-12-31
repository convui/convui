/**
 * @convui/ui — optional styled Vue components and semantic themes for convui.
 *
 * Public surface: package root + CSS entrypoints (`style.css`, `fonts.css`,
 * `fonts-static.css`, `themes/primitives.css`, `themes/default.css`,
 * `themes/dark.css`). Deep imports into component SFCs are unsupported.
 *
 * Themes are opt-in via `.convui-theme` (see Conversation `theme` prop).
 * Import styles:
 *   import '@convui/ui/style.css'           // base + bundled theme tokens
 *   import '@convui/ui/fonts.css'           // Convui Organic (variable) — load with style.css
 *   import '@convui/ui/themes/default.css'  // primitives + light tokens + shared foundations
 *   import '@convui/ui/themes/dark.css'     // default.css + dark color tokens (complete theme)
 *   import '@convui/ui/themes/primitives.css' // Ardósia palette only (custom themes)
 *
 * Token layers (F04): primitive → semantic → optional component tokens.
 * See the Design System / Foundations docs.
 */

// dark.css imports default.css (which imports primitives.css), so one import brings
// primitives → light → dark in that order without duplicating the light rules.
import './themes/dark.css'
import './styles/base.css'

export const UI_PACKAGE = '@convui/ui' as const

export { THEME_CLASS, THEME_VARIANTS, themeClassNames } from './theme'
export type { ThemeName } from './theme'

export { installDefaultBlockComponents } from './installDefaultBlockComponents'

export { default as Conversation } from './components/Conversation.vue'
export { default as MessageList } from './components/MessageList.vue'
export { default as Message } from './components/Message.vue'
export { default as Composer } from './components/Composer.vue'
export { default as StreamingIndicator } from './components/StreamingIndicator.vue'
export { default as ErrorState } from './components/ErrorState.vue'
export { default as EmptyState } from './components/EmptyState.vue'
export { default as Button } from './components/Button.vue'
export { default as TextField } from './components/TextField.vue'
export { default as StatusBadge } from './components/StatusBadge.vue'
export { default as Selection } from './components/Selection.vue'
export { default as IconButton } from './components/IconButton.vue'
export { default as Tooltip } from './components/Tooltip.vue'
export { default as Menu } from './components/Menu.vue'
export { default as Skeleton } from './components/Skeleton.vue'
export { default as ProtocolBlockSkeleton } from './components/ProtocolBlockSkeleton.vue'
export type { ProtocolBlockSkeletonKind } from './components/ProtocolBlockSkeleton.vue'
export { default as GenerativeBlockSkeleton } from './components/GenerativeBlockSkeleton.vue'
export type { GenerativeBlockSkeletonKind } from './components/GenerativeBlockSkeleton.vue'
export { default as Icon } from './components/Icon.vue'

export { default as MessageBubble } from './components/MessageBubble.vue'
export { default as MessageActions } from './components/MessageActions.vue'
export { default as AttachmentComposer } from './components/AttachmentComposer.vue'
export { default as Suggestions } from './components/Suggestions.vue'
export { default as ExecutionState } from './components/ExecutionState.vue'
export { default as ChatLauncher } from './components/ChatLauncher.vue'
export { default as FloatingConversation } from './components/FloatingConversation.vue'

export type {
  MessageActionItem,
  AttachmentItem,
  SuggestionItem,
  ExecutionStateValue,
} from './conversationTypes'

export { default as TextBlock } from './blocks/TextBlock.vue'
export { default as MarkdownBlock } from './blocks/MarkdownBlock.vue'
export { default as StatsBlock } from './blocks/StatsBlock.vue'
export { default as ListBlock } from './blocks/ListBlock.vue'
export { default as TableBlock } from './blocks/TableBlock.vue'
export { default as ProgressBlock } from './blocks/ProgressBlock.vue'
export { default as ChecklistBlock } from './blocks/ChecklistBlock.vue'
export { default as ActionsBlock } from './blocks/ActionsBlock.vue'
export { default as ConfirmationBlock } from './blocks/ConfirmationBlock.vue'
export { default as FallbackBlock } from './blocks/FallbackBlock.vue'
export { default as CustomBlock } from './blocks/CustomBlock.vue'

export { GENERATIVE_BLOCK_NAMES, isGenerativeBlockName } from './generative/names'
export type { GenerativeBlockName } from './generative/names'
export {
  generativeSchemas,
  entityCardSchema,
  chartSchema,
  formSchema,
  choiceSchema,
  attachmentSchema,
  referencesSchema,
  stepsSchema,
  approvalSchema,
  scheduleSchema,
  dataTableSchema,
  customRendererSchema,
} from './generative/schemas'
export type {
  EntityCardPayload,
  ChartPayload,
  FormPayload,
  ChoicePayload,
  AttachmentPayload,
  ReferencesPayload,
  StepsPayload,
  ApprovalPayload,
  SchedulePayload,
  DataTablePayload,
  CustomRendererPayload,
  GenerativePayloadMap,
} from './generative/schemas'
export { parseGenerativePayload } from './generative/parse'
export type {
  ParseGenerativeResult,
  ParseGenerativeSuccess,
  ParseGenerativeFailure,
} from './generative/parse'
export { registerGenerativeBlocks } from './generative/registerGenerativeBlocks'
export type {
  RegisterGenerativeBlocksOptions,
  RegisterGenerativeBlocksResult,
} from './generative/registerGenerativeBlocks'
export { parseGenerativeInteraction } from './generative/interactions'
export type {
  GenerativeIntent,
  GenerativeInteraction,
  InteractiveGenerativeBlockName,
  ParseGenerativeInteractionResult,
} from './generative/interactions'
export type {
  ActionsHostState,
  ApprovalHostState,
  ChoiceHostState,
  ConfirmationHostState,
  ConsentHostText,
  FormHostState,
  GenerativeHostState,
  ScheduleHostState,
} from './generative/hostState'

export { default as EntityCard } from './generative/EntityCard.vue'
export { default as Chart } from './generative/Chart.vue'
export { default as Form } from './generative/Form.vue'
export { default as Choice } from './generative/Choice.vue'
export { default as AttachmentBlock } from './generative/AttachmentBlock.vue'
export { default as References } from './generative/References.vue'
export { default as Steps } from './generative/Steps.vue'
export { default as Approval } from './generative/Approval.vue'
export { default as Schedule } from './generative/Schedule.vue'
export { default as DataTable } from './generative/DataTable.vue'
export { default as CustomRenderer } from './generative/CustomRenderer.vue'

export { parseSafeMarkdown } from './utils/safeMarkdown'
export type { MdBlock, MdInline } from './utils/safeMarkdown'
