import { BlockRegistry } from '@convui/core'
import type { CustomBlock } from '@convui/protocol'
import { BlockComponentRegistry } from '@convui/vue'
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import {
  Approval,
  AttachmentBlock,
  Chart,
  Choice,
  DataTable,
  EntityCard,
  Form,
  GENERATIVE_BLOCK_NAMES,
  GenerativeBlockSkeleton,
  parseGenerativePayload,
  References,
  registerGenerativeBlocks,
  Schedule,
  Steps,
} from '../src/index'

function customBlock(name: string, payload: unknown): CustomBlock {
  return {
    id: `blk_${name}`,
    type: 'custom',
    data: { name, payload },
  }
}

describe('parseGenerativePayload', () => {
  test('invalid payload returns ok:false fallback', () => {
    expect(parseGenerativePayload('entity-card', null)).toEqual({ ok: false, data: undefined })
    expect(parseGenerativePayload('chart', { title: 'x' })).toEqual({
      ok: false,
      data: undefined,
    })
    expect(parseGenerativePayload('form', { title: 'Hi', fields: 'nope' }).ok).toBe(false)
  })

  test('valid entity-card and chart parse', () => {
    const entity = parseGenerativePayload('entity-card', {
      kind: 'project',
      title: 'Website redesign',
      fields: [{ label: 'Owner', value: 'Design' }],
    })
    expect(entity.ok).toBe(true)
    if (entity.ok) expect(entity.data.kind).toBe('project')

    const chart = parseGenerativePayload('chart', {
      title: 'Weekly',
      points: [{ label: 'Mon', value: 3 }],
    })
    expect(chart.ok).toBe(true)
  })

  test('schedule calendar, approval string meta, data-table toolbar fields parse', () => {
    const schedule = parseGenerativePayload('schedule', {
      title: 'Choose a date',
      monthLabel: 'January 2027',
      days: [
        { date: 'pad-0', label: '', available: false },
        { date: '2027-01-12', label: '12', available: true, selected: true },
      ],
      times: [{ id: 't1', label: '09:00', selected: true }],
      confirmLabel: 'Confirm slot',
    })
    expect(schedule.ok).toBe(true)

    const approval = parseGenerativePayload('approval', {
      state: 'pending',
      title: 'Approve?',
      detail: { code: 'publish_report', meta: 'Workspace · weekly report' },
    })
    expect(approval.ok).toBe(true)

    const table = parseGenerativePayload('data-table', {
      title: 'Open tasks',
      resultSummary: '3 of 12 results',
      columns: ['Task', 'Due', 'Status'],
      rows: [['API review', 'Jan 04', 'Ready']],
      pageLabel: 'Page 1 of 4',
      hasNext: true,
      filterLabel: 'Filter',
      sortLabel: 'Sort',
      statusTokens: { Ready: 'success' },
    })
    expect(table.ok).toBe(true)
  })
})

