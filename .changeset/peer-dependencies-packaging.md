---
'@convui/protocol': patch
'@convui/core': patch
'@convui/vue': patch
'@convui/ui': patch
---

Packaging fixes for publishing (pre-1.0 breaking change in how the packages are installed).

- **Breaking (install):** internal `@convui/*` packages, `vue` and `zod` are now `peerDependencies` instead of `dependencies`, so an application gets exactly one copy of each (provide/inject keys and the default block component registry live in `@convui/vue`; Zod schemas and metadata are shared with the host). Install the peers explicitly, for example `pnpm add @convui/ui @convui/vue @convui/core @convui/protocol vue zod`. The four packages are now a changesets `fixed` group and are always released with the same version.
- `@convui/ui` no longer bundles Zod into `dist/index.js` (`zod`, `vue/*` and `@convui/*` subpaths are external); the bundle drops from about 322 kB to 186 kB.
- `@convui/ui` declares `MIT AND OFL-1.1` (the bundled Convui Organic font is OFL-1.1, license text in `dist/fonts/OFL.txt`) and no longer publishes the unused `src/assets/fonts` and `src/assets/brand` copies.
- `vite build --watch` for `@convui/ui` now also writes `dist/index.d.ts` and `dist/fonts/`.
- Every package ships a README and the MIT LICENSE, declares `repository` / `homepage` / `bugs`, `engines.node >=22`, and adds a `default` export condition (the packages are ESM-only).
