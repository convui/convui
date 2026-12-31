/**
 * F03.1 R4 — the hand-written public declarations (`src/public.d.ts`, shipped
 * as `dist/index.d.ts`) must stay consistent with the SFC implementations.
 *
 * - Type level (checked by `vue-tsc` in `pnpm typecheck`): props, emits (as
 *   `onX` listener props) and slot signatures of every declared component are
 *   mutually assignable with the SFC types inferred by vue-tsc, with identical
 *   key sets. Any drift fails the typecheck.
 * - Runtime (vitest): declared value exports match the runtime barrel, and the
 *   declared slot names match the `<slot>` elements in each SFC template.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'

import type * as D from '../src/public'
import * as runtime from '../src/index'

import type ActionsBlockSfc from '../src/blocks/ActionsBlock.vue'
import type ChecklistBlockSfc from '../src/blocks/ChecklistBlock.vue'
import type ConfirmationBlockSfc from '../src/blocks/ConfirmationBlock.vue'
import type CustomBlockSfc from '../src/blocks/CustomBlock.vue'
import type FallbackBlockSfc from '../src/blocks/FallbackBlock.vue'
import type ListBlockSfc from '../src/blocks/ListBlock.vue'
import type MarkdownBlockSfc from '../src/blocks/MarkdownBlock.vue'
import type ProgressBlockSfc from '../src/blocks/ProgressBlock.vue'
import type StatsBlockSfc from '../src/blocks/StatsBlock.vue'
import type TableBlockSfc from '../src/blocks/TableBlock.vue'
import type TextBlockSfc from '../src/blocks/TextBlock.vue'
import type ApprovalSfc from '../src/generative/Approval.vue'
import type AttachmentBlockSfc from '../src/generative/AttachmentBlock.vue'
import type ChartSfc from '../src/generative/Chart.vue'
import type ChoiceSfc from '../src/generative/Choice.vue'
import type CustomRendererSfc from '../src/generative/CustomRenderer.vue'
import type DataTableSfc from '../src/generative/DataTable.vue'
import type EntityCardSfc from '../src/generative/EntityCard.vue'
import type FormSfc from '../src/generative/Form.vue'
import type ReferencesSfc from '../src/generative/References.vue'
import type ScheduleSfc from '../src/generative/Schedule.vue'
import type StepsSfc from '../src/generative/Steps.vue'
import type AttachmentComposerSfc from '../src/components/AttachmentComposer.vue'
import type ButtonSfc from '../src/components/Button.vue'
import type ChatLauncherSfc from '../src/components/ChatLauncher.vue'
import type ComposerSfc from '../src/components/Composer.vue'
import type FloatingConversationSfc from '../src/components/FloatingConversation.vue'
import type ConversationSfc from '../src/components/Conversation.vue'
import type EmptyStateSfc from '../src/components/EmptyState.vue'
import type ErrorStateSfc from '../src/components/ErrorState.vue'
import type ExecutionStateSfc from '../src/components/ExecutionState.vue'
import type IconSfc from '../src/components/Icon.vue'
import type IconButtonSfc from '../src/components/IconButton.vue'
import type MenuSfc from '../src/components/Menu.vue'
import type MessageSfc from '../src/components/Message.vue'
import type MessageActionsSfc from '../src/components/MessageActions.vue'
import type MessageBubbleSfc from '../src/components/MessageBubble.vue'
import type MessageListSfc from '../src/components/MessageList.vue'
import type SelectionSfc from '../src/components/Selection.vue'
import type GenerativeBlockSkeletonSfc from '../src/components/GenerativeBlockSkeleton.vue'
import type ProtocolBlockSkeletonSfc from '../src/components/ProtocolBlockSkeleton.vue'
import type SkeletonSfc from '../src/components/Skeleton.vue'
import type StatusBadgeSfc from '../src/components/StatusBadge.vue'
import type StreamingIndicatorSfc from '../src/components/StreamingIndicator.vue'
import type SuggestionsSfc from '../src/components/Suggestions.vue'
import type TextFieldSfc from '../src/components/TextField.vue'
import type TooltipSfc from '../src/components/Tooltip.vue'

// --- type-level helpers ------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- matches any constructor signature
type Instance<C> = C extends new (...args: any[]) => infer I ? I : never
type PropsOf<C> = Instance<C> extends { $props: unknown } ? Instance<C>['$props'] : never
type SlotsOf<C> = Instance<C> extends { $slots: unknown } ? Instance<C>['$slots'] : never
type IsAny<T> = 0 extends 1 & T ? true : false
type Same<A, B> =
  IsAny<A> extends true
    ? false
    : IsAny<B> extends true
      ? false
      : [A] extends [B]
        ? [B] extends [A]
          ? true
          : false
        : false
type Assert<T extends true> = T

/** Props (incl. emit listeners) match exactly: same keys, mutually assignable values. */
type PropsMatch<Sfc, Decl> =
  Same<keyof PropsOf<Sfc>, keyof PropsOf<Decl>> extends true
    ? Same<PropsOf<Sfc>, PropsOf<Decl>>
    : false

