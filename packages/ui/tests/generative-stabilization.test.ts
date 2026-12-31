/** F06.1 — component-level regressions for Form, Choice, Approval, Chart, Schedule, DataTable. */
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'

import {
  Approval,
  Chart,
  Choice,
  DataTable,
  EntityCard,
  Form,
  parseGenerativePayload,
  Schedule,
  type ApprovalHostState,
  type FormPayload,
} from '../src/index'

const formData = (patch: Partial<FormPayload> = {}): FormPayload => ({
  title: 'Consultation',
  fields: [
    { id: 'name', label: 'Name', value: 'Ada' },
    { id: 'email', label: 'Email', type: 'email', value: 'ada@' },
    { id: 'plan', label: 'Plan', value: 'secret-tier', disabled: true },
  ],
  ...patch,
})

const submitButton = (w: VueWrapper) => w.find('button[type="submit"]')
const field = (w: VueWrapper, name: string) => w.find(`input[name="${name}"]`)
const valueOf = (w: VueWrapper, name: string) => (field(w, name).element as HTMLInputElement).value

describe('Form submission lifecycle', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  test('a rejected field can be corrected and submitted again', async () => {
    const wrapper = mount(Form, {
      props: { data: formData({ state: 'invalid', errors: { email: 'Bad email' } }) },
    })
    expect(wrapper.text()).toContain('Bad email')
    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()

    await field(wrapper, 'email').setValue('ada@acme.com')
    expect(wrapper.text()).not.toContain('Bad email')
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()

    // Going back to the rejected value brings the error back.
    await field(wrapper, 'email').setValue('ada@')
    expect(wrapper.text()).toContain('Bad email')

    await field(wrapper, 'email').setValue('ada@acme.com')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  test('the host drives submitting, invalid, error, recovery and success', async () => {
    const wrapper = mount(Form, { props: { data: formData() } })
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'submitting' } })
    expect(submitButton(wrapper).attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ hostState: { status: 'invalid', errors: { email: 'Bad email' } } })
    expect(submitButton(wrapper).attributes('aria-busy')).toBeUndefined()
    expect(wrapper.text()).toContain('Bad email')

    await field(wrapper, 'email').setValue('ada@acme')
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'submitting' } })
    expect(wrapper.text()).not.toContain('Bad email')
    // Same error again, for the new value.
    await wrapper.setProps({ hostState: { status: 'invalid', errors: { email: 'Bad email' } } })
    expect(wrapper.text()).toContain('Bad email')

    await field(wrapper, 'email').setValue('ada@acme.com')
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'submitting' } })
    await wrapper.setProps({ hostState: { status: 'error', message: 'Service down' } })
    expect(wrapper.find('[role="alert"]').text()).toBe('Service down')
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()

    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'submitted', message: 'Sent' } })
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('Sent')
    expect(wrapper.emitted('submit')).toHaveLength(4)
  })

  test.each(['invalid', 'submitted'] as const)(
    'host ready overrides a stale payload "%s"',
    async (state) => {
      const stale = formData({ state, errors: { email: 'Stale error' }, successMessage: 'Stale' })
      const wrapper = mount(Form, { props: { data: stale, hostState: { status: 'ready' } } })
      expect(wrapper.attributes('data-form-state')).toBe('ready')
      expect(wrapper.text()).not.toContain('Stale')

      await wrapper.find('form').trigger('submit')
      expect(wrapper.emitted('submit')).toHaveLength(1)
      // The payload may still be echoed while the host works.
      await wrapper.setProps({ hostState: { status: 'submitting' }, data: { ...stale } })
      expect(submitButton(wrapper).attributes('aria-busy')).toBe('true')
      await wrapper.setProps({ hostState: { status: 'submitted' } })
      expect(wrapper.text()).toContain('Submitted successfully.')
      expect(wrapper.text()).not.toContain('Stale')
    },
  )

  test('returning to ready clears the answer, keeps edits and allows cancel and resubmit', async () => {
    const wrapper = mount(Form, {
      props: { data: formData({ state: 'invalid', errors: { email: 'Stale error' } }) },
    })
    await field(wrapper, 'email').setValue('ada@acme')
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'invalid', errors: { email: 'Bad email' } } })
    expect(wrapper.text()).toContain('Bad email')

    await wrapper.setProps({ hostState: { status: 'ready' } })
    expect(wrapper.text()).not.toMatch(/Bad email|Stale error/)
    expect(valueOf(wrapper, 'email')).toBe('ada@acme')
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(2)
  })

  test('returning to ready also clears the timeout notice', async () => {
    const wrapper = mount(Form, { props: { data: formData(), submitTimeout: 1000 } })
    await wrapper.find('form').trigger('submit')
    await vi.advanceTimersByTimeAsync(1000)
    expect(wrapper.text()).toContain('No answer yet')
    await wrapper.setProps({ hostState: { status: 'ready' } })
    expect(wrapper.text()).not.toContain('No answer yet')
  })

  test('blocks double submission, also across an unrelated payload update', async () => {
    const wrapper = mount(Form, { props: { data: formData() } })
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ data: formData({ description: 'New copy' }) })
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  test('recovers when the host never answers', async () => {
    const wrapper = mount(Form, { props: { data: formData(), submitTimeout: 500 } })
    await wrapper.find('form').trigger('submit')
    expect(submitButton(wrapper).attributes('aria-busy')).toBe('true')
    vi.advanceTimersByTime(500)
    await nextTick()
    expect(submitButton(wrapper).attributes('aria-busy')).toBeUndefined()
    expect(wrapper.find('[role="alert"]').text()).toContain('try again')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(2)
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('keeps edits on unrelated updates and adopts values the host changed', async () => {
    const wrapper = mount(Form, { props: { data: formData() } })
    await field(wrapper, 'name').setValue('Grace')
    await wrapper.setProps({ data: formData({ title: 'Renamed', submitLabel: 'Go' }) })
    expect(valueOf(wrapper, 'name')).toBe('Grace')

    const next = formData()
    next.fields[1]!.value = 'host@acme.com'
    await wrapper.setProps({ data: next })
    expect(valueOf(wrapper, 'name')).toBe('Grace')
    expect(valueOf(wrapper, 'email')).toBe('host@acme.com')
  })

  test('disabled fields are not submitted and their errors do not lock the form', async () => {
    const wrapper = mount(Form, {
      props: { data: formData({ state: 'invalid', errors: { plan: 'Not allowed' } }) },
    })
    expect(wrapper.text()).toContain('Not allowed')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual({ name: 'Ada', email: 'ada@' })
  })

  test('over-long values are reported instead of sent', async () => {
    const wrapper = mount(Form, { props: { data: formData() } })
    await field(wrapper, 'name').setValue('x'.repeat(201))
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toContain('200 characters')
  })

  test('a different block id starts a clean form', async () => {
    const make = (id: string) => ({
      id,
      type: 'custom' as const,
      data: { name: 'form', payload: formData() },
    })
    const wrapper = mount(Form, { props: { block: make('a') } })
    await field(wrapper, 'name').setValue('Grace')
    await wrapper.setProps({ block: make('b') })
    expect(valueOf(wrapper, 'name')).toBe('Ada')
  })
})