describe('Schedule calendar', () => {
  test('renders month grid and emits select-date / select-time / confirm', async () => {
    const wrapper = mount(Schedule, {
      props: {
        data: {
          title: 'Choose a date',
          monthLabel: 'January 2027',
          days: [
            { date: '2027-01-11', label: '11', available: true },
            { date: '2027-01-12', label: '12', available: true, selected: true },
            { date: '2027-01-14', label: '14', available: false },
          ],
          times: [
            { id: 't1', label: '09:00 · Tue, Jan 12' },
            { id: 't2', label: '10:30 · Tue, Jan 12', selected: true },
          ],
          confirmLabel: 'Confirm slot',
        },
      },
    })
    expect(wrapper.attributes('data-schedule-mode')).toBe('calendar')
    expect(wrapper.text()).toContain('January 2027')
    expect(wrapper.text()).toContain('10:30 · Tue, Jan 12')
    // Day names are readable ("11 January 2027"), not the raw ISO date (review U-B3).
    await wrapper.find('[aria-label="11 January 2027"]').trigger('click')
    expect(wrapper.emitted('select-date')?.[0]?.[0]).toBe('2027-01-11')
    await wrapper.findAll('.convui-gblock-schedule__time')[0]!.trigger('click')
    expect(wrapper.emitted('select-time')?.[0]?.[0]).toBe('t1')
    await wrapper.find('.convui-gblock-schedule__actions button').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('EntityCard', () => {
  test('mounts project and service kinds', () => {
    const project = mount(EntityCard, {
      props: {
        data: {
          kind: 'project',
          title: 'Website redesign',
          subtitle: 'Q1',
          fields: [{ label: 'Owner', value: 'Design' }],
          action: { id: 'open', label: 'Open' },
        },
      },
    })
    expect(project.attributes('data-custom-name')).toBe('entity-card')
    expect(project.text()).toContain('Website redesign')
    expect(project.text()).toContain('Owner')
    project.unmount()

    const service = mount(EntityCard, {
      props: {
        block: customBlock('entity-card', {
          kind: 'service',
          title: 'Consultation',
          fields: [{ label: 'Price', value: '$90' }],
        }),
      },
    })
    expect(service.text()).toContain('Consultation')
    expect(service.text()).toContain('$90')
    service.unmount()
  })

  test('invalid block payload shows fallback', () => {
    const wrapper = mount(EntityCard, {
      props: { block: customBlock('entity-card', { kind: 'nope' }) },
    })
    expect(wrapper.find('.convui-gblock__fallback').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('Chart', () => {
  test('empty points shows empty status and still exposes a11y table when bars exist', () => {
    const empty = mount(Chart, {
      props: { data: { title: 'Empty chart', points: [] } },
    })
    expect(empty.text()).toContain('No chart data.')
    expect(empty.find('table').exists()).toBe(false)
    empty.unmount()

    const withBars = mount(Chart, {
      props: {
        data: {
          title: 'Weekly completed work',
          points: [
            { label: 'Mon', value: 6 },
            { label: 'Tue', value: 9 },
          ],
          summary: '15 tasks',
        },
      },
    })
    expect(withBars.find('[role="img"]').exists()).toBe(true)
    const table = withBars.find('table')
    expect(table.exists()).toBe(true)
    expect(table.text()).toContain('Mon')
    expect(table.text()).toContain('6')
    withBars.unmount()
  })
})

describe('Form', () => {
  test('submit emit + submitted state hides fields', async () => {
    const ready = mount(Form, {
      props: {
        data: {
          title: 'Schedule a consultation',
          state: 'ready',
          fields: [
            { id: 'name', label: 'Name', value: 'José', required: true },
            { id: 'email', label: 'Email', type: 'email', value: 'a@b.co' },
          ],
          submitLabel: 'Submit request',
        },
      },
    })
    await ready.find('form').trigger('submit')
    expect(ready.emitted('submit')?.[0]?.[0]).toEqual({ name: 'José', email: 'a@b.co' })
    expect(ready.emitted('action')?.[0]?.[0]).toMatchObject({ id: 'submit' })
    ready.unmount()

    const submitted = mount(Form, {
      props: {
        data: {
          title: 'Schedule a consultation',
          state: 'submitted',
          fields: [{ id: 'name', label: 'Name', value: 'José' }],
          successMessage: 'Request sent.',
        },
      },
    })
    expect(submitted.find('form').exists()).toBe(false)
    // A model-written `submitted` is not a success (review U-M6).
    expect(submitted.text()).not.toContain('Request sent.')
    expect(submitted.text()).toContain('Reported as submitted by the assistant')
    expect(submitted.attributes('data-form-state')).toBe('unverified')
    await submitted.find('button').trigger('click')
    expect(submitted.emitted('done')).toHaveLength(1)
    // Done is not a cancellation (review U-B14).
    expect(submitted.emitted('cancel')).toBeUndefined()
    submitted.unmount()
  })

  test('ignores double-submit while already submitted', async () => {
    const wrapper = mount(Form, {
      props: {
        data: {
          title: 'Form',
          state: 'submitted',
          fields: [{ id: 'n', label: 'N', value: '1' }],
          successMessage: 'OK',
        },
      },
    })
    expect(wrapper.emitted('submit')).toBeUndefined()
    wrapper.unmount()
  })
})

describe('Choice', () => {
  test('single select updates selected and Continue commits ids', async () => {
    const wrapper = mount(Choice, {
      props: {
        data: {
          title: 'Choose a report format',
          mode: 'single',
          options: [
            { id: 'pdf', label: 'PDF' },
            { id: 'sheet', label: 'Spreadsheet' },
          ],
          selected: ['pdf'],
        },
      },
    })
    expect(wrapper.attributes('data-choice-mode')).toBe('single')
    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios).toHaveLength(2)
    await radios[1]!.setValue(true)
    expect(wrapper.emitted('update:selected')?.[0]?.[0]).toEqual(['sheet'])
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('commit')?.[0]?.[0]).toEqual(['pdf'])
    wrapper.unmount()
  })
})

describe('Approval', () => {
  test('pending emits approve / reject without confirmation aliases', async () => {
    const wrapper = mount(Approval, {
      props: {
        data: {
          state: 'pending',
          title: 'Approve this action?',
          message: 'Publish the weekly report.',
          detail: { code: 'publish_report', meta: 'Workspace · weekly report' },
        },
        hostState: { status: 'pending', invocationId: 'inv_1' },
      },
    })
    expect(wrapper.find('.convui-gblock-approval__detail-code').text()).toBe('publish_report')
    await wrapper.find('[data-approval-approve]').trigger('click')
    expect(wrapper.emitted('approve')).toHaveLength(1)
    await wrapper.find('[data-approval-reject]').trigger('click')
    expect(wrapper.emitted('reject')).toHaveLength(1)
    // F06.1 R2: these names belong to ConfirmationBlock.
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('cancel')).toBeUndefined()
    wrapper.unmount()
  })

  test('host-approved and host-rejected copy with Done / Revise actions', async () => {
    const approved = mount(Approval, {
      props: {
        data: {
          state: 'approved',
          title: 'Deploy to production?',
          detail: { code: 'deploy.prod', meta: { build: '1.4.2', env: 'production' } },
          approvedMessage: 'This action was authorized by you.',
        },
        hostState: { status: 'approved' },
      },
    })
    expect(approved.text()).toContain('authorized by you')
    expect(approved.find('.convui-gblock-approval__detail-code').text()).toBe('deploy.prod')
    expect(approved.find('.convui-gblock-approval__detail-meta').text()).toContain('build: 1.4.2')
    await approved.find('[data-approval-done]').trigger('click')
    expect(approved.emitted('done')).toHaveLength(1)
    expect(approved.emitted('cancel')).toBeUndefined()
    approved.unmount()

    const rejected = mount(Approval, {
      props: {
        data: {
          state: 'rejected',
          title: 'Deploy to production?',
        },
        hostState: { status: 'rejected' },
      },
    })
    expect(rejected.text()).toContain('No action was executed.')
    await rejected.find('[data-approval-revise]').trigger('click')
    expect(rejected.emitted('revise')).toHaveLength(1)
    rejected.unmount()
  })
})

describe('References', () => {
  test('blocks javascript: URLs and shows index badges + helper', () => {
    const wrapper = mount(References, {
      props: {
        data: {
          title: 'Sources',
          items: [
            {
              title: 'Safe',
              source: 'Docs',
              url: 'https://example.com/report',
            },
            {
              title: 'Evil',
              url: 'javascript:alert(1)',
            },
          ],
        },
      },
    })
    const links = wrapper.findAll('a.convui-gblock-references__link')
    expect(links).toHaveLength(1)
    expect(links[0]!.attributes('href')).toBe('https://example.com/report')
    expect(wrapper.text()).toContain('Evil')
    expect(wrapper.text()).toContain('2 references used in this answer')
    expect(wrapper.findAll('.convui-gblock-references__index')).toHaveLength(2)
    expect(wrapper.html()).not.toContain('javascript:')
    wrapper.unmount()
  })
})

describe('Steps', () => {
  test('renders Step N of M, numbered markers, and status labels', () => {
    const wrapper = mount(Steps, {
      props: {
        data: {
          title: 'Preparing your report',
          steps: [
            { label: 'Collect project data', status: 'complete' },
            { label: 'Generate summary', status: 'current' },
            { label: 'Review output', status: 'pending' },
          ],
        },
      },
    })
    expect(wrapper.text()).toContain('Step 2 of 3')
    expect(wrapper.text()).toContain('Complete')
    expect(wrapper.text()).toContain('In progress')
    expect(wrapper.text()).toContain('Upcoming')
    expect(
      wrapper.find('[data-step-status="complete"] .convui-gblock-steps__marker').exists(),
    ).toBe(true)
    expect(wrapper.find('[data-step-status="current"] .convui-gblock-steps__number').text()).toBe(
      '2',
    )
    wrapper.unmount()
  })
})

describe('AttachmentBlock', () => {
  test('empty / uploading / ready / failed states', async () => {
    const empty = mount(AttachmentBlock, {
      props: {
        data: {
          title: 'Supporting file',
          state: 'empty',
          acceptHint: 'PDF or CSV · max. 10 MB',
        },
      },
    })
    expect(empty.text()).toContain('Choose a file')
    expect(empty.text()).toContain('Browse files')
    await empty.find('button').trigger('click')
    expect(empty.emitted('browse')).toHaveLength(1)
    empty.unmount()

    const uploading = mount(AttachmentBlock, {
      props: {
        data: {
          title: 'Supporting file',
          state: 'uploading',
          items: [{ id: 'f1', name: 'report-q4.pdf', progress: 60 }],
        },
      },
    })
    expect(uploading.text()).toContain('60% · uploading')
    await uploading.find('button').trigger('click')
    expect(uploading.emitted('cancel')).toHaveLength(1)
    uploading.unmount()

    const ready = mount(AttachmentBlock, {
      props: {
        data: {
          title: 'Supporting file',
          state: 'ready',
          items: [{ id: 'f1', name: 'report-q4.pdf', sizeLabel: '1.2 MB' }],
        },
      },
    })
    expect(ready.text()).toContain('1.2 MB · ready')
    await ready.find('button').trigger('click')
    expect(ready.emitted('remove')?.[0]?.[0]).toBe('f1')
    ready.unmount()

    const failed = mount(AttachmentBlock, {
      props: {
        data: {
          title: 'Supporting file',
          state: 'failed',
          items: [{ id: 'f1', name: 'report-q4.pdf', error: 'Upload failed. Try again.' }],
        },
      },
    })
    expect(failed.text()).toContain('Upload failed. Try again.')
    await failed.find('button').trigger('click')
    expect(failed.emitted('retry')).toHaveLength(1)
    failed.unmount()
  })
})

describe('Schedule', () => {
  test('calendar emits select-date / select-time / confirm', async () => {
    const wrapper = mount(Schedule, {
      props: {
        data: {
          title: 'Choose a date',
          monthLabel: 'January 2027',
          days: [
            { date: '2027-01-11', label: '11', available: true },
            { date: '2027-01-12', label: '12', available: true, selected: true },
          ],
          times: [
            { id: 't1', label: '09:00 · Tue, Jan 12' },
            { id: 't2', label: '10:30 · Tue, Jan 12', selected: true },
            { id: 't3', label: '14:00 · Tue, Jan 12' },
          ],
          timesLabel: 'Available times',
          confirmLabel: 'Confirm slot',
        },
      },
    })
    expect(wrapper.attributes('data-schedule-mode')).toBe('calendar')
    expect(wrapper.text()).toContain('Mo')
    expect(wrapper.text()).toContain('Available times')
    expect(wrapper.text()).toContain('Confirm slot')
    await wrapper.find('[data-available="true"]:not([data-selected])').trigger('click')
    expect(wrapper.emitted('select-date')?.[0]?.[0]).toBe('2027-01-11')
    await wrapper.findAll('.convui-gblock-schedule__time')[2]!.trigger('click')
    expect(wrapper.emitted('select-time')?.[0]?.[0]).toBe('t3')
    await wrapper.find('.convui-gblock-schedule__actions button').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('DataTable', () => {
  test('emits filter / sort / next', async () => {
    const wrapper = mount(DataTable, {
      props: {
        data: {
          title: 'Open tasks',
          resultSummary: '3 of 12 results',
          columns: ['Task', 'Due', 'Status'],
          rows: [['API review', 'Jan 04', 'Ready']],
          statusTokens: { Ready: 'success' },
          filters: [{ id: 'status', label: 'All statuses' }],
          sorts: [{ id: 'due', label: 'Sort by due date' }],
          pageLabel: 'Page 1 of 4',
          hasNext: true,
        },
      },
    })
    expect(wrapper.text()).toContain('3 of 12 results')
    expect(wrapper.find('.convui-gblock-data-table__divider').exists()).toBe(true)
    const buttons = wrapper.findAll('button')
    await buttons[0]!.trigger('click')
    expect(wrapper.emitted('filter')?.[0]?.[0]).toBe('status')
    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('sort')).toEqual([['due']])
    await buttons[2]!.trigger('click')
    expect(wrapper.emitted('next')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('GenerativeBlockSkeleton', () => {
  test('renders kinds for all generative names', () => {
    for (const kind of GENERATIVE_BLOCK_NAMES) {
      const wrapper = mount(GenerativeBlockSkeleton, {
        props: { kind, label: `Loading ${kind}` },
      })
      expect(wrapper.attributes('data-convui-generative-block-skeleton')).toBeDefined()
      expect(wrapper.attributes('data-kind')).toBe(kind)
      expect(wrapper.attributes('role')).toBe('status')
      expect(wrapper.attributes('aria-busy')).toBeUndefined()
      expect(wrapper.find('.convui-sr-only').text()).toBe(`Loading ${kind}`)
      expect(wrapper.findAll('[role="status"]')).toHaveLength(1)
      expect(wrapper.find('.convui-gbs__bone').exists()).toBe(true)
      wrapper.unmount()
    }
  })

  test('static mode disables pulse class', () => {
    const wrapper = mount(GenerativeBlockSkeleton, {
      props: { kind: 'chart', animated: false },
    })
    expect(wrapper.classes()).toContain('convui-generative-block-skeleton--static')
    wrapper.unmount()
  })
})

describe('registerGenerativeBlocks', () => {
  test('registers on isolated registries without mutating others', () => {
    const a = new BlockRegistry()
    const aComponents = new BlockComponentRegistry()
    const b = new BlockRegistry()
    const bComponents = new BlockComponentRegistry()

    registerGenerativeBlocks({ blockRegistry: a, blockComponents: aComponents })
    expect(a.has('entity-card')).toBe(true)
    expect(aComponents.has('entity-card')).toBe(true)
    expect(b.has('entity-card')).toBe(false)
    expect(bComponents.has('chart')).toBe(false)

    registerGenerativeBlocks({
      blockRegistry: b,
      blockComponents: bComponents,
      include: ['chart', 'approval'],
    })
    expect(b.has('chart')).toBe(true)
    expect(b.has('approval')).toBe(true)
    expect(b.has('entity-card')).toBe(false)
    expect(bComponents.has('approval')).toBe(true)
  })
})
