#!/usr/bin/env node
/**
 * `pnpm clean`: removes build output and caches from every workspace project.
 * Cross-platform (Node fs APIs, no `rm -rf`).
 */
import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const workspaceDirs = ['packages', 'apps'].flatMap((group) =>
  readdirSync(join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(root, group, entry.name)),
)
workspaceDirs.push(join(root, 'examples'))

const targets = ['dist', 'coverage', 'node_modules/.cache']
const docsTargets = ['apps/docs/.vitepress/cache', 'apps/docs/.vitepress/dist']

for (const dir of workspaceDirs) {
  for (const target of targets) rmSync(join(dir, target), { recursive: true, force: true })
}
for (const target of docsTargets) rmSync(join(root, target), { recursive: true, force: true })

console.log('[clean] removed dist, coverage, caches and VitePress build output')
