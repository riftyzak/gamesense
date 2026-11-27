/**
 * Kill-say lines per archetype: terse, lower-case, event-triggered, the way the scene talks (docs/research/scene.md
 * §3), restricted to the non-offensive material the research kept. Pure: the pick is deterministic given the rng.
 */
import type { Rng } from '@/core/rng'
import type { Hitgroup } from '@/sim/types'

export const KILL_LINES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  'legit andy': ['n1', 'gg', 'nice'],
  'dt abuser': ['nice dt', '1', 'ez', 'dt on'],
  'baim enjoyer': ['ez', 'sit', 'baimed'],
  'holding b': ['1', 'hitting p', 'sit'],
  'jitter god': ['rip aa', 'resolved', 'dumping', 'ez nn'],
  'free.cfg': ['cfg?', 'uid?', 'pasted', 'ez'],
  'spinbot kid': ['ez nn', 'sit', 'hhhh', 'who'],
  'wall enjoyer': ['1', 'nice wb', 'autowall'],
  you: ['1', 'ez', 'sit', 'nn', 'resolved', 'hitting p'],
})

/** What a victim says back, by how they died. */
export const DEATH_LINES: Readonly<Record<'body' | 'head' | 'wallbang', readonly string[]>> = Object.freeze({
  body: ['nice baim', 'baimer', 'stop baiming', 'dumping'],
  head: ['lag', 'nice dt', 'pasted', 'who.ru'],
  wallbang: ['wb', 'nice wb', 'lag'],
})

export function pickKillLine(speaker: string, rng: Rng): string {
  const lines = KILL_LINES[speaker] ?? KILL_LINES.you!
  return lines[rng.int(0, lines.length - 1)]!
}

export function pickDeathLine(hitgroup: Hitgroup, wallbang: boolean, rng: Rng): string {
  const kind = wallbang ? 'wallbang' : hitgroup === 'head' ? 'head' : 'body'
  const lines = DEATH_LINES[kind]
  return lines[rng.int(0, lines.length - 1)]!
}

/** The clantag animation frames: the name typed out and backspaced, one frame per step (misc.clantag). */
export const CLANTAG_FRAMES: readonly string[] = Object.freeze(['', '6', '64', '64t', '64ti', '64tic', '64tick', '64tick', '64tick', '4tick', 'tick', 'ick', 'ck', 'k', ''])

export function clantagAt(step: number): string {
  return CLANTAG_FRAMES[((step % CLANTAG_FRAMES.length) + CLANTAG_FRAMES.length) % CLANTAG_FRAMES.length]!
}
