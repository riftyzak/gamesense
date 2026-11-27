/**
 * The named bots. A roster entry is a name, a Personality (how the controller moves, reacts and aims), a loadout
 * and the Config the bot's Cheat runs. The eight archetypes follow docs/research/scene.md §6 and the approved
 * design: each bot shows a different anti-aim so a match reads as a real HvH server.
 */
import { DEFAULT_CONFIG, LEGIT_PRESET, NN_PRESET, cloneConfig, hotkey, type Config } from '@/cheat/config'
import type { PlayerSetup } from '@/sim/types'

export interface Personality {
  /** Reaction delay from first sight to the first shot, ms (uniform in the range). */
  reactionMs: readonly [number, number]
  /** Initial aim error in degrees when a target is acquired (uniform); shrinks while the target stays visible. */
  aimErrorDeg: readonly [number, number]
  /** Seconds the bot waits at a 'hold' node before moving on. */
  holdSeconds: readonly [number, number]
  /** Probability of crouching while holding or while engaging. */
  crouchChance: number
  /** How fast the bot turns its view while navigating, degrees per second. */
  turnRate: number
  /** Flip the anti-aim inverter every N ticks (and whenever hit). 0 = never. */
  inverterFlipTicks: number
}

export interface BotProfile {
  name: string
  personality: Personality
  loadout: PlayerSetup['loadout']
  /** A fresh Config for this bot's Cheat (never shared with the local's store). */
  config: () => Config
}

const DEFAULT_PERSONALITY: Personality = Object.freeze({
  reactionMs: [150, 300] as const,
  aimErrorDeg: [1, 3] as const,
  holdSeconds: [1, 3] as const,
  crouchChance: 0.35,
  turnRate: 540,
  inverterFlipTicks: 48,
})

type Tweak = (c: Config) => void

/** Bots have no keyboard: every hotkey is either always on or off, except the inverter the controller drives. */
function botHotkeys(c: Config): void {
  c.antiaim.inverter = hotkey('toggle')
  c.antiaim.manual = { left: hotkey('off'), right: hotkey('off'), back: hotkey('off') }
  c.antiaim.slowWalk = hotkey('off')
  c.rage.minDamageOverride.key = hotkey('off')
  c.rage.forceSafePoint = hotkey('off')
  c.rage.forceBodyAim = hotkey('off')
  c.rage.doubleTap = hotkey('off')
  c.rage.hideShots = hotkey('off')
  c.antiaim.freestanding = hotkey('off')
  c.antiaim.fakeLag.enabled = hotkey('off')
}

const profile = (name: string, base: Config, loadout: PlayerSetup['loadout'], p: Partial<Personality>, tweak: Tweak): BotProfile => ({
  name,
  personality: { ...DEFAULT_PERSONALITY, ...p },
  loadout,
  config: () => {
    const c = cloneConfig(base)
    c.name = name
    botHotkeys(c)
    tweak(c)
    return c
  },
})

const AWP: PlayerSetup['loadout'] = { primary: 'awp', secondary: 'deagle', armor: true }
const SSG: PlayerSetup['loadout'] = { primary: 'ssg08', secondary: 'deagle', armor: true }
const SCAR: PlayerSetup['loadout'] = { primary: 'scar20', secondary: 'deagle', armor: true }
const DEAGLE: PlayerSetup['loadout'] = { primary: null, secondary: 'deagle', armor: true }
const R8: PlayerSetup['loadout'] = { primary: null, secondary: 'r8', armor: true }

