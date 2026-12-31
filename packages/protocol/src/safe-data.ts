import { DANGEROUS_KEYS, PROTOCOL_LIMITS } from './limits'
import { validationError, type ValidationError } from './errors'

const DANGEROUS_KEY_SET = new Set<string>(DANGEROUS_KEYS)

export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEY_SET.has(key)
}

export type InspectJsonOptions = {
  /**
   * Max nesting depth (root = 0). Units: object/array nesting levels.
   * Default: PROTOCOL_LIMITS.maxMetaDepth.
   */
  maxDepth?: number
  /**
   * Max own string keys at any one object level (arrays use maxListItems for length).
   * Default: PROTOCOL_LIMITS.maxObjectKeys.
   */
  maxKeys?: number
  /**
   * Max length of any array in the tree.
   * Default: PROTOCOL_LIMITS.maxListItems.
   */
  maxItems?: number
  /**
   * Max estimated size in UTF-16 code units of a JSON encoding built without
   * invoking getters or `toJSON` (see `estimateTrustedJsonBytes`).
   * Default: PROTOCOL_LIMITS.maxMessageBytes.
   */
  maxBytes?: number
  /** Dot-path prefix for error reporting. */
  path?: string
}

export type InspectJsonResult =
  { ok: true; bytes: number } | { ok: false; errors: ValidationError[] }

type WalkOutcome = { ok: true; bytes: number } | { ok: false }

/**
 * UTF-16 code-unit length of a JSON string literal (including quotes), matching
 * modern `JSON.stringify` escape rules — without calling `JSON.stringify` on a
 * surrounding object.
 *
 * - BMP / non-surrogate code units: same as before (`\"`, `\\`, controls, etc.).
 * - Valid surrogate pairs: two code units kept as-is (2).
 * - Lone / unpaired surrogates: escaped as `\uXXXX` (6), matching current engines.
 */
export function jsonStringLiteralBytes(value: string): number {
  let n = 2 // surrounding quotes
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i)
    if (c === 0x22 /* " */ || c === 0x5c /* \ */) {
      n += 2
    } else if (c <= 0x1f) {
      if (c === 0x08 || c === 0x09 || c === 0x0a || c === 0x0c || c === 0x0d) {
        n += 2 // \b \t \n \f \r
      } else {
        n += 6 // \uXXXX
      }
    } else if (c >= 0xd800 && c <= 0xdfff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0
      if (c <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
        // Valid surrogate pair — JSON keeps both UTF-16 code units.
        n += 2
        i += 1
      } else {
        // Lone / unpaired surrogate — modern JSON.stringify uses \uXXXX.
        n += 6
      }
    } else {
      n += 1
    }
  }
  return n
}

/**
 * Read an own data property without invoking getters.
 * Accessor properties are rejected (they are not JSON-compatible wire data).
 *
 * **Proxy limitation:** `Object.getOwnPropertyDescriptor` on a Proxy may trigger
 * the proxy's `getOwnPropertyDescriptor` trap. This helper cannot authenticate
 * values behind adversarial Proxies; hosts must not pass Proxy-wrapped untrusted
 * graphs when stronger isolation is required.
 */
function readOwnDataProperty(
  target: object,
  key: string,
): { ok: true; value: unknown } | { ok: false; code: 'invalid_key'; message: string } {
  const desc = Object.getOwnPropertyDescriptor(target, key)
  if (!desc) {
    return { ok: false, code: 'invalid_key', message: `Missing own property "${key}"` }
  }
  if (desc.get !== undefined || desc.set !== undefined) {
    return {
      ok: false,
      code: 'invalid_key',
      message: `Accessor property "${key}" is not JSON-compatible`,
    }
  }
  return { ok: true, value: desc.value }
}

/**
 * Read `target[key]` only when it is an own **data** property (never runs a
 * getter). Returns `undefined` for non-objects, missing keys and accessors.
 */
export function readOwnDataValue(target: unknown, key: string): unknown {
  if (typeof target !== 'object' || target === null) return undefined
  try {
    const read = readOwnDataProperty(target, key)
    return read.ok ? read.value : undefined
  } catch {
    return undefined
  }
}

function isPlainJsonObject(node: object): boolean {
  const proto = Object.getPrototypeOf(node)
  return proto === Object.prototype || proto === null
}

function isArrayIndexKey(key: string, length: number): boolean {
  if (!/^(0|[1-9]\d*)$/.test(key)) return false
  const n = Number(key)
  return n < length
}

