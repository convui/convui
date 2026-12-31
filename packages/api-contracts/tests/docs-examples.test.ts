/**
 * F03.1 R5 — Vue examples in the guides are compiled by vue-tsc
 * (`strictTemplates`) through copies under `fixtures/docs/`. This test keeps the
 * copies identical to the first ```vue block of each guide, so an example that
 * drifts from the public contracts fails `pnpm typecheck`.
 */
import { GENERATIVE_BLOCK_NAMES } from '@convui/ui'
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

/** Every fenced block of `lang` in a guide, in order. */
function codeBlocks(markdownPath: string, lang: 'vue' | 'ts'): string[] {
  const source = readFileSync(join(repoRoot, markdownPath), 'utf8')
  return [...source.matchAll(new RegExp('```' + lang + '\\n([\\s\\S]*?)```', 'g'))].map(
    (match) => match[1]!,
  )
}

/** Fixture text, without the lint directive that only the copy carries. */
function fixture(path: string): string {
  return readFileSync(join(here, '..', path), 'utf8').replace(
    /^\/\* eslint-disable [^\n]*\*\/\n/,
    '',
  )
}

/** F06.1 — generative pages, with the `data.name` / skeleton kind each documents. */
const GENERATIVE_PAGES = [
  ['entity-card', 'entity-card', 'EntityCard'],
  ['chart', 'chart', 'Chart'],
  ['form-block', 'form', 'Form'],
  ['choice', 'choice', 'Choice'],
  ['attachment-block', 'attachment', 'AttachmentBlock'],
  ['references', 'references', 'References'],
  ['steps', 'steps', 'Steps'],
  ['approval', 'approval', 'Approval'],
  ['schedule', 'schedule', 'Schedule'],
  ['data-table', 'data-table', 'DataTable'],
  ['custom-renderer', 'custom-renderer', 'CustomRenderer'],
] as const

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

  test.each(GENERATIVE_PAGES)('F06 generative: %s usage example', (page, _kind, component) => {
    const copy = readFileSync(join(here, '..', `fixtures/docs/Docs${component}Example.vue`), 'utf8')
    expect(copy).toBe(firstVueBlock(`apps/docs/components/${page}.md`))
  })

  test('every Vue example of vue-integration.md is a compiled fixture', () => {
    expect(codeBlocks('apps/docs/guide/vue-integration.md', 'vue')).toEqual([
      fixture('fixtures/docs/DocsVueIntegrationMinimalExample.vue'),
      fixture('fixtures/docs/DocsVueIntegrationComposableExample.vue'),
      fixture('fixtures/docs/DocsVueIntegrationProviderExample.vue'),
    ])
  })

  test('vue-integration.md effectScope example is a compiled fixture', () => {
    expect(codeBlocks('apps/docs/guide/vue-integration.md', 'ts')[0]).toBe(
      fixture('fixtures/docs/DocsVueIntegrationScopeExample.ts'),
    )
  })

  test('custom-blocks.md TypeScript steps compile together as one fixture', () => {
    expect(codeBlocks('apps/docs/guide/custom-blocks.md', 'ts').join('\n')).toBe(
      fixture('fixtures/docs/DocsCustomBlocksExample.ts'),
    )
  })

  test.each([
    [1, 'fixtures/docs/DocsTypescriptActionsExample.ts'],
    [2, 'fixtures/docs/DocsTypescriptBlocksExample.ts'],
    [3, 'fixtures/docs/DocsTypescriptVueExample.ts'],
  ])('typescript.md TypeScript block %i matches %s', (index, path) => {
    expect(codeBlocks('apps/docs/guide/typescript.md', 'ts')[index]).toBe(fixture(path))
  })

  test('message interaction example', () => {
    const source = readFileSync(join(repoRoot, 'apps/docs/components/message.md'), 'utf8')
    const copy = readFileSync(join(here, '../fixtures/docs/DocsMessageInteractionExample.vue'))
    expect(source).toContain(`\`\`\`vue\n${copy.toString()}\`\`\``)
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

describe('generative pages document their own skeleton', () => {
  test('every generative block has a page', () => {
    expect(GENERATIVE_PAGES.map(([, kind]) => kind).sort()).toEqual(
      [...GENERATIVE_BLOCK_NAMES].sort(),
    )
  })

  test.each(GENERATIVE_PAGES)('%s uses kind %s', (page, kind) => {
    const source = readFileSync(join(repoRoot, `apps/docs/components/${page}.md`), 'utf8')
    const kinds = [...source.matchAll(/<GenerativeBlockSkeleton[^>]*\bkind="([^"]+)"/g)]
    expect(kinds.map((match) => match[1])).toEqual([kind])
    expect(source).not.toContain('ProtocolBlockSkeleton')
  })
})
