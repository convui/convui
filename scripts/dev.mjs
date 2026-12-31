#!/usr/bin/env node
/**
 * Unified local development: Playground (:5173) + VitePress docs (:5174),
 * exposed as http://localhost:5173/ and http://localhost:5173/docs/
 *
 * No extra runtime dependencies — spawns existing pnpm package scripts.
 *
 * Shutdown contract (relied on by scripts/dev-smoke.mjs):
 * - SIGINT/SIGTERM stop every server and exit with 0.
 * - A server that exits on its own (crash, port already in use with
 *   --strictPort, …) stops the others and exits non-zero.
 * - The process only exits after every child has exited. Children that ignore
 *   SIGTERM are force-killed (SIGKILL) after a grace period.
 */
import { spawn } from 'node:child_process'
import process from 'node:process'

const GRACE_MS = 5_000
const isWindows = process.platform === 'win32'

/** @type {{ label: string, child: import('node:child_process').ChildProcess }[]} */
const children = []
let shuttingDown = false
/** @type {NodeJS.Timeout | undefined} */
let killTimer

function isRunning(child) {
  // `child.killed` only says a signal was *sent*; exitCode/signalCode say it exited.
  return child.exitCode === null && child.signalCode === null
}

/**
 * Signal the child and everything it started. On POSIX each child leads its
 * own process group (`detached: true`), so `pnpm exec` and the dev server it
 * runs receive the signal together. Windows has no process groups: taskkill /T
 * walks the tree (/F forces it).
 */
function signalTree(child, signal) {
  if (child.pid === undefined) return
  if (isWindows) {
    const args = ['/pid', String(child.pid), '/T']
    if (signal === 'SIGKILL') args.push('/F')
    spawn('taskkill', args, { stdio: 'ignore' }).on('error', () => {})
    return
  }
  try {
    process.kill(-child.pid, signal)
  } catch (err) {
    // ESRCH: the whole group is already gone.
    if (!(err && typeof err === 'object' && 'code' in err && err.code === 'ESRCH')) throw err
  }
}

function finishIfDone() {
  if (!shuttingDown || children.some(({ child }) => isRunning(child))) return
  if (killTimer) clearTimeout(killTimer)
  // Reap grandchildren that outlived their group leader.
  if (!isWindows) for (const { child } of children) signalTree(child, 'SIGKILL')
  process.exit(process.exitCode ?? 0)
}

function shutdown(code) {
  if (code !== 0 && !process.exitCode) process.exitCode = code
  if (shuttingDown) return
  shuttingDown = true
  for (const { child } of children) {
    if (isRunning(child)) signalTree(child, 'SIGTERM')
  }
  killTimer = setTimeout(() => {
    for (const { label, child } of children) {
      if (isRunning(child)) {
        console.error(`[dev] ${label} ignored SIGTERM; sending SIGKILL`)
        signalTree(child, 'SIGKILL')
      }
    }
  }, GRACE_MS)
  finishIfDone()
}

function run(label, args, env = {}) {
  const child = spawn('pnpm', args, {
    // stdin is not forwarded: a detached (background) process group must not
    // read from the terminal.
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, ...env },
    shell: isWindows,
    detached: !isWindows,
  })
  child.on('error', (err) => {
    console.error(`[dev] could not start ${label}:`, err.message)
    shutdown(1)
  })
  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[dev] ${label} exited unexpectedly (${signal ? `signal ${signal}` : `code ${code}`})`,
      )
      shutdown(code || 1)
      return
    }
    finishIfDone()
  })
  children.push({ label, child })
  return child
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
