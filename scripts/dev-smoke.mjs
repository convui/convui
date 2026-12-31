#!/usr/bin/env node
/**
 * Smoke-test the unified dev stack:
 *   http://127.0.0.1:5173/       playground
 *   http://127.0.0.1:5173/docs/  VitePress via proxy
 *
 * Starts `scripts/dev.mjs`, checks real content on both apps, then shuts the
 * stack down and waits for it to exit. Exits non-zero on any failure,
 * including:
 * - ports 5173/5174 already in use (a running `pnpm dev` would otherwise
 *   answer the checks while the fresh stack fails with --strictPort);
 * - `dev.mjs` exiting before every check passed;
 * - a page that does not compile or does not exist (the VitePress dev server
 *   answers 200 with the SPA shell for every route, so pages are checked
 *   through their compiled module, `<page>.md?import`);
 * - servers still listening after shutdown.
 */
import { spawn } from 'node:child_process'
import net from 'node:net'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const HOST = '127.0.0.1'
const PORTS = [5173, 5174]
const BASE = `http://${HOST}:5173`
const START_TIMEOUT_MS = 90_000
const EXIT_TIMEOUT_MS = 15_000

/** Resolves true when nothing accepts connections on HOST:port. */
function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, HOST)
  })
}

async function waitForPortsFree(timeoutMs) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const busy = []
    for (const port of PORTS) if (!(await isPortFree(port))) busy.push(port)
    if (busy.length === 0 || Date.now() >= deadline) return busy
    await new Promise((r) => setTimeout(r, 250))
  }
}

async function fetchText(path) {
  const res = await fetch(`${BASE}${path}`, { redirect: 'follow' })
  return { status: res.status, text: await res.text() }
}

/** Polls until the server answers 2xx, or the deadline / an early exit fails it. */
async function waitForServer(path, deadline, stackExited) {
  let lastErr = null
  while (Date.now() < deadline) {
    if (stackExited.value) throw new Error('dev stack exited before the smoke test passed')
    try {
      const res = await fetchText(path)
      if (res.status >= 200 && res.status < 300) return res
      lastErr = new Error(`HTTP ${res.status} for ${path}`)
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err))
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw lastErr ?? new Error(`Timeout waiting for ${path}`)
}

function expect(name, condition, detail = '') {
  if (!condition) throw new Error(`Smoke check failed: ${name}${detail ? ` (${detail})` : ''}`)
  console.log(`  ok  ${name}`)
}

/** Checks a VitePress page through its compiled module, which only exists for real pages. */
async function expectDocsPage(route, title) {
  const page = await fetchText(`/docs/${route}.md?import`)
  expect(
    `docs ${route}`,
    page.status === 200 && page.text.includes('__pageData') && page.text.includes(title),
    `HTTP ${page.status}, expected compiled page with "${title}"`,
  )
}

const busy = await waitForPortsFree(0)
if (busy.length > 0) {
  console.error(
    `[dev:smoke] FAIL: port(s) ${busy.join(', ')} already in use on ${HOST}. ` +
      'Stop the running dev server (pnpm dev) and try again.',
  )
  process.exit(1)
}

const isWindows = process.platform === 'win32'
const child = spawn(process.execPath, ['scripts/dev.mjs'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env },
})
child.stdout.on('data', (chunk) => process.stdout.write(chunk))
child.stderr.on('data', (chunk) => process.stderr.write(chunk))

const stackExited = { value: false }
const exited = new Promise((resolve) => {
  child.once('exit', (code, signal) => {
    stackExited.value = true
    resolve({ code, signal })
  })
})

async function stopStack() {
  if (!stackExited.value) child.kill('SIGTERM')
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), EXIT_TIMEOUT_MS))
  let result = await Promise.race([exited, timeout])
  if (result === null) {
    console.error('[dev:smoke] dev stack did not exit after SIGTERM; sending SIGKILL')
    if (isWindows && child.pid !== undefined) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      child.kill('SIGKILL')
    }
    result = await exited
  }
  return result
}

let failure = null
try {
  const deadline = Date.now() + START_TIMEOUT_MS
  await waitForServer('/', deadline, stackExited)
  await waitForServer('/docs/', deadline, stackExited)

  console.log('\n[dev:smoke] checks')
  const playground = await fetchText('/')
  expect(
    'playground shell',
    playground.text.includes('<title>convui · playground</title>') &&
      playground.text.includes('/src/main.ts'),
  )
  const app = await fetchText('/src/App.vue?import')
  expect('playground App.vue compiles', app.status === 200 && app.text.includes('export default'))

  const docsShell = await fetchText('/docs/')
  expect(
    'docs shell via proxy',
    docsShell.status === 200 && docsShell.text.includes('/docs/@vite/client'),
  )
  await expectDocsPage('index', 'Conversations into interfaces')
  await expectDocsPage('guide/getting-started', 'Getting started')
  // F04 Primitives: the design-system catalog lives in VitePress.
  await expectDocsPage('design-system/foundations', 'Foundations')
  await expectDocsPage('components/button', 'Button')

  const missing = await fetchText('/docs/this-page-does-not-exist.md?import')
  expect('docs unknown page is not a page', !missing.text.includes('__pageData'))

  if (stackExited.value) throw new Error('dev stack exited during the smoke test')
} catch (err) {
  failure = err
}

const { code, signal } = await stopStack()
const leftover = await waitForPortsFree(5_000)

if (!failure && leftover.length > 0) {
  failure = new Error(`servers still listening on port(s) ${leftover.join(', ')} after shutdown`)
}
if (!failure && (signal || code !== 0)) {
  failure = new Error(`dev stack exited with ${signal ? `signal ${signal}` : `code ${code}`}`)
}

if (failure) {
  console.error('\n[dev:smoke] FAIL', failure instanceof Error ? failure.message : failure)
  process.exit(1)
}
console.log('\n[dev:smoke] PASS')
process.exit(0)
