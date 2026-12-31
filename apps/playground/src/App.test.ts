// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import App from './App.vue'
import type { PlaygroundScenario } from './demo/ScenarioTransport'

let wrapper: ReturnType<typeof mount>

beforeEach(() => {
  vi.useFakeTimers()
  wrapper = mount(App, { attachTo: document.body })
})

afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
})

async function settle(ms = 4000) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

async function openTab(label: string) {
  const tab = wrapper.findAll('[role="tab"]').find((entry) => entry.text() === label)
  await tab!.trigger('click')
}

async function run(scenario: PlaygroundScenario, wait = true) {
  await openTab('Scenarios')
  await wrapper.find('select[aria-label="Scenario"]').setValue(scenario)
  await wrapper.find('.pg-scenario__run').trigger('click')
  if (wait) await settle()
}

const note = () => wrapper.find('.pg-preview__host-note').text()

async function expectLogged(label: string) {
  await openTab('Events')
  expect(wrapper.findAll('.pg-events__label').map((entry) => entry.text())).toContain(label)
}

describe('generative scenarios, from click to host answer', () => {
  test('approval: approve runs the registered action after the click only', async () => {
    await run('gen-approval')
    const block = () => wrapper.find('[data-custom-name="approval"]')
    await block().find('[data-approval-approve]').trigger('click')
    await settle(0)
    expect(block().text()).toMatch(/authorized by you/)
    expect(note()).toBe('Deployment simulated. Nothing was deployed.')
    await block().find('[data-approval-done]').trigger('click')
    expect(note()).toMatch(/No action was affected/)
    await expectLogged('approval.approve')
  })

  test('approval: reject', async () => {
    await run('gen-approval')
    await wrapper.find('[data-approval-reject]').trigger('click')
    await settle(0)
    expect(note()).toBe('deploy_prod rejected. Nothing was executed.')
  })

  test('form: invalid, correct, accepted', async () => {
    await run('gen-form')
    const form = () => wrapper.find('[data-custom-name="form"]')
    await form().find('input[name="email"]').setValue('alex@acme')
    await form().find('form').trigger('submit')
    await settle(1000)
    expect(form().text()).toContain('Enter a valid email address.')
    expect(form().find<HTMLInputElement>('input[name="email"]').element.value).toBe('alex@acme')
    await form().find('input[name="email"]').setValue('alex@acme.com')
    await form().find('form').trigger('submit')
    await settle(1000)
    expect(form().text()).toContain('Received by the demo host.')
    await expectLogged('form.submit')
  })

  test('choice, schedule, attachment and table update what the user sees', async () => {
    await run('gen-choice')
    await wrapper.findAll('[data-custom-name="choice"] input')[1]!.setValue(true)
    await wrapper.find('.convui-gblock-choice__actions button').trigger('click')
    expect(note()).toBe('Continuing with: Customize settings.')

    await run('gen-schedule')
    await wrapper.find('[data-schedule-id="2027-01-14"]').trigger('click')
    expect(wrapper.find('[data-schedule-id="t1"]').text()).toContain('Thu, Jan 14')

    await run('gen-attachment')
    await wrapper.find('.convui-gblock-attachment__actions button').trigger('click')
    expect(note()).toBe('File removed.')

    await run('gen-table')
    await wrapper.find('[data-table-control="next"]').trigger('click')
    expect(wrapper.find('[data-custom-name="data-table"]').text()).toContain('Page 2 of 4')
    await expectLogged('data-table.next')
  })

  test('entity card action reaches the action registry', async () => {
    await run('gen-entity')
    await wrapper.find('.convui-gblock-entity-card__action').trigger('click')
    await settle(0)
    expect(wrapper.find('.playground__toast').text()).toBe('Project opened in the demo host')
    await expectLogged('open-project')
  })

  test('using a control keeps the inspector tab; clicking the turn inspects it', async () => {
    await run('gen-choice')
    await wrapper.findAll('[data-custom-name="choice"] input')[1]!.trigger('click')
    const active = () => wrapper.find('[role="tab"][aria-selected="true"]').text()
    expect(active()).toBe('Scenarios')
    await wrapper.find('.pg-msg-meta[data-role="assistant"]').trigger('click')
    expect(active()).toBe('JSON')
  })

  test('gen-loading waits with the entity card skeleton', async () => {
    await run('gen-loading', false)
    expect(wrapper.find('[data-convui-generative-block-skeleton]').attributes('data-kind')).toBe(
      'entity-card',
    )
    await settle()
    expect(wrapper.find('[data-convui-generative-block-skeleton]').exists()).toBe(false)
    expect(wrapper.find('[data-custom-name="entity-card"]').exists()).toBe(true)
  })
})
