<script lang="ts">
import alertSvg from '../assets/icons/alert.svg?raw'
import checkSvg from '../assets/icons/check.svg?raw'
import chevronRightSvg from '../assets/icons/chevron-right.svg?raw'
import closeSvg from '../assets/icons/close.svg?raw'
import codeSvg from '../assets/icons/code.svg?raw'
import conversationSvg from '../assets/icons/conversation.svg?raw'
import copySvg from '../assets/icons/copy.svg?raw'
import infoSvg from '../assets/icons/info.svg?raw'
import minusSvg from '../assets/icons/minus.svg?raw'
import reportSvg from '../assets/icons/report.svg?raw'
import retrySvg from '../assets/icons/retry.svg?raw'
import sendSvg from '../assets/icons/send.svg?raw'
import stopSvg from '../assets/icons/stop.svg?raw'
import systemSvg from '../assets/icons/system.svg?raw'
import toolSvg from '../assets/icons/tool.svg?raw'
import userSvg from '../assets/icons/user.svg?raw'

export type IconName =
  | 'send'
  | 'stop'
  | 'retry'
  | 'check'
  | 'close'
  | 'alert'
  | 'user'
  | 'conversation'
  | 'code'
  | 'report'
  | 'chevron-right'
  | 'copy'
  | 'tool'
  | 'system'
  | 'minus'
  | 'info'

/**
 * Prepares one bundled Convui Organic glyph for inline rendering.
 *
 * The authored SVG files stay untouched (they are the Figma "Icons" page exports).
 * At module load the hardcoded ink is swapped for `currentColor`, so the icon takes
 * the text color of its parent in every theme and in forced-colors mode (no CSS
 * filters). Fixed width/height and inline styles are dropped so CSS sizes the glyph.
 * Only these static, package-owned strings are ever rendered — never consumer input.
 */
function prepare(svg: string): string {
  return svg
    .replace(/\s(?:stroke|fill)="#[0-9a-f]{3,8}"/gi, (attr) =>
      attr.replace(/"#[0-9a-f]{3,8}"/i, '"currentColor"'),
    )
    .replace(/\s(?:width|height|style|preserveAspectRatio|overflow)="[^"]*"/g, '')
    .replace(/\sid="[^"]*"/g, '')
    .replace('<svg', '<svg aria-hidden="true" focusable="false"')
}

export const ICON_SVGS: Readonly<Record<IconName, string>> = {
  send: prepare(sendSvg),
  stop: prepare(stopSvg),
  retry: prepare(retrySvg),
  check: prepare(checkSvg),
  close: prepare(closeSvg),
  alert: prepare(alertSvg),
  user: prepare(userSvg),
  conversation: prepare(conversationSvg),
  code: prepare(codeSvg),
  report: prepare(reportSvg),
  'chevron-right': prepare(chevronRightSvg),
  copy: prepare(copySvg),
  tool: prepare(toolSvg),
  system: prepare(systemSvg),
  minus: prepare(minusSvg),
  info: prepare(infoSvg),
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: 'sm' | 'md' | 'lg'
    /**
     * Accessible name. Omit for decorative icons (hidden from assistive
     * technology); set it only when the icon alone carries meaning.
     */
    label?: string
  }>(),
  {
    size: 'md',
    label: undefined,
  },
)

// Unknown names (only reachable by bypassing the types) render an empty box.
const svg = computed(() => ICON_SVGS[props.name] ?? '')
</script>

<template>
  <span
    class="convui-icon"
    :class="`convui-icon--${size}`"
    :data-icon="name"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
    v-html="svg"
  />
</template>
