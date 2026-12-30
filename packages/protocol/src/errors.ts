import { z } from 'zod'

/** Structured validation failure for protocol payloads. */
export const validationErrorSchema = z.object({
  path: z.string(),
  code: z.string(),
  message: z.string(),
})

export type ValidationError = z.infer<typeof validationErrorSchema>

export function validationError(path: string, code: string, message: string): ValidationError {
  return { path, code, message }
}

export function zodIssuesToValidationErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; code: string; message: string }>,
): ValidationError[] {
  return issues.map((issue) =>
    validationError(
      issue.path.length === 0 ? '' : issue.path.map(String).join('.'),
      issue.code,
      issue.message,
    ),
  )
}
