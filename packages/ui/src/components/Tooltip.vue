<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  useId,
  type VNodeChild,
} from 'vue'

const props = withDefaults(
  defineProps<{
    text: string
    /** Preferred side; flips automatically when there is no room. */
    placement?: 'top' | 'bottom'
    /** Delay before showing on hover, in ms (focus shows immediately). */
    openDelay?: number
    /** Grace period before hiding, so the pointer can move onto the tooltip. */
    closeDelay?: number
    disabled?: boolean
  }>(),
  {
    placement: 'top',
    openDelay: 300,
    closeDelay: 100,
    disabled: false,
  },
)

const slots = defineSlots<{
  /**
   * The trigger (one focusable element with its own accessible name). Without it the
   * tooltip renders as a static bubble, e.g. for specimens.
   */
  default?: (props: { id: string; describedBy: string }) => VNodeChild
}>()

const id = `${useId()}-tooltip`
const anchor = ref<HTMLElement | null>(null)
const bubble = ref<HTMLElement | null>(null)
const open = ref(false)
const position = ref<{ top: number; left: number; side: 'top' | 'bottom' }>({
  top: 0,
  left: 0,
  side: props.placement,
})
const hasTrigger = computed(() => Boolean(slots.default))

const GAP = 8
const MARGIN = 8
let openTimer: ReturnType<typeof setTimeout> | undefined
let closeTimer: ReturnType<typeof setTimeout> | undefined

function clearTimers() {
  clearTimeout(openTimer)
  clearTimeout(closeTimer)
}

/** Fixed-position placement inside the viewport (never clipped by scrolling ancestors). */
function place() {
  const anchorEl = anchor.value
  const bubbleEl = bubble.value
  if (!anchorEl || !bubbleEl) return
  const target = anchorEl.getBoundingClientRect()
  const box = bubbleEl.getBoundingClientRect()
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const above = target.top - GAP - box.height
  const below = target.bottom + GAP
  let side: 'top' | 'bottom' = props.placement
  if (side === 'top' && above < MARGIN && below + box.height <= viewportHeight - MARGIN)
    side = 'bottom'
  if (side === 'bottom' && below + box.height > viewportHeight - MARGIN && above >= MARGIN)
    side = 'top'
  const centered = target.left + target.width / 2 - box.width / 2
  const left = Math.min(
    Math.max(MARGIN, centered),
    Math.max(MARGIN, viewportWidth - box.width - MARGIN),
  )
  position.value = { top: side === 'top' ? above : below, left, side }
}

async function show() {
  if (props.disabled || !props.text) return
  clearTimers()
  open.value = true
  await nextTick()
  place()
}

function hide() {
  clearTimers()
  open.value = false
}

function scheduleShow(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  clearTimers()
  openTimer = setTimeout(() => void show(), props.openDelay)
}

function scheduleHide() {
  clearTimeout(openTimer)
  clearTimeout(closeTimer)
  closeTimer = setTimeout(hide, props.closeDelay)
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && anchor.value?.contains(next)) return
  hide()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) hide()
}

function onViewportChange() {
  if (open.value) place()
}

function triggerElement(): HTMLElement | null {
  const root = anchor.value
  if (!root) return null
  const focusable = root.querySelector<HTMLElement>(
    'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
  )
  if (focusable) return focusable
  const first = root.firstElementChild
  return first instanceof HTMLElement && first !== bubble.value ? first : null
}

function accessibleName(el: HTMLElement): string {
  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    return labelledBy
      .split(/\s+/)
      .map((ref) => document.getElementById(ref)?.textContent ?? '')
      .join(' ')
      .trim()
  }
  return (el.getAttribute('aria-label') ?? el.textContent ?? el.getAttribute('title') ?? '').trim()
}

/**
 * Associates the tooltip with its trigger through `aria-describedby` (merged with
 * any existing ids). When the tooltip only repeats the trigger's name, no
 * description is added, to avoid announcing it twice.
 */
function linkTrigger() {
  const el = triggerElement()
  if (!el) return
  const name = accessibleName(el)
  if (!name) {
    console.warn(
      '[convui] Tooltip trigger has no accessible name. A tooltip must not be the only name of a control: set `label` / `aria-label` on the trigger.',
    )
  }
  const tokens = new Set((el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean))
  const repeatsName = name.toLowerCase() === props.text.trim().toLowerCase()
  if (repeatsName) tokens.delete(id)
  else tokens.add(id)
  if (tokens.size) el.setAttribute('aria-describedby', [...tokens].join(' '))
  else el.removeAttribute('aria-describedby')
}

onMounted(() => {
  if (!hasTrigger.value) return
  linkTrigger()
  document.addEventListener('keydown', onDocumentKeydown)
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
})

onUpdated(() => {
  if (hasTrigger.value) linkTrigger()
})

onBeforeUnmount(() => {
  clearTimers()
  document.removeEventListener('keydown', onDocumentKeydown)
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
})

defineExpose({ show, hide })
</script>

<template>
  <span
    v-if="hasTrigger"
    ref="anchor"
    class="convui-tooltip-anchor"
    @pointerenter="scheduleShow"
    @pointerleave="scheduleHide"
    @focusin="show"
    @focusout="onFocusOut"
  >
    <slot :id="id" :described-by="id" />
    <span
      :id="id"
      ref="bubble"
      class="convui-tooltip convui-tooltip--floating"
      :class="`convui-tooltip--${position.side}`"
      role="tooltip"
      :hidden="!open"
      :style="{ top: `${position.top}px`, left: `${position.left}px` }"
      @pointerenter="clearTimers"
      @pointerleave="scheduleHide"
    >
      {{ text }}
    </span>
  </span>
  <span v-else :id="id" class="convui-tooltip" role="tooltip">{{ text }}</span>
</template>
