/**
 * The Config: the complete settings tree a player runs. Local and bots use the same type.
 * Pure data. Serializable to JSON (the Config tab exports exactly this object).
 * Menu structure (tabs → groupboxes → controls) is derived from this shape in src/ui/tabs.
 */
import type { Hitgroup, WeaponId } from '@/sim/types'

// ───────────────────────────── hotkeys ─────────────────────────────

/** gamesense-style key modes. 'always' ignores the key; 'hold' is active while held; 'toggle' flips on press;
 *  'release' is active while NOT held. */
export type HotkeyMode = 'always' | 'hold' | 'toggle' | 'release' | 'off'

export interface Hotkey {
  /** KeyboardEvent.code (e.g. 'KeyE', 'Mouse4', 'ShiftLeft') or null when unbound. */
  key: string | null
  mode: HotkeyMode
}

export const hotkey = (mode: HotkeyMode = 'off', key: string | null = null): Hotkey => ({ key, mode })

// ───────────────────────────── rage ─────────────────────────────

export interface RageWeaponSettings {
  /** When false the global settings apply to this weapon. */
  override: boolean
  hitchance: number // 0..100
  minDamage: number // 1..130 (values > 100 mean "health + N")
  multipointHead: number // 0..100 (% of hitbox radius)
  multipointBody: number // 0..100
  hitgroups: Hitgroup[]
}

export interface RageConfig {
  enabled: boolean
  /** Global settings; per-weapon overrides below. */
  global: RageWeaponSettings
  weapons: Partial<Record<Exclude<WeaponId, 'knife'>, RageWeaponSettings>>
  minDamageOverride: { key: Hotkey; value: number }
  autowall: boolean
  autoscope: boolean
  quickStop: boolean
  /** 'off' never prefers safe points, 'prefer' uses them when hitchance allows, 'force' always. */
  safePoint: 'off' | 'prefer' | 'force'
  forceSafePoint: Hotkey
  forceBodyAim: Hotkey
  /** Also body-aim when the target's remaining health ≤ this (0 = off). "Lethal baim". */
  bodyAimIfLethal: boolean
  doubleTap: Hotkey
  hideShots: Hotkey
  /** Resolver on/off. */
  resolver: boolean
  /** Backtrack: use older records up to the lag-comp window. */
  backtrack: boolean
}

// ───────────────────────────── anti-aim ─────────────────────────────

export type PitchMode = 'off' | 'down' | 'zero' | 'up'
export type YawBase = 'local' | 'targets'
export type JitterMode = 'off' | 'offset' | 'center' | 'random'
export type BodyYawMode = 'off' | 'opposite' | 'jitter' | 'static'
export type FakeLagTrigger = 'always' | 'peeking' | 'moving' | 'inAir'

export interface AntiAimConfig {
  enabled: boolean
  pitch: PitchMode
  yawBase: YawBase
  /** -180..180 added to the yaw base. */
  yawOffset: number
  jitter: { mode: JitterMode; amount: number } // amount 0..180
  /** Desync. amount is the |bodyYawOffset| in degrees, 0..MAX_DESYNC. */
  bodyYaw: { mode: BodyYawMode; amount: number }
  inverter: Hotkey
  freestanding: Hotkey
  manual: { left: Hotkey; right: Hotkey; back: Hotkey }
  slowWalk: Hotkey
  /** 0..100 % of max speed while slow walking. */
  slowWalkSpeed: number
  fakeLag: {
    enabled: Hotkey
    /** 1..16 ticks withheld per flush. */
    limit: number
    /** 0..100 % random reduction of the limit per cycle. */
    variance: number
    triggers: FakeLagTrigger[]
  }
  /** Disable anti-aim while a knife is held / in warmup etc. are implementation choices, not config. */
}

// ───────────────────────────── visuals ─────────────────────────────

export type ChamsMaterial = 'flat' | 'glow' | 'metallic'
export interface ChamsStyle { enabled: boolean; material: ChamsMaterial; color: string }

