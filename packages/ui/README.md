# @convui/ui

Optional styled Vue 3 components, generative blocks and theme tokens for [convui](https://github.com/convui/convui).

## Install

```bash
pnpm add @convui/ui @convui/vue @convui/core @convui/protocol vue zod
```

`@convui/vue`, `@convui/core`, `@convui/protocol`, `vue` (`^3.5.0`) and `zod` (`^4.6.7`) are peer dependencies, so your application and this package share one copy of each. Install the same version of every `@convui/*` package: they are released together.

## Usage

The JavaScript entry does not load any CSS. Import the stylesheet (and, optionally, the font) explicitly:

```ts
import { installDefaultBlockComponents } from '@convui/ui'
import '@convui/ui/style.css'
import '@convui/ui/fonts.css' // optional: Convui Organic variable font

installDefaultBlockComponents()
```

The package is ESM-only.

## Documentation

- [Getting started](https://github.com/convui/convui/blob/main/apps/docs/guide/getting-started.md)
- [Theming](https://github.com/convui/convui/blob/main/apps/docs/guide/theming.md)

## License

The code is licensed under [MIT](./LICENSE). The bundled Convui Organic font files (`dist/fonts/*.woff2` and the `fonts.css` / `fonts-static.css` entrypoints) are licensed under the [SIL Open Font License 1.1](https://github.com/convui/convui/blob/main/packages/ui/src/assets/fonts/OFL.txt), with the Reserved Font Name "Convui Organic"; the license text ships with the fonts as `dist/fonts/OFL.txt`. The package license expression is `MIT AND OFL-1.1`.
