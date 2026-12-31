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

const activeTab = () => wrapper.find('[role="tab"][aria-selected="true"]').text()
const toastText = () => wrapper.find('.playground__toast').text()
const turns = () => wrapper.findAll('.pg-preview__turn')
const assistantTurns = () =>
  turns().filter((turn) => turn.find('.convui-message--assistant').exists())

async function eventLabels() {
  await openTab('Events')
  return wrapper.findAll('.pg-events__item').map((entry) => entry.text())
}

describe('actions with confirmation', () => {
  test('Delete asks for the bound Confirm; a double click is not consent', async () => {
    await run('actions')
    const del = () => wrapper.find('[data-action-id="delete_demo"]')
    await del().trigger('click')
    await settle(0)
    expect(toastText()).toBe('Confirmation required: use Confirm in the message')
    // Second click of a double click, and any later click, never confirms.
    await del().trigger('click')
    await settle(0)
    await settle(2000)
    await del().trigger('click')
    await settle(0)
    expect(toastText()).toBe('Use Confirm in the message to continue')
    expect((await eventLabels()).some((entry) => entry.includes('confirmed'))).toBe(false)

    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await settle(0)
    expect(toastText()).toBe('delete_demo confirmed')
  })

  test('Cancel in the ConfirmationBlock cancels the pending invocation', async () => {
    await run('actions')
    await wrapper.find('[data-action-id="delete_demo"]').trigger('click')
    await settle(0)
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    await settle(0)
    expect(toastText()).toBe('action cancelled')
  })
})

describe('inspector selection', () => {
  test('protocol block actions and MessageActions keep the inspector tab', async () => {
    await run('actions')
    await wrapper.find('[data-action-id="export_demo"]').trigger('click')
    await settle(0)
    expect(activeTab()).toBe('Scenarios')
    await wrapper.find('.convui-message-actions button[aria-label="Copy"]').trigger('click')
    expect(activeTab()).toBe('Scenarios')
  })

  test('the Inspect message action selects the message (keyboard path)', async () => {
    await run('success')
    await wrapper.find('.convui-message-actions button[aria-label="Inspect"]').trigger('click')
    expect(activeTab()).toBe('JSON')
    expect(assistantTurns()[0]!.attributes('aria-current')).toBe('true')
  })

  test('a JSON edit in progress survives a new message', async () => {
    await run('success')
    await openTab('JSON')
    await wrapper.find('.pg-json__row button:nth-child(2)').trigger('click')
    const editor = () =>
      wrapper.find<HTMLTextAreaElement>('textarea[aria-label="Message JSON editor"]')
    await editor().setValue('{ "draft": true }')
    await wrapper.find('.convui-composer__input').setValue('One more')
    await wrapper.find('form.convui-composer').trigger('submit')
    await settle()
    expect(assistantTurns()).toHaveLength(2)
    expect(editor().element.value).toBe('{ "draft": true }')
  })
})

describe('errors and retry', () => {
  test('a failed second turn shows Response failed on that turn, and Retry recovers', async () => {
    await run('success')
    await openTab('Scenarios')
    await wrapper.find('select[aria-label="Scenario"]').setValue('error')
    await wrapper.find('.convui-composer__input').setValue('Now fail')
    await wrapper.find('form.convui-composer').trigger('submit')
    await settle()
    const [first, second] = assistantTurns()
    expect(first!.find('.pg-preview__response-error').exists()).toBe(false)
    expect(second!.find('.pg-preview__response-error').exists()).toBe(true)

    await second!.find('.pg-preview__response-error button').trigger('click')
    await settle()
    expect(wrapper.find('.pg-preview__response-error').exists()).toBe(false)
    expect(wrapper.text()).toContain('Recovered: the retry reached the service')
  })

  test('Stop during a slow stream leaves only Copy and Inspect', async () => {
    await run('slow', false)
    await settle(700)
    await wrapper
      .findAll('.pg-scenario__row button')
      .find((button) => button.text() === 'Stop')!
      .trigger('click')
    await settle()
    const labels = assistantTurns()
      .at(-1)!
      .findAll('.convui-message-actions button')
      .map((button) => button.attributes('aria-label'))
    expect(labels).toEqual(['Copy', 'Inspect'])
  })
})

describe('scenarios and shell', () => {
  test('Long conversation replays several turns', async () => {
    await run('long')
    expect(assistantTurns()).toHaveLength(4)
  })

  test('the Floating unread badge counts assistant replies only', async () => {
    await wrapper
      .findAll('.pg-toolbar button')
      .find((b) => b.text() === 'Floating')!
      .trigger('click')
    await run('success')
    expect(wrapper.find('[data-convui-chat-launcher]').attributes('aria-label')).toBe(
      'Open project assistant, 1 unread',
    )
  })

  test('changing the theme from the Inspector clears token overrides', async () => {
    await openTab('Theme')
    const primary = wrapper.find('input[aria-label="primary value"]')
    await primary.setValue('not-a-color')
    await primary.trigger('change')
    expect(wrapper.find('.token-editor__error').exists()).toBe(true)
    await primary.setValue('#112233')
    await primary.trigger('change')
    await settle(0)
    const target = () => wrapper.find<HTMLElement>('[data-convui-conversation]').element
    expect(target().style.getPropertyValue('--convui-primary')).toBe('#112233')
    await wrapper
      .findAll('.pg-theme__row button')
      .find((b) => b.text() === 'Dark')!
      .trigger('click')
    await settle(0)
    expect(target().style.getPropertyValue('--convui-primary')).toBe('')
  })
})

describe('attachments', () => {
  test('Clear stops the simulated upload of a pending file', async () => {
    const input = wrapper.find<HTMLInputElement>('.convui-attachment-composer__input')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [new File(['hello'], 'notes.txt', { type: 'text/plain' })],
    })
    await input.trigger('change')
    await settle(400)
    expect(wrapper.text()).toContain('notes.txt')

    await openTab('Scenarios')
    await wrapper
      .findAll('.pg-scenario__row button')
      .find((button) => button.text() === 'Clear')!
      .trigger('click')
    await settle(3000)
    expect(wrapper.text()).not.toContain('notes.txt')
    expect((await eventLabels()).some((entry) => entry.includes('upload.ready'))).toBe(false)
  })
})