export interface VisualsConfig {
  esp: {
    enabled: boolean
    box: boolean
    name: boolean
    health: boolean
    weapon: boolean
    skeleton: boolean
    glow: boolean
    glowColor: string
    /** Draw the oldest valid backtrack record as a skeleton. */
    backtrack: boolean
    /** Show enemies through walls (ESP applies to all enemies regardless). */
    teammates: boolean
  }
  chams: {
    enemy: { visible: ChamsStyle; hidden: ChamsStyle }
    /** Oldest valid backtrack record drawn as a ghost. */
    backtrack: ChamsStyle
    /** The local's REAL pose drawn as a ghost (shows your own desync). */
    fake: ChamsStyle
    /** Local third-person chams. */
    local: ChamsStyle
  }
  removeScope: boolean
  /** 60..130 degrees. */
  fov: number
  hitmarker: boolean
  damageNumbers: boolean
  tracers: boolean
  hitLog: boolean
  keybindList: boolean
  indicators: boolean
  watermark: boolean
  spectatorList: boolean
  thirdPerson: Hotkey
  thirdPersonDistance: number
  accentColor: string
}

// ───────────────────────────── misc ─────────────────────────────

export type Hitsound = 'off' | 'metallic' | 'ding' | 'cod' | 'bubble' | 'rust'
export type Killsound = 'off' | 'chime' | 'bass' | 'flick'

export interface MiscConfig {
  bhop: boolean
  autostrafe: boolean
  autoBuy: { enabled: boolean; primary: Exclude<WeaponId, 'knife'> | 'none'; secondary: 'deagle' | 'r8' | 'none'; armor: boolean }
  hitsound: Hitsound
  killsound: Killsound
  clantag: boolean
  chatOnKill: boolean
  /** Simulated ping for the local, ms. Netcode setting surfaced in Misc → Settings. */
  ping: number
  menuKey: string
  /** UI scale 0.75..1.5 */
  menuScale: number
}

// ───────────────────────────── root ─────────────────────────────

export interface Config {
  version: 1
  name: string
  rage: RageConfig
  antiaim: AntiAimConfig
  visuals: VisualsConfig
  misc: MiscConfig
}

// ───────────────────────────── defaults & presets ─────────────────────────────

const rageWeapon = (p: Partial<RageWeaponSettings> = {}): RageWeaponSettings => ({
  override: false,
  hitchance: 60,
  minDamage: 30,
  multipointHead: 60,
  multipointBody: 50,
  hitgroups: ['head', 'chest', 'stomach', 'arm', 'leg'],
  ...p,
})

const chams = (enabled: boolean, material: ChamsMaterial, color: string): ChamsStyle => ({ enabled, material, color })