/** Each declared slot matches the SFC slot signature. */
type SlotsMatch<Sfc, DeclSlots> = {
  [K in keyof DeclSlots]-?: K extends keyof SlotsOf<Sfc>
    ? Same<NonNullable<SlotsOf<Sfc>[K]>, NonNullable<DeclSlots[K]>>
    : false
}[keyof DeclSlots]

type Components = {
  Conversation: [typeof ConversationSfc, typeof D.Conversation]
  MessageList: [typeof MessageListSfc, typeof D.MessageList]
  Message: [typeof MessageSfc, typeof D.Message]
  Composer: [typeof ComposerSfc, typeof D.Composer]
  StreamingIndicator: [typeof StreamingIndicatorSfc, typeof D.StreamingIndicator]
  ErrorState: [typeof ErrorStateSfc, typeof D.ErrorState]
  EmptyState: [typeof EmptyStateSfc, typeof D.EmptyState]
  Button: [typeof ButtonSfc, typeof D.Button]
  TextField: [typeof TextFieldSfc, typeof D.TextField]
  StatusBadge: [typeof StatusBadgeSfc, typeof D.StatusBadge]
  Selection: [typeof SelectionSfc, typeof D.Selection]
  IconButton: [typeof IconButtonSfc, typeof D.IconButton]
  Tooltip: [typeof TooltipSfc, typeof D.Tooltip]
  Menu: [typeof MenuSfc, typeof D.Menu]
  Skeleton: [typeof SkeletonSfc, typeof D.Skeleton]
  ProtocolBlockSkeleton: [typeof ProtocolBlockSkeletonSfc, typeof D.ProtocolBlockSkeleton]
  GenerativeBlockSkeleton: [typeof GenerativeBlockSkeletonSfc, typeof D.GenerativeBlockSkeleton]
  Icon: [typeof IconSfc, typeof D.Icon]
  MessageBubble: [typeof MessageBubbleSfc, typeof D.MessageBubble]
  MessageActions: [typeof MessageActionsSfc, typeof D.MessageActions]
  AttachmentComposer: [typeof AttachmentComposerSfc, typeof D.AttachmentComposer]
  Suggestions: [typeof SuggestionsSfc, typeof D.Suggestions]
  ExecutionState: [typeof ExecutionStateSfc, typeof D.ExecutionState]
  ChatLauncher: [typeof ChatLauncherSfc, typeof D.ChatLauncher]
  FloatingConversation: [typeof FloatingConversationSfc, typeof D.FloatingConversation]
  TextBlock: [typeof TextBlockSfc, typeof D.TextBlock]
  MarkdownBlock: [typeof MarkdownBlockSfc, typeof D.MarkdownBlock]
  StatsBlock: [typeof StatsBlockSfc, typeof D.StatsBlock]
  ListBlock: [typeof ListBlockSfc, typeof D.ListBlock]
  TableBlock: [typeof TableBlockSfc, typeof D.TableBlock]
  ProgressBlock: [typeof ProgressBlockSfc, typeof D.ProgressBlock]
  ChecklistBlock: [typeof ChecklistBlockSfc, typeof D.ChecklistBlock]
  ActionsBlock: [typeof ActionsBlockSfc, typeof D.ActionsBlock]
  ConfirmationBlock: [typeof ConfirmationBlockSfc, typeof D.ConfirmationBlock]
  FallbackBlock: [typeof FallbackBlockSfc, typeof D.FallbackBlock]
  CustomBlock: [typeof CustomBlockSfc, typeof D.CustomBlock]
  EntityCard: [typeof EntityCardSfc, typeof D.EntityCard]
  Chart: [typeof ChartSfc, typeof D.Chart]
  Form: [typeof FormSfc, typeof D.Form]
  Choice: [typeof ChoiceSfc, typeof D.Choice]
  AttachmentBlock: [typeof AttachmentBlockSfc, typeof D.AttachmentBlock]
  References: [typeof ReferencesSfc, typeof D.References]
  Steps: [typeof StepsSfc, typeof D.Steps]
  Approval: [typeof ApprovalSfc, typeof D.Approval]
  Schedule: [typeof ScheduleSfc, typeof D.Schedule]
  DataTable: [typeof DataTableSfc, typeof D.DataTable]
  CustomRenderer: [typeof CustomRendererSfc, typeof D.CustomRenderer]
}