describe('Choice selection', () => {
  const data = {
    title: 'Format',
    mode: 'single' as const,
    options: [
      { id: 'pdf', label: 'PDF' },
      { id: 'csv', label: 'CSV' },
    ],
    selected: ['pdf'],
  }

  test('radio groups are isolated between renders of the same block', () => {
    const wrapper = mount(
      { render: () => [h(Choice, { data }), h(Choice, { data })] },
      { attachTo: document.body },
    )
    const inputs = wrapper.findAll<HTMLInputElement>('input')
    expect(new Set(inputs.map((input) => input.element.name)).size).toBe(2)
    expect(inputs.map((input) => input.element.checked)).toEqual([true, false, true, false])
    wrapper.unmount()
  })

  test('stays controlled when the host ignores the selection', async () => {
    const wrapper = mount(Choice, { props: { data }, attachTo: document.body })
    const inputs = wrapper.findAll<HTMLInputElement>('input')
    inputs[1]!.element.click()
    await nextTick()
    await nextTick()
    expect(wrapper.emitted('interaction')?.[0]?.[0]).toEqual({
      intent: 'select',
      payload: { selected: ['csv'] },
    })
    expect(inputs.map((input) => input.element.checked)).toEqual([true, false])
    wrapper.unmount()
  })

  test('a single choice cannot continue without an answer', async () => {
    const wrapper = mount(Choice, { props: { data: { ...data, selected: [] } } })
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ data: { ...data, mode: 'multiple', selected: [] } })
    expect(wrapper.find('button').attributes('disabled')).toBeUndefined()
  })
})

