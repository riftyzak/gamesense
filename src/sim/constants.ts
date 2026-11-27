/**
 * Engine constants. Values marked `research:` are taken from docs/research/*.md; values marked
 * `unverified` are from memory and must be reconciled against the research docs by the integration pass.
 * All durations are given in seconds at the source and converted to ticks here once.
 */

// ───────────────────────────── time ─────────────────────────────
export const TICK_RATE = 64
export const TICK_INTERVAL = 1 / TICK_RATE // seconds
export const TICK_MS = 1000 / TICK_RATE
export const secondsToTicks = (s: number): number => Math.round(s * TICK_RATE)
export const ticksToSeconds = (t: number): number => t / TICK_RATE

// ───────────────────────────── netcode ─────────────────────────────
/** sv_maxusrcmdprocessticks: commands processed from one player per server tick. unverified */
export const MAX_CHOKE = 16
/** Tickbase ticks a player can bank by withholding commands. unverified */
export const MAX_CHARGE = 16
/** Spending at least this many charged ticks grants the extra same-tick shot (double tap). unverified */
export const DOUBLE_TAP_COST = 14
/** Lag-compensation validity window. 200 ms. unverified */
export const LAG_COMP_WINDOW_SECONDS = 0.2
export const LAG_COMP_WINDOW_TICKS = Math.floor(LAG_COMP_WINDOW_SECONDS * TICK_RATE) // 12
/** Maximum |real yaw - sent yaw|. The CS:GO lower-body yaw limit. unverified */
export const MAX_DESYNC = 58
/** Default simulated ping for the local, ms, and the bot range. */
export const DEFAULT_PING_MS = 40
export const BOT_PING_MS = { min: 20, max: 110 }
export const pingToLatencyTicks = (pingMs: number): number => Math.max(0, Math.round(pingMs / 2 / TICK_MS))

// ───────────────────────────── player dimensions ─────────────────────────────
export const PLAYER_WIDTH = 32
export const PLAYER_HEIGHT = 72
export const PLAYER_HEIGHT_DUCKED = 54
export const EYE_HEIGHT = 64
export const EYE_HEIGHT_DUCKED = 46
/** Seconds for the duck fraction to go 0→1. unverified */
export const DUCK_TIME_SECONDS = 0.25 // unverified
export const DUCK_TICKS = secondsToTicks(DUCK_TIME_SECONDS)

// ───────────────────────────── movement (Source / CS:GO cvars) ─────────────────────────────
export const GRAVITY = 800 // sv_gravity
export const ACCELERATE = 5.5 // sv_accelerate
export const AIR_ACCELERATE = 12 // sv_airaccelerate
export const AIR_WISHSPEED_CAP = 30 // hard-coded Source air speed cap
export const FRICTION = 5.2 // sv_friction
export const STOP_SPEED = 80 // sv_stopspeed
export const MAX_VELOCITY = 3500 // sv_maxvelocity
export const JUMP_IMPULSE = 301.993377 // sqrt(2 * 800 * 57)
export const DUCK_SPEED_MULTIPLIER = 0.34 // unverified
export const WALK_SPEED_MULTIPLIER = 0.52 // shift-walk, unverified
export const STEP_HEIGHT = 18
/** CS:GO stamina model. unverified */
export const STAMINA_MAX = 80
export const STAMINA_JUMP_COST = 0.08 // fraction of STAMINA_MAX? see research; unverified
export const STAMINA_LAND_COST = 0.05 // unverified
export const STAMINA_RECOVERY_RATE = 60 // per second, unverified
/** sv_enablebunnyhopping 1 on HvH servers: no speed clamp on jump. */
export const BUNNYHOP_ENABLED = true
/** When bunnyhopping is disabled Source clamps horizontal speed on jump to this × maxspeed. */
export const BHOP_SPEED_CLAMP = 1.1
/** Movement speed fraction above which weapon inaccuracy starts rising. unverified */
export const MOVE_INACCURACY_START = 0.34
export const MOVE_INACCURACY_FULL = 0.95

// ───────────────────────────── damage ─────────────────────────────
export const HITGROUP_MULTIPLIER: Readonly<Record<'head' | 'chest' | 'stomach' | 'arm' | 'leg', number>> = Object.freeze({
  head: 4.0,
  chest: 1.0,
  stomach: 1.25,
  arm: 1.0,
  leg: 0.75,
})
/** Which hitgroups are protected by kevlar (chest, stomach, arm) and by the helmet (head). */
export const ARMORED_HITGROUPS: ReadonlySet<'head' | 'chest' | 'stomach' | 'arm' | 'leg'> = new Set(['chest', 'stomach', 'arm'])
/** CS:GO armor formula: new = dmg * armorRatio * 0.5; armor loses (dmg - new) * ARMOR_BONUS. */
export const ARMOR_RATIO_SCALE = 0.5
export const ARMOR_BONUS = 0.5
/** Distance falloff: damage *= rangeModifier ^ (distance / FALLOFF_DISTANCE). */
export const FALLOFF_DISTANCE = 500
/** Maximum number of surfaces a bullet may pass through. */
export const MAX_PENETRATION_SURFACES = 4
/** Maximum bullet travel. */
export const MAX_BULLET_RANGE = 8192
/** Weapon script inaccuracy/spread values are in thousandths of a radian. unverified */
export const INACCURACY_SCALE = 0.001
/** Tagging: speed multiplier applied when hit, recovering to 1. unverified */
export const TAGGING_MULTIPLIER = 0.5
export const TAGGING_RECOVERY_PER_SECOND = 0.6
/** Leg hits do not go through armor; head without helmet neither. */

// ───────────────────────────── cheat model ─────────────────────────────
/** Seeds sampled per hitchance estimate. */
export const HITCHANCE_SAMPLES = 256

// ───────────────────────────── match defaults ─────────────────────────────
export const DEFAULT_RULES = Object.freeze({
  roundTimeSeconds: 105,
  freezeTimeSeconds: 5,
  buyTimeSeconds: 20,
  roundsToWin: 8,
  respawn: false,
  respawnSeconds: 3,
  friendlyFire: false,
  infiniteMoney: true,
  startMoney: 16000,
})
export const MAX_HEALTH = 100
export const MAX_ARMOR = 100
