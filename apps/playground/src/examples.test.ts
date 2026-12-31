/**
 * Runs the framework-agnostic examples in `examples/` (they are otherwise only
 * typechecked). The playground's Vite aliases resolve `@convui/*` to the
 * package sources.
 */
import { ConversationEngine } from '@convui/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { runCoreOnlyExample } from '../../../examples/core-only'
import { EchoTransport, runEchoExample } from '../../../examples/custom-transport'
import { runTypedActionExample } from '../../../examples/typed-action'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('examples', () => {
  it('core-only runs without Vue', async () => {
    await expect(runCoreOnlyExample()).resolves.toBeUndefined()
  })

  it('custom-transport echoes the user text', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await runEchoExample()
    expect(log).toHaveBeenCalledWith('messages', ['user', 'assistant'])
  })

  it('custom-transport ids stay unique across back-to-back sends', async () => {
    const engine = new ConversationEngine({ transport: new EchoTransport() })
    await engine.send('one')
    await engine.send('two')
    const ids = engine.getMessages().flatMap((m) => [m.id, ...m.blocks.map((b) => b.id)])
    expect(new Set(ids).size).toBe(ids.length)
    expect(engine.getMessages().filter((m) => m.role === 'assistant')).toHaveLength(2)
  })

  it('typed-action confirms only on the user answer', async () => {
    const confirmed = await runTypedActionExample(async () => true)
    expect(confirmed?.status).toBe('ok')
    const declined = await runTypedActionExample(async () => false)
    expect(declined?.status).toBe('cancelled')
  })
})
