#!/usr/bin/env node
/**
 * Unified local development: Playground (:5173) + VitePress docs (:5174),
 * exposed as http://localhost:5173/ and http://localhost:5173/docs/
 *
 * No extra runtime dependencies — spawns existing pnpm package scripts.
 */
import { spawn } from 'node:child_process'
import process from 'node:process'

const children = []

function run(label, args, env = {}) {
  const child = spawn('pnpm', args, {
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  })
  child.on('exit', (code, signal) => {
    if (signal) return
    if (code && code !== 0) {
      console.error(`[dev] ${label} exited with code ${code}`)
      shutdown(code)
    }
  })
  children.push(child)
  return child
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM')
    }
  }
  // Ensure exit after a brief grace period.
  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) child.kill('SIGKILL')
    }
    process.exit(code)
  }, 500).unref()
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

console.log('[dev] VitePress docs → http://127.0.0.1:5174/docs/ (proxied at /docs/)')
console.log('[dev] Playground    → http://127.0.0.1:5173/')
console.log('[dev] Unified       → http://localhost:5173/ and http://localhost:5173/docs/')

run(
  'docs',
  [
    '--filter',
    '@convui/docs',
    'exec',
    'vitepress',
    'dev',
    '--port',
    '5174',
    '--host',
    '127.0.0.1',
    '--strictPort',
  ],
  {
    CONVUI_DOCS_BASE: '/docs/',
    // Same-origin playground root via the unified proxy (no /docs/ suffix).
    CONVUI_PLAYGROUND_URL: '/',
  },
)

run('playground', [
  '--filter',
  '@convui/playground',
  'exec',
  'vite',
  '--host',
  '127.0.0.1',
  '--strictPort',
])
