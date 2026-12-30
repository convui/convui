import type { BlockComponentRegistry } from '@convui/vue'
import { getDefaultBlockComponentRegistry, registerBlock } from '@convui/vue'

import ActionsBlock from './blocks/ActionsBlock.vue'
import ChecklistBlock from './blocks/ChecklistBlock.vue'
import ConfirmationBlock from './blocks/ConfirmationBlock.vue'
import CustomBlock from './blocks/CustomBlock.vue'
import FallbackBlock from './blocks/FallbackBlock.vue'
import ListBlock from './blocks/ListBlock.vue'
import MarkdownBlock from './blocks/MarkdownBlock.vue'
import ProgressBlock from './blocks/ProgressBlock.vue'
import StatsBlock from './blocks/StatsBlock.vue'
import TableBlock from './blocks/TableBlock.vue'
import TextBlock from './blocks/TextBlock.vue'

const DEFAULT_BLOCKS = [
  ['text', TextBlock],
  ['markdown', MarkdownBlock],
  ['stats', StatsBlock],
  ['list', ListBlock],
  ['table', TableBlock],
  ['progress', ProgressBlock],
  ['checklist', ChecklistBlock],
  ['actions', ActionsBlock],
  ['confirmation', ConfirmationBlock],
  ['fallback', FallbackBlock],
  ['custom', CustomBlock],
] as const

/**
 * Register styled UI block components on a Vue BlockComponentRegistry.
 * Pass a dedicated registry for isolation, or omit to use the shared default.
 *
 * Custom blocks resolve as:
 * 1. `registerBlock(data.name, …)` for named components (e.g. product-card)
 * 2. else the default `'custom'` entry (JSON preview via CustomBlock)
 * 3. else headless built-in in `@convui/vue` BlockRenderer
 *
 * Host schemas for custom payloads are registered separately on
 * `@convui/core` BlockRegistry (via `registerBlock(..., schemaRegistry)`).
 */
export function installDefaultBlockComponents(
  registry: BlockComponentRegistry = getDefaultBlockComponentRegistry(),
): BlockComponentRegistry {
  for (const [key, component] of DEFAULT_BLOCKS) {
    registerBlock(key, { component }, undefined, registry)
  }
  return registry
}
