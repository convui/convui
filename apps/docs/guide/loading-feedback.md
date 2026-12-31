# Loading & Feedback

Loading communicates that work is in progress. Feedback communicates the result
of that work. They are separate from disabled state and must preserve the
interaction that the user already started.

## Categories

| Category | Application | Convui implementation |
| --- | --- | --- |
| Fetch Loading | Initial content | Use a shape-preserving skeleton when implemented; [Skeleton](../components/skeleton) documents the current primitive |
| Mutation Loading | Saving, submitting, deleting or validating | Use a local loading state on the affected control, such as [Button](../components/button) |
| Refetch Loading | Updating existing data | Keep existing content visible and indicate that refresh is in progress |
| Progress Loading | Determinate or indeterminate work | Document determinate progress only when a percentage is measurable; use [ExecutionState](../components/execution-state) for implemented status presentation |
| Streaming Loading | Progressive conversational generation | Keep partial content visible; use `StreamingIndicator` (see [Motion](../design-system/motion)) or [ExecutionState](../components/execution-state) |
| Background Loading | Synchronization or processing outside the current interaction | Keep the user in context and expose status through a persistent indicator or status region |
| Operation Feedback | Success, error, cancelled or awaiting confirmation | Use explicit status text and [StatusBadge](../components/status-badge), [ExecutionState](../components/execution-state), or application-owned confirmation UI |

The Figma Loading & Feedback matrix is the visual reference:
[Loading & Feedback](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=122-2781).

## Implemented patterns

- **Button mutation loading** preserves the control's width. The 900 ms spinner
  turns at `--convui-duration-spinner`, exposes `aria-busy="true"` and disables
  repeated activation.
- **Skeleton fetch loading** preserves layout dimensions. The 1800 ms opacity
  pulse is implemented by `Skeleton` and stops under
  `prefers-reduced-motion: reduce`.
- **Streaming loading** keeps a visible status label and three animated dots.
- **ExecutionState** presents protocol-backed action and streaming states,
  including progress, success, cancelled and error representations.
- **ErrorState** is the conversation / response recovery surface (`role="alert"`).
  Use it for stream or connection failures with a host-provided Retry control.
  Place response failures under the affected assistant turn; place
  conversation-level failures as a rail-aligned sibling of `MessageList`.
  Do not use ErrorState for in-flight streaming (use ExecutionState /
  StreamingIndicator) or for action-mutation spinners (use Button loading).

Refetch, background loading, and a complete operation-feedback matrix remain
application responsibilities unless a matching primitive is added in a future
approved phase. This page does not introduce new components.

## Specification only

The Figma matrix composes some states from masters that have no `@convui/ui`
implementation yet. They are design references, not available exports:

| Figma master | Used for | Status in code |
| --- | --- | --- |
| `Feedback / InlineLoading` | Mutation, refetch and background status text with a small spinner | Not implemented. Compose status text with `role="status"` in the application |
| `Primitives / ProgressBar` | Determinate and indeterminate progress | Not implemented. [ExecutionState](../components/execution-state) covers protocol-backed progress only |
| `Primitives / Card` | Existing content kept visible during refetch | Not implemented |
| `Conversation V2 / AttachmentItem` with upload progress | Per-file progress | Host sets `AttachmentItem.progress` (0–100) and `status: 'uploading'`; UI never invents percentages |

Implementing any of these needs a separately approved component phase.

## Interaction rules

- A skeleton replaces initial fetch content; it does not replace the loading
  treatment for a mutation.
- Refetch loading must retain the existing result. Do not hide it until the
  refresh completes.
- Loading is not disabled. Disable only the interaction affected by the operation.
- Preserve control dimensions, focus and typed values.
- Use percentage progress only when the system can measure it.
- Keep status text visible and expose changing status to assistive technology.
- Preserve reduced-motion behavior. Do not communicate status through animation
  alone.

## Accessibility

Use `role="status"` or `aria-busy="true"` for non-interrupting updates. Use
`role="alert"` only for an error that needs immediate attention. Keep feedback
text in the accessibility tree and provide a recovery action when the operation
can be retried or cancelled.
