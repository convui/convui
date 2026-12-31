/** F04 Primitives — Lote C: Menu, Tooltip, Skeleton. */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'

import { IconButton, Menu, ProtocolBlockSkeleton, Skeleton, Tooltip } from '../src/index'
import { parseCss, readUi } from './helpers/cssTokens'

const base = readUi('src/styles/base.css')
const allRules = parseCss(base)
const rules = allRules.filter((rule) => !rule.media)
function declarations(selector: string): Map<string, string> {
  const merged = new Map<string, string>()
  for (const rule of rules) {
    if (rule.selectors.includes(selector)) {
      for (const [key, value] of rule.declarations) merged.set(key, value)
    }
  }
  return merged
}

const ITEMS = [
  { label: 'Copy message', value: 'copy', icon: 'copy' as const },
  { label: 'Retry response', value: 'retry', icon: 'retry' as const },
  { label: 'Delete', value: 'delete', disabled: true },
  { label: 'Inspect payload', value: 'inspect', icon: 'code' as const },
]

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('Menu', () => {
  function mountMenu() {
    return mount(Menu, {
      props: { items: ITEMS, label: 'Message actions' },
      attachTo: document.body,
    })
  }
  const focused = () => document.activeElement?.textContent?.trim()

  test('ARIA menu semantics with roving tabindex', () => {
    const wrapper = mountMenu()
    expect(wrapper.attributes('role')).toBe('menu')
    expect(wrapper.attributes('aria-label')).toBe('Message actions')
    expect(wrapper.attributes('aria-orientation')).toBe('vertical')
    const items = wrapper.findAll('[role="menuitem"]')
    expect(items).toHaveLength(4)
    expect(items.map((item) => item.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    expect(items[2]!.attributes('disabled')).toBeDefined()
    expect(items[2]!.attributes('aria-disabled')).toBe('true')
    expect(items[0]!.find('.convui-icon').attributes('aria-hidden')).toBe('true')
    wrapper.unmount()
  })

  test('Arrow keys move focus, skip disabled items and wrap; Home/End jump', async () => {
    const wrapper = mountMenu()
    await (wrapper.vm as unknown as { focus: () => Promise<void> }).focus()
    expect(focused()).toBe('Copy message')
    await wrapper.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Retry response')
    await wrapper.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Inspect payload')
    await wrapper.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Copy message')
    await wrapper.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('Inspect payload')
    await wrapper.trigger('keydown', { key: 'Home' })
    expect(focused()).toBe('Copy message')
    await wrapper.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('Inspect payload')
    // Only the focused item is in the tab order.
    const tabbable = wrapper
      .findAll('[role="menuitem"]')
      .filter((item) => item.attributes('tabindex') === '0')
    expect(tabbable.map((item) => item.text())).toEqual(['Inspect payload'])
    wrapper.unmount()
  })

  test('typeahead moves to the next item starting with the typed character', async () => {
    const wrapper = mountMenu()
    await (wrapper.vm as unknown as { focus: () => Promise<void> }).focus()
    await wrapper.trigger('keydown', { key: 'i' })
    expect(focused()).toBe('Inspect payload')
    await wrapper.trigger('keydown', { key: 'd' })
    // "Delete" is disabled, so focus stays.
    expect(focused()).toBe('Inspect payload')
    wrapper.unmount()
  })

  test('selection emits the value; disabled items are inert', async () => {
    const wrapper = mountMenu()
    const items = wrapper.findAll('[role="menuitem"]')
    ;(items[1]!.element as HTMLButtonElement).click()
    ;(items[2]!.element as HTMLButtonElement).click()
    expect(wrapper.emitted('select')).toEqual([['retry']])
    wrapper.unmount()
  })

  test('Escape and Tab ask the host to close', async () => {
    const wrapper = mountMenu()
    await wrapper.trigger('keydown', { key: 'Escape' })
    await wrapper.trigger('keydown', { key: 'Tab' })
    expect(wrapper.emitted('close')).toHaveLength(2)
    wrapper.unmount()
  })

  test('focus("last") opens on the last enabled item', async () => {
    const wrapper = mountMenu()
    await (wrapper.vm as unknown as { focus: (p: 'last') => Promise<void> }).focus('last')
    expect(focused()).toBe('Inspect payload')
    wrapper.unmount()
  })

  test('states use tokens: hover, focus-visible, disabled without opacity', () => {
    expect(declarations('.convui-menu__item:hover:not(:disabled)').get('background')).toBe(
      'var(--convui-action-subtle-hover)',
    )
    expect(declarations('.convui-menu__item:focus-visible').get('outline')).toBe(
      'var(--convui-focus-ring-width) solid var(--convui-focus)',
    )
    const disabled = declarations('.convui-menu__item:disabled')
    expect(disabled.get('color')).toBe('var(--convui-disabled-foreground)')
    expect(disabled.has('opacity')).toBe(false)
    expect(declarations('.convui-menu').get('border-radius')).toBe('var(--convui-radius-lg)')
  })
})

describe('Tooltip', () => {
  test('without a trigger it renders the static bubble (backwards compatible)', () => {
    const wrapper = mount(Tooltip, { props: { text: 'Help' } })
    expect(wrapper.text()).toBe('Help')
    expect(wrapper.attributes('role')).toBe('tooltip')
    expect(wrapper.attributes('hidden')).toBeUndefined()
    wrapper.unmount()
  })

  function mountWithTrigger(text = 'Inspect the message payload', label = 'Inspect payload') {
    return mount(Tooltip, {
      props: { text, openDelay: 50, closeDelay: 20 },
      slots: { default: () => h(IconButton, { label, icon: 'code' }) },
      attachTo: document.body,
    })
  }

  test('describes the trigger with aria-describedby and starts hidden', () => {
    const wrapper = mountWithTrigger()
    const bubble = wrapper.find('[role="tooltip"]')
    const trigger = wrapper.find('button')
    expect(bubble.attributes('hidden')).toBeDefined()
    expect(trigger.attributes('aria-describedby')).toBe(bubble.attributes('id'))
    // The name still comes from the trigger's own label.
    expect(trigger.attributes('aria-label')).toBe('Inspect payload')
    wrapper.unmount()
  })

  test('does not duplicate the announcement when the text repeats the name', () => {
    const wrapper = mountWithTrigger('Copy message', 'Copy message')
    expect(wrapper.find('button').attributes('aria-describedby')).toBeUndefined()
    wrapper.unmount()
  })

  test('keyboard focus shows it immediately; blur and Escape dismiss it', async () => {
    const wrapper = mountWithTrigger()
    const trigger = wrapper.find('button').element as HTMLButtonElement
    trigger.focus()
    await nextTick()
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeUndefined()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeDefined()
    trigger.blur()
    trigger.focus()
    await nextTick()
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeUndefined()
    trigger.blur()
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeDefined()
    wrapper.unmount()
  })

  test('hover shows after the open delay and hides after the close delay; touch is ignored', async () => {
    vi.useFakeTimers()
    const wrapper = mountWithTrigger()
    const anchor = wrapper.find('.convui-tooltip-anchor')
    await anchor.trigger('pointerenter', { pointerType: 'touch' })
    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeDefined()

    await anchor.trigger('pointerenter', { pointerType: 'mouse' })
    vi.advanceTimersByTime(49)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeDefined()
    vi.advanceTimersByTime(1)
    await nextTick()
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeUndefined()

    await anchor.trigger('pointerleave')
    vi.advanceTimersByTime(20)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeDefined()
    wrapper.unmount()
  })

  test('hovering the bubble keeps it open (WCAG 1.4.13 hoverable)', async () => {
    vi.useFakeTimers()
    const wrapper = mountWithTrigger()
    const exposed = wrapper.vm as unknown as { show: () => Promise<void> }
    await exposed.show()
    await nextTick()
    const bubble = wrapper.find('[role="tooltip"]')
    await bubble.trigger('pointerleave')
    await bubble.trigger('pointerenter')
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').attributes('hidden')).toBeUndefined()
    wrapper.unmount()
  })

  test('disabling clears queued/open hints and removes only its own description id', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Tooltip, {
      props: { text: 'Details', openDelay: 50 },
      slots: { default: () => h('button', { 'aria-describedby': 'host' }, 'Action') },
      attachTo: document.body,
    })
    const anchor = wrapper.find('.convui-tooltip-anchor')
    const trigger = wrapper.find('button')
    const bubble = wrapper.find('[role="tooltip"]')
    expect(trigger.attributes('aria-describedby')).toBe(`host ${bubble.attributes('id')}`)
    await anchor.trigger('pointerenter', { pointerType: 'mouse' })
    await wrapper.setProps({ disabled: true })
    vi.advanceTimersByTime(100)
    expect(bubble.attributes('hidden')).toBeDefined()
    expect(trigger.attributes('aria-describedby')).toBe('host')
    await wrapper.setProps({ disabled: false })
    trigger.element.focus()
    await nextTick()
    expect(bubble.attributes('hidden')).toBeUndefined()
    await wrapper.setProps({ disabled: true })
    expect(bubble.attributes('hidden')).toBeDefined()
    expect(trigger.attributes('aria-describedby')).toBe('host')
    wrapper.unmount()
  })

  test('keeps the tooltip open while either focus or hover remains', async () => {
    vi.useFakeTimers()
    const wrapper = mountWithTrigger()
    const anchor = wrapper.find('.convui-tooltip-anchor')
    const trigger = wrapper.find('button').element
    const bubble = wrapper.find('[role="tooltip"]')
    trigger.focus()
    await anchor.trigger('pointerenter', { pointerType: 'mouse' })
    await anchor.trigger('pointerleave', { pointerType: 'mouse' })
    vi.advanceTimersByTime(100)
    await nextTick()
    expect(bubble.attributes('hidden')).toBeUndefined()
    await anchor.trigger('pointerenter', { pointerType: 'mouse' })
    trigger.blur()
    await nextTick()
    expect(bubble.attributes('hidden')).toBeUndefined()
    await anchor.trigger('pointerleave', { pointerType: 'mouse' })
    vi.advanceTimersByTime(20)
    await nextTick()
    expect(bubble.attributes('hidden')).toBeDefined()
    wrapper.unmount()
  })

  test('clamps both axes when neither side has room', async () => {
    const wrapper = mountWithTrigger()
    const anchor = wrapper.find('.convui-tooltip-anchor').element
    const bubble = wrapper.find<HTMLElement>('[role="tooltip"]').element
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({
        x: window.innerWidth - 20,
        y: window.innerHeight / 2,
        width: 40,
        height: 40,
      }),
    )
    const height = window.innerHeight - 20
    vi.spyOn(bubble, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ width: 240, height }),
    )
    wrapper.find('button').element.focus()
    await nextTick()
    await nextTick()
    expect(Number.parseFloat(bubble.style.top)).toBeGreaterThanOrEqual(8)
    expect(Number.parseFloat(bubble.style.top) + height).toBeLessThanOrEqual(window.innerHeight - 8)
    expect(bubble.style.left).toBe(`${window.innerWidth - 248}px`)
    wrapper.unmount()
  })

  test('is positioned in the viewport with fixed coordinates (no clipping) and flips', async () => {
    const wrapper = mountWithTrigger()
    const anchor = wrapper.find('.convui-tooltip-anchor').element as HTMLElement
    const bubble = wrapper.find('[role="tooltip"]').element as HTMLElement
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 4, y: 10, width: 40, height: 40 }),
    )
    vi.spyOn(bubble, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 43 }),
    )
    await (wrapper.vm as unknown as { show: () => Promise<void> }).show()
    await nextTick()
    // No room above (y = 10): flips below; clamped to the 8px viewport margin.
    expect(bubble.className).toContain('convui-tooltip--bottom')
    expect(bubble.style.top).toBe('58px')
    expect(bubble.style.left).toBe('8px')
    expect(declarations('.convui-tooltip--floating').get('position')).toBe('fixed')
    wrapper.unmount()
  })

  test('warns when the trigger has no accessible name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const wrapper = mount(Tooltip, {
      props: { text: 'Copy' },
      slots: { default: () => h('button', { type: 'button' }) },
      attachTo: document.body,
    })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no accessible name'))
    wrapper.unmount()
  })

  test('scoped slot exposes the tooltip id for manual association', () => {
    let received = ''
    const wrapper = mount(Tooltip, {
      props: { text: 'Help' },
      slots: {
        default: (props: { describedBy: string }) => {
          received = props.describedBy
          return h('button', { type: 'button', 'aria-label': 'Help topic' })
        },
      },
      attachTo: document.body,
    })
    expect(received).toBe(wrapper.find('[role="tooltip"]').attributes('id'))
    wrapper.unmount()
  })

  test('uses the Figma geometry and inverse colors', () => {
    const bubble = declarations('.convui-tooltip')
    expect(bubble.get('background')).toBe('var(--convui-foreground)')
    expect(bubble.get('color')).toBe('var(--convui-background)')
    expect(bubble.get('padding')).toBe('var(--convui-space-3)')
    expect(bubble.get('border-radius')).toBe('var(--convui-radius-md)')
  })
})

