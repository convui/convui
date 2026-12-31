<script setup lang="ts">
/**
 * Host-controlled fetch-loading placeholder for generative UI blocks.
 * Geometry follows Figma Skeleton / Generative Blocks (105:1499).
 * Reuses ProtocolBlockSkeleton pulse tokens (1800ms; prefers-reduced-motion static).
 */
import type { GenerativeBlockName } from '../generative/names'

export type GenerativeBlockSkeletonKind = GenerativeBlockName

withDefaults(
  defineProps<{
    /** Approximate geometry for the generative block that will replace this placeholder. */
    kind?: GenerativeBlockSkeletonKind
    /** Opacity pulse (1800ms). Off under prefers-reduced-motion via CSS. */
    animated?: boolean
    /** Accessible name of the loading region. */
    label?: string
  }>(),
  {
    kind: 'entity-card',
    animated: true,
    label: 'Loading generative block',
  },
)
</script>

<template>
  <div
    class="convui-generative-block-skeleton"
    :class="{ 'convui-generative-block-skeleton--static': !animated }"
    :data-kind="kind"
    data-convui-generative-block-skeleton
    role="status"
  >
    <span class="convui-sr-only">{{ label }}</span>
    <!-- Entity card: icon+title, subtitle, divider, label/value rows, button -->
    <template v-if="kind === 'entity-card'">
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--icon" />
        <span class="convui-gbs__bone convui-gbs__bone--title convui-gbs__bone--fill" />
      </div>
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <span class="convui-gbs__bone convui-gbs__bone--divider" aria-hidden="true" />
      <div class="convui-gbs__field-row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--label" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--value" />
      </div>
      <div class="convui-gbs__field-row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--label" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--value" />
      </div>
      <div class="convui-gbs__field-row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--label" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--value" />
      </div>
      <span class="convui-gbs__bone convui-gbs__bone--button-sm" aria-hidden="true" />
    </template>

    <!-- Chart: title + subtitle + bars + caption -->
    <template v-else-if="kind === 'chart'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <div class="convui-gbs__chart" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 55%" />
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 65%" />
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 75%" />
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 70%" />
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 85%" />
        <span class="convui-gbs__bone convui-gbs__bone--bar-v" style="height: 95%" />
      </div>
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short"
        aria-hidden="true"
      />
    </template>

    <!-- Form: title + fields + actions -->
    <template v-else-if="kind === 'form'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <span class="convui-gbs__bone convui-gbs__bone--field" aria-hidden="true" />
      <span class="convui-gbs__bone convui-gbs__bone--field" aria-hidden="true" />
      <span class="convui-gbs__bone convui-gbs__bone--field" aria-hidden="true" />
      <div class="convui-gbs__actions" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
      </div>
    </template>

    <!-- Choice: title + option rows + continue -->
    <template v-else-if="kind === 'choice'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--radio" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--fill" />
      </div>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--radio" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--fill" />
      </div>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--radio" />
        <span
          class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--fill convui-gbs__bone--short"
        />
      </div>
      <span class="convui-gbs__bone convui-gbs__bone--button-sm" aria-hidden="true" />
    </template>

    <!-- Attachment: title + dropzone -->
    <template v-else-if="kind === 'attachment'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <div class="convui-gbs__dropzone" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid" />
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
      </div>
    </template>

    <!-- References: title + source rows (index + title/meta + chevron) -->
    <template v-else-if="kind === 'references'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <div class="convui-gbs__card-row" aria-hidden="true">
        <div class="convui-gbs__row">
          <span class="convui-gbs__bone convui-gbs__bone--index" />
          <div class="convui-gbs__stack">
            <span class="convui-gbs__bone convui-gbs__bone--line" />
            <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
          </div>
          <span class="convui-gbs__bone convui-gbs__bone--chevron" />
        </div>
      </div>
      <div class="convui-gbs__card-row" aria-hidden="true">
        <div class="convui-gbs__row">
          <span class="convui-gbs__bone convui-gbs__bone--index" />
          <div class="convui-gbs__stack">
            <span class="convui-gbs__bone convui-gbs__bone--line" />
            <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
          </div>
          <span class="convui-gbs__bone convui-gbs__bone--chevron" />
        </div>
      </div>
      <div class="convui-gbs__card-row" aria-hidden="true">
        <div class="convui-gbs__row">
          <span class="convui-gbs__bone convui-gbs__bone--index" />
          <div class="convui-gbs__stack">
            <span class="convui-gbs__bone convui-gbs__bone--line" />
            <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
          </div>
          <span class="convui-gbs__bone convui-gbs__bone--chevron" />
        </div>
      </div>
    </template>

    <!-- Steps: title + progress + marker rows with status line -->
    <template v-else-if="kind === 'steps'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short"
        aria-hidden="true"
      />
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--marker" />
        <div class="convui-gbs__stack convui-gbs__stack--fill">
          <span class="convui-gbs__bone convui-gbs__bone--line" />
          <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        </div>
      </div>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--marker" />
        <div class="convui-gbs__stack convui-gbs__stack--fill">
          <span class="convui-gbs__bone convui-gbs__bone--line" />
          <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        </div>
      </div>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--marker" />
        <div class="convui-gbs__stack convui-gbs__stack--fill">
          <span class="convui-gbs__bone convui-gbs__bone--line" />
          <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        </div>
      </div>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--marker" />
        <div class="convui-gbs__stack convui-gbs__stack--fill">
          <span class="convui-gbs__bone convui-gbs__bone--line" />
          <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        </div>
      </div>
    </template>

    <!-- Approval: icon+title, message, detail, actions -->
    <template v-else-if="kind === 'approval'">
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--icon" />
        <span class="convui-gbs__bone convui-gbs__bone--title convui-gbs__bone--fill" />
      </div>
      <span class="convui-gbs__bone convui-gbs__bone--line" aria-hidden="true" />
      <span class="convui-gbs__bone convui-gbs__bone--panel" aria-hidden="true" />
      <div class="convui-gbs__actions" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
      </div>
    </template>

    <!-- Schedule: month + weekday + grid + times -->
    <template v-else-if="kind === 'schedule'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <div class="convui-gbs__weekdays" aria-hidden="true">
        <span v-for="n in 7" :key="n" class="convui-gbs__bone convui-gbs__bone--weekday" />
      </div>
      <div class="convui-gbs__cal-grid" aria-hidden="true">
        <span v-for="n in 28" :key="n" class="convui-gbs__bone convui-gbs__bone--day" />
      </div>
      <div class="convui-gbs__actions" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--chip" />
        <span class="convui-gbs__bone convui-gbs__bone--chip" />
        <span class="convui-gbs__bone convui-gbs__bone--chip" />
      </div>
      <span class="convui-gbs__bone convui-gbs__bone--button-sm" aria-hidden="true" />
    </template>

    <!-- Data table: title, toolbar, divider, table, pagination -->
    <template v-else-if="kind === 'data-table'">
      <span class="convui-gbs__bone convui-gbs__bone--title" aria-hidden="true" />
      <div class="convui-gbs__toolbar" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--chip" />
        <span class="convui-gbs__bone convui-gbs__bone--chip" />
        <span
          class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short convui-gbs__bone--toolbar-meta"
        />
      </div>
      <span class="convui-gbs__bone convui-gbs__bone--divider" aria-hidden="true" />
      <div class="convui-gbs__table" aria-hidden="true">
        <div v-for="row in 4" :key="row" class="convui-gbs__table-row">
          <span v-for="col in 3" :key="col" class="convui-gbs__bone convui-gbs__bone--cell" />
        </div>
      </div>
      <div class="convui-gbs__toolbar" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short" />
        <span class="convui-gbs__bone convui-gbs__bone--button-sm" />
      </div>
    </template>

    <!-- Custom renderer: title + preview panel -->
    <template v-else>
      <div class="convui-gbs__row" aria-hidden="true">
        <span class="convui-gbs__bone convui-gbs__bone--icon" />
        <span class="convui-gbs__bone convui-gbs__bone--title convui-gbs__bone--fill" />
      </div>
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--mid"
        aria-hidden="true"
      />
      <span class="convui-gbs__bone convui-gbs__bone--panel" aria-hidden="true" />
      <span
        class="convui-gbs__bone convui-gbs__bone--line convui-gbs__bone--short"
        aria-hidden="true"
      />
    </template>
  </div>
</template>
