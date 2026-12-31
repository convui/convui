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
 * Text the host writes for a consent screen, from its own registry entry for the
 * pending action. The model cannot supply it: when present, it is shown as the
 * authoritative description and replaces the payload labels on the decision buttons.
 */
export type ConsentHostText = {
  /** What will run if the user approves, written by the host. */
  summary?: string
  approveLabel?: string
  rejectLabel?: string
}

/**
 * State of an approval, derived by the host from `ActionRegistry` results.
 * `pending` and `executing` require the invocation the decision is bound to.
 */
export type ApprovalHostState =
  | ({ status: 'pending' | 'executing'; invocationId: string; message?: string } & ConsentHostText)
  | { status: 'approved' | 'rejected' | 'error'; invocationId?: string; message?: string }

/**
 * State of a protocol ConfirmationBlock, decided by the host. `pending` and
 * `executing` may carry host-written text that replaces the model's labels.
 */
export type ConfirmationHostState =
  | {
      status: 'pending' | 'executing'
      summary?: string
      confirmLabel?: string
      cancelLabel?: string
    }
  | { status: 'confirmed' | 'cancelled' | 'error'; message?: string }

/** State of a protocol ActionsBlock: which action runs or ran, decided by the host. */
export type ActionsHostState = {
  status: 'ready' | 'executing' | 'done' | 'error'
  /** Action item being executed (`executing`) or that finished (`done` / `error`). */
  actionId?: string
  message?: string
}

/** The user's answer to a Choice block, as recorded by the host. */
export type ChoiceHostState = { selected: string[] }

/** The user's slot in a Schedule block, as recorded by the host. */
export type ScheduleHostState = { date?: string; timeId?: string }

/** State accepted by `Message` `block-states`, keyed by block id. */
export type GenerativeHostState =
  | FormHostState
  | ApprovalHostState
  | ConfirmationHostState
  | ActionsHostState
  | ChoiceHostState
  | ScheduleHostState
