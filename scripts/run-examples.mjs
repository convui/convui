#!/usr/bin/env node
/**
 * Runs the functional examples in examples/ against the built package entrypoints
 * (`pnpm --filter @convui/examples test`, after `pnpm build`). Node strips the
 * TypeScript types (`--experimental-strip-types`); the examples resolve
 * `@convui/*` through package exports to `dist`, like a consumer would.
 */
import assert from 'node:assert/strict'
import process from 'node:process'

const examples = new URL('../examples/', import.meta.url)
const load = (file) => import(new URL(file, examples).href)

const checks = [
  [
    'core-only.ts',
    async ({ runCoreOnlyExample }) => {
      await runCoreOnlyExample()
    },
  ],
  [
    'custom-transport.ts',
    async ({ runEchoExample }) => {
      const log = console.log
      console.log = () => {}
      try {
        await runEchoExample()
      } finally {
        console.log = log
      }
    },
  ],
  [
    'typed-action.ts',
    async ({ runTypedActionExample }) => {
      const confirmed = await runTypedActionExample(async () => true)
      assert.equal(confirmed?.status, 'ok', 'confirmed action runs the handler')
      const cancelled = await runTypedActionExample(async () => false)
      assert.notEqual(cancelled?.status, 'ok', 'declined consent must not run the handler')
    },
  ],
  [
    'custom-block.ts',
    async ({ setupProductCard }) => {
      const { blockRegistry, ProductCard } = setupProductCard()
      assert.ok(blockRegistry.has('product-card'), 'product-card is registered')
      assert.equal(ProductCard.name, 'ProductCard')
    },
  ],
  [
    'vue-themed.ts',
    async ({ ThemedConversation }) => {
      assert.equal(ThemedConversation?.name, 'ThemedConversation')
      assert.equal(typeof ThemedConversation.setup, 'function', 'calls useConversation in setup')
    },
  ],
]

let failed = false
for (const [file, check] of checks) {
  try {
    await check(await load(file))
    console.log(`[examples] ${file}: ok`)
  } catch (error) {
    failed = true
    console.error(`[examples] ${file}: FAILED`)
    console.error(error)
  }
}
process.exitCode = failed ? 1 : 0
