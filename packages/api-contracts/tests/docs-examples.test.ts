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