/** Every declared component has a matching props/emits contract. */
export type PropsContract = Assert<
  { [K in keyof Components]: PropsMatch<Components[K][0], Components[K][1]> }[keyof Components]
>

/** Declared slot contracts (components without slots declare none). */
type DeclaredSlots = {
  Conversation: D.ConversationSlots
  MessageList: D.MessageListSlots
  Message: D.MessageSlots
  Composer: D.ComposerSlots
  ErrorState: D.ErrorStateSlots
  EmptyState: D.EmptyStateSlots
  Button: D.ButtonSlots
  TextField: D.TextFieldSlots
  StatusBadge: D.StatusBadgeSlots
  IconButton: D.IconButtonSlots
  Tooltip: D.TooltipSlots
  MessageBubble: D.MessageBubbleSlots
  MessageActions: D.MessageActionsSlots
  AttachmentComposer: D.AttachmentComposerSlots
  Suggestions: D.SuggestionsSlots
  ExecutionState: D.ExecutionStateSlots
  ChatLauncher: D.ChatLauncherSlots
  FloatingConversation: D.FloatingConversationSlots
  CustomBlock: D.CustomBlockSlots
}

export type SlotsContract = Assert<
  {
    [K in keyof DeclaredSlots]: SlotsMatch<Components[K][0], DeclaredSlots[K]>
  }[keyof DeclaredSlots]
>

/** Declared slot names per component, kept exactly in sync with the slot types. */
const declaredSlotNames = {
  Conversation: ['header', 'messages', 'default', 'composer', 'footer'],
  MessageList: ['empty', 'message', 'default'],
  Message: ['header', 'default', 'block'],
  Composer: ['send-label', 'stop-label', 'attachments', 'attach', 'toolbar-extra'],
  ErrorState: ['default', 'retry', 'actions'],
  EmptyState: ['default', 'action'],
  Button: ['default', 'icon-start', 'icon-end'],
  TextField: ['icon-start', 'icon-end'],
  StatusBadge: ['default', 'icon'],
  IconButton: ['default'],
  Tooltip: ['default'],
  MessageBubble: ['default', 'meta', 'actions', 'status', 'header'],
  MessageActions: ['default'],
  AttachmentComposer: ['default', 'item'],
  Suggestions: ['default', 'item', 'heading'],
  ExecutionState: ['default', 'icon', 'actions'],
  ChatLauncher: ['icon', 'close-icon'],
  FloatingConversation: [
    'header',
    'messages',
    'default',
    'composer',
    'footer',
    'launcher-icon',
    'launcher-close-icon',
  ],
  CustomBlock: ['default'],
} as const satisfies { [K in keyof DeclaredSlots]: readonly (keyof DeclaredSlots[K])[] }

