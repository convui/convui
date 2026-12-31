/** Headless built-in renderers: content, semantics and accessibility (M5, M7, B11). */
import type { Block } from '@convui/protocol'
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import { BlockRenderer } from '../src/index'

function render(block: Block) {
  return mount(BlockRenderer, { props: { block } })
}

describe('built-in renderers', () => {
  test('list renders ordered and unordered items', () => {
    const ul = render({ id: 'blk_l', type: 'list', data: { items: ['a', 'b'] } })
    expect(ul.find('ul[data-block-type="list"]').exists()).toBe(true)
    expect(ul.findAll('li').map((li) => li.text())).toEqual(['a', 'b'])
    const ol = render({ id: 'blk_o', type: 'list', data: { items: ['x'], ordered: true } })
    expect(ol.find('ol').exists()).toBe(true)
  })

  test('stats renders label / value pairs as a description list', () => {
    const wrapper = render({
      id: 'blk_s',
      type: 'stats',
      data: { items: [{ label: 'Orders', value: '12' }] },
    })
    expect(wrapper.find('dl dt').text()).toBe('Orders')
    expect(wrapper.find('dl dd').text()).toBe('12')
  })

  test('table renders column headers with scope and null cells as empty', () => {
    const wrapper = render({
      id: 'blk_t',
      type: 'table',
      data: { columns: ['Name', 'Qty'], rows: [['Mug', null]] },
    })
    const headers = wrapper.findAll('th')
    expect(headers.map((th) => th.text())).toEqual(['Name', 'Qty'])
    expect(headers.every((th) => th.attributes('scope') === 'col')).toBe(true)
    expect(wrapper.findAll('td').map((td) => td.text())).toEqual(['Mug', ''])
  })

  test('progress is named by its label and states its value', () => {
    const wrapper = render({
      id: 'blk_p',
      type: 'progress',
      data: { value: 40, label: 'Uploading' },
    })
    const bar = wrapper.find('[role="progressbar"]')
    expect(bar.attributes('aria-label')).toBe('Uploading')
    expect(bar.attributes('aria-valuenow')).toBe('40')
    expect(bar.attributes('aria-valuetext')).toBe('40%')
    expect(bar.text()).toBe('Uploading')
  })

  test('indeterminate progress omits the value and never shows it as text', () => {
    const wrapper = render({
      id: 'blk_i',
      type: 'progress',
      data: { value: 0, indeterminate: true },
    })
    const bar = wrapper.find('[role="progressbar"]')
    expect(bar.attributes('aria-valuenow')).toBeUndefined()
    expect(bar.attributes('aria-label')).toBe('Progress')
    expect(bar.attributes('aria-valuetext')).toBe('In progress')
    expect(bar.text()).toBe('In progress')
  })

  test('checklist exposes each item state through a read-only checkbox', () => {
    const wrapper = render({
      id: 'blk_c',
      type: 'checklist',
      data: {
        items: [
          { id: 'it_1', label: 'Done', checked: true },
          { id: 'it_2', label: 'Todo' },
        ],
      },
    })
    const boxes = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')
    expect(boxes.map((box) => box.element.checked)).toEqual([true, false])
    expect(boxes.every((box) => box.element.disabled)).toBe(true)
    expect(wrapper.findAll('label').map((label) => label.text())).toEqual(['Done', 'Todo'])
    expect(wrapper.findAll('li').map((li) => li.attributes('data-checked'))).toEqual([
      'true',
      'false',
    ])
  })

  test('fallback is a polite status, not an alert', () => {
    const wrapper = render({ id: 'blk_f', type: 'fallback', data: { reason: 'unknown_type' } })
    const fallback = wrapper.find('[data-block-type="fallback"]')
    expect(fallback.attributes('role')).toBe('status')
  })

  test('confirmation buttons are grouped and labelled by the title', () => {
    const wrapper = render({
      id: 'blk_k',
      type: 'confirmation',
      data: { actionId: 'act_1', title: 'Delete order?' },
    })
    const group = wrapper.find('[role="group"]')
    const titleId = group.attributes('aria-labelledby')
    expect(titleId).toBeTruthy()
    expect(wrapper.find(`[id="${titleId}"]`).text()).toBe('Delete order?')
  })

  test('actions flag items that require confirmation', () => {
    const wrapper = render({
      id: 'blk_a',
      type: 'actions',
      data: {
        items: [
          { id: 'act_d', label: 'Delete', requiresConfirmation: true },
          { id: 'act_c', label: 'Copy' },
        ],
      },
    })
    expect(wrapper.find('[data-action-id="act_d"]').attributes('data-requires-confirmation')).toBe(
      'true',
    )
    expect(
      wrapper.find('[data-action-id="act_c"]').attributes('data-requires-confirmation'),
    ).toBeUndefined()
  })
})