export const ROSTER: readonly BotProfile[] = Object.freeze([
  // nn: no anti-aim, legit-looking aim, holds angles. The free kill.
  profile('legit andy', NN_PRESET, DEAGLE, { reactionMs: [250, 400], aimErrorDeg: [1.5, 3], crouchChance: 0.15, holdSeconds: [2, 4], inverterFlipTicks: 0 }, () => undefined),
  // Double-tap spammer: static backwards anti-aim, tiny fake lag, peeks constantly.
  profile('dt abuser', DEFAULT_CONFIG, SSG, { reactionMs: [150, 220], holdSeconds: [0.4, 1.2], inverterFlipTicks: 32 }, (c) => {
    c.antiaim.yaw = { mode: '180', offset: 0, spinSpeed: 12 }
    c.antiaim.jitter = { mode: 'off', amount: 0 }
    c.antiaim.bodyYaw = { mode: 'static', amount: 58 }
    c.antiaim.fakeLag = { enabled: hotkey('always'), limit: 2, variance: 0, triggers: ['always'] }
    c.rage.doubleTap = hotkey('always')
    c.rage.global.hitchance = 45
  }),
  // Body-aimer: offset jitter with opposite desync, forces body aim, high hitchance.
  profile('baim enjoyer', DEFAULT_CONFIG, SCAR, { aimErrorDeg: [2, 3], crouchChance: 0.5 }, (c) => {
    c.antiaim.yaw = { mode: '180', offset: 0, spinSpeed: 12 }
    c.antiaim.jitter = { mode: 'offset', amount: 40 }
    c.antiaim.bodyYaw = { mode: 'opposite', amount: 58 }
    c.rage.forceBodyAim = hotkey('always')
    c.rage.global.hitchance = 70
  }),
  // Legit-anti-aim holder: small static desync, never peeks, high minimum damage.
  profile('holding b', LEGIT_PRESET, AWP, { holdSeconds: [3, 5], crouchChance: 0.6, turnRate: 420, inverterFlipTicks: 96 }, (c) => {
    c.rage.global.minDamage = 60
    c.rage.weapons.awp = { ...c.rage.weapons.awp!, minDamage: 60 }
  }),
  // Jitter player: wide centre jitter, jitter desync, fake lag on the peek, double tap.
  profile('jitter god', DEFAULT_CONFIG, SSG, { reactionMs: [160, 260], aimErrorDeg: [1, 2], inverterFlipTicks: 24 }, (c) => {
    c.antiaim.yaw = { mode: '180', offset: 0, spinSpeed: 12 }
    c.antiaim.jitter = { mode: 'center', amount: 60 }
    c.antiaim.bodyYaw = { mode: 'jitter', amount: 58 }
    c.antiaim.fakeLag = { enabled: hotkey('always'), limit: 12, variance: 40, triggers: ['peeking'] }
    c.rage.doubleTap = hotkey('always')
  }),
  // Config paster: an inconsistent mix of everything.
  profile('free.cfg', DEFAULT_CONFIG, R8, { reactionMs: [250, 300], aimErrorDeg: [2, 3], inverterFlipTicks: 64 }, (c) => {
    c.antiaim.yaw = { mode: 'crosshair', offset: 90, spinSpeed: 12 }
    c.antiaim.jitter = { mode: 'random', amount: 90 }
    c.antiaim.bodyYaw = { mode: 'jitter', amount: 40 }
    c.antiaim.fakeLag = { enabled: hotkey('always'), limit: 6, variance: 0, triggers: ['always'] }
    c.rage.global.hitchance = 50
  }),
  // Spinner: obvious and loud.
  profile('spinbot kid', DEFAULT_CONFIG, SCAR, { turnRate: 900, aimErrorDeg: [1.5, 3], inverterFlipTicks: 0 }, (c) => {
    c.antiaim.yaw = { mode: 'spin', offset: 0, spinSpeed: 20 }
    c.antiaim.jitter = { mode: 'off', amount: 0 }
    c.antiaim.pitch = 'down'
    c.antiaim.bodyYaw = { mode: 'static', amount: 58 }
    c.rage.autowall = true
    c.rage.global.minDamage = 10
  }),
  // Autowall player: freestanding with cover-chosen desync, shoots through metal all round.
  profile('wall enjoyer', DEFAULT_CONFIG, AWP, { holdSeconds: [1.5, 3], crouchChance: 0.45, inverterFlipTicks: 0 }, (c) => {
    c.antiaim.yaw = { mode: '180', offset: 0, spinSpeed: 12 }
    c.antiaim.jitter = { mode: 'off', amount: 0 }
    c.antiaim.bodyYaw = { mode: 'jitter', amount: 58 }
    c.antiaim.freestanding = hotkey('always')
    c.antiaim.freestandingBodyYaw = true
    c.rage.autowall = true
    c.rage.global.minDamage = 1
    c.rage.weapons.awp = { ...c.rage.weapons.awp!, minDamage: 1 }
  }),
])

export const BOT_NAMES: readonly string[] = Object.freeze(ROSTER.map((b) => b.name))

export type Difficulty = 'easy' | 'normal' | 'hvh'

/**
 * Scale a bot's config for the chosen difficulty (mutates and returns it). Easy bots demand a surer shot, do more
 * damage before firing, lose the resolver and the exploits; HvH bots fire sooner and resolve.
 */
export function applyDifficulty(c: Config, d: Difficulty): Config {
  const all = [c.rage.global, ...Object.values(c.rage.weapons).filter((w): w is NonNullable<typeof w> => w !== undefined)]
  if (d === 'easy') {
    for (const w of all) {
      w.hitchance = Math.min(100, w.hitchance + 30)
      w.minDamage = Math.min(100, w.minDamage + 25)
    }
    c.rage.resolver = false
    c.rage.doubleTap = hotkey('off')
    c.rage.hideShots = hotkey('off')
    c.rage.backtrack = false
  } else if (d === 'hvh') {
    for (const w of all) {
      w.hitchance = Math.max(15, w.hitchance - 15)
      w.minDamage = Math.max(1, Math.min(w.minDamage, 20))
    }
    c.rage.resolver = true
    c.rage.backtrack = true
  }
  return c
}

/** The personality side of difficulty: reaction and aim error for the legit path, inverter flicks. */
export function applyDifficultyPersonality(p: Personality, d: Difficulty): Personality {
  if (d === 'easy') return { ...p, reactionMs: [p.reactionMs[0] * 1.8, p.reactionMs[1] * 1.8], aimErrorDeg: [p.aimErrorDeg[0] * 1.5, p.aimErrorDeg[1] * 1.5], inverterFlipTicks: 0 }
  if (d === 'hvh') return { ...p, reactionMs: [p.reactionMs[0] * 0.6, p.reactionMs[1] * 0.6], aimErrorDeg: [p.aimErrorDeg[0] * 0.6, p.aimErrorDeg[1] * 0.6] }
  return p
}

/** `count` roster entries: the given order of indices (lobby re-roll), else the first `count` (deterministic). */
export function rosterFor(count: number, order?: readonly number[]): BotProfile[] {
  const out: BotProfile[] = []
  const idx = order && order.length > 0 ? order : ROSTER.map((_, i) => i)
  for (let i = 0; i < count; i++) out.push(ROSTER[idx[i % idx.length]! % ROSTER.length]!)
  return out
}
