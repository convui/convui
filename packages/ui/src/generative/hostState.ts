/**
 * Host-owned state for generative blocks. Hosts pass it with `Message`
 * `block-states` (or the `hostState` prop standalone). It is never read from the
 * block payload, so the model cannot claim any of it.
 */

/** Lifecycle of a form submission, as decided by the host. */
export type FormHostState = {
  status: 'ready' | 'submitting' | 'invalid' | 'submitted' | 'error'
  /** Success text (`submitted`) or form-level error (`invalid` / `error`). */
  message?: string
  /** Field errors by field id. */
  errors?: Record<string, string>
}

/**
 * State of an approval, derived by the host from `ActionRegistry` results.
 * `pending` and `executing` require the invocation the decision is bound to.
 */
export type ApprovalHostState =
  | { status: 'pending' | 'executing'; invocationId: string; message?: string }
  | { status: 'approved' | 'rejected' | 'error'; invocationId?: string; message?: string }

/** State accepted by `Message` `block-states`, keyed by block id. */
export type GenerativeHostState = FormHostState | ApprovalHostState
