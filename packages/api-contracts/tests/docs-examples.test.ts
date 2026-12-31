/**
 * F03.1 R5 — Vue examples in the guides are compiled by vue-tsc
 * (`strictTemplates`) through copies under `fixtures/docs/`. This test keeps the
 * copies identical to the first ```vue block of each guide, so an example that
 * drifts from the public contracts fails `pnpm typecheck`.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..', '..')

function firstVueBlock(markdownPath: string): string {
  const source = readFileSync(join(repoRoot, markdownPath), 'utf8')
  const match = /```vue\n([\s\S]*?)```/.exec(source)
  if (!match?.[1]) throw new Error(`No vue block in ${markdownPath}`)
  return match[1]
}

describe('guide Vue examples are compiled fixtures', () => {
  test.each([
    ['apps/docs/guide/usage.md', 'fixtures/docs/DocsUsageExample.vue'],
    ['apps/docs/guide/getting-started.md', 'fixtures/docs/DocsGettingStartedExample.vue'],
  ])('%s matches %s', (guide, fixture) => {
    const copy = readFileSync(join(here, '..', fixture), 'utf8')
    expect(copy).toBe(firstVueBlock(guide))
  })

  test.each([
    ['apps/docs/components/button.md', 'fixtures/docs/DocsButtonExample.vue'],
    ['apps/docs/components/icon-button.md', 'fixtures/docs/DocsIconButtonExample.vue'],
    ['apps/docs/components/icon.md', 'fixtures/docs/DocsIconExample.vue'],
    ['apps/docs/components/text-field.md', 'fixtures/docs/DocsTextFieldExample.vue'],
    ['apps/docs/components/selection.md', 'fixtures/docs/DocsSelectionExample.vue'],
    ['apps/docs/components/status-badge.md', 'fixtures/docs/DocsStatusBadgeExample.vue'],
    ['apps/docs/components/menu.md', 'fixtures/docs/DocsMenuExample.vue'],
    ['apps/docs/components/tooltip.md', 'fixtures/docs/DocsTooltipExample.vue'],
    ['apps/docs/components/skeleton.md', 'fixtures/docs/DocsSkeletonExample.vue'],
  ])('F04 primitives: %s usage example matches %s', (page, fixture) => {
    const copy = readFileSync(join(here, '..', fixture), 'utf8')
    expect(copy).toBe(firstVueBlock(page))
  })

  test.each([
    ['apps/docs/components/message-bubble.md', 'fixtures/docs/DocsMessageBubbleExample.vue'],
    ['apps/docs/components/message-actions.md', 'fixtures/docs/DocsMessageActionsExample.vue'],
    [
      'apps/docs/components/attachment-composer.md',
      'fixtures/docs/DocsAttachmentComposerExample.vue',
    ],
    ['apps/docs/components/suggestions.md', 'fixtures/docs/DocsSuggestionsExample.vue'],
    ['apps/docs/components/execution-state.md', 'fixtures/docs/DocsExecutionStateExample.vue'],
    ['apps/docs/components/chat-launcher.md', 'fixtures/docs/DocsChatLauncherExample.vue'],
  ])('F04 conversation: %s usage example matches %s', (page, fixture) => {
    const copy = readFileSync(join(here, '..', fixture), 'utf8')
    expect(copy).toBe(firstVueBlock(page))
  })

  test.each(['apps/docs/guide/usage.md', 'apps/docs/guide/getting-started.md'])(
    '%s never confirms in the pending_confirmation handler',
    (guide) => {
      const block = firstVueBlock(guide)
      const onAction = /async function onAction[\s\S]*?\n}\n/.exec(block)?.[0] ?? ''
      expect(onAction).toContain('pending_confirmation')
      expect(onAction).not.toContain('confirmAction(')
      expect(block).toContain('function onUserConfirm')
      expect(block).toContain('function onUserCancel')
    },
  )
})
