# Foundations

<script setup>
import { withBase } from 'vitepress'
</script>

Ardósia pairs warm paper and graphite surfaces with slate blue and sand accents. Convui Organic gives the interface a consistent voice across controls, content and navigation.

- Start with semantic roles. Choose a color for its job, such as feedback or focus, and let each theme decide its value.
- Compose with the shared spacing, type and motion scales so components align across screens.
- Apply the same interaction and accessibility expectations in Light and Dark. Check the results with keyboard navigation and real content.

Foundations define the design decisions, CSS custom properties expose them as tokens, and [primitives](../components/) apply them to working controls.

<div class="convui-foundation-cards">
  <a class="convui-foundation-card" :href="withBase('/design-system/colors')">
    <span id="palette" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="semantic-colors" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="core-roles" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="feedback" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="conversation" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="interaction-states" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="strategy" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Colors</strong>
    <span>Ardósia, semantic roles, feedback and interaction states.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/themes')">
    <span id="customizing-tokens" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="building-a-custom-theme" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Themes</strong>
    <span>Light and Dark scopes and live CSS overrides.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/typography')">
    <span id="typography" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Typography</strong>
    <span>Convui Organic, the type scale and fallback fonts.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/spacing-sizing')">
    <span id="spacing" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Spacing & Sizing</strong>
    <span>Spacing, alignment and control sizes.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/borders-radius')">
    <span id="geometry" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Borders & Radius</strong>
    <span>Decorative borders, control outlines and corner shapes.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/elevation')">
    <span id="elevation" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Elevation</strong>
    <span>Surfaces, shadows and floating UI.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/motion')">
    <span id="motion" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="reduced-motion" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Motion</strong>
    <span>Timing, easing and replayable animation specimens.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/accessibility')">
    <span id="contrast" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Accessibility</strong>
    <span>Contrast, focus and keyboard guidance.</span>
  </a>
  <a class="convui-foundation-card" :href="withBase('/design-system/design-tokens')">
    <span id="token-explorer" class="convui-legacy-anchor" aria-hidden="true"></span>
    <span id="token-architecture" class="convui-legacy-anchor" aria-hidden="true"></span>
    <strong>Design Tokens</strong>
    <span>Search, compare and copy values resolved from the UI package.</span>
  </a>
</div>