describe('Approval trust boundary', () => {
  const claim = (state: 'approved' | 'rejected') => ({
    state,
    title: 'Deploy?',
    approvedMessage: 'This action was authorized by you.',
    rejectedMessage: 'No action was executed.',
  })

  test.each(['approved', 'rejected'] as const)(
    'a model-reported "%s" is shown as unverified',
    (state) => {
      const wrapper = mount(Approval, { props: { data: claim(state) } })
      expect(wrapper.attributes('data-approval-state')).toBe('unverified')
      expect(wrapper.text()).toContain('Not verified by this app')
      expect(wrapper.text()).not.toContain('authorized by you')
      expect(wrapper.text()).not.toContain('No action was executed')
      expect(wrapper.find('.convui-gblock-approval__result--success').exists()).toBe(false)
    },
  )

  test('intents carry the invocation bound by the host', async () => {
    const wrapper = mount(Approval, {
      props: {
        data: { state: 'pending', title: 'Deploy?' },
        hostState: { status: 'pending', invocationId: 'inv_1' },
      },
    })
    await wrapper.find('[data-approval-approve]').trigger('click')
    await wrapper.find('[data-approval-reject]').trigger('click')
    expect(wrapper.emitted('interaction')).toEqual([
      [{ intent: 'approve', payload: { invocationId: 'inv_1' } }],
      [{ intent: 'reject', payload: { invocationId: 'inv_1' } }],
    ])
  })

  test.each([
    ['no host state', undefined],
    ['a pending state without id', { status: 'pending' }],
    ['a pending state with an empty id', { status: 'pending', invocationId: '' }],
    ['a pending state with a malformed id', { status: 'pending', invocationId: 7 }],
  ])('%s leaves both decisions disabled', async (_label, hostState) => {
    const wrapper = mount(Approval, {
      props: {
        data: { state: 'pending', title: 'Deploy?', actionId: 'deploy' },
        // Deliberately outside the type: hosts may be plain JavaScript.
        hostState: hostState as ApprovalHostState | undefined,
      },
    })
    for (const selector of ['[data-approval-approve]', '[data-approval-reject]']) {
      expect(wrapper.find(selector).attributes('disabled')).toBeDefined()
      wrapper.find(selector).element.dispatchEvent(new Event('click'))
    }
    expect(wrapper.emitted()).not.toHaveProperty('approve')
    expect(wrapper.emitted()).not.toHaveProperty('reject')
    expect(wrapper.emitted()).not.toHaveProperty('interaction')
    expect(wrapper.text()).toContain('Not open for a decision')

    await wrapper.setProps({ hostState: { status: 'pending', invocationId: 'inv_1' } })
    expect(wrapper.text()).not.toContain('Not open for a decision')
    await wrapper.find('[data-approval-approve]').trigger('click')
    expect(wrapper.emitted('approve')).toHaveLength(1)
  })

  test('an error is not a pending request, even with an invocation id', () => {
    const wrapper = mount(Approval, {
      props: {
        data: { state: 'pending', title: 'Deploy?' },
        hostState: { status: 'error', invocationId: 'inv_1' },
      },
    })
    expect(wrapper.find('[data-approval-approve]').exists()).toBe(false)
    expect(wrapper.find('[data-approval-revise]').exists()).toBe(true)
  })

  test('executing blocks both decisions; a consumed invocation only offers Revise', async () => {
    const wrapper = mount(Approval, {
      props: {
        data: { state: 'pending', title: 'Deploy?' },
        hostState: { status: 'executing', invocationId: 'inv_1' },
      },
    })
    // Blocked without the native `disabled` attribute, so a focused button keeps focus
    // (review U-M2): loading / aria-disabled, and clicks emit nothing.
    expect(
      wrapper
        .findAll('button')
        .every(
          (b) => b.attributes('disabled') !== undefined || b.attributes('aria-disabled') === 'true',
        ),
    ).toBe(true)
    for (const button of wrapper.findAll('button')) await button.trigger('click')
    expect(wrapper.emitted('approve')).toBeUndefined()
    expect(wrapper.emitted('reject')).toBeUndefined()
    await wrapper.setProps({ hostState: { status: 'error', message: 'Denied' } })
    expect(wrapper.find('[role="alert"]').text()).toBe('Denied')
    expect(wrapper.find('[data-approval-approve]').exists()).toBe(false)
    expect(wrapper.find('[data-approval-revise]').exists()).toBe(true)
  })

  test('host state wins over the payload state', () => {
    const wrapper = mount(Approval, {
      props: { data: claim('approved'), hostState: { status: 'rejected' } },
    })
    expect(wrapper.attributes('data-approval-state')).toBe('rejected')
  })
})

