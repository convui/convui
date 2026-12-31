/** FloatingConversation — Conversation + ChatLauncher floating shell. */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'

import { ChatLauncher, FloatingConversation } from '../src/index'
import { parseCss, readUi } from './helpers/cssTokens'

const base = readUi('src/styles/base.css')
const rules = parseCss(base).filter((rule) => !rule.media)
function declarations(selector: string): Map<string, string> {
  const merged = new Map<string, string>()
  for (const rule of rules) {
    if (rule.selectors.includes(selector)) {
      for (const [key, value] of rule.declarations) merged.set(key, value)
    }
  }
  return merged
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('FloatingConversation', () => {
  test('is exported and renders data attributes', () => {
    const wrapper = mount(FloatingConversation, {
      props: { placement: 'fixed-end' },
      attachTo: document.body,
    })
    const root = wrapper.get('[data-convui-floating-conversation]')
    expect(root.attributes('data-placement')).toBe('fixed-end')
    expect(root.attributes('data-open')).toBe('false')
    expect(root.classes()).toContain('convui-floating-conversation--fixed-end')
    expect(wrapper.findComponent(ChatLauncher).exists()).toBe(true)
    wrapper.unmount()
  })

  test('uncontrolled defaultOpen opens the panel', () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
      slots: { default: () => 'Draft body' },
    })
    expect(wrapper.get('[data-convui-floating-conversation]').attributes('data-open')).toBe('true')
    expect(wrapper.find('[data-convui-conversation]').exists()).toBe(true)
    expect(wrapper.find('.convui-floating-conversation__panel').isVisible()).toBe(true)
    wrapper.unmount()
  })

  test('controlled modelValue drives open; emits update/open/close on launcher toggle', async () => {
    const Host = defineComponent({
      setup() {
        const open = ref(false)
        return () =>
          h(FloatingConversation, {
            modelValue: open.value,
            'onUpdate:modelValue': (value: boolean) => {
              open.value = value
            },
          })
      },
    })
    const wrapper = mount(Host, { attachTo: document.body })
    const shell = wrapper.findComponent(FloatingConversation)

    expect(shell.attributes('data-open')).toBe('false')
    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(shell.emitted('update:modelValue')).toEqual([[true]])
    expect(shell.emitted('open')).toEqual([[]])
    expect(shell.attributes('data-open')).toBe('true')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(shell.emitted('update:modelValue')).toEqual([[true], [false]])
    expect(shell.emitted('close')).toEqual([[]])
    expect(shell.attributes('data-open')).toBe('false')
    wrapper.unmount()
  })

  test('uncontrolled toggle updates internal open and emits', async () => {
    const wrapper = mount(FloatingConversation, { attachTo: document.body })
    expect(wrapper.attributes('data-open')).toBe('false')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    expect(wrapper.emitted('open')).toEqual([[]])
    expect(wrapper.attributes('data-open')).toBe('true')
    expect(wrapper.find('.convui-chat-launcher').classes()).toContain('convui-chat-launcher--open')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.emitted('close')).toEqual([[]])
    expect(wrapper.attributes('data-open')).toBe('false')
    wrapper.unmount()
  })

  test('disabled blocks launcher open', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { disabled: true },
      attachTo: document.body,
    })
    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.attributes('data-open')).toBe('false')
    wrapper.unmount()
  })

  test('unread badge only when closed', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { unreadCount: 4, defaultOpen: false },
      attachTo: document.body,
    })
    expect(wrapper.find('.convui-chat-launcher__badge').text()).toBe('4')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.find('.convui-chat-launcher__badge').exists()).toBe(false)
    wrapper.unmount()
  })

  test('Escape dismisses when closeOnEscape', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnEscape: true },
      attachTo: document.body,
    })
    expect(wrapper.attributes('data-open')).toBe('true')
    // Only an Escape pressed inside the widget closes it (review U-A3).
    const panel = wrapper.find('.convui-floating-conversation__panel').element as HTMLElement
    panel.focus()
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(wrapper.emitted('close')).toEqual([[]])
    expect(wrapper.attributes('data-open')).toBe('false')
    wrapper.unmount()
  })

  test('Escape restores focus to the launcher after close', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnEscape: true },
      attachTo: document.body,
    })
    const launcher = wrapper.find('.convui-chat-launcher').element as HTMLElement
    const panel = wrapper.find('.convui-floating-conversation__panel').element as HTMLElement
    panel.focus()
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    await nextTick()
    expect(wrapper.attributes('data-open')).toBe('false')
    expect(document.activeElement).toBe(launcher)
    wrapper.unmount()
  })

  test('open, close, and reopen keep the panel mounted and usable', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: false },
      attachTo: document.body,
      slots: {
        messages: () => h('p', { 'data-testid': 'body' }, 'Hello'),
        composer: () => h('textarea', { 'data-testid': 'composer' }),
      },
    })
    expect(wrapper.attributes('data-open')).toBe('false')
    expect(wrapper.find('.convui-floating-conversation__panel').isVisible()).toBe(false)

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.attributes('data-open')).toBe('true')
    expect(wrapper.find('[data-testid="body"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="composer"]').exists()).toBe(true)

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.attributes('data-open')).toBe('false')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.attributes('data-open')).toBe('true')
    expect(wrapper.find('[data-testid="body"]').text()).toBe('Hello')
    wrapper.unmount()
  })

  test('contained shell stretches within host insets and caps panel height', () => {
    const shell = declarations('.convui-floating-conversation--contained')
    // Vertical stretch between host insets → definite height for % panel math.
    expect(shell.get('inset-block')).toBe('var(--convui-space-5)')
    expect(shell.get('inset-inline-end')).toBe('var(--convui-space-5)')
    expect(shell.get('width')).toContain('var(--convui-floating-panel-width')
    expect(shell.get('width')).toContain('100%')
    expect(shell.get('max-width')).toContain('100%')
    expect(shell.get('justify-content')).toBe('flex-end')

    const panel = declarations(
      '.convui-floating-conversation--contained .convui-floating-conversation__panel',
    )
    // Figma Open 148:3152 — 700px panel capped, then shrinks to host − launcher − gap.
    expect(panel.get('max-height')).toContain('43.75rem')
    expect(panel.get('max-height')).toContain('100%')
    expect(panel.get('max-height')).toContain('var(--convui-chat-launcher-size')
    expect(panel.get('width')).toBe('100%')
    expect(panel.get('flex')).toContain('1')
  })

  test('header and composer stay non-shrinking; EmptyState fills messages', () => {
    expect(declarations('.convui-conversation__header').get('flex-shrink')).toBe('0')
    expect(declarations('.convui-conversation__composer').get('flex-shrink')).toBe('0')
    const empty = declarations('.convui-conversation__messages > .convui-empty')
    expect(empty.get('flex')).toContain('1')
    expect(empty.get('min-height')).toBe('0')
    expect(declarations('.convui-empty').get('justify-content')).toBe('center')
    expect(
      declarations('.convui-conversation__messages > .convui-message-list').get('overflow'),
    ).toBe('auto')
  })

  test('Escape does not dismiss when closeOnEscape is false', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnEscape: false },
      attachTo: document.body,
    })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.attributes('data-open')).toBe('true')
    wrapper.unmount()
  })

  test('outside pointerdown dismisses only when closeOnOutside', async () => {
    const outside = document.createElement('button')
    outside.type = 'button'
    outside.textContent = 'outside'
    document.body.appendChild(outside)

    const closedByDefault = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnOutside: false },
      attachTo: document.body,
    })
    outside.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }),
    )
    await nextTick()
    expect(closedByDefault.emitted('close')).toBeUndefined()
    expect(closedByDefault.attributes('data-open')).toBe('true')
    closedByDefault.unmount()

    const dismissible = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnOutside: true },
      attachTo: document.body,
    })
    outside.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }),
    )
    await nextTick()
    expect(dismissible.emitted('close')).toEqual([[]])
    expect(dismissible.attributes('data-open')).toBe('false')
    dismissible.unmount()
    outside.remove()
  })

  test('outside clicks on launcher or panel do not dismiss', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnOutside: true },
      attachTo: document.body,
      slots: { default: () => 'Inside panel' },
    })
    wrapper
      .find('.convui-chat-launcher')
      .element.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }),
      )
    await nextTick()
    expect(wrapper.attributes('data-open')).toBe('true')

    wrapper
      .get('.convui-floating-conversation__panel')
      .element.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }),
      )
    await nextTick()
    expect(wrapper.attributes('data-open')).toBe('true')
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })

  test.each(['fixed-end', 'fixed-start', 'contained'] as const)(
    'placement %s sets class and data-placement',
    (placement) => {
      const wrapper = mount(FloatingConversation, {
        props: { placement },
        attachTo: document.body,
      })
      expect(wrapper.attributes('data-placement')).toBe(placement)
      expect(wrapper.classes()).toContain(`convui-floating-conversation--${placement}`)
      wrapper.unmount()
    },
  )

  test('panel stays mounted after close so slot state survives reopen', async () => {
    const Draft = defineComponent({
      setup() {
        const text = ref('keep-me')
        return () =>
          h('input', {
            'data-testid': 'draft',
            value: text.value,
            onInput: (event: Event) => {
              text.value = (event.target as HTMLInputElement).value
            },
          })
      },
    })
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
      slots: { default: () => h(Draft) },
    })
    const input = wrapper.get('[data-testid="draft"]')
    await input.setValue('edited-draft')
    expect((input.element as HTMLInputElement).value).toBe('edited-draft')

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.attributes('data-open')).toBe('false')
    expect(wrapper.find('[data-testid="draft"]').exists()).toBe(true)
    expect(wrapper.find('.convui-floating-conversation__panel').isVisible()).toBe(false)

    await wrapper.find('.convui-chat-launcher').trigger('click')
    expect(wrapper.attributes('data-open')).toBe('true')
    expect((wrapper.get('[data-testid="draft"]').element as HTMLInputElement).value).toBe(
      'edited-draft',
    )
    wrapper.unmount()
  })

  test('removes document listeners on unmount', async () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
    })
    expect(addSpy.mock.calls.some(([type]) => type === 'keydown')).toBe(true)
    expect(addSpy.mock.calls.some(([type]) => type === 'pointerdown')).toBe(true)

    wrapper.unmount()
    expect(removeSpy.mock.calls.some(([type]) => type === 'keydown')).toBe(true)
    expect(removeSpy.mock.calls.some(([type]) => type === 'pointerdown')).toBe(true)
  })

  test('open ChatLauncher keeps circular close affordance (not a bare X)', () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
    })
    const launcher = wrapper.find('.convui-chat-launcher')
    expect(launcher.classes()).toContain('convui-chat-launcher--icon')
    expect(launcher.classes()).toContain('convui-chat-launcher--open')
    expect(launcher.find('[data-icon="close"]').exists()).toBe(true)
    wrapper.unmount()
  })

  test('panelId wires aria-controls; auto id when omitted', () => {
    const withId = mount(FloatingConversation, {
      props: { panelId: 'host-chat-panel', defaultOpen: true },
      attachTo: document.body,
    })
    expect(withId.find('.convui-chat-launcher').attributes('aria-controls')).toBe('host-chat-panel')
    expect(withId.find('.convui-floating-conversation__panel').attributes('id')).toBe(
      'host-chat-panel',
    )
    withId.unmount()

    const auto = mount(FloatingConversation, { attachTo: document.body })
    const controls = auto.find('.convui-chat-launcher').attributes('aria-controls')
    expect(controls).toBeTruthy()
    expect(auto.find('.convui-floating-conversation__panel').attributes('id')).toBe(controls)
    auto.unmount()
  })

  test('fixed placement uses logical insets; contained uses absolute', () => {
    expect(declarations('.convui-floating-conversation--fixed-end').get('position')).toBe('fixed')
    expect(
      declarations('.convui-floating-conversation--fixed-end').get('inset-inline-end'),
    ).toBeTruthy()
    expect(
      declarations('.convui-floating-conversation--fixed-start').get('inset-inline-start'),
    ).toBeTruthy()
    expect(declarations('.convui-floating-conversation--fixed-end').has('right')).toBe(false)
    expect(declarations('.convui-floating-conversation--contained').get('position')).toBe(
      'absolute',
    )
    expect(declarations('.convui-floating-conversation__panel').get('width')).toBe(
      'var(--convui-floating-panel-width, 32.5rem)',
    )
  })

  test('shell ignores pointer events; only the panel surface and launcher opt in', () => {
    expect(declarations('.convui-floating-conversation').get('pointer-events')).toBe('none')
    const panel = '.convui-floating-conversation__panel > .convui-conversation'
    const launcher = '.convui-floating-conversation__launcher > .convui-chat-launcher'
    expect(declarations(panel).get('pointer-events')).toBe('auto')
    expect(declarations(launcher).get('pointer-events')).toBe('auto')

    // The selectors must match the rendered structure, or the widget goes inert.
    const wrapper = mount(FloatingConversation, { props: { defaultOpen: true } })
    expect(wrapper.element.querySelector(panel)).not.toBeNull()
    expect(wrapper.element.querySelector(launcher)).not.toBeNull()
    wrapper.unmount()
  })

  test('forwards Conversation slots and launcher icon slots', () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
      slots: {
        header: () => h('span', { 'data-testid': 'hdr' }, 'Header'),
        messages: () => h('span', { 'data-testid': 'msgs' }, 'Msgs'),
        composer: () => h('span', { 'data-testid': 'cmp' }, 'Composer'),
        footer: () => h('span', { 'data-testid': 'ftr' }, 'Footer'),
        'launcher-icon': () => h('span', { 'data-testid': 'licon' }, 'L'),
        'launcher-close-icon': () => h('span', { 'data-testid': 'xicon' }, 'X'),
      },
    })
    expect(wrapper.find('[data-testid="hdr"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="msgs"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="cmp"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="ftr"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="xicon"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
