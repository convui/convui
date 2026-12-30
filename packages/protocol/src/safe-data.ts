import { DANGEROUS_KEYS, PROTOCOL_LIMITS } from './limits'
import { approxJsonBytes } from './sanitize'
import { validationError, type ValidationError } from './errors'

const DANGEROUS_KEY_SET = new Set<string>(DANGEROUS_KEYS)

export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEY_SET.has(key)
}

export type InspectJsonOptions = {
  maxDepth?: number
  maxKeys?: number
  maxBytes?: number
  path?: string
}

export type InspectJsonResult =
  { ok: true; bytes: number } | { ok: false; errors: ValidationError[] }

/**
 * Preflight check for untrusted JSON-like values:
 * - rejects non-JSON types (bigint, function, symbol, undefined in arrays/objects)
 * - rejects circular references
 * - rejects dangerous property names
 * - enforces depth, key count, and approximate byte size
 *
 * Call before expensive Zod parses when the input size is unknown.
 */
export function inspectUntrustedJson(
  value: unknown,
  options: InspectJsonOptions = {},
): InspectJsonResult {
  const maxDepth = options.maxDepth ?? PROTOCOL_LIMITS.maxMetaDepth
  const maxKeys = options.maxKeys ?? PROTOCOL_LIMITS.maxObjectKeys
  const maxBytes = options.maxBytes ?? PROTOCOL_LIMITS.maxMessageBytes
  const rootPath = options.path ?? ''
  const errors: ValidationError[] = []
  const seen = new WeakSet<object>()

  // Cheap finite-size gate first (DoS). Non-serializable values (circular,
  // bigint, …) yield Infinity — walk next so we can return a specific code.
  const bytes = approxJsonBytes(value)
  if (Number.isFinite(bytes) && bytes > maxBytes) {
    errors.push(
      validationError(
        rootPath,
        'too_big',
        `Value exceeds maxBytes (${maxBytes}) or is not JSON-serializable`,
      ),
    )
    return { ok: false, errors }
  }

  walk(value, 0, rootPath)

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  if (!Number.isFinite(bytes) || bytes > maxBytes) {
    errors.push(
      validationError(
        rootPath,
        'too_big',
        `Value exceeds maxBytes (${maxBytes}) or is not JSON-serializable`,
      ),
    )
    return { ok: false, errors }
  }

  return { ok: true, bytes }

  function walk(node: unknown, depth: number, path: string): void {
    if (node === null || typeof node === 'string' || typeof node === 'boolean') {
      return
    }
    if (typeof node === 'number') {
      if (!Number.isFinite(node)) {
        errors.push(validationError(path, 'invalid_type', 'Numbers must be finite JSON values'))
      }
      return
    }
    if (typeof node === 'bigint' || typeof node === 'function' || typeof node === 'symbol') {
      errors.push(validationError(path, 'invalid_type', 'Value is not JSON-compatible'))
      return
    }
    if (typeof node === 'undefined') {
      errors.push(validationError(path, 'invalid_type', 'undefined is not JSON-compatible'))
      return
    }
    if (typeof node !== 'object') {
      errors.push(validationError(path, 'invalid_type', 'Unsupported value type'))
      return
    }

    if (seen.has(node)) {
      errors.push(validationError(path, 'circular', 'Circular references are not allowed'))
      return
    }
    seen.add(node)

    if (depth > maxDepth) {
      errors.push(validationError(path, 'too_deep', `Nesting exceeds maxDepth (${maxDepth})`))
      return
    }

    if (Array.isArray(node)) {
      if (node.length > PROTOCOL_LIMITS.maxListItems) {
        errors.push(
          validationError(
            path,
            'too_big',
            `Array exceeds maxListItems (${PROTOCOL_LIMITS.maxListItems})`,
          ),
        )
      }
      for (let i = 0; i < node.length; i += 1) {
        walk(node[i], depth + 1, path ? `${path}.${i}` : String(i))
        if (errors.length > 20) return
      }
      return
    }

    const keys = Reflect.ownKeys(node)
    if (keys.length > maxKeys) {
      errors.push(validationError(path, 'too_big', `Object exceeds maxKeys (${maxKeys})`))
    }

    for (const key of keys) {
      if (typeof key === 'symbol') {
        errors.push(validationError(path, 'invalid_key', 'Symbol keys are not JSON-compatible'))
        continue
      }
      if (isDangerousKey(key)) {
        errors.push(
          validationError(
            path ? `${path}.${key}` : key,
            'dangerous_key',
            `Property "${key}" is not allowed`,
          ),
        )
        continue
      }
      const child = (node as Record<string, unknown>)[key]
      walk(child, depth + 1, path ? `${path}.${key}` : key)
      if (errors.length > 20) return
    }
  }
}

/** Strip dangerous keys from a plain object (shallow). Does not recurse into prototypes. */
export function omitDangerousKeys<T extends Record<string, unknown>>(
  input: T,
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null)
  for (const [key, value] of Object.entries(input)) {
    if (isDangerousKey(key)) continue
    out[key] = value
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

  const keys = Object.keys(patch as object)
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

  // Forbid identity fields inside data patches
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
