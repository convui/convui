---
'@convui/ui': patch
---

Review fixes for accessibility, focus, tokens and trust boundaries.

**Breaking (pre-1.0):**

- `CustomBlock` no longer shows the block name and a JSON preview of the payload by
  default; it shows a neutral notice. Pass `show-preview` to get the old development
  preview.
- `Form` emits `done` (not `cancel`) from its Done button, and a payload
  `state: 'submitted'` without `hostState` is shown as "reported by the assistant, not
  verified" instead of a success row.
- The dark theme selector is now `.convui-theme--dark` (one class) and
  `themes/dark.css` imports `themes/default.css`; consumer overrides such as
  `.app.convui-theme { … }` win in both themes regardless of load order.
- Graphite primitives were renumbered so every scale is ordered by lightness:
  `--convui-color-graphite-400`, `-450` and `-550` were removed; new steps are
  `graphite-375` (#8c9cad), `graphite-425` (#6f7d8c) and `graphite-490` (#566575).
  `--convui-control-border` is approved and strengthened to #6f7d8c (light) /
  #8c9cad (dark).
- `--convui-danger-hover` / `--convui-danger-pressed` are explicit palette steps
  (new `red-200`, `red-400`, `red-800`, `red-850` primitives) instead of `color-mix`.
- `--convui-focus` and `--convui-message-outgoing-background` alias `--convui-primary`.
- Loading buttons use `aria-disabled` instead of the native `disabled` attribute.
- Markdown headings render two levels lower inside messages (`#` → `h3`).
- Composer's textarea is named by its label only (`inputLabel`, default "Message");
  the fixed `aria-label="Message input"` was removed.

**Fixes and additions:**

- Visible focus on solid controls (outer focus ring) and on invalid fields; Button
  focus no longer changes size; a `forced-colors` stylesheet.
- `MessageList` `streaming` / `announcement`: a streamed answer is announced once,
  when complete; cheaper follow-to-bottom.
- `FloatingConversation`: Escape handling scoped to the widget, named panel region,
  `panelLabel`, `focusOnOpen`.
- Host-written consent text for `Approval` (`summary`, `approveLabel`, `rejectLabel`)
  and `ConfirmationBlock`; host state for `ConfirmationBlock`, `ActionsBlock`,
  `Choice` and `Schedule` (also via `Message` `block-states`).
- Focus is kept when controls become unavailable (Composer, Form, Approval,
  AttachmentComposer); `MessageActions` toolbar keyboard pattern and `label`.
- `References` reject URLs with credentials and show the link host; keyboard-scrollable
  tables; localizable labels (`Composer.inputLabel`, `Message.roleLabels`,
  `ChatLauncher.unreadLabel`, `AttachmentComposer.listLabel/removeLabel/dropHint`,
  `EmptyState.headingLevel`, `TableBlock.label`); `Composer.clearOnSubmit`.
- New `--convui-success-foreground` / `--convui-warning-foreground` tokens; shadows
  built from primitives; phantom tokens and dead `.convui-btn` CSS removed.
