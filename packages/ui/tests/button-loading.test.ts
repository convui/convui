/** F04 motion refinement — Button loading keeps a stable width. */
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import { Button } from '../src/index'

describe('Button loading layout', () => {
  test('label and loading content share one grid cell', () => {
    const wrapper = mount(Button, {
      props: { state: 'loading', loadingLabel: 'Saving' },
      slots: { default: 'Save changes' },
    })
    const body = wrapper.find('.convui-button__body')
    expect(body.exists()).toBe(true)
    // The label stays in the layout (hidden) so the button keeps its width.
    const label = body.find('.convui-button__label')
    expect(label.text()).toBe('Save changes')
    expect(label.classes()).toContain('convui-button__label--hidden')
    const loading = body.find('.convui-button__loading')
    expect(loading.find('.convui-button__spinner').attributes('aria-hidden')).toBe('true')
    expect(loading.text()).toBe('Saving')
    expect(wrapper.find('button').attributes('aria-busy')).toBe('true')
    wrapper.unmount()
  })

  test('outside loading only the visible label is rendered', () => {
    const wrapper = mount(Button, { slots: { default: 'Save changes' } })
    const label = wrapper.find('.convui-button__label')
    expect(label.classes()).not.toContain('convui-button__label--hidden')
    expect(wrapper.find('.convui-button__loading').exists()).toBe(false)
    expect(wrapper.find('.convui-button__spinner').exists()).toBe(false)
    wrapper.unmount()
  })
})
