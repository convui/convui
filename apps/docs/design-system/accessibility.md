# Accessibility

## Contrast

The UI suite checks selected text and state pairs at 4.5:1 and control boundaries and focus indicators at 3:1 against their intended surfaces. Disabled text keeps at least 4.5:1 on the disabled fill in each bundled theme. Its softer outline distinguishes it from an enabled control. These checks cover the tested pairs. Validate contrast again with your own theme, content and embedding surface.

## Focus and keyboard

Keep a visible focus indicator and sufficient space around controls. Solid controls (primary and danger Button, solid IconButton) and fields in an error state draw an outer `--convui-focus` ring with a 2px gap, so focus never depends on a border drawn over a fill of the same color, and the focus state never changes a control's size. Use native buttons and inputs for actions and fields. When closing an anchored [Menu](../components/menu), restore the trigger synchronously so Tab can continue in document order. Give icon-only controls a name, and use [Tooltip](../components/tooltip) for supplementary descriptions.

## Disabled states

Use the disabled prop to block activation and remove native disabled controls from sequential focus. Explain unavailability visibly when it matters to the workflow. Use a read-only field when a value still needs to be focusable or copied.

## Forced colors

`@convui/ui` ships a `@media (forced-colors: active)` block: focus becomes a `Highlight` outline, checked checkboxes and radios, the selected Schedule day and time, the current step, progress and chart bars keep a `Highlight` fill, and disabled controls use `GrayText`. Still test your application with the platform's forced-colors mode: your own backgrounds, borders and shadows can be remapped or suppressed by the browser.

## Reduced motion

Avoid conveying status through motion alone. The primitives respect `prefers-reduced-motion` and keep static loading indicators visible. See [Motion](./motion#reduced-motion).
