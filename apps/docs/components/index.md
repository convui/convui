# Components

Styled Vue components from `@convui/ui`, aligned with the [Convui Figma](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4) Foundations and Components pages.

Use them with the headless `@convui/vue` layer, or as standalone primitives in a host app.

## Primitives

Every primitive has its own page with a live props playground, Light and Dark side by
side, variants, sizes and states, the full API (props, emits, slots), public tokens,
copyable examples and accessibility notes. The design tokens behind them are on
[Foundations](../design-system/foundations).

| Component | Purpose |
| --- | --- |
| [Button](./button) | Primary / secondary / ghost / danger actions, icons, loading with stable width |
| [IconButton](./icon-button) | Icon-only actions (ghost, outline, solid · 32 / 40 / 48px) |
| [Icon](./icon) | The 16 authored Convui Organic glyphs, painted with `currentColor` |
| [TextField](./text-field) | Labeled input with description, validation and icons |
| [Selection](./selection) | Native checkbox and radio |
| [StatusBadge](./status-badge) | Neutral / success / warning / danger / info status with optional icon |
| [Menu](./menu) | ARIA menu with full keyboard support |
| [Tooltip](./tooltip) | Hover and focus hint associated with its trigger |
| [Skeleton](./skeleton) | Loading placeholder with the 1800ms opacity pulse |

## Conversation

| Component | Purpose |
| --- | --- |
| [Conversation](./conversation) | Shell with theme, messages slot, composer slot |
| [Message](./message) | Role-aware message card with block renderer |
| [Composer](./composer) | Text entry and send |
| MessageList | Scrollable message collection |
| StreamingIndicator / EmptyState / ErrorState | Status surfaces |

## Design notes

- Semantic tokens only — no hardcoded brand API on components
- Focus rings use a 2px border matching Figma interaction states
- Icon set is the Convui Organic 16-icon pack under `packages/ui/src/assets/icons`, rendered
  inline with `currentColor`
- A design-system component is complete only with its implementation, tests and
  interactive documentation page here

Light and Dark demos use their own theme, regardless of the site appearance. They stack when the content column is too narrow for both previews.
