/**
 * Runtime validation of the `product-card` custom block payload.
 *
 * Payloads come from the model or from the JSON inspector, so the renderer
 * never trusts their shape. (A host with `zod` would register a schema with
 * `defineBlock`, as in `guide/custom-blocks.md`; the playground keeps its
 * dependency list to the Convui packages, so it checks the fields by hand.)
 */
export type ProductPayload = {
  title: string
  price?: string
  description?: string
  sku?: string
}

const OPTIONAL_FIELDS = ['price', 'description', 'sku'] as const

/** The typed payload, or null when any field has the wrong type. */
export function parseProductPayload(raw: unknown): ProductPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record: Record<string, unknown> = { ...raw }
  const title = record.title
  if (typeof title !== 'string' || !title.trim()) return null
  const product: ProductPayload = { title }
  for (const field of OPTIONAL_FIELDS) {
    const value = record[field]
    if (value === undefined) continue
    if (typeof value !== 'string') return null
    product[field] = value
  }
  return product
}
