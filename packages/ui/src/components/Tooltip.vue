<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  watch,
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
let hovered = false
let focused = false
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
  const room = { top: target.top - GAP - MARGIN, bottom: viewportHeight - MARGIN - below }
  const opposite = props.placement === 'top' ? 'bottom' : 'top'
  const side =
    room[props.placement] < box.height && room[opposite] > room[props.placement]
      ? opposite
      : props.placement
  const top = Math.max(
    MARGIN,
    Math.min(side === 'top' ? above : below, viewportHeight - box.height - MARGIN),
  )
  const centered = target.left + target.width / 2 - box.width / 2
  const left = Math.min(
    Math.max(MARGIN, centered),
    Math.max(MARGIN, viewportWidth - box.width - MARGIN),
  )
  const previous = position.value
  if (top !== previous.top || left !== previous.left || side !== previous.side) {
    position.value = { top, left, side }
  }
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

function onPointerEnter(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  hovered = true
  if (props.disabled || !props.text) return
  clearTimers()
  if (!open.value) openTimer = setTimeout(() => void show(), props.openDelay)
}

function onPointerLeave(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  if (event.relatedTarget instanceof Node && anchor.value?.contains(event.relatedTarget)) return
  hovered = false
  clearTimers()
  if (!focused) closeTimer = setTimeout(hide, props.closeDelay)
}

function onFocusIn() {
  focused = true
  void show()
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && anchor.value?.contains(next)) return
  focused = false
  if (!hovered) hide()
}

watch(
  () => [props.disabled, props.text] as const,
  ([disabled, text]) => {
    if (disabled || !text) hide()
  },
  { flush: 'sync' },
)

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  // This Escape only dismisses the tooltip: a surrounding panel or dialog stays open.
  event.preventDefault()
  hide()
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
  if (!name && !props.disabled && props.text) {
    console.warn(
      '[convui] Tooltip trigger has no accessible name. A tooltip must not be the only name of a control: set `label` / `aria-label` on the trigger.',
    )
  }
  const tokens = new Set((el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean))
  const repeatsName = name.toLowerCase() === props.text.trim().toLowerCase()
  if (props.disabled || !props.text || repeatsName) tokens.delete(id)
  else tokens.add(id)
  if (tokens.size) el.setAttribute('aria-describedby', [...tokens].join(' '))
  else el.removeAttribute('aria-describedby')
}

let listening = false

/**
 * Global listeners only while the bubble is open: a closed tooltip (most of them,
 * e.g. one per message action) costs nothing.
 */
function setGlobalListeners(on: boolean) {
  if (typeof document === 'undefined' || on === listening) return
  listening = on
  // Capture phase: dismiss the tooltip before bubbling handlers (a floating panel's
  // Escape) see the key, and mark the event as handled.
  if (on) {
    document.addEventListener('keydown', onDocumentKeydown, true)
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
  } else {
    document.removeEventListener('keydown', onDocumentKeydown, true)
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
  }
}

watch(open, (isOpen) => setGlobalListeners(isOpen))

onMounted(() => {
  if (!hasTrigger.value) return
  linkTrigger()
  if (open.value) setGlobalListeners(true)
})

onUpdated(() => {
  if (hasTrigger.value) linkTrigger()
  onViewportChange()
})

onBeforeUnmount(() => {
  clearTimers()
  setGlobalListeners(false)
})

defineExpose({ show, hide })
</script>

<template>
  <span
    v-if="hasTrigger"
    ref="anchor"
    class="convui-tooltip-anchor"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focusin="onFocusIn"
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
      @pointerenter="onPointerEnter"
      @pointerleave="onPointerLeave"
    >
      {{ text }}
    </span>
  </span>
  <span v-else-if="!disabled && text" :id="id" class="convui-tooltip" role="tooltip">{{
    text
  }}</span>
</template>
