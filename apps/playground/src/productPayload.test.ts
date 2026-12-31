import { describe, expect, it } from 'vitest'

import { parseProductPayload } from './productPayload'

describe('parseProductPayload', () => {
  it('accepts the documented payload', () => {
    expect(
      parseProductPayload({ title: 'Ardósia notebook', price: '$24', sku: 'ARD-NT-01' }),
    ).toEqual({ title: 'Ardósia notebook', price: '$24', sku: 'ARD-NT-01' })
  })

  it.each([
    ['not an object', 'notebook'],
    ['an array', [{ title: 'x' }]],
    ['missing title', { price: '$1' }],
    ['object title', { title: { text: 'x' } }],
    ['numeric price', { title: 'x', price: 24 }],
  ])('rejects %s', (_case, raw) => {
    expect(parseProductPayload(raw)).toBeNull()
  })
})