describe('ProtocolBlockSkeleton', () => {
  test('renders kind geometry with a single accessible status region', () => {
    const wrapper = mount(ProtocolBlockSkeleton, {
      props: { kind: 'table', label: 'Loading table' },
    })
    expect(wrapper.attributes('data-convui-protocol-block-skeleton')).toBeDefined()
    expect(wrapper.attributes('data-kind')).toBe('table')
    expect(wrapper.attributes('role')).toBe('status')
    // No permanent aria-busy (it tells AT to wait) and the name is real text in the
    // region, which screen readers read, instead of an aria-label (review U-M1).
    expect(wrapper.attributes('aria-busy')).toBeUndefined()
    expect(wrapper.find('.convui-sr-only').text()).toBe('Loading table')
    expect(wrapper.findAll('[role="status"]')).toHaveLength(1)
    expect(wrapper.find('.convui-pbs__table').exists()).toBe(true)
    expect(wrapper.findAll('.convui-pbs__bone--cell').length).toBe(12)
    expect(wrapper.find('.convui-pbs__table').attributes('aria-hidden')).toBe('true')
    wrapper.unmount()
  })

  test('defaults to mixed geometry composing multiple shapes', () => {
    const wrapper = mount(ProtocolBlockSkeleton)
    expect(wrapper.attributes('data-kind')).toBe('mixed')
    expect(wrapper.find('.convui-pbs__bone--title').exists()).toBe(true)
    expect(wrapper.find('.convui-pbs__stats').exists()).toBe(true)
    expect(wrapper.find('.convui-pbs__actions').exists()).toBe(true)
    wrapper.unmount()
  })

  test('stats, checklist, progress and actions match expected geometry', () => {
    const stats = mount(ProtocolBlockSkeleton, { props: { kind: 'stats' } })
    expect(stats.findAll('.convui-pbs__bone--card')).toHaveLength(2)
    stats.unmount()

    const checklist = mount(ProtocolBlockSkeleton, { props: { kind: 'checklist' } })
    expect(checklist.findAll('.convui-pbs__bone--check')).toHaveLength(3)
    expect(checklist.findAll('.convui-pbs__row')).toHaveLength(3)
    checklist.unmount()

    const progress = mount(ProtocolBlockSkeleton, { props: { kind: 'progress' } })
    expect(progress.find('.convui-pbs__bone--label').exists()).toBe(true)
    expect(progress.find('.convui-pbs__bone--bar').exists()).toBe(true)
    progress.unmount()

    const actions = mount(ProtocolBlockSkeleton, { props: { kind: 'actions' } })
    expect(actions.findAll('.convui-pbs__bone--button')).toHaveLength(2)
    actions.unmount()
  })

  test('static mode disables the pulse class', () => {
    const wrapper = mount(ProtocolBlockSkeleton, {
      props: { kind: 'text', animated: false },
    })
    expect(wrapper.classes()).toContain('convui-protocol-block-skeleton--static')
    wrapper.unmount()
  })
})

