<script setup lang="ts">
/**
 * Host-controlled fetch-loading placeholder shaped for protocol blocks.
 * Geometry follows Figma Skeleton / Protocol Blocks (105:1364).
 * Does not add schema fields — compose in the shell while waiting for blocks.
 */
export type ProtocolBlockSkeletonKind =
  | 'text'
  | 'markdown'
  | 'stats'
  | 'list'
  | 'table'
  | 'progress'
  | 'checklist'
  | 'actions'
  | 'confirmation'
  | 'fallback'
  | 'custom'
  | 'mixed'

withDefaults(
  defineProps<{
    /** Approximate geometry for the block that will replace this placeholder. */
    kind?: ProtocolBlockSkeletonKind
    /** Opacity pulse (1800ms). Off under prefers-reduced-motion via CSS. */
    animated?: boolean
    /** Accessible name of the loading region. */
    label?: string
  }>(),
  {
    kind: 'mixed',
    animated: true,
    label: 'Loading blocks',
  },
)
</script>

<template>
  <div
    class="convui-protocol-block-skeleton"
    :class="{ 'convui-protocol-block-skeleton--static': !animated }"
    :data-kind="kind"
    data-convui-protocol-block-skeleton
    role="status"
  >
    <span class="convui-sr-only">{{ label }}</span>
    <!-- Text: single content line -->
    <template v-if="kind === 'text'">
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
    </template>

    <!-- Markdown: heading + paragraph stack -->
    <template v-else-if="kind === 'markdown'">
      <span class="convui-pbs__bone convui-pbs__bone--title" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span
        class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--short"
        aria-hidden="true"
      />
    </template>

    <!-- Stats: indicator cards -->
    <template v-else-if="kind === 'stats'">
      <div class="convui-pbs__stats" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--card" />
        <span class="convui-pbs__bone convui-pbs__bone--card" />
      </div>
    </template>

    <!-- List: markers + lines -->
    <template v-else-if="kind === 'list'">
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--bullet" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill" />
      </div>
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--bullet" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill" />
      </div>
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--bullet" />
        <span
          class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill convui-pbs__bone--short"
        />
      </div>
    </template>

    <!-- Table: header + columns + rows -->
    <template v-else-if="kind === 'table'">
      <div class="convui-pbs__table" aria-hidden="true">
        <div v-for="row in 4" :key="row" class="convui-pbs__table-row">
          <span v-for="col in 3" :key="col" class="convui-pbs__bone convui-pbs__bone--cell" />
        </div>
      </div>
    </template>

    <!-- Progress: label + bar -->
    <template v-else-if="kind === 'progress'">
      <span class="convui-pbs__bone convui-pbs__bone--label" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--bar" aria-hidden="true" />
    </template>

    <!-- Checklist: square markers + lines (matches ChecklistBlock; Figma specimen uses circles) -->
    <template v-else-if="kind === 'checklist'">
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--check" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill" />
      </div>
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--check" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill" />
      </div>
      <div class="convui-pbs__row" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--check" />
        <span
          class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--fill convui-pbs__bone--short"
        />
      </div>
    </template>

    <!-- Actions: button group -->
    <template v-else-if="kind === 'actions'">
      <div class="convui-pbs__actions" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--button" />
        <span class="convui-pbs__bone convui-pbs__bone--button" />
      </div>
    </template>

    <!-- Confirmation: card with title, description, button -->
    <template v-else-if="kind === 'confirmation'">
      <div class="convui-pbs__confirmation" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--title" />
        <span class="convui-pbs__bone convui-pbs__bone--line" />
        <span class="convui-pbs__bone convui-pbs__bone--line" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--short" />
        <span class="convui-pbs__bone convui-pbs__bone--button convui-pbs__bone--button-sm" />
      </div>
    </template>

    <!-- Fallback: surface + summarized content -->
    <template v-else-if="kind === 'fallback'">
      <div class="convui-pbs__fallback" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--line" />
        <span class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--short" />
      </div>
    </template>

    <!-- Custom: generic content stack -->
    <template v-else-if="kind === 'custom'">
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span
        class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--short"
        aria-hidden="true"
      />
    </template>

    <!-- Mixed: composition of multiple geometries -->
    <template v-else>
      <span class="convui-pbs__bone convui-pbs__bone--title" aria-hidden="true" />
      <span class="convui-pbs__bone convui-pbs__bone--line" aria-hidden="true" />
      <span
        class="convui-pbs__bone convui-pbs__bone--line convui-pbs__bone--short"
        aria-hidden="true"
      />
      <div class="convui-pbs__stats" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--card convui-pbs__bone--card-sm" />
        <span class="convui-pbs__bone convui-pbs__bone--card convui-pbs__bone--card-sm" />
      </div>
      <div class="convui-pbs__actions" aria-hidden="true">
        <span class="convui-pbs__bone convui-pbs__bone--button convui-pbs__bone--button-sm" />
        <span class="convui-pbs__bone convui-pbs__bone--button convui-pbs__bone--button-sm" />
      </div>
    </template>
  </div>
</template>
