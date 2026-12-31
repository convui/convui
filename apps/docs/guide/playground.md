# Playground V2

The Convui Playground is the integrated demonstration environment for Conversation
components, streaming, actions, attachments, and host-owned compositions.

VitePress remains the canonical technical catalog. The Playground shows realistic
host integration with MockTransport — it does not replace component docs.

**Figma:** [Playground V2 Desktop](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=140-223) ·
[Inspector](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=140-589) ·
[Compositions](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=141-469) ·
[Mobile](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=141-1087)

## Open the Playground

```bash
pnpm dev              # playground :5173 + docs :5174 (unified)
pnpm playground:dev   # playground only
```

- Unified mode: open `http://localhost:5173/`
- Docs link from the Playground header uses `VITE_CONVUI_DOCS_URL` (default `/docs/`)
- Playground link from VitePress uses `CONVUI_PLAYGROUND_URL` (unified default `/`)

## Shell layout

Playground V2 has three regions (the page heading is the Convui Playground lockup,
and a skip link leads to the conversation preview):

1. **Global navigation** — Convui lockup, Playground identity, Documentation, GitHub, Light/Dark
2. **Preview toolbar** — composition modes, viewport presets, Inspector visibility
3. **Workspace** — Conversation preview plus optional Inspector (~332px)

VitePress owns the component and Foundations catalogs. The Playground no longer
duplicates Components/Foundations header buttons.

## Composition modes

All five modes reuse the same `@convui/ui` Conversation masters and one runtime:

| Mode | Host pattern |
| --- | --- |
| Embedded | Conversation contained in a host surface |
| Floating | Host workspace + [FloatingConversation](/components/floating-conversation) (Conversation + ChatLauncher; closed/open, unread, elevation) |
| Fullscreen | Conversation fills the preview with a centered content rail |
| Split | Contextual host content beside Conversation |
| Inline | Conversation inside host document content |

Switching compositions preserves conversation state unless you Clear or run a
scenario that resets the session.

## Viewport presets

Desktop, Tablet, and Mobile presets change the **preview frame width** inside the
workspace. They are independent of the browser window size when space permits.

Validate real browser widths as well (320–1920). Root layout must not introduce
horizontal overflow.

## Content rail and scroll

On the reference desktop composition:

- Message history, Suggestions, and Composer share a centered rail (~680px max)
- User messages align to the trailing edge of the rail; assistant to the leading edge
- Conversation header stays visible; Composer stays reachable while history scrolls
- **MessageList is the only scrollable conversation-history region**
- The Inspector has its own independent vertical scroll
- Inline may use surrounding document scroll when appropriate

Preserve MessageList stick-to-bottom while streaming.

## Inspector

Tabbed host controls (not promoted to `@convui/ui`). The tabs follow the WAI-ARIA
tabs pattern: Arrow keys, Home and End move between them. The toolbar's
*Inspector* toggle shows or hides the panel (`aria-pressed`).

### Scenarios

- Scenario selection and Run / Stop / Clear
- Upload simulation toggle (host demo timers only)
- Response speed (MockTransport delay)
- Connection status for MockTransport

Included scenarios: Project overview, Demo all blocks, Slow streaming, Error, Short
success, Empty, Attachment flow, Execution states, Long conversation, Follow-up
suggestions, Markdown + text, Structured blocks, Progress blocks, Actions + confirm,
Edge / custom, Fetch loading, Partial stream, and the generative scenarios (`gen-*`).

- **Error** streams a partial reply and fails; *Response failed* and Retry appear
  under that turn. The retry succeeds, so the recovery path is visible. Running the
  scenario again restarts the cycle. A failure that has no reply of its own (for
  example a second turn that fails before its reply starts) shows the conversation
  level *Connection error* instead and never marks an earlier, completed reply as failed.
- **Long conversation** replays three earlier turns, each answered at once, then
  streams a fourth reply, so scrolling and stick-to-bottom can be checked.
- **Actions + confirm**: *Delete* returns `pending_confirmation`. Because the message
  carries a bound ConfirmationBlock, only its Confirm (or Cancel) resolves the
  invocation; pressing Delete again only repeats the hint. Without a bound
  confirmation block, a second click confirms, but not the second click of a double
  click (it must come at least 600 ms later). A newer confirmation request cancels
  the unanswered one.