/**
 * Estimate JSON size in UTF-16 code units without calling getters or `toJSON`.
 *
 * - Counts escaped string literals (quotes, backslashes, controls) like `JSON.stringify`
 * - Shared (DAG) references are counted once per occurrence
 * - Circular references return `{ ok: false }`
 * - Empty objects/arrays still consume 2 code units (`{}` / `[]`) and must fit `maxBytes`
 * - Object properties whose value is `undefined` are skipped (like `JSON.stringify`);
 *   `undefined` as the root value or as an array element is still rejected
 * - Non-enumerable own properties are inspected and counted too (conservative:
 *   `JSON.stringify` skips them, but schema parsers may still read them)
 *
 * **Proxy limitation:** descriptor / prototype checks may consult Proxy traps; do not
 * treat this as a sandbox against malicious Proxies.
 */
export function estimateTrustedJsonBytes(
  value: unknown,
  options: { maxDepth?: number; maxKeys?: number; maxItems?: number; maxBytes?: number } = {},
): { ok: true; bytes: number } | { ok: false; errors: ValidationError[] } {
  const limits: WalkLimits = {
    maxDepth: options.maxDepth ?? PROTOCOL_LIMITS.maxMetaDepth,
    maxKeys: options.maxKeys ?? PROTOCOL_LIMITS.maxObjectKeys,
    maxItems: options.maxItems ?? PROTOCOL_LIMITS.maxListItems,
    maxBytes: options.maxBytes ?? PROTOCOL_LIMITS.maxMessageBytes,
  }
  const maxBytes = limits.maxBytes
  const errors: ValidationError[] = []

  const outcome = walkEstimate(value, 0, '', new Set<object>(), errors, limits)
  if (!outcome.ok || errors.length > 0) {
    return {
      ok: false,
      errors:
        errors.length > 0
          ? errors
          : [validationError('', 'too_big', `Value exceeds maxBytes (${maxBytes})`)],
    }
  }
  return { ok: true, bytes: outcome.bytes }
}

type WalkLimits = {
  readonly maxDepth: number
  readonly maxKeys: number
  readonly maxItems: number
  readonly maxBytes: number
}

