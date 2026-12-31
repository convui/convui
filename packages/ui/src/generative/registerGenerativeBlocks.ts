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
import { GENERATIVE_BLOCK_NAMES, type GenerativeBlockName } from './names'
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
  /** When set, only these names are registered. */
  include?: readonly GenerativeBlockName[]
}

/**
 * Opt-in registration of generative custom blocks on host-provided registries.
 * Wire format: `type: 'custom'` + `data.name` from {@link GENERATIVE_BLOCK_NAMES}.
 */
export function registerGenerativeBlocks(options: RegisterGenerativeBlocksOptions): void {
  const { blockRegistry, blockComponents, include } = options
  const names = include?.length
    ? GENERATIVE_BLOCK_NAMES.filter((name) => include.includes(name))
    : [...GENERATIVE_BLOCK_NAMES]

  for (const name of names) {
    const schema = generativeSchemas[name]
    const registration = defineBlock({ schema })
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
}
