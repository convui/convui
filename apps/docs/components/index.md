# Components

Styled Vue components from `@convui/ui`, aligned with the [Convui Figma](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4) Foundations and Components pages.

Use them with the headless `@convui/vue` layer, or as standalone primitives in a host app.

## Primitives

| Component | Purpose |
| --- | --- |
| [Button](./button) | Primary / secondary / ghost / danger actions |
| [IconButton](./icon-button) | Accessible icon-only actions (ghost, outline, solid) |
| [TextField](./text-field) | Labeled input with validation states |
| [StatusBadge](./status-badge) | Neutral / success / warning / danger tones |
| Selection | Checkbox and radio |
| Menu / Tooltip / Skeleton | Supporting chrome |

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
- Icon set is the Convui Organic 16-icon pack under `packages/ui/src/assets/icons`