describe('Skeleton', () => {
  test('renders the requested lines, a short last line and an accessible status', () => {
    const wrapper = mount(Skeleton, { props: { lines: 4 } })
    const lines = wrapper.findAll('.convui-skeleton__line')
    expect(lines).toHaveLength(4)
    expect(lines[3]!.classes()).toContain('convui-skeleton__line--short')
    expect(lines.every((line) => line.attributes('aria-hidden') === 'true')).toBe(true)
    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.attributes('aria-busy')).toBeUndefined()
    expect(wrapper.find('.convui-sr-only').text()).toBe('Loading content')
    wrapper.unmount()
  })

  test('optional title bar, custom label and static mode', () => {
    const wrapper = mount(Skeleton, {
      props: { lines: 2, title: true, label: 'Loading messages', animated: false },
    })
    expect(wrapper.find('.convui-skeleton__title').exists()).toBe(true)
    expect(wrapper.find('.convui-sr-only').text()).toBe('Loading messages')
    expect(wrapper.classes()).toContain('convui-skeleton--static')
    wrapper.unmount()
  })

  test('line count is clamped to 1–50 integers', () => {
    for (const [lines, expected] of [
      [0, 1],
      [-3, 1],
      [2.7, 2],
      [500, 50],
      [Number.NaN, 3],
    ] as const) {
      const wrapper = mount(Skeleton, { props: { lines } })
      expect(wrapper.findAll('.convui-skeleton__line'), String(lines)).toHaveLength(expected)
      wrapper.unmount()
    }
  })

  test('a single line is full width', () => {
    const wrapper = mount(Skeleton, { props: { lines: 1 } })
    expect(wrapper.find('.convui-skeleton__line--short').exists()).toBe(false)
    wrapper.unmount()
  })

  test('geometry is fixed and configurable through component hooks (no layout shift)', () => {
    const line = declarations('.convui-skeleton__line')
    expect(line.get('height')).toBe('var(--convui-skeleton-line-height, 0.75rem)')
    expect(declarations('.convui-skeleton__title').get('height')).toBe(
      'var(--convui-skeleton-title-height, 0.875rem)',
    )
    expect(declarations('.convui-skeleton').get('gap')).toBe(
      'var(--convui-skeleton-gap, var(--convui-space-3))',
    )
    const shared = declarations('.convui-skeleton__line')
    expect(shared.get('flex')).toBe('none')
  })

  test('keeps the approved 1800ms opacity pulse and stops under reduced motion', () => {
    expect(declarations('.convui-skeleton__line').get('animation')).toBe(
      'convui-skeleton-pulse var(--convui-duration-skeleton) var(--convui-easing-in-out) infinite',
    )
    expect(base).not.toMatch(/shimmer|linear-gradient\(/)
    const reduced = allRules.filter((rule) => rule.media?.includes('prefers-reduced-motion'))
    const stop = reduced.find((rule) => rule.selectors.includes('.convui-skeleton__line'))
    expect(stop?.declarations.get('animation')).toBe('none')
    expect(reduced.some((rule) => rule.selectors.includes('.convui-skeleton__title'))).toBe(true)
  })

  test('reacts to prop changes without remounting the region', async () => {
    const lines = ref(2)
    const wrapper = mount({ render: () => h(Skeleton, { lines: lines.value }) })
    const region = wrapper.find('.convui-skeleton').element
    lines.value = 5
    await nextTick()
    expect(wrapper.find('.convui-skeleton').element).toBe(region)
    expect(wrapper.findAll('.convui-skeleton__line')).toHaveLength(5)
    wrapper.unmount()
  })
})
