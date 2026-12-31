# Themes

<script setup>
import { ref } from 'vue'
import { Button, Selection, TextField } from '@convui/ui'
const custom = ref(false)
const color = ref('#1f4b7a')
</script>

Ardósia is the built-in identity. Use Light or Dark as a starting point for your own palette or supply your own semantic roles. Each `.convui-theme` root establishes a scope for its descendants, including when different themes are nested.

## Override a live theme

<ThemeCompare direction="column" v-slot="{ theme }">
  <Selection v-model="custom" label="Apply a custom primary color" />
  <TextField v-model="color" label="Primary color" />
  <div class="convui-demo__row" :class="'convui-theme convui-theme--' + theme" :style="custom && /^#[0-9a-f]{6}$/i.test(color) ? { '--convui-primary': color, '--convui-primary-foreground': 'white' } : undefined">
    <Button>Continue</Button>
  </div>
</ThemeCompare>

The override applies to each sample button. Enter a six-digit HEX color and check its foreground contrast before adopting it in a theme.

## Customizing tokens

Override semantic tokens on the element that carries `.convui-theme` (or on a class
combined with it). Tokens resolve on that element, so an override there reaches every
alias and component inside.

```css
/* Brand accent for one product area */
.support-chat.convui-theme {
  --convui-primary: #1f4b7a;
  --convui-action-solid-hover: #183c62;
  --convui-action-solid-pressed: #12304e;
  --convui-radius-md: 0.375rem;
}
```

`--convui-focus` and `--convui-message-outgoing-background` follow `--convui-primary`, so
the focus ring and the user's bubble move with it. Set them explicitly only to diverge.
The dark selector has the same specificity as `.convui-theme`, so this override also wins
in Dark whatever order the stylesheets load in.

Override a component token to change one component only:

```css
.checkout .convui-theme {
  --convui-button-danger-background: #8a2f2a;
  /* Optional: without these the button keeps #8a2f2a when hovered and pressed. */
  --convui-button-danger-hover: #7a2a26;
  --convui-button-danger-pressed: #6c2521;
}
```

### Building a custom theme

Start from the primitives and map your own roles. A theme is a class used next to
`convui-theme`:

```css
@import '@convui/ui/themes/default.css';

.convui-theme.theme-ink {
  --convui-background: #fbfaf6;
  --convui-surface: var(--convui-color-white);
  --convui-foreground: var(--convui-color-graphite-900);
  --convui-primary: var(--convui-color-graphite-900);
  --convui-primary-foreground: var(--convui-color-sand-50);
  --convui-action-solid-hover: var(--convui-color-graphite-850);
  --convui-action-solid-pressed: var(--convui-color-graphite-800);
  --convui-focus: var(--convui-color-graphite-900);
}
```

```vue
<div class="convui-theme convui-theme--default theme-ink">
  <Button>Continue</Button>
</div>
```

To retheme everything that uses a primitive, override the primitive on the theme root:

```css
.convui-theme.brand-violet {
  --convui-color-ardosia-600: #4a3b6d;
}
```

Several themes can live on one page: each `.convui-theme` root resolves its own tokens,
and a dark root nested in a light one (or the reverse) is independent of its parent.
Check the contrast of any custom pair you introduce.
