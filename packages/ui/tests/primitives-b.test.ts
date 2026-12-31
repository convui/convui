/** F04 Primitives — Lote B: TextField, Selection, StatusBadge. */
import { mount } from '@vue/test-utils'
import { describe, expect, test, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'

import { Selection, StatusBadge, TextField } from '../src/index'
import { parseCss, readUi } from './helpers/cssTokens'

const rules = parseCss(readUi('src/styles/base.css')).filter((rule) => !rule.media)
function declarations(selector: string): Map<string, string> {
  const merged = new Map<string, string>()
  for (const rule of rules) {
    if (rule.selectors.includes(selector)) {
      for (const [key, value] of rule.declarations) merged.set(key, value)
    }
  }
  return merged
}
function rulesMatching(fragment: string) {
  return rules.filter((rule) => rule.selectors.some((selector) => selector.includes(fragment)))
}

describe('TextField', () => {
  test('label, input and description are associated', () => {
    const wrapper = mount(TextField, {
      props: { label: 'Email address', description: 'We never share it.' },
    })
    const input = wrapper.find('input')
    const label = wrapper.find('label')
    expect(label.attributes('for')).toBe(input.attributes('id'))
    const description = wrapper.find('.convui-text-field__description')
    expect(input.attributes('aria-describedby')).toBe(description.attributes('id'))
    expect(input.attributes('aria-invalid')).toBe('false')
    wrapper.unmount()
  })

  test('error replaces the description, is announced and referenced', () => {
    const wrapper = mount(TextField, {
      props: { label: 'Email', description: 'Help', error: 'Enter a valid email address.' },
    })
    const input = wrapper.find('input')
    const error = wrapper.find('.convui-text-field__error')
    expect(error.attributes('role')).toBe('alert')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe(error.attributes('id'))
    expect(input.attributes('aria-errormessage')).toBe(error.attributes('id'))
    expect(wrapper.find('.convui-text-field__description').exists()).toBe(false)
    expect(wrapper.classes()).toContain('convui-text-field--error')
    wrapper.unmount()
  })

  test('merges changing host descriptions and prioritizes a local validation message', async () => {
    const description = ref('context field-description context')
    const error = ref('')
    const wrapper = mount({
      render: () =>
        h(TextField, {
          id: 'field',
          label: 'Email',
          description: 'Help',
          error: error.value,
          'aria-describedby': description.value,
          'aria-invalid': 'grammar',
          'aria-errormessage': 'host-error',
        }),
    })
    const input = wrapper.find('input')
    expect(input.attributes('aria-describedby')).toBe('context field-description')
    expect(input.attributes('aria-invalid')).toBe('grammar')
    expect(input.attributes('aria-errormessage')).toBe('host-error')

    description.value = 'updated'
    await nextTick()
    expect(input.attributes('aria-describedby')).toBe('updated field-description')
    error.value = 'Enter a valid email address'
    await nextTick()
    expect(input.attributes('aria-describedby')).toBe('updated field-error')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-errormessage')).toBe('field-error')
    wrapper.unmount()
  })

  test('v-model round trip', async () => {
    const value = ref('jose@')
    const wrapper = mount({
      render: () =>
        h(TextField, {
          label: 'Email',
          modelValue: value.value,
          'onUpdate:modelValue': (next: string) => (value.value = next),
        }),
    })
    const input = wrapper.find('input')
    expect((input.element as HTMLInputElement).value).toBe('jose@')
    await input.setValue('jose@example.com')
    expect(value.value).toBe('jose@example.com')
    value.value = 'reset'
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('reset')
    wrapper.unmount()
  })

  test('native attributes reach the input; class and style stay on the root', () => {
    const wrapper = mount(TextField, {
      props: { label: 'Email' },
      attrs: {
        name: 'email',
        type: 'email',
        autocomplete: 'email',
        required: true,
        id: 'custom-email',
        class: 'signup-email',
        style: 'max-width: 20rem',
      },
    })
    const input = wrapper.find('input')
    expect(input.attributes('name')).toBe('email')
    expect(input.attributes('type')).toBe('email')
    expect(input.attributes('autocomplete')).toBe('email')
    expect(input.attributes('required')).toBeDefined()
    expect(input.attributes('id')).toBe('custom-email')
    expect(wrapper.find('label').attributes('for')).toBe('custom-email')
    expect(input.classes()).not.toContain('signup-email')
    expect(wrapper.classes()).toContain('signup-email')
    expect(wrapper.attributes('style')).toContain('max-width: 20rem')
    expect(wrapper.attributes('name')).toBeUndefined()
    wrapper.unmount()
  })

  test('participates in native form data', () => {
    const wrapper = mount(
      {
        render: () =>
          h('form', [h(TextField, { label: 'Email', name: 'email', modelValue: 'a@b.c' })]),
      },
      { attachTo: document.body },
    )
    const data = new FormData(wrapper.find('form').element as HTMLFormElement)
    expect(data.get('email')).toBe('a@b.c')
    wrapper.unmount()
  })

  test('disabled: native disabled, token colors, no opacity', () => {
    const wrapper = mount(TextField, { props: { label: 'Email', disabled: true, modelValue: 'x' } })
    expect(wrapper.find('input').attributes('disabled')).toBeDefined()
    expect(wrapper.classes()).toContain('convui-text-field--disabled')
    wrapper.unmount()
    const disabled = declarations('.convui-text-field--disabled .convui-text-field__control')
    expect(disabled.get('color')).toBe('var(--convui-disabled-foreground)')
    expect(disabled.get('border-color')).toBe('var(--convui-disabled-border)')
    for (const rule of rulesMatching('convui-text-field')) {
      expect(
        rule.declarations.has('opacity') && !rule.selectors.join().includes('placeholder'),
      ).toBe(false)
    }
  })

  test('filled does not look focused; focus comes from real focus (focus-within)', () => {
    expect(rulesMatching('convui-text-field--filled')).toHaveLength(0)
    const focus = declarations('.convui-text-field__control:focus-within')
    expect(focus.get('border-color')).toBe('var(--convui-focus)')
    expect(
      declarations('.convui-text-field--focus .convui-text-field__control').get('border-color'),
    ).toBe('var(--convui-focus)')
  })

  test('the interactive outline reads the control border', () => {
    expect(declarations('.convui-text-field__control').get('border')).toContain(
      'var(--convui-control-border)',
    )
    expect(declarations('.convui-text-field__input').get('border')).toBe('none')
  })

  test('optional decorative icons and icon slots', () => {
    const wrapper = mount(TextField, {
      props: { label: 'Search', iconStart: 'conversation' },
      slots: { 'icon-end': () => h('span', { class: 'mark' }, '✓') },
    })
    const icons = wrapper.findAll('.convui-text-field__icon')
    expect(icons).toHaveLength(2)
    expect(icons.every((icon) => icon.attributes('aria-hidden') === 'true')).toBe(true)
    expect(icons[0]!.find('[data-icon="conversation"]').exists()).toBe(true)
    expect(icons[1]!.find('.mark').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('Selection', () => {
  test('native checkbox and radio with clickable labels', () => {
    for (const type of ['checkbox', 'radio'] as const) {
      const wrapper = mount(Selection, { props: { label: 'Option label', type } })
      const input = wrapper.find('input')
      expect(input.attributes('type')).toBe(type)
      expect(wrapper.element.tagName).toBe('LABEL')
      expect(wrapper.attributes('for')).toBe(input.attributes('id'))
      expect(wrapper.find('.convui-selection__control').attributes('aria-hidden')).toBe('true')
      wrapper.unmount()
    }
  })

  test('clicking the label toggles and emits; the value stays controlled', async () => {
    const wrapper = mount(Selection, {
      props: { label: 'Agree', modelValue: false },
      attachTo: document.body,
    })
    const input = wrapper.find('input').element as HTMLInputElement
    ;(wrapper.element as HTMLLabelElement).click()
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    // The parent did not update modelValue: the control goes back to unchecked.
    await nextTick()
    await nextTick()
    expect(input.checked).toBe(false)
    await wrapper.setProps({ modelValue: true })
    expect(input.checked).toBe(true)
    wrapper.unmount()
  })

  test('v-model round trip', async () => {
    const checked = ref(false)
    const wrapper = mount(
      {
        render: () =>
          h(Selection, {
            label: 'Agree',
            modelValue: checked.value,
            'onUpdate:modelValue': (value: boolean) => (checked.value = value),
          }),
      },
      { attachTo: document.body },
    )
    const input = wrapper.find('input').element as HTMLInputElement
    input.click()
    await nextTick()
    await nextTick()
    expect(checked.value).toBe(true)
    expect(input.checked).toBe(true)
    wrapper.unmount()
  })

  test('native checkbox semantics: the focused input toggles on activation (jsdom cannot press Space)', async () => {
    const wrapper = mount(Selection, { props: { label: 'Agree' }, attachTo: document.body })
    const input = wrapper.find('input').element as HTMLInputElement
    input.focus()
    expect(document.activeElement).toBe(input)
    // jsdom does not synthesize the click for Space; the native input does in browsers.
    input.click()
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    wrapper.unmount()
  })

  test('form integration: name, value and required reach the input', () => {
    const wrapper = mount(
      {
        render: () =>
          h('form', [
            h(Selection, {
              label: 'News',
              name: 'news',
              value: 'weekly',
              modelValue: true,
              required: true,
            }),
            h(Selection, { label: 'Off', name: 'other', value: 'x', modelValue: false }),
          ]),
      },
      { attachTo: document.body },
    )
    const form = wrapper.find('form').element as HTMLFormElement
    const data = new FormData(form)
    expect(data.get('news')).toBe('weekly')
    expect(data.has('other')).toBe(false)
    expect(wrapper.find('input').attributes('required')).toBeDefined()
    wrapper.unmount()
  })

  test('disabled: inert, token colors, no opacity', () => {
    const wrapper = mount(Selection, { props: { label: 'Locked', disabled: true } })
    expect(wrapper.find('input').attributes('disabled')).toBeDefined()
    expect(wrapper.classes()).toContain('convui-selection--disabled')
    wrapper.unmount()
    expect(declarations('.convui-selection--disabled').get('color')).toBe(
      'var(--convui-disabled-foreground)',
    )
    expect(
      declarations('.convui-selection__input:disabled + .convui-selection__control').get(
        'background',
      ),
    ).toBe('var(--convui-disabled-surface)')
    for (const rule of rulesMatching('convui-selection')) {
      if (rule.selectors.some((selector) => selector.includes('disabled'))) {
        expect(rule.declarations.has('opacity'), rule.selectors.join()).toBe(false)
      }
    }
  })

  test('states: checked indicator, hover and focus-visible ring', () => {
    expect(
      declarations('.convui-selection__input:checked + .convui-selection__control').get(
        'background',
      ),
    ).toBe('var(--convui-selected-indicator)')
    expect(
      declarations('.convui-selection:hover:not(.convui-selection--disabled)').get('background'),
    ).toBe('var(--convui-action-subtle-hover)')
    const focus = declarations(
      '.convui-selection__input:focus-visible + .convui-selection__control',
    )
    expect(focus.get('outline')).toBe('var(--convui-focus-ring-width) solid var(--convui-focus)')
    expect(declarations('.convui-selection__control').get('width')).toBe('1.5rem')
  })
})

describe('StatusBadge', () => {
  test.each(['neutral', 'success', 'warning', 'danger', 'info'] as const)(
    '%s keeps its text and tone class',
    (status) => {
      const wrapper = mount(StatusBadge, { props: { status }, slots: { default: 'Pending' } })
      expect(wrapper.text()).toBe('Pending')
      expect(wrapper.classes()).toContain(`convui-status-badge--${status}`)
      expect(wrapper.find('.convui-icon').exists()).toBe(false)
      wrapper.unmount()
    },
  )

  test.each([
    ['neutral', 'info'],
    ['info', 'info'],
    ['success', 'check'],
    ['warning', 'alert'],
    ['danger', 'alert'],
  ] as const)('icon=true gives %s its default %s icon (decorative)', (status, icon) => {
    const wrapper = mount(StatusBadge, { props: { status, icon: true }, slots: { default: 'x' } })
    const glyph = wrapper.find('.convui-icon')
    expect(glyph.attributes('data-icon')).toBe(icon)
    expect(glyph.attributes('aria-hidden')).toBe('true')
    expect(wrapper.classes()).toContain('convui-status-badge--with-icon')
    wrapper.unmount()
  })

  test('a custom icon name or the icon slot', () => {
    const named = mount(StatusBadge, { props: { icon: 'tool' }, slots: { default: 'Running' } })
    expect(named.find('[data-icon="tool"]').exists()).toBe(true)
    named.unmount()
    const slotted = mount(StatusBadge, {
      slots: { default: 'Custom', icon: () => h('span', { class: 'dot' }) },
    })
    expect(slotted.find('.dot').exists()).toBe(true)
    expect(slotted.classes()).toContain('convui-status-badge--with-icon')
    slotted.unmount()
  })

  test('feedback surfaces and inks come from the semantic tokens', () => {
    for (const tone of ['success', 'warning', 'danger']) {
      const rule = declarations(`.convui-status-badge--${tone}`)
      expect(rule.get('background')).toBe(`var(--convui-${tone}-surface)`)
      expect(rule.get('color')).toBe(`var(--convui-${tone})`)
    }
    const base = declarations('.convui-status-badge')
    expect(base.get('border-radius')).toBe('var(--convui-radius-md)')
    expect(base.has('border')).toBe(false)
  })

  test('renders without warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mount(StatusBadge, {
      props: { status: 'success', icon: true },
      slots: { default: 'Complete' },
    }).unmount()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
