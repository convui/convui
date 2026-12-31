#!/usr/bin/env node
/**
 * Publish-readiness check (`pnpm check:pack`, run in CI after `pnpm build`).
 *
 * Packs every public package under packages/ with `pnpm pack` into a temporary
 * directory and checks the tarball itself, which is what consumers install:
 * - every `exports` target and `main` / `module` / `types` is in the tarball;
 * - README.md, LICENSE and package.json are included;
 * - nothing outside the allowed paths is published (no tests, no stray sources);
 * - the packed manifest has no `workspace:` ranges left, and internal `@convui/*`
 *   peers resolve to the release version (`^x.y.z`).
 *
 * No dependencies: tar parsing uses Node's zlib only.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))
const packagesDir = join(root, 'packages')

/** Paths a published tarball may contain, besides package.json, README.md and LICENSE. */
const ALLOWED = [/^dist\//, /^src\/themes\/[^/]+\.css$/]
const REQUIRED = ['package.json', 'README.md', 'LICENSE']
const DEPENDENCY_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies']

function readTar(buffer) {
  const entries = new Map()
  let offset = 0
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    if (header.every((byte) => byte === 0)) break
    const field = (start, length) =>
      header
        .subarray(start, start + length)
        .toString('utf8')
        .replace(/\0.*$/s, '')
    const name = field(0, 100)
    const prefix = field(345, 155)
    const size = Number.parseInt(field(124, 12).trim() || '0', 8)
    const type = field(156, 1)
    const path = prefix ? `${prefix}/${name}` : name
    const body = buffer.subarray(offset + 512, offset + 512 + size)
    if (type === '0' || type === '') entries.set(path.replace(/^package\//, ''), body)
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return entries
}

function exportTargets(entry) {
  if (entry === null || entry === undefined) return []
  if (typeof entry === 'string') return [entry]
  return Object.values(entry).flatMap(exportTargets)
}

const normalize = (path) => path.replace(/^\.\//, '')

function checkPackage(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  if (manifest.private) return null
  const errors = []
  const destination = mkdtempSync(join(tmpdir(), 'convui-pack-'))
  try {
    const packed = spawnSync('pnpm', ['pack', '--pack-destination', destination], {
      cwd: dir,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    })
    if (packed.status !== 0) {
      return {
        name: manifest.name,
        errors: [`pnpm pack failed: ${packed.stderr || packed.stdout}`],
      }
    }
    const tarball = readdirSync(destination).find((file) => file.endsWith('.tgz'))
    if (!tarball) return { name: manifest.name, errors: ['pnpm pack produced no tarball'] }
    const files = readTar(gunzipSync(readFileSync(join(destination, tarball))))

    for (const required of REQUIRED) {
      if (!files.has(required)) errors.push(`missing ${required}`)
    }
    const expected = [
      ...Object.values(manifest.exports ?? {}).flatMap(exportTargets),
      manifest.main,
      manifest.module,
      manifest.types,
    ]
      .filter(Boolean)
      .map(normalize)
    for (const target of new Set(expected)) {
      if (!files.has(target)) errors.push(`exported file not in tarball: ${target}`)
    }
    for (const path of files.keys()) {
      if (REQUIRED.includes(path)) continue
      if (!ALLOWED.some((pattern) => pattern.test(path))) errors.push(`unexpected file: ${path}`)
    }

    const packedManifest = JSON.parse(files.get('package.json')?.toString('utf8') ?? '{}')
    for (const field of DEPENDENCY_FIELDS) {
      for (const [name, range] of Object.entries(packedManifest[field] ?? {})) {
        if (String(range).startsWith('workspace:')) {
          errors.push(`${field}.${name} still uses ${range} in the packed manifest`)
        }
        if (name.startsWith('@convui/') && range !== `^${manifest.version}`) {
          errors.push(`${field}.${name} is ${range}, expected ^${manifest.version}`)
        }
      }
    }
    return { name: manifest.name, files: files.size, errors }
  } finally {
    rmSync(destination, { recursive: true, force: true })
  }
}

const results = readdirSync(packagesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => checkPackage(join(packagesDir, entry.name)))
  .filter(Boolean)

let failed = false
for (const result of results) {
  if (result.errors.length === 0) {
    console.log(`[check:pack] ${result.name}: ok (${result.files} files)`)
  } else {
    failed = true
    console.error(`[check:pack] ${result.name}:`)
    for (const error of result.errors) console.error(`  - ${error}`)
  }
}
if (results.length === 0) {
  console.error('[check:pack] no public packages found')
  failed = true
}
process.exitCode = failed ? 1 : 0
