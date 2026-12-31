#!/usr/bin/env node
/**
 * Production docs build (`pnpm docs:build`): VitePress served under `/docs/`, with the
 * Playground at `/`. Sets the environment in Node instead of a POSIX `VAR=value` prefix,
 * so the script also works in Windows shells.
 */
import { spawnSync } from 'node:child_process'
import process from 'node:process'

const result = spawnSync('pnpm', ['--filter', '@convui/docs', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, CONVUI_DOCS_BASE: '/docs/', CONVUI_PLAYGROUND_URL: '/' },
  shell: process.platform === 'win32',
})

if (result.error) {
  console.error(`[docs:build] ${result.error.message}`)
  process.exit(1)
}
process.exit(result.status ?? 1)