- The **Edge / custom** product card validates its payload at runtime and shows an
  *Invalid product* state for a payload with the wrong shape (for example one
  edited in the JSON tab).

Generative scenarios are interactive. A simulated host (`src/generativeHost.ts`)
validates each interaction with `parseGenerativeInteraction` and answers it:

| Scenario | Simulated answer |
| --- | --- |
| Form | Checks the email; the value `fail` in any field simulates a host error |
| Choice, Schedule | Applies the selection to the payload |
| Attachment | Timer-driven upload; no file is read or sent |
| Data table | Filter, sort and paging over twelve demo rows |
| Approval | Opens a pending invocation of `deploy_prod`; Approve and Reject resolve it through the ActionRegistry. Nothing is deployed |
| Entity card | Runs a registered demo action |

The answer appears under the turn and in Events. The transcript is not modified;
the JSON tab shows the message as presented.

### Theme

- Light/Dark selection
- Editable semantic token overrides against published Convui tokens
- Color previews and reset

Token edits belong to the session: they are kept when the composition changes or
the Floating panel reopens, and cleared when the theme changes (from the header or
this tab) or with *Reset tokens*. A text value that is not a CSS color is rejected
with an error message and not applied.

### JSON

- Selected message payload preview
- Copy / Edit / Sample / Discard edit
- Strict or lenient validation (protocol paths preserved)
- Validate payload and Inject message

An edit in progress is kept when new messages arrive; *Discard edit* or a
successful *Inject message* returns to the live preview. The validation result is
announced to assistive technology.

Clicking a turn selects it for this tab. Using a control inside a turn (block
actions, generative controls, MessageActions, Retry) does not. With the keyboard,
use the *Inspect* message action. The selected turn is outlined with the focus
color and exposed with `aria-current`.

### Events

- Real session / stream / action / interaction timeline from the host and ScenarioTransport
- Filters: All, Stream, Actions (everything that is not a stream event)
- Form entries record how many fields were sent, never their values
- Clear log

Events are not fabricated for appearance. The log is not a live region, so
streaming does not flood screen readers; toasts are announced through one
persistent status region.

## Loading semantics

Respect the Convui loading taxonomy in demos:

| Kind | Use |
| --- | --- |
| Fetch | Skeleton for unloaded content geometry; `gen-loading` uses `GenerativeBlockSkeleton` `entity-card` |
| Action | Button loading while saving/confirming |
| Streaming | ExecutionState / streaming indicator — do not replace received content with Skeleton |
| Upload | AttachmentComposer status + progress; determinate only when the host supplies a valid value |

Each fetch-loading run in the `loading` scenario owns its skeleton: a cancelled or superseded
run never clears the timer or the loading state of a newer run.

Playground upload progress is **host-demo simulation** with timers cleared on
remove, clear, scenario reset, and unmount.

Motion tokens: spinner 900ms, skeleton 1800ms; honor `prefers-reduced-motion`.

## Component coverage

The Playground integrates public `@convui/ui` components including Conversation,
MessageList, Message, Composer, AttachmentComposer, Suggestions, ExecutionState,
ChatLauncher, FloatingConversation (public floating composition for Playground V2),
EmptyState, ErrorState, and primitives (Button, Icon, …).

Do not nest duplicate message bubbles. Message renders protocol content;
MessageBubble is presentation-only when used.

## Known limitations

- Visual Figma alignment awaits maintainer review; do not claim Stable yet
- Floating uses FloatingConversation with `placement="contained"` inside the preview stage
- Long conversation replays earlier turns through the transport (one send per turn); there is no transcript hydration API
- Switching Inspector tabs unmounts the previous tab, so an unsaved JSON edit is lost when you leave the JSON tab
- Tool role messages are out of scope (`MessageRole` remains user | assistant | system)

## Related

- [Conversation](/components/conversation)
- [FloatingConversation](/components/floating-conversation)
- [Loading & Feedback](/guide/loading-feedback)
- [Lifecycle](/guide/lifecycle)
- [Vue integration](/guide/vue-integration)
