# Typography

Convui Organic is the default UI face (SIL OFL 1.1, variable 100–800 plus static
weights 100–800, Latin with accents). Import `@convui/ui/fonts.css` (or
`fonts-static.css`) to load it: `@convui/ui` and `style.css` do not load fonts, and without
the font stylesheet the system fallbacks apply. IBM Plex Mono is preferred for code but is
not bundled: it applies only when the host installs or loads it, otherwise the system
monospace stack is used.

<div class="convui-demo convui-theme convui-theme--default vp-raw">
  <div class="convui-type-specimen">
    <p style="font-size: var(--convui-font-size-display); line-height: var(--convui-line-height-display); font-weight: var(--convui-font-weight-display)">Display</p>
    <p style="font-size: var(--convui-font-size-h2); line-height: var(--convui-line-height-h2); font-weight: var(--convui-font-weight-h2)">H2 · Conversas viram interfaces</p>
    <p style="font-size: var(--convui-font-size-h3); line-height: var(--convui-line-height-h3); font-weight: var(--convui-font-weight-h3)">H3 · ação · conexão · ÇÃÕÉ</p>
    <p style="font-size: var(--convui-font-size-body); line-height: var(--convui-line-height-body); font-weight: var(--convui-font-weight-body)">Body · A protocol-first toolkit for conversational UI. Acentuação e caracteres internacionais.</p>
    <p style="font-size: var(--convui-font-size-small); line-height: var(--convui-line-height-small); font-weight: var(--convui-font-weight-small)">Small · Mock transport · 0123456789</p>
    <p style="font-family: var(--convui-font-mono); font-size: var(--convui-font-size-code); line-height: var(--convui-line-height-code); font-weight: var(--convui-font-weight-code)">Code · pnpm add @convui/ui</p>
    <p style="font-size: var(--convui-font-size-button); line-height: var(--convui-line-height-button); font-weight: var(--convui-font-weight-button)">Button · Continue</p>
    <p style="font-size: var(--convui-font-size-navigation); line-height: var(--convui-line-height-navigation); font-weight: var(--convui-font-weight-navigation)">Navigation · Docs · Components · Playground</p>
  </div>
</div>


Sizes are in `rem`, so they follow the user's browser font size. Line heights are
unitless ratios of the Figma values. Weights 400, 500 and 600 are all present in the
distributed variable font and as static files. Pre-F04 names stay available as aliases:
`--convui-font-size-sm` (Small), `--convui-font-size-md` (Body), `--convui-font-size-lg`
(H3), `--convui-line-height`, `--convui-line-height-sm`.

## Character specimen

ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>
abcdefghijklmnopqrstuvwxyz<br>
0123456789 · !?.,:; «» — ( )<br>
ÀÁÂÃÇÉÊÍÓÔÕÚÜ · àáâãçéêíóôõúü

## Use the scale

Use Display for a hero, H2 and H3 for sections, Body for reading, Small for supporting details, Button for actions and Navigation for links in the shell. Code uses the mono stack. The shared scale sets size, weight and line height, with normal letter spacing by default. Find the resolved scale under **Typography** in [Design Tokens](./design-tokens).

Import `@convui/ui/fonts.css` for the variable Convui Organic font or `@convui/ui/fonts-static.css` for static weights. The sans stack falls back to system UI fonts. The code stack starts with IBM Plex Mono when available and falls back to system monospace faces.