function walkEstimate(
  node: unknown,
  depth: number,
  path: string,
  ancestors: Set<object>,
  errors: ValidationError[],
  limits: WalkLimits,
): WalkOutcome {
  const { maxDepth, maxKeys, maxItems, maxBytes } = limits
  const fail = (): WalkOutcome => ({ ok: false })

  const add = (n: number, soFar: number): number | null => {
    const next = soFar + n
    if (next > maxBytes) {
      errors.push(validationError(path, 'too_big', `Value exceeds maxBytes (${maxBytes})`))
      return null
    }
    return next
  }

  if (node === null) {
    const bytes = add(4, 0) // null
    return bytes === null ? fail() : { ok: true, bytes }
  }
  if (typeof node === 'boolean') {
    const bytes = add(node ? 4 : 5, 0)
    return bytes === null ? fail() : { ok: true, bytes }
  }
  if (typeof node === 'number') {
    if (!Number.isFinite(node)) {
      errors.push(validationError(path, 'invalid_type', 'Numbers must be finite JSON values'))
      return fail()
    }
    const bytes = add(String(node).length, 0)
    return bytes === null ? fail() : { ok: true, bytes }
  }
  if (typeof node === 'string') {
    const bytes = add(jsonStringLiteralBytes(node), 0)
    return bytes === null ? fail() : { ok: true, bytes }
  }
  if (typeof node === 'bigint' || typeof node === 'function' || typeof node === 'symbol') {
    errors.push(validationError(path, 'invalid_type', 'Value is not JSON-compatible'))
    return fail()
  }
  if (typeof node === 'undefined') {
    errors.push(validationError(path, 'invalid_type', 'undefined is not JSON-compatible'))
    return fail()
  }
  if (typeof node !== 'object') {
    errors.push(validationError(path, 'invalid_type', 'Unsupported value type'))
    return fail()
  }

  // True cycles: object appears on the current path. Shared DAG refs are allowed.
  if (ancestors.has(node)) {
    errors.push(validationError(path, 'circular', 'Circular references are not allowed'))
    return fail()
  }

  if (depth > maxDepth) {
    errors.push(validationError(path, 'too_deep', `Nesting exceeds maxDepth (${maxDepth})`))
    return fail()
  }

  ancestors.add(node)

  if (Array.isArray(node)) {
    if (node.length > maxItems) {
      errors.push(validationError(path, 'too_big', `Array exceeds maxListItems (${maxItems})`))
      ancestors.delete(node)
      return fail()
    }

    for (const key of Reflect.ownKeys(node)) {
      if (typeof key === 'symbol') {
        errors.push(validationError(path, 'invalid_key', 'Symbol keys are not JSON-compatible'))
        ancestors.delete(node)
        return fail()
      }
      if (isDangerousKey(key)) {
        errors.push(
          validationError(
            path ? `${path}.${key}` : key,
            'dangerous_key',
            `Property "${key}" is not allowed`,
          ),
        )
        ancestors.delete(node)
        return fail()
      }
      if (key === 'length') continue
      if (!isArrayIndexKey(key, node.length)) {
        errors.push(
          validationError(
            path ? `${path}.${key}` : key,
            'invalid_key',
            'Array has non-index own properties (not pure JSON)',
          ),
        )
        ancestors.delete(node)
        return fail()
      }
    }

    // Empty arrays still cost `[]` (2) and must fit maxBytes.
    let total = add(2, 0)
    if (total === null) {
      ancestors.delete(node)
      return fail()
    }

    for (let i = 0; i < node.length; i += 1) {
      if (i > 0) {
        const withComma = add(1, total)
        if (withComma === null) {
          ancestors.delete(node)
          return fail()
        }
        total = withComma
      }

      const indexKey = String(i)
      const read = readOwnDataProperty(node, indexKey)
      if (!read.ok) {
        // Hole / accessor / missing — not a dense JSON array element.
        errors.push(
          validationError(
            path ? `${path}.${indexKey}` : indexKey,
            read.code,
            read.message === `Missing own property "${indexKey}"`
              ? 'Sparse arrays are not JSON-compatible'
              : read.message,
          ),
        )
        ancestors.delete(node)
        return fail()
      }

      const child = walkEstimate(
        read.value,
        depth + 1,
        path ? `${path}.${indexKey}` : indexKey,
        ancestors,
        errors,
        limits,
      )
      if (!child.ok) {
        ancestors.delete(node)
        return fail()
      }
      const next = add(child.bytes, total)
      if (next === null) {
        ancestors.delete(node)
        return fail()
      }
      total = next
    }
    ancestors.delete(node)
    return { ok: true, bytes: total }
  }

  // Reject Date, Map, Set, typed arrays, class instances, etc.
  if (
    node instanceof Date ||
    node instanceof Map ||
    node instanceof Set ||
    node instanceof WeakMap ||
    node instanceof WeakSet ||
    ArrayBuffer.isView(node) ||
    node instanceof ArrayBuffer ||
    !isPlainJsonObject(node)
  ) {
    errors.push(
      validationError(
        path,
        'invalid_type',
        'Value must be a plain JSON object (no Date/Map/Set/custom prototype)',
      ),
    )
    ancestors.delete(node)
    return fail()
  }

  const keys = Reflect.ownKeys(node)
  const stringKeys: string[] = []
  for (const key of keys) {
    if (typeof key === 'symbol') {
      errors.push(validationError(path, 'invalid_key', 'Symbol keys are not JSON-compatible'))
      ancestors.delete(node)
      return fail()
    }
    stringKeys.push(key)
  }

  if (stringKeys.length > maxKeys) {
    errors.push(validationError(path, 'too_big', `Object exceeds maxKeys (${maxKeys})`))
    ancestors.delete(node)
    return fail()
  }

  // Empty objects still cost `{}` (2) and must fit maxBytes.
  let total = add(2, 0)
  if (total === null) {
    ancestors.delete(node)
    return fail()
  }

  let first = true
  for (const key of stringKeys) {
    if (isDangerousKey(key)) {
      errors.push(
        validationError(
          path ? `${path}.${key}` : key,
          'dangerous_key',
          `Property "${key}" is not allowed`,
        ),
      )
      ancestors.delete(node)
      return fail()
    }

    const read = readOwnDataProperty(node, key)
    if (!read.ok) {
      errors.push(validationError(path ? `${path}.${key}` : key, read.code, read.message))
      ancestors.delete(node)
      return fail()
    }

    // JSON.stringify omits `undefined` properties; schema parsers treat them as absent.
    if (read.value === undefined) {
      continue
    }

    if (!first) {
      const withComma = add(1, total)
      if (withComma === null) {
        ancestors.delete(node)
        return fail()
      }
      total = withComma
    }
    first = false

    // "key":
    const keyBytes = add(jsonStringLiteralBytes(key) + 1, total)
    if (keyBytes === null) {
      ancestors.delete(node)
      return fail()
    }
    total = keyBytes

    const child = walkEstimate(
      read.value,
      depth + 1,
      path ? `${path}.${key}` : key,
      ancestors,
      errors,
      limits,
    )
    if (!child.ok) {
      ancestors.delete(node)
      return fail()
    }
    const next = add(child.bytes, total)
    if (next === null) {
      ancestors.delete(node)
      return fail()
    }
    total = next
  }

  ancestors.delete(node)
  return { ok: true, bytes: total }
}

