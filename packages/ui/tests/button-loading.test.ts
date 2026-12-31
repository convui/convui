/**
 * Button loading keeps a stable width in both directions (F04 Primitives).
 *
 * jsdom has no layout engine, so these tests pin the structure and the CSS that
 * produce the width contract; a real-browser check is listed in the F04
 * Primitives report as pending (no browser was available in CI/sandbox).
 *
 * Contract: the content row (icons + label) is always laid out and alone sizes
 * the button; the loading row is absolutely positioned over it, clipped, and its
 * label truncates. So `default → loading` and `loading → default` never resize the
 * button, even when spinner + loadingLabel are wider than the label.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'
import { nextTick } from 'vue'

import { Button } from '../src/index'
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

describe('Button loading layout', () => {
  test('loading keeps the content row in the layout, hidden, and lays the loading row over it', () => {
    const wrapper = mount(Button, {
      props: { state: 'loading', loadingLabel: 'Saving your changes, please wait' },
      slots: { default: 'Save' },
    })
    const body = wrapper.find('.convui-button__body')
    const content = body.find('.convui-button__content')
    expect(content.text()).toBe('Save')
    expect(content.classes()).toContain('convui-button__content--hidden')
    const loading = body.find('.convui-button__loading')
    expect(loading.find('.convui-button__spinner').attributes('aria-hidden')).toBe('true')
    // The full loading label stays in the DOM (accessible), even if visually truncated.
    expect(loading.find('.convui-button__loading-label').text()).toBe(
      'Saving your changes, please wait',
    )
    expect(wrapper.find('button').attributes('aria-busy')).toBe('true')
    // aria-disabled instead of native disabled: a focused button keeps focus (U-M2).
    expect(wrapper.find('button').attributes('aria-disabled')).toBe('true')
    expect(wrapper.find('button').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  test('outside loading only the visible content is rendered', () => {
    const wrapper = mount(Button, { slots: { default: 'Save changes' } })
    const content = wrapper.find('.convui-button__content')
    expect(content.classes()).not.toContain('convui-button__content--hidden')
    expect(wrapper.find('.convui-button__loading').exists()).toBe(false)
    expect(wrapper.find('.convui-button__spinner').exists()).toBe(false)
    expect(wrapper.find('button').attributes('aria-busy')).toBeUndefined()
    wrapper.unmount()
  })

  test('the width-defining element is never unmounted across transitions (both directions)', async () => {
    const wrapper = mount(Button, {
      props: { state: 'default', loadingLabel: 'A much longer loading label than the label' },
      slots: { default: 'Go' },
    })
    const before = wrapper.find('.convui-button__content').element
    await wrapper.setProps({ state: 'loading' })
    await nextTick()
    expect(wrapper.find('.convui-button__content').element).toBe(before)
    await wrapper.setProps({ state: 'default' })
    await nextTick()
    expect(wrapper.find('.convui-button__content').element).toBe(before)
    expect(wrapper.find('.convui-button__loading').exists()).toBe(false)
    wrapper.unmount()
  })

  test('CSS: the loading row is out of flow and clipped; hiding uses visibility, not display', () => {
    const loading = declarations('.convui-button__loading')
    expect(loading.get('position')).toBe('absolute')
    expect(loading.get('inset')).toBe('0')
    expect(loading.get('overflow')).toBe('hidden')
    expect(loading.get('white-space')).toBe('nowrap')

    const label = declarations('.convui-button__loading-label')
    expect(label.get('text-overflow')).toBe('ellipsis')
    expect(label.get('overflow')).toBe('hidden')
    expect(label.get('min-width')).toBe('0')

    const hidden = declarations('.convui-button__content--hidden')
    expect(hidden.get('visibility')).toBe('hidden')
    expect(hidden.has('display')).toBe(false)

    const body = declarations('.convui-button__body')
    expect(body.get('position')).toBe('relative')
    // Room for the spinner even with an empty label.
    expect(body.get('min-width')).toBe('1rem')

    // The spinner keeps the approved 900ms linear turn.
    expect(declarations('.convui-button__spinner').get('animation')).toBe(
      'convui-spin var(--convui-duration-spinner) var(--convui-easing-linear) infinite',
    )
  })

  test('loading keeps the variant colors (Figma) instead of the disabled look', () => {
    for (const variant of ['primary', 'secondary', 'ghost', 'danger']) {
      const selector = `.convui-button--loading.convui-button--${variant}`
      expect(declarations(selector).size, selector).toBeGreaterThan(0)
    }
    expect(declarations('.convui-button--loading.convui-button--primary').get('background')).toBe(
      'var(--convui-primary)',
    )
  })
})