describe('Chart geometry', () => {
  function geometry(values: number[]) {
    const wrapper = mount(Chart, {
      props: { data: { title: 'T', points: values.map((value, i) => ({ label: `${i}`, value })) } },
    })
    const bars = wrapper.findAll<HTMLElement>('.convui-gblock-chart__bar').map((bar) => ({
      bottom: parseFloat(bar.element.style.bottom),
      height: parseFloat(bar.element.style.height),
      negative: bar.attributes('data-negative') === 'true',
    }))
    return { wrapper, bars }
  }

  test('keeps the ratio between values, however small', () => {
    const { bars, wrapper } = geometry([1000, 500, 1, 0])
    expect(bars.map((bar) => bar.height)).toEqual([100, 50, 0.1, 0])
    expect(wrapper.find('.convui-gblock-chart__baseline').exists()).toBe(false)
  })

  test('negative values hang below a zero line on the same scale', () => {
    const { bars, wrapper } = geometry([30, -10])
    expect(bars[0]).toEqual({ bottom: 25, height: 75, negative: false })
    expect(bars[1]).toEqual({ bottom: 0, height: 25, negative: true })
    expect(wrapper.find<HTMLElement>('.convui-gblock-chart__baseline').element.style.bottom).toBe(
      '25%',
    )
    expect(wrapper.find('table').text()).toContain('-10')
  })

  test('all-negative, all-zero and extreme series stay inside the track', () => {
    expect(geometry([-4, -2]).bars.map((b) => [b.bottom, b.height])).toEqual([
      [0, 100],
      [50, 50],
    ])
    expect(geometry([0, 0]).bars.map((b) => b.height)).toEqual([0, 0])
    expect(geometry([Number.MAX_VALUE, -Number.MAX_VALUE]).bars.map((b) => b.height)).toEqual([
      50, 50,
    ])
  })
})

