import { defineBlock, type BlockRegistry } from '@convui/core'
import { registerBlock, type BlockComponentRegistry } from '@convui/vue'
import type { Component } from 'vue'

import Approval from './Approval.vue'
import AttachmentBlock from './AttachmentBlock.vue'
import Chart from './Chart.vue'
import Choice from './Choice.vue'
import CustomRenderer from './CustomRenderer.vue'
import DataTable from './DataTable.vue'
import EntityCard from './EntityCard.vue'
import Form from './Form.vue'
import { GENERATIVE_BLOCK_NAMES, isGenerativeBlockName, type GenerativeBlockName } from './names'
import References from './References.vue'
import Schedule from './Schedule.vue'
import { generativeSchemas } from './schemas'
import Steps from './Steps.vue'

const GENERATIVE_COMPONENTS = {
  'entity-card': EntityCard,
  chart: Chart,
  form: Form,
  choice: Choice,
  attachment: AttachmentBlock,
  references: References,
  steps: Steps,
  approval: Approval,
  schedule: Schedule,
  'data-table': DataTable,
  'custom-renderer': CustomRenderer,
} as const satisfies Record<GenerativeBlockName, Component>

export type RegisterGenerativeBlocksOptions = {
  /** Core schema registry — required; never mutates a process-wide default. */
  blockRegistry: BlockRegistry
  /** Vue component registry — required; never mutates a process-wide default. */
  blockComponents: BlockComponentRegistry
  /** Only these names are registered; an empty list registers none. Omit for all. */
  include?: readonly GenerativeBlockName[]
  /**
   * What to do when a name already has a different schema or component:
   * - `error` (default): throw before registering anything;
   * - `skip`: keep the consumer registration (schema and component) untouched;
   * - `replace`: overwrite both.
   */
  onConflict?: 'error' | 'skip' | 'replace'
}

export type RegisterGenerativeBlocksResult = {
  registered: readonly GenerativeBlockName[]
  /** Names left to the consumer registration (`onConflict: 'skip'`). */
  skipped: readonly GenerativeBlockName[]
}

/**
 * Opt-in registration of generative custom blocks on host-provided registries.
 * Wire format: `type: 'custom'` + `data.name` from {@link GENERATIVE_BLOCK_NAMES}.
 *
 * Schema and component are always registered as a pair. Calling it again with
 * the same registries is a no-op, not a conflict.
 */
export function registerGenerativeBlocks(
  options: RegisterGenerativeBlocksOptions,
): RegisterGenerativeBlocksResult {
  const { blockRegistry, blockComponents, include, onConflict = 'error' } = options
  const unknown = include?.filter((name) => !isGenerativeBlockName(name)) ?? []
  if (unknown.length) {
    throw new Error(`registerGenerativeBlocks: unknown block name "${unknown.join('", "')}"`)
  }
  const names = GENERATIVE_BLOCK_NAMES.filter((name) => include?.includes(name) ?? true)

  const conflicts = names.filter((name) => {
    const component = blockComponents.get(name)
    return (
      (blockRegistry.has(name) && blockRegistry.get(name)?.schema !== generativeSchemas[name]) ||
      (component !== undefined && component !== GENERATIVE_COMPONENTS[name])
    )
  })
  if (conflicts.length && onConflict === 'error') {
    throw new Error(
      `registerGenerativeBlocks: "${conflicts.join('", "')}" already registered; ` +
        'pass onConflict "skip" or "replace", or narrow `include`',
    )
  }
  const skipped = onConflict === 'skip' ? conflicts : []
  const registered = names.filter((name) => !skipped.includes(name))

  for (const name of registered) {
    const registration = defineBlock({ schema: generativeSchemas[name] })
    registerBlock(
      name,
      {
        component: GENERATIVE_COMPONENTS[name],
        schema: registration.schema,
      },
      blockRegistry,
      blockComponents,
    )
  }
  return { registered, skipped }
}
