import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_LIMITS,
  actionsBlockSchema,
  checklistBlockSchema,
  confirmationBlockSchema,
  customBlockSchema,
  listBlockSchema,
  markdownBlockSchema,
  progressBlockSchema,
  statsBlockSchema,
  tableBlockSchema,
  textBlockSchema,
  validateBlock,
} from '../src/index'

describe('block schemas', () => {
  it('validates text and markdown', () => {
    expect(
      textBlockSchema.safeParse({ id: 't1', type: 'text', data: { content: 'hi' } }).success,
    ).toBe(true)
    expect(
      markdownBlockSchema.safeParse({
        id: 'm1',
        type: 'markdown',
        data: { content: '**bold**' },
      }).success,
    ).toBe(true)
  })

  it('validates stats with optional hint', () => {
    const result = statsBlockSchema.safeParse({
      id: 's1',
      type: 'stats',
      data: {
        items: [
          { label: 'Revenue', value: '$1', hint: '+2%' },
          { label: 'Orders', value: '10' },
        ],
      },
    })
    expect(result.success).toBe(true)
  })

  it('rejects too many stats items', () => {
    const result = statsBlockSchema.safeParse({
      id: 's1',
      type: 'stats',
      data: {
        items: Array.from({ length: PROTOCOL_LIMITS.maxStatsItems + 1 }, (_, i) => ({
          label: `L${i}`,
          value: `${i}`,
        })),
      },
    })
    expect(result.success).toBe(false)
  })

  it('validates list, table, progress, checklist', () => {
    expect(
      listBlockSchema.safeParse({
        id: 'l1',
        type: 'list',
        data: { ordered: true, items: ['a', 'b'] },
      }).success,
    ).toBe(true)

    expect(
      tableBlockSchema.safeParse({
        id: 'tb1',
        type: 'table',
        data: {
          columns: ['A', 'B'],
          rows: [
            ['x', 1],
            [null, false],
          ],
        },
      }).success,
    ).toBe(true)

    expect(
      progressBlockSchema.safeParse({
        id: 'p1',
        type: 'progress',
        data: { value: 50, label: 'Half' },
      }).success,
    ).toBe(true)

    expect(
      checklistBlockSchema.safeParse({
        id: 'c1',
        type: 'checklist',
        data: { items: [{ id: 'i1', label: 'Task', checked: true }] },
      }).success,
    ).toBe(true)
  })

  it('rejects table rows with mismatched column count', () => {
    const result = tableBlockSchema.safeParse({
      id: 'tb1',
      type: 'table',
      data: {
        columns: ['A', 'B'],
        rows: [['only-one']],
      },
    })
    expect(result.success).toBe(false)
  })

  it('rejects progress value outside 0-100', () => {
    expect(
      progressBlockSchema.safeParse({
        id: 'p1',
        type: 'progress',
        data: { value: 101 },
      }).success,
    ).toBe(false)
  })

  it('validates actions and confirmation', () => {
    expect(
      actionsBlockSchema.safeParse({
        id: 'a1',
        type: 'actions',
        data: {
          items: [
            {
              id: 'export',
              label: 'Export',
              variant: 'primary',
              requiresConfirmation: false,
            },
          ],
        },
      }).success,
    ).toBe(true)

    expect(
      confirmationBlockSchema.safeParse({
        id: 'cf1',
        type: 'confirmation',
        data: {
          actionId: 'export',
          title: 'Confirm export',
          confirmLabel: 'Yes',
        },
      }).success,
    ).toBe(true)
  })

  it('validates custom blocks and rejects oversized payloads', () => {
    expect(
      customBlockSchema.safeParse({
        id: 'cu1',
        type: 'custom',
        data: { name: 'chart', payload: { series: [1, 2, 3] } },
      }).success,
    ).toBe(true)

    const huge = 'x'.repeat(PROTOCOL_LIMITS.maxCustomPayloadBytes + 10)
    expect(
      customBlockSchema.safeParse({
        id: 'cu2',
        type: 'custom',
        data: { name: 'big', payload: { huge } },
      }).success,
    ).toBe(false)
  })

  it('validateBlock returns fallback in lenient mode for invalid data', () => {
    const result = validateBlock({ id: 'x', type: 'text', data: { content: 123 } }, 'lenient')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.type).toBe('fallback')
      if (result.data.type === 'fallback') {
        expect(result.data.data.originalType).toBe('text')
      }
    }
  })

  it('rejects strings over maxStringLength', () => {
    const content = 'y'.repeat(PROTOCOL_LIMITS.maxStringLength + 1)
    expect(textBlockSchema.safeParse({ id: 't1', type: 'text', data: { content } }).success).toBe(
      false,
    )
  })
})
