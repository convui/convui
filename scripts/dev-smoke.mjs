#!/usr/bin/env node
/**
 * Smoke-test the unified dev stack:
 *   http://127.0.0.1:5173/       playground
 *   http://127.0.0.1:5173/docs/  VitePress via proxy
 *
 * Starts `scripts/dev.mjs`, waits for both URLs, then shuts down.
 */
import { spawn } from 'node:child_process'
import process from 'node:process'

const ROOT = new URL('..', import.meta.url).pathname
const TIMEOUT_MS = 90_000

async function waitFor(url, deadline) {
  let lastErr = null
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: 'follow' })
      if (res.ok || (res.status >= 200 && res.status < 400)) {
        const text = await res.text()
        return { status: res.status, bytes: text.length, sample: text.slice(0, 200) }
      }
      lastErr = new Error(`HTTP ${res.status}`)
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err))
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw lastErr ?? new Error(`Timeout waiting for ${url}`)
}

const child = spawn(process.execPath, ['scripts/dev.mjs'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env },
})

child.stdout.on('data', (chunk) => {
  process.stdout.write(chunk)
})
child.stderr.on('data', (chunk) => {
  process.stderr.write(chunk)
})

const deadline = Date.now() + TIMEOUT_MS

try {
  const playground = await waitFor('http://127.0.0.1:5173/', deadline)
  const docs = await waitFor('http://127.0.0.1:5173/docs/', deadline)
  const docsGuide = await waitFor('http://127.0.0.1:5173/docs/guide/getting-started', deadline)
  // F04 Primitives: the design-system catalog lives in VitePress.
  const docsFoundations = await waitFor(
    'http://127.0.0.1:5173/docs/design-system/foundations',
    deadline,
  )
  const docsButton = await waitFor('http://127.0.0.1:5173/docs/components/button', deadline)

  const checks = [
    ['playground html', playground.sample.toLowerCase().includes('html')],
    ['docs html', docs.sample.toLowerCase().includes('html') || docs.bytes > 0],
    ['docs guide', docsGuide.bytes > 0],
    ['docs foundations', docsFoundations.bytes > 0],
    ['docs button', docsButton.bytes > 0],
  ]
  for (const [name, ok] of checks) {
    if (!ok) throw new Error(`Smoke check failed: ${name}`)
  }

  console.log('\n[dev:smoke] PASS')
  console.log(`  playground  → ${playground.status} (${playground.bytes} bytes)`)
  console.log(`  docs        → ${docs.status} (${docs.bytes} bytes)`)
  console.log(`  docs guide  → ${docsGuide.status} (${docsGuide.bytes} bytes)`)
  console.log(`  foundations → ${docsFoundations.status} (${docsFoundations.bytes} bytes)`)
  console.log(`  button page → ${docsButton.status} (${docsButton.bytes} bytes)`)
  child.kill('SIGTERM')
  setTimeout(() => {
    if (!child.killed) child.kill('SIGKILL')
    process.exit(0)
  }, 1000).unref()
} catch (err) {
  console.error('\n[dev:smoke] FAIL', err)
  child.kill('SIGTERM')
  setTimeout(() => {
    if (!child.killed) child.kill('SIGKILL')
    process.exit(1)
  }, 1000).unref()
}