export type SlotNamesContract = Assert<
  {
    [K in keyof DeclaredSlots]: Same<(typeof declaredSlotNames)[K][number], keyof DeclaredSlots[K]>
  }[keyof DeclaredSlots]
>

/** Exposed instance methods (template refs) match between SFCs and declarations. */
type ExposedMatch<Sfc, Decl, Keys extends PropertyKey> = {
  [K in Keys]: K extends keyof Instance<Sfc>
    ? K extends keyof Instance<Decl>
      ? Same<Instance<Sfc>[K], Instance<Decl>[K]>
      : false
    : false
}[Keys]

export type ExposedContract = Assert<
  | ExposedMatch<typeof MenuSfc, typeof D.Menu, keyof D.MenuExposed>
  | ExposedMatch<typeof TooltipSfc, typeof D.Tooltip, keyof D.TooltipExposed>
  | ExposedMatch<
      typeof AttachmentComposerSfc,
      typeof D.AttachmentComposer,
      keyof D.AttachmentComposerExposed
    >
  | ExposedMatch<typeof MessageListSfc, typeof D.MessageList, keyof D.MessageListExposed>
>

/**
 * Template-ref usage must see the exposed methods on the declared components
 * without casts. These assignments fail typecheck if Exposed drifts.
 */
declare const attachmentComposerRef: InstanceType<typeof D.AttachmentComposer>
declare const messageListRef: InstanceType<typeof D.MessageList>
const _exposedAttachmentOpenPicker: () => void = () => attachmentComposerRef.openPicker()
const _exposedMessageListScroll: () => Promise<void> = () => messageListRef.scrollToBottom()
const _exposedMessageListFollowing: () => boolean = () => messageListRef.isFollowing()
void _exposedAttachmentOpenPicker
void _exposedMessageListScroll
void _exposedMessageListFollowing

/** Declared value exports, one entry per `export declare` in public.d.ts. */
const declaredValueExports: Record<keyof typeof D, true> = {
  UI_PACKAGE: true,
  THEME_CLASS: true,
  THEME_VARIANTS: true,
  themeClassNames: true,
  installDefaultBlockComponents: true,
  Conversation: true,
  MessageList: true,
  Message: true,
  Composer: true,
  StreamingIndicator: true,
  ErrorState: true,
  EmptyState: true,
  Button: true,
  TextField: true,
  StatusBadge: true,
  Selection: true,
  Menu: true,
  Skeleton: true,
  ProtocolBlockSkeleton: true,
  GenerativeBlockSkeleton: true,
  IconButton: true,
  Tooltip: true,
  Icon: true,
  MessageBubble: true,
  MessageActions: true,
  AttachmentComposer: true,
  Suggestions: true,
  ExecutionState: true,
  ChatLauncher: true,
  FloatingConversation: true,
  TextBlock: true,
  MarkdownBlock: true,
  StatsBlock: true,
  ListBlock: true,
  TableBlock: true,
  ProgressBlock: true,
  ChecklistBlock: true,
  ActionsBlock: true,
  ConfirmationBlock: true,
  FallbackBlock: true,
  CustomBlock: true,
  GENERATIVE_BLOCK_NAMES: true,
  isGenerativeBlockName: true,
  generativeSchemas: true,
  entityCardSchema: true,
  chartSchema: true,
  formSchema: true,
  choiceSchema: true,
  attachmentSchema: true,
  referencesSchema: true,
  stepsSchema: true,
  approvalSchema: true,
  scheduleSchema: true,
  dataTableSchema: true,
  customRendererSchema: true,
  parseGenerativePayload: true,
  registerGenerativeBlocks: true,
  parseGenerativeInteraction: true,
  EntityCard: true,
  Chart: true,
  Form: true,
  Choice: true,
  AttachmentBlock: true,
  References: true,
  Steps: true,
  Approval: true,
  Schedule: true,
  DataTable: true,
  CustomRenderer: true,
  parseSafeMarkdown: true,
}

