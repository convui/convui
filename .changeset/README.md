# Changesets

This folder stores changeset files used to version and release the `@convui/*` packages.

`@convui/protocol`, `@convui/core`, `@convui/vue` and `@convui/ui` are a **fixed** group: they are always versioned and released together with the same version number. The packages depend on each other through `peerDependencies`, so an application installs exactly one copy of each, and a single version keeps those peers aligned. Private workspace packages (playground, docs, examples, api-contracts) are never versioned or tagged.

Run `pnpm changeset` to create a new changeset. Packages are not published automatically.