/** The "hvh" preset: everything a rage config needs, on. Loaded on first launch. */
export const DEFAULT_CONFIG: Config = {
  version: 1,
  name: 'hvh',
  rage: {
    enabled: true,
    global: rageWeapon(),
    weapons: {
      awp: rageWeapon({ override: true, hitchance: 55, minDamage: 40, multipointHead: 65 }),
      ssg08: rageWeapon({ override: true, hitchance: 50, minDamage: 60, multipointHead: 70 }),
      scar20: rageWeapon({ override: true, hitchance: 60, minDamage: 20, multipointHead: 50 }),
      deagle: rageWeapon({ override: true, hitchance: 45, minDamage: 25, multipointHead: 55 }),
      r8: rageWeapon({ override: true, hitchance: 40, minDamage: 30, multipointHead: 55 }),
    },
    minDamageOverride: { key: hotkey('toggle', 'KeyV'), value: 1 },
    autowall: true,
    autoscope: true,
    quickStop: true,
    safePoint: 'prefer',
    forceSafePoint: hotkey('hold', 'KeyX'),
    forceBodyAim: hotkey('hold', 'KeyB'),
    bodyAimIfLethal: true,
    doubleTap: hotkey('toggle', 'KeyE'),
    hideShots: hotkey('toggle', 'KeyQ'),
    resolver: true,
    backtrack: true,
  },
  antiaim: {
    enabled: true,
    pitch: 'down',
    yawBase: 'targets',
    yawOffset: 180,
    jitter: { mode: 'center', amount: 30 },
    bodyYaw: { mode: 'jitter', amount: 58 },
    inverter: hotkey('toggle', 'KeyR'),
    freestanding: hotkey('always'),
    manual: { left: hotkey('toggle', 'ArrowLeft'), right: hotkey('toggle', 'ArrowRight'), back: hotkey('toggle', 'ArrowDown') },
    slowWalk: hotkey('hold', 'ShiftLeft'),
    slowWalkSpeed: 45,
    fakeLag: { enabled: hotkey('always'), limit: 8, variance: 25, triggers: ['peeking', 'moving'] },
  },
  visuals: {
    esp: { enabled: true, box: true, name: true, health: true, weapon: true, skeleton: false, glow: false, glowColor: '#8bd36b', backtrack: true, teammates: false },
    chams: {
      enemy: { visible: chams(false, 'flat', '#f0f0f0'), hidden: chams(true, 'flat', '#8bd36b') },
      backtrack: chams(true, 'flat', '#5e5e5e'),
      fake: chams(true, 'flat', '#d94f4f'),
      local: chams(false, 'flat', '#6fa3ff'),
    },
    removeScope: true,
    fov: 90,
    hitmarker: true,
    damageNumbers: true,
    tracers: true,
    hitLog: true,
    keybindList: true,
    indicators: true,
    watermark: true,
    spectatorList: true,
    thirdPerson: hotkey('toggle', 'KeyT'),
    thirdPersonDistance: 120,
    accentColor: '#8bd36b',
  },
  misc: {
    bhop: true,
    autostrafe: true,
    autoBuy: { enabled: true, primary: 'awp', secondary: 'deagle', armor: true },
    hitsound: 'metallic',
    killsound: 'chime',
    clantag: true,
    chatOnKill: true,
    ping: 40,
    menuKey: 'Insert',
    menuScale: 1,
  },
}

/** Deep clone a config (structuredClone-free for test environments). */
export const cloneConfig = (c: Config): Config => JSON.parse(JSON.stringify(c)) as Config

/** Legit-looking preset: small desync, no jitter, modest hitchance. */
export const LEGIT_PRESET: Config = (() => {
  const c = cloneConfig(DEFAULT_CONFIG)
  c.name = 'legit'
  c.rage.global.hitchance = 75
  c.rage.doubleTap = hotkey('off')
  c.rage.hideShots = hotkey('off')
  c.antiaim.pitch = 'off'
  c.antiaim.yawBase = 'local'
  c.antiaim.yawOffset = 0
  c.antiaim.jitter = { mode: 'off', amount: 0 }
  c.antiaim.bodyYaw = { mode: 'static', amount: 20 }
  c.antiaim.fakeLag = { enabled: hotkey('off'), limit: 1, variance: 0, triggers: [] }
  return c
})()

/** "nn" preset: no anti-aim, legit aim; the free kill. */
export const NN_PRESET: Config = (() => {
  const c = cloneConfig(DEFAULT_CONFIG)
  c.name = 'nn'
  c.rage.enabled = false
  c.antiaim.enabled = false
  c.rage.doubleTap = hotkey('off')
  c.rage.hideShots = hotkey('off')
  c.antiaim.fakeLag = { enabled: hotkey('off'), limit: 1, variance: 0, triggers: [] }
  c.visuals.chams.fake.enabled = false
  return c
})()

export const PRESETS: Readonly<Record<string, Config>> = Object.freeze({ hvh: DEFAULT_CONFIG, legit: LEGIT_PRESET, nn: NN_PRESET })

/** Resolve the effective rage settings for a weapon (per-weapon override or global). */
export function rageSettingsFor(config: Config, weapon: WeaponId): RageWeaponSettings {
  if (weapon === 'knife') return config.rage.global
  const w = config.rage.weapons[weapon]
  return w && w.override ? w : config.rage.global
}