/**
 * Preflight check for untrusted JSON-like values:
 * - structural walk runs **before** any `JSON.stringify`
 * - does **not** invoke property getters or `toJSON` (array indices included)
 * - rejects non-JSON types (bigint, function, symbol, accessors, Date, Map, Set,
 *   custom prototypes, sparse arrays, non-index array own props, `undefined` as root or
 *   array element); object properties set to `undefined` are skipped like `JSON.stringify`
 * - rejects **circular** references; **shared** (DAG) references are allowed
 * - rejects dangerous property names (`__proto__`, `constructor`, `prototype`) on objects
 *   and arrays
 * - enforces depth, key count, and estimated byte size (including empty `{}` / `[]`);
 *   stops as soon as a limit fails
 *
 * `maxBytes` / returned `bytes` are UTF-16 code units of the structural estimate
 * (see `estimateTrustedJsonBytes` / `jsonStringLiteralBytes`), not raw wire octets.
 *
 * **Proxy limitation:** this is not a Proxy sandbox. Descriptor and prototype queries may
 * invoke Proxy traps; do not rely on it alone against adversarial Proxies.
 *
 * Never throws for malformed input — returns structured `{ ok: false, errors }`.
 */
export function inspectUntrustedJson(
  value: unknown,
  options: InspectJsonOptions = {},
): InspectJsonResult {
  try {
    const rootPath = options.path ?? ''

    const estimated = estimateTrustedJsonBytes(value, {
      ...(options.maxDepth !== undefined ? { maxDepth: options.maxDepth } : {}),
      ...(options.maxKeys !== undefined ? { maxKeys: options.maxKeys } : {}),
      ...(options.maxItems !== undefined ? { maxItems: options.maxItems } : {}),
      ...(options.maxBytes !== undefined ? { maxBytes: options.maxBytes } : {}),
    })
    if (!estimated.ok) {
      if (!rootPath) {
        return estimated
      }
      return {
        ok: false,
        errors: estimated.errors.map((err) =>
          validationError(err.path ? `${rootPath}.${err.path}` : rootPath, err.code, err.message),
        ),
      }
    }
    return { ok: true, bytes: estimated.bytes }
  } catch (err) {
    return {
      ok: false,
      errors: [
        validationError(
          options.path ?? '',
          'invalid_type',
          err instanceof Error ? err.message : 'Inspection failed',
        ),
      ],
    }
  }
}

/** Strip dangerous keys from a plain object (shallow). Does not recurse into prototypes. */
export function omitDangerousKeys<T extends Record<string, unknown>>(
  input: T,
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null)
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== 'string' || isDangerousKey(key)) continue
    const read = readOwnDataProperty(input, key)
    if (!read.ok) continue
    out[key] = read.value
  }
  return out
}

/**
 * Validate a patch object for block.update before merge.
 * Returns a sanitized plain object or validation errors.
 */
export function sanitizePatch(
  patch: unknown,
): { ok: true; patch: Record<string, unknown> } | { ok: false; errors: ValidationError[] } {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
    return {
      ok: false,
      errors: [validationError('patch', 'invalid_type', 'patch must be a plain object')],
    }
  }

  const inspection = inspectUntrustedJson(patch, {
    maxDepth: PROTOCOL_LIMITS.maxPatchDepth,
    maxKeys: PROTOCOL_LIMITS.maxPatchKeys,
    maxBytes: PROTOCOL_LIMITS.maxPatchBytes,
    path: 'patch',
  })
  if (!inspection.ok) {
    return { ok: false, errors: inspection.errors }
  }

  const keys = Reflect.ownKeys(patch as object).filter((k): k is string => typeof k === 'string')
  if (keys.length > PROTOCOL_LIMITS.maxPatchKeys) {
    return {
      ok: false,
      errors: [
        validationError(
          'patch',
          'too_big',
          `patch exceeds maxPatchKeys (${PROTOCOL_LIMITS.maxPatchKeys})`,
        ),
      ],
    }
  }

  for (const key of keys) {
    if (isDangerousKey(key)) {
      return {
        ok: false,
        errors: [
          validationError(`patch.${key}`, 'dangerous_key', `Property "${key}" is not allowed`),
        ],
      }
    }
  }

  for (const forbidden of ['id', 'type'] as const) {
    if (Object.prototype.hasOwnProperty.call(patch, forbidden)) {
      return {
        ok: false,
        errors: [
          validationError(
            `patch.${forbidden}`,
            'forbidden_key',
            `patch must not include "${forbidden}" (block identity is immutable)`,
          ),
        ],
      }
    }
  }

  return { ok: true, patch: omitDangerousKeys(patch as Record<string, unknown>) }
}