describe('Schedule', () => {
  const day = (d: number, extra = {}) => ({
    date: `2027-01-${String(d).padStart(2, '0')}`,
    label: String(d),
    available: true,
    ...extra,
  })
  const pads = [0, 1, 2, 3].map((i) => ({ date: `pad-${i}`, label: '', available: false }))
  const base = {
    title: 'Pick',
    monthLabel: 'January 2027',
    days: [
      ...pads,
      ...Array.from({ length: 17 }, (_, i) => day(i + 1, i === 4 ? { available: false } : {})),
    ],
    times: [
      { id: 't1', label: '09:00' },
      { id: 't2', label: '10:00', disabled: true },
      { id: 't3', label: '11:00' },
    ],
  }
  const confirm = (w: VueWrapper) => w.find('.convui-gblock-schedule__actions button')
  const withSelection = (date?: string, time?: string) => ({
    ...base,
    days: base.days.map((d) => (d.date === date ? { ...d, selected: true } : d)),
    times: base.times.map((t) => (t.id === time ? { ...t, selected: true } : t)),
  })

  test('confirm needs a day and, when offered, a time', async () => {
    const wrapper = mount(Schedule, { props: { data: withSelection() } })
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.setProps({ data: withSelection('2027-01-06') })
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.setProps({ data: withSelection('2027-01-06', 't1') })
    await confirm(wrapper).trigger('click')
    expect(wrapper.emitted('interaction')).toEqual([
      [{ intent: 'confirm', payload: { date: '2027-01-06', timeId: 't1' } }],
    ])
  })

  test('grid keyboard moves by day and week, skipping unavailable days', async () => {
    const wrapper = mount(Schedule, {
      props: { data: withSelection('2027-01-04') },
      attachTo: document.body,
    })
    const grid = wrapper.find('[role="grid"]')
    const focused = () => document.activeElement?.getAttribute('data-schedule-id')
    const press = async (key: string) => {
      await grid.trigger('keydown', { key })
      await nextTick()
    }
    expect(grid.findAll('[tabindex="0"]').map((c) => c.attributes('data-schedule-id'))).toEqual([
      '2027-01-04',
    ])
    await press('ArrowRight') // 5 is unavailable
    expect(focused()).toBe('2027-01-06')
    await press('ArrowDown')
    expect(focused()).toBe('2027-01-13')
    await press('Home')
    expect(focused()).toBe('2027-01-11')
    await press('End')
    expect(focused()).toBe('2027-01-17')
    await press('ArrowDown') // last row
    expect(focused()).toBe('2027-01-17')
    await press('ArrowUp')
    expect(focused()).toBe('2027-01-10')
    expect(grid.findAll('[role="columnheader"]')).toHaveLength(7)
    wrapper.unmount()
  })

  test('time listbox keyboard skips disabled times', async () => {
    const wrapper = mount(Schedule, { props: { data: base }, attachTo: document.body })
    const list = wrapper.find('[role="listbox"]')
    await list.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-schedule-id')).toBe('t3')
    wrapper.unmount()
  })
})

describe('DataTable controls', () => {
  const table = {
    columns: ['A'],
    rows: [['constructor']],
    statusTokens: { Ready: 'success' as const },
  }

  test('a filter whose id contains "sort" is still a filter', async () => {
    const wrapper = mount(DataTable, {
      props: { data: { ...table, filters: [{ id: 'sort-of-urgent', label: 'Urgent' }] } },
    })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('filter')).toEqual([['sort-of-urgent']])
    expect(wrapper.emitted('sort')).toBeUndefined()
  })

  test.each([
    [{}, []],
    [{ filterLabel: 'Filter' }, ['Filter']],
    [{ sortLabel: 'Sort' }, ['Sort']],
    [{ hasNext: true }, ['Next']],
  ])('renders only the declared controls: %j', (extra, expected) => {
    const wrapper = mount(DataTable, { props: { data: { ...table, ...extra } } })
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(expected)
  })

  test('shares TableBlock markup and does not read inherited status keys', () => {
    const wrapper = mount(DataTable, { props: { data: table } })
    expect(wrapper.find('table').classes()).toContain('convui-block-table')
    expect(wrapper.find('td').attributes('data-status')).toBeUndefined()
  })
})

describe('EntityCard action', () => {
  test('emits a protocol ActionItem', async () => {
    const wrapper = mount(EntityCard, {
      props: {
        data: { kind: 'project', title: 'P', fields: [], action: { id: 'open', label: 'Open' } },
      },
    })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('action')).toEqual([[{ id: 'open', label: 'Open' }]])
  })
})

