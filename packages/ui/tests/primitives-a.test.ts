/** F04 Primitives — Lote A: Icon, Button, IconButton. */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { h } from 'vue'

import { Button, Icon, IconButton } from '../src/index'
import { parseCss, readUi } from './helpers/cssTokens'

const ICON_NAMES = [
  'send',
  'stop',
  'retry',
  'check',
  'close',
  'alert',
  'user',
  'conversation',
  'code',
  'report',
  'chevron-right',
  'copy',
  'tool',
  'system',
  'minus',
  'info',
] as const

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
})

describe('Icon', () => {
  test.each(ICON_NAMES)(
    '%s renders the authored glyph inline, painted with currentColor',
    (name) => {
      const wrapper = mount(Icon, { props: { name } })
      const svg = wrapper.find('svg')
      expect(svg.exists()).toBe(true)
      expect(wrapper.find('img').exists()).toBe(false)
      expect(svg.attributes('viewBox')).toBe('0 0 24 24')
      expect(svg.attributes('aria-hidden')).toBe('true')
      expect(svg.attributes('focusable')).toBe('false')
      const html = wrapper.html()
      expect(html).not.toMatch(/#[0-9a-f]{6}/i)
      expect(html).toContain('stroke="currentColor"')
      // Fixed sizes are dropped so CSS controls the glyph size.
      expect(svg.attributes('width')).toBeUndefined()
      expect(svg.attributes('height')).toBeUndefined()
      expect(svg.attributes('style')).toBeUndefined()
      wrapper.unmount()
    },
  )

  test('the authored SVG files are reused unchanged', () => {
    for (const name of ICON_NAMES) {
      expect(readUi(`src/assets/icons/${name}.svg`)).toMatch(/stroke="#202A36"/)
    }
  })

  test('decorative by default, named when a label is given', () => {
    const decorative = mount(Icon, { props: { name: 'copy' } })
    expect(decorative.attributes('aria-hidden')).toBe('true')
    expect(decorative.attributes('role')).toBeUndefined()
    decorative.unmount()

    const named = mount(Icon, { props: { name: 'alert', label: 'Warning' } })
    expect(named.attributes('role')).toBe('img')
    expect(named.attributes('aria-label')).toBe('Warning')
    expect(named.attributes('aria-hidden')).toBeUndefined()
    named.unmount()
  })

  test('sizes are 16 / 20 / 24 px and coloring needs no CSS filter', () => {
    expect(declarations('.convui-icon--sm').get('width')).toBe('1rem')
    expect(declarations('.convui-icon--md').get('width')).toBe('1.25rem')
    expect(declarations('.convui-icon--lg').get('width')).toBe('1.5rem')
    expect(declarations('.convui-icon').get('color')).toBe('inherit')
    for (const rule of rules) {
      if (rule.selectors.some((selector) => selector.includes('convui-icon'))) {
        expect(rule.declarations.has('filter'), rule.selectors.join(',')).toBe(false)
      }
    }
    expect(base).not.toMatch(/\.convui-icon img/)
  })
})

describe('Button', () => {
  test('renders optional icons before and after the label', () => {
    const wrapper = mount(Button, {
      props: { iconStart: 'send', iconEnd: 'chevron-right' },
      slots: { default: 'Send' },
    })
    const icons = wrapper.findAll('.convui-icon')
    expect(icons.map((icon) => icon.attributes('data-icon'))).toEqual(['send', 'chevron-right'])
    const content = wrapper.find('.convui-button__content').element
    expect(content.firstElementChild?.getAttribute('data-icon')).toBe('send')
    expect(content.lastElementChild?.getAttribute('data-icon')).toBe('chevron-right')
    expect(icons.every((icon) => icon.attributes('aria-hidden') === 'true')).toBe(true)
    wrapper.unmount()
  })

  test('icon slots replace the icon props', () => {
    const wrapper = mount(Button, {
      props: { iconStart: 'send' },
      slots: { default: 'Go', 'icon-start': () => h('span', { class: 'custom' }, '*') },
    })
    expect(wrapper.find('.custom').exists()).toBe(true)
    expect(wrapper.find('[data-icon="send"]').exists()).toBe(false)
    wrapper.unmount()
  })

  test('small buttons use small icons', () => {
    const wrapper = mount(Button, {
      props: { size: 'sm', iconStart: 'copy' },
      slots: { default: 'Copy' },
    })
    expect(wrapper.find('.convui-icon').classes()).toContain('convui-icon--sm')
    wrapper.unmount()
  })

  test('works in a native form: submit, reset and fall-through form attributes', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const wrapper = mount(
      {
        render: () =>
          h('form', { onSubmit }, [
            h('input', { name: 'email', value: 'a@b.c' }),
            h(Button, { type: 'submit', name: 'intent', value: 'save' }, () => 'Save'),
            h(Button, { type: 'reset' }, () => 'Reset'),
          ]),
      },
      { attachTo: document.body },
    )
    const [submit, reset] = wrapper.findAll('button')
    expect(submit!.attributes('type')).toBe('submit')
    expect(submit!.attributes('name')).toBe('intent')
    expect(submit!.attributes('value')).toBe('save')
    expect(reset!.attributes('type')).toBe('reset')
    ;(submit!.element as HTMLButtonElement).click()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  test('disabled and loading buttons cannot submit or be clicked', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const onClick = vi.fn()
    const wrapper = mount(
      {
        render: () =>
          h('form', { onSubmit }, [
            h(Button, { type: 'submit', disabled: true, onClick }, () => 'A'),
            h(Button, { type: 'submit', state: 'loading', onClick }, () => 'B'),
          ]),
      },
      { attachTo: document.body },
    )
    for (const button of wrapper.findAll('button')) {
      ;(button.element as HTMLButtonElement).click()
    }
    expect(onSubmit).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  test('states: hover, pressed, focus-visible and disabled use tokens, never opacity or filters', () => {
    for (const variant of ['primary', 'secondary', 'ghost', 'danger']) {
      expect(declarations(`.convui-button--${variant}:hover:not(:disabled)`).size, variant).toBe(1)
      expect(declarations(`.convui-button--${variant}:active:not(:disabled)`).size, variant).toBe(1)
    }
    const focus = declarations('.convui-button:focus-visible')
    expect(focus.get('border-color')).toBe('var(--convui-focus)')
    // 2px inner border (Figma 28:30) = 1px border + 1px inset ring, so focus never resizes
    // the button (review T-B13).
    expect(focus.has('border-width')).toBe(false)
    expect(focus.get('box-shadow')).toBe(
      'inset 0 0 0 calc(var(--convui-focus-ring-width) - var(--convui-border-width)) var(--convui-focus)',
    )
    const disabled = declarations('.convui-button:disabled')
    expect(disabled.get('color')).toBe('var(--convui-disabled-foreground)')
    expect(disabled.has('opacity')).toBe(false)
    expect(disabled.has('filter')).toBe(false)
  })

  test('customizable through tokens: danger reads component hooks with semantic fallbacks', () => {
    expect(declarations('.convui-button--danger').get('background')).toBe(
      'var(--convui-button-danger-background, var(--convui-danger))',
    )
    expect(declarations('.convui-button--secondary').get('border-color')).toBe(
      'var(--convui-control-border)',
    )
  })
})

describe('IconButton', () => {
  test('requires and exposes an accessible name; type defaults to button', () => {
    const wrapper = mount(IconButton, { props: { label: 'Copy message', icon: 'copy' } })
    const button = wrapper.find('button')
    expect(button.attributes('aria-label')).toBe('Copy message')
    expect(button.attributes('type')).toBe('button')
    expect(wrapper.find('.convui-icon').attributes('aria-hidden')).toBe('true')
    wrapper.unmount()
  })

  test('warns when the accessible name is empty', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const wrapper = mount(IconButton, { props: { label: '  ', icon: 'copy' } })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('IconButton needs a non-empty'))
    wrapper.unmount()
  })

  test.each([
    ['sm', '2rem', '1rem'],
    ['md', '2.5rem', '1.25rem'],
    ['lg', '3rem', '1.5rem'],
  ] as const)('size %s is %s square with a %s icon', (size, box, icon) => {
    const wrapper = mount(IconButton, { props: { label: 'Copy', icon: 'copy', size } })
    expect(wrapper.classes()).toContain(`convui-icon-button--${size}`)
    expect(wrapper.find('.convui-icon').classes()).toContain(`convui-icon--${size}`)
    wrapper.unmount()
    const boxRule = declarations(`.convui-icon-button--${size}`)
    expect(boxRule.get('width')).toBe(box)
    expect(boxRule.get('height')).toBe(box)
    expect(declarations(`.convui-icon-button--${size} .convui-icon`).get('width')).toBe(icon)
  })

  test('the default slot wins over the icon prop', () => {
    const wrapper = mount(IconButton, {
      props: { label: 'Close', icon: 'copy' },
      slots: { default: () => h(Icon, { name: 'close' }) },
    })
    expect(wrapper.find('[data-icon="close"]').exists()).toBe(true)
    expect(wrapper.find('[data-icon="copy"]').exists()).toBe(false)
    wrapper.unmount()
  })

  test('dimensions are stable: border-box, centered, focus changes only the border', () => {
    const root = declarations('.convui-icon-button')
    expect(root.get('box-sizing')).toBe('border-box')
    expect(root.get('place-items')).toBe('center')
    expect(root.get('padding')).toBe('0')
    const focus = declarations('.convui-icon-button:focus-visible')
    expect(focus.get('border-width')).toBe('var(--convui-focus-ring-width)')
    expect(focus.has('width')).toBe(false)
  })

  test('disabled uses disabled tokens, never opacity', () => {
    expect(declarations('.convui-icon-button:disabled').get('color')).toBe(
      'var(--convui-disabled-foreground)',
    )
    expect(declarations('.convui-icon-button--solid:disabled').get('background')).toBe(
      'var(--convui-disabled-surface)',
    )
    expect(declarations('.convui-icon-button--outline:disabled').get('border-color')).toBe(
      'var(--convui-disabled-border)',
    )
    for (const selector of [
      '.convui-icon-button:disabled',
      '.convui-icon-button--solid:disabled',
      '.convui-icon-button--outline:disabled',
    ]) {
      expect(declarations(selector).has('opacity'), selector).toBe(false)
    }
  })

  test('popup and toggle semantics are typed props rendered as ARIA attributes', () => {
    const wrapper = mount(IconButton, {
      props: {
        label: 'Actions',
        icon: 'chevron-right',
        hasPopup: 'menu',
        expanded: false,
        controls: 'menu-1',
      },
    })
    const button = wrapper.find('button')
    expect(button.attributes('aria-haspopup')).toBe('menu')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-controls')).toBe('menu-1')
    expect(button.attributes('aria-pressed')).toBeUndefined()
    wrapper.unmount()
    const toggle = mount(Button, { props: { pressed: true }, slots: { default: 'Bold' } })
    expect(toggle.find('button').attributes('aria-pressed')).toBe('true')
    expect(toggle.find('button').attributes('aria-expanded')).toBeUndefined()
    toggle.unmount()
  })

  test('native button semantics: focusable, activation reaches the click handler (jsdom cannot press keys)', async () => {
    const onClick = vi.fn()
    const wrapper = mount(IconButton, {
      props: { label: 'Retry', icon: 'retry', onClick },
      attachTo: document.body,
    })
    const element = wrapper.find('button').element as HTMLButtonElement
    element.focus()
    expect(document.activeElement).toBe(element)
    element.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ disabled: true })
    element.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
