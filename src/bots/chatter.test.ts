import { describe, expect, it } from 'vitest'
import { Rng } from '@/core/rng'
import { CLANTAG_FRAMES, KILL_LINES, clantagAt, pickDeathLine, pickKillLine } from '@/bots/chatter'

describe('chatter', () => {
  it('picks deterministically from the speaker list and falls back for unknown names', () => {
    const a = pickKillLine('jitter god', new Rng(7))
    const b = pickKillLine('jitter god', new Rng(7))
    expect(a).toBe(b)
    expect(KILL_LINES['jitter god']).toContain(a)
    expect(KILL_LINES.you).toContain(pickKillLine('someone', new Rng(1)))
  })
  it('victims answer by cause of death', () => {
    expect(['nice baim', 'baimer', 'stop baiming', 'dumping']).toContain(pickDeathLine('chest', false, new Rng(3)))
    expect(['wb', 'nice wb', 'lag']).toContain(pickDeathLine('head', true, new Rng(3)))
  })
  it('clantag frames cycle', () => {
    expect(clantagAt(0)).toBe('')
    expect(clantagAt(6)).toBe('64tick')
    expect(clantagAt(CLANTAG_FRAMES.length)).toBe(clantagAt(0))
  })
})