// --- runtime checks ----------------------------------------------------------

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')

const sfcFiles: Record<keyof DeclaredSlots, string> = {
  Conversation: 'components/Conversation.vue',
  MessageList: 'components/MessageList.vue',
  Message: 'components/Message.vue',
  Composer: 'components/Composer.vue',
  ErrorState: 'components/ErrorState.vue',
  EmptyState: 'components/EmptyState.vue',
  Button: 'components/Button.vue',
  TextField: 'components/TextField.vue',
  StatusBadge: 'components/StatusBadge.vue',
  IconButton: 'components/IconButton.vue',
  Tooltip: 'components/Tooltip.vue',
  MessageBubble: 'components/MessageBubble.vue',
  MessageActions: 'components/MessageActions.vue',
  AttachmentComposer: 'components/AttachmentComposer.vue',
  Suggestions: 'components/Suggestions.vue',
  ExecutionState: 'components/ExecutionState.vue',
  ChatLauncher: 'components/ChatLauncher.vue',
  FloatingConversation: 'components/FloatingConversation.vue',
  CustomBlock: 'blocks/CustomBlock.vue',
}

function slotNamesInTemplate(file: string): string[] {
  const source = readFileSync(join(srcDir, file), 'utf8')
  const names = new Set<string>()
  for (const match of source.matchAll(/<slot\b([^>]*)>/g)) {
    const attrs = match[1] ?? ''
    const named = /\bname="([^"]+)"/.exec(attrs)
    names.add(named?.[1] ?? 'default')
  }
  return [...names].sort()
}

describe('public declarations vs SFCs (F03.1 R4)', () => {
  test('declared value exports match the runtime barrel', () => {
    expect(Object.keys(declaredValueExports).sort()).toEqual(Object.keys(runtime).sort())
  })

  test.each(Object.keys(sfcFiles) as (keyof DeclaredSlots)[])(
    '%s declares exactly the slots its template renders',
    (name) => {
      expect([...declaredSlotNames[name]].sort()).toEqual(slotNamesInTemplate(sfcFiles[name]))
    },
  )

  test('components without declared slots render no <slot>', () => {
    const withoutSlots = [
      'components/StreamingIndicator.vue',
      'components/Selection.vue',
      'components/Menu.vue',
      'components/Skeleton.vue',
      'components/ProtocolBlockSkeleton.vue',
      'components/GenerativeBlockSkeleton.vue',
      'components/Icon.vue',
      'blocks/TextBlock.vue',
      'blocks/MarkdownBlock.vue',
      'blocks/StatsBlock.vue',
      'blocks/ListBlock.vue',
      'blocks/TableBlock.vue',
      'blocks/TableGrid.vue',
      'blocks/ProgressBlock.vue',
      'blocks/ChecklistBlock.vue',
      'blocks/ActionsBlock.vue',
      'blocks/ConfirmationBlock.vue',
      'blocks/FallbackBlock.vue',
      'generative/EntityCard.vue',
      'generative/Chart.vue',
      'generative/Form.vue',
      'generative/Choice.vue',
      'generative/AttachmentBlock.vue',
      'generative/References.vue',
      'generative/Steps.vue',
      'generative/Approval.vue',
      'generative/Schedule.vue',
      'generative/DataTable.vue',
      'generative/CustomRenderer.vue',
    ]
    for (const file of withoutSlots) {
      expect(slotNamesInTemplate(file), file).toEqual([])
    }
  })
})