describe('payload validation', () => {
  const choice = (patch: object) => ({
    title: 'T',
    mode: 'single',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', disabled: true },
      { id: 'c', label: 'C' },
    ],
    ...patch,
  })
  const schedule = (days: object[], times: object[] = []) => ({ days, times })
  const d12 = { date: '2027-01-12', label: '12' }

  test.each([
    ['choice: two answers in single mode', 'choice', choice({ selected: ['a', 'c'] })],
    ['choice: repeated answer', 'choice', choice({ mode: 'multiple', selected: ['a', 'a'] })],
    ['choice: unknown answer', 'choice', choice({ selected: ['zz'] })],
    ['choice: disabled answer', 'choice', choice({ selected: ['b'] })],
    [
      'choice: repeated option',
      'choice',
      choice({
        options: [
          { id: 'a', label: 'A' },
          { id: 'a', label: 'B' },
        ],
      }),
    ],
    [
      'form: repeated field',
      'form',
      formData({
        fields: [
          { id: 'a', label: 'A' },
          { id: 'a', label: 'B' },
        ],
      }),
    ],
    ['form: dangerous field id', 'form', formData({ fields: [{ id: '__proto__', label: 'A' }] })],
    ['form: error for unknown field', 'form', formData({ errors: { nope: 'x' } })],
    [
      'form: dangerous error key',
      'form',
      { ...formData(), errors: JSON.parse('{"__proto__":"x"}') },
    ],
    [
      'form: too many fields',
      'form',
      formData({ fields: Array.from({ length: 21 }, (_, i) => ({ id: `${i}`, label: 'x' })) }),
    ],
    ['schedule: impossible date', 'schedule', schedule([{ date: '2027-02-30', label: '30' }])],
    ['schedule: free-text date', 'schedule', schedule([{ date: 'tomorrow', label: '12' }])],
    ['schedule: repeated date', 'schedule', schedule([d12, d12])],
    [
      'schedule: two selected days',
      'schedule',
      schedule([
        { ...d12, selected: true },
        { date: '2027-01-13', label: '13', selected: true },
      ]),
    ],
    [
      'schedule: unavailable selected day',
      'schedule',
      schedule([{ ...d12, available: false, selected: true }]),
    ],
    [
      'schedule: disabled selected time',
      'schedule',
      schedule([d12], [{ id: 't', label: '9', disabled: true, selected: true }]),
    ],
    [
      'table: repeated filter',
      'data-table',
      {
        columns: [],
        rows: [],
        filters: [
          { id: 'a', label: 'A' },
          { id: 'a', label: 'B' },
        ],
      },
    ],
    [
      'attachment: repeated item',
      'attachment',
      {
        state: 'ready',
        items: [
          { id: 'a', name: 'A' },
          { id: 'a', name: 'B' },
        ],
      },
    ],
    ['chart: infinite value', 'chart', { title: 'T', points: [{ label: 'a', value: Infinity }] }],
  ] as const)('rejects %s', (_label, name, payload) => {
    expect(parseGenerativePayload(name, payload).ok).toBe(false)
  })

  test('standalone payloads get the protocol budgets', () => {
    const base = { title: 'T', points: [] }
    expect(parseGenerativePayload('chart', { ...base, junk: 'x'.repeat(100_001) }).ok).toBe(false)
    expect(parseGenerativePayload('chart', { ...base, junk: [[[[[1]]]]] }).ok).toBe(false)
    const cyclic: Record<string, unknown> = { ...base }
    cyclic.self = cyclic
    expect(parseGenerativePayload('chart', cyclic).ok).toBe(false)
    const getter = vi.fn(() => 'T')
    expect(
      parseGenerativePayload(
        'chart',
        Object.defineProperty({ points: [] }, 'title', { get: getter, enumerable: true }),
      ).ok,
    ).toBe(false)
    expect(getter).not.toHaveBeenCalled()
  })

  test('absent optional fields may be written as undefined', () => {
    expect(
      parseGenerativePayload('schedule', {
        title: undefined,
        days: [{ ...d12, selected: undefined }],
      }).ok,
    ).toBe(true)
  })

  /** Every case also has an `undefined` member, which must not hide the problem. */
  describe('normalizing undefined members', () => {
    const base = () => ({
      title: 'T',
      subtitle: undefined,
      points: [{ label: 'a', value: 1 }] as unknown[],
    })
    const method = vi.fn(() => [])
    const getter = vi.fn(() => 'x')
    const nested = (depth: number): unknown => (depth === 0 ? 1 : [nested(depth - 1)])
    // Few objects, but 200^4 occurrences: only a budget stops the expansion.
    const shared = [0, 1, 2].reduce<unknown>(
      (child) => Array.from({ length: 200 }, () => child),
      Array.from({ length: 200 }, () => 1),
    )
    const cyclic: Record<string, unknown> = base()
    cyclic.self = cyclic

    const malformed: [string, () => unknown][] = [
      ['__proto__ key', () => ({ ...base(), x: JSON.parse('{"__proto__": 1}') as unknown })],
      ['constructor key', () => ({ ...base(), constructor: undefined })],
      ['prototype key', () => ({ ...base(), prototype: 1 })],
      ['symbol key', () => ({ ...base(), [Symbol('s')]: 1 })],
      ['undefined symbol key', () => ({ ...base(), [Symbol('s')]: undefined })],
      [
        'accessor',
        () => Object.defineProperty(base(), 'summary', { get: getter, enumerable: true }),
      ],
      [
        'non-enumerable accessor',
        () => Object.defineProperty(base(), 'summary', { get: getter, enumerable: false }),
      ],
      ['array accessor', () => ({ ...base(), x: Object.defineProperty([], 0, { get: getter }) })],
      ['Date', () => ({ ...base(), x: new Date(0) })],
      ['Map', () => ({ ...base(), x: new Map() })],
      ['inherited members', () => Object.create(base()) as unknown],
      ['array with map', () => ({ ...base(), points: Object.assign([1], { map: method }) })],
      [
        'array with a custom prototype',
        () => ({ ...base(), points: Object.setPrototypeOf([], { map: method }) as unknown }),
      ],
      ['array with a symbol', () => ({ ...base(), x: Object.assign([], { [Symbol('s')]: 1 }) })],
      ['toJSON', () => ({ ...base(), toJSON: method })],
      ['sparse array', () => ({ ...base(), x: new Array(3) })],
      ['huge sparse array', () => ({ ...base(), x: new Array(2 ** 32 - 1) })],
      ['undefined array item', () => ({ ...base(), x: [undefined] })],
      ['long array', () => ({ ...base(), x: Array.from({ length: 201 }, () => 1) })],
      ['depth', () => ({ ...base(), x: nested(5) })],
      ['cycle', () => cyclic],
      ['shared expansion', () => ({ subtitle: undefined, x: shared })],
      ['bytes', () => ({ ...base(), x: 'x'.repeat(100_001) })],
      [
        'undefined keys over the key limit',
        () => ({
          ...base(),
          ...Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`k${i}`, undefined])),
        }),
      ],
      ['NaN', () => ({ ...base(), x: NaN })],
      ['bigint', () => ({ ...base(), x: 1n })],
      ['function', () => ({ ...base(), x: method })],
      [
        'throwing proxy',
        () => ({
          ...base(),
          x: new Proxy(
            {},
            {
              ownKeys: () => {
                throw new Error('trap')
              },
            },
          ),
        }),
      ],
    ]

    test.each(malformed)('rejects %s and renders the fallback', (_label, create) => {
      const payload = create()
      expect(parseGenerativePayload('chart', payload)).toEqual({ ok: false, data: undefined })
      const wrapper = mount(Chart, {
        props: { block: { id: 'b', type: 'custom', data: { name: 'chart', payload } } },
      })
      expect(wrapper.text()).toContain('Unable to display chart.')
      expect(method).not.toHaveBeenCalled()
      expect(getter).not.toHaveBeenCalled()
    })

    test('does not modify the input', () => {
      const payload = Object.freeze(base())
      expect(parseGenerativePayload('chart', payload).ok).toBe(true)
      expect(Object.hasOwn(payload, 'subtitle')).toBe(true)
    })

    test('a reactive payload mutated in place still updates the component', async () => {
      const payload = reactive({
        title: 'Before',
        subtitle: undefined,
        points: [{ label: 'a', value: 1 }],
      })
      const wrapper = mount(Chart, {
        props: { block: { id: 'b', type: 'custom', data: { name: 'chart', payload } } },
      })
      payload.title = 'After'
      payload.points[0]!.label = 'renamed'
      await nextTick()
      expect(wrapper.text()).toContain('After')
      expect(wrapper.text()).toContain('renamed')
    })
  })
})

test('chart hides its data table with a clipping wrapper, not on the table itself', () => {
  const wrapper = mount(Chart, {
    props: { data: { title: 'Seats', points: [{ label: 'W1', value: 1 }] } },
  })
  const table = wrapper.find('table')
  expect(table.classes()).not.toContain('convui-sr-only')
  expect(table.element.parentElement?.classList.contains('convui-sr-only')).toBe(true)
})
