/**
 * Shared simulation types. Pure data; no DOM, no Three.
 *
 * Coordinates: Source units, +z up. Yaw 0 looks down +x, yaw +90 looks down +y (counter-clockwise from above).
 * Angles in degrees. pitch positive = looking DOWN, clamped to [-89, 89]. yaw normalized to (-180, 180].
 * See docs/ARCHITECTURE.md and /CONTEXT.md for vocabulary.
 */

// ───────────────────────────── primitives ─────────────────────────────

export interface Vec3 { x: number; y: number; z: number }
export interface Angles { pitch: number; yaw: number }

export type PlayerId = number
export type Team = 'T' | 'CT'

export type WeaponId = 'awp' | 'ssg08' | 'scar20' | 'deagle' | 'r8' | 'knife'
export type WeaponSlot = 'primary' | 'secondary' | 'knife'

export type Hitgroup = 'head' | 'chest' | 'stomach' | 'arm' | 'leg'
export type HitboxId =
  | 'head' | 'neck' | 'chest' | 'stomach' | 'pelvis'
  | 'upperArmL' | 'upperArmR' | 'forearmL' | 'forearmR'
  | 'thighL' | 'thighR' | 'calfL' | 'calfR'

export type MaterialId = 'concrete' | 'wood' | 'metal' | 'floor'

// ───────────────────────────── commands ─────────────────────────────

export interface Buttons {
  attack: boolean
  attack2: boolean
  jump: boolean
  duck: boolean
  walk: boolean
  reload: boolean
}

/** What a player submits for one tick. Produced by Cheat.produce for local and bots alike. */
export interface Command {
  /** The player's own tick counter when the command was created. */
  tick: number
  /** -1..1, +forward. */
  forward: number
  /** -1..1, +right. */
  side: number
  buttons: Buttons
  /** SENT angles. Also the bullet direction when attack is held. */
  angles: Angles
  /** Desync in degrees. Server clamps to ±MAX_DESYNC. Real yaw = angles.yaw + bodyYawOffset. */
  bodyYawOffset: number
  /** Requested weapon slot switch. */
  weapon?: WeaponSlot
  /** Server tick whose records the shooter asks to be lag-compensated to (backtrack). Server clamps to the window. */
  viewTick?: number
  /** Charged ticks to spend in this command (double tap / hide shots). 0 or undefined = none. */
  spendTicks?: number
  /** Controller intent: withhold this command (fake lag). Consumed by netcode; never seen by the server step. */
  choked?: boolean
}

export const EMPTY_BUTTONS: Readonly<Buttons> = Object.freeze({
  attack: false, attack2: false, jump: false, duck: false, walk: false, reload: false,
})

// ───────────────────────────── intent (controller → cheat) ─────────────────────────────

/** What a controller (input or AI) wants to do this tick, before the cheat transforms it into a Command. */
export interface Intent {
  forward: number
  side: number
  jump: boolean
  duck: boolean
  walk: boolean
  attack: boolean
  attack2: boolean
  reload: boolean
  /** Where the player wants to look (camera / aim origin), never the anti-aim angles. */
  viewAngles: Angles
  weapon?: WeaponSlot
}

// ───────────────────────────── pose & hitboxes ─────────────────────────────

/** Everything needed to place a player's hitboxes or model. `yaw` is the REAL yaw when used for hit resolution. */
export interface PlayerPose {
  origin: Vec3
  yaw: number
  pitch: number
  /** Feet / lower body direction (animated, public). */
  legYaw: number
  /** 0 = standing, 1 = fully ducked. */
  duck: number
}

export interface Capsule { a: Vec3; b: Vec3; r: number }

export interface Hitbox {
  id: HitboxId
  group: Hitgroup
  capsule: Capsule
}

// ───────────────────────────── weapons ─────────────────────────────

export interface InaccuracyTable {
  stand: number
  crouch: number
  move: number
  jump: number
  land: number
  /** Scoped variants; omitted for weapons without a scope. */
  standScoped?: number
  crouchScoped?: number
  moveScoped?: number
  /** Added per shot, decays with recoveryTime. */
  fire: number
}

export interface WeaponDef {
  id: WeaponId
  name: string
  slot: WeaponSlot
  price: number
  killAward: number
  damage: number
  /** CS:GO weapon-script "ArmorRatio" (e.g. 1.95 for AWP). Displayed armor penetration % = armorRatio × 50.
   *  Damage through armor = damage × armorRatio × ARMOR_RATIO_SCALE (0.5). */
  armorRatio: number
  /** Damage multiplier per 500 units of distance. */
  rangeModifier: number
  /** Penetration power for wallbangs. */
  penetration: number
  /** Seconds between shots. */
  cycleTime: number
  reloadTime: number
  magSize: number
  reserveAmmo: number
  maxSpeed: number
  maxSpeedScoped?: number
  /** 0 = no scope, 1 = one zoom level (sniper), 2 = two zoom levels (AWP, SSG 08 have 2; SCAR-20 has 2). */
  zoomLevels: 0 | 1 | 2
  /** Field of view per zoom level, degrees. */
  zoomFov?: number[]
  inaccuracy: InaccuracyTable
  /** Seconds for fire inaccuracy to decay, standing / crouching. */
  recoveryTime: { stand: number; crouch: number }
  /** Base spread (CS:GO weapon script "spread"). */
  spread: number
  /** R8: hammer delay before the primary shot leaves. */
  fireDelay?: number
  /** Knife and R8 secondary behave differently; everything else fires one bullet. */
  bulletsPerShot: number
}

export interface AmmoState { mag: number; reserve: number }

export interface Inventory {
  primary: WeaponId | null
  secondary: WeaponId | null
  ammo: Partial<Record<WeaponId, AmmoState>>
}

// ───────────────────────────── player state (server authoritative) ─────────────────────────────

export interface PlayerState {
  id: PlayerId
  name: string
  team: Team
  isBot: boolean

  alive: boolean
  health: number
  armor: number
  helmet: boolean
  money: number

  origin: Vec3
  velocity: Vec3
  onGround: boolean
  /** 0..1 duck fraction (animated toward the duck button). */
  duck: number
  /** Duck button currently held (after processing the last command). */
  ducking: boolean
  /** CS:GO stamina, 0..STAMINA_MAX; reduces jump height and speed after jumps/landings. */
  stamina: number
  /** Ticks since last landed on ground (for landing inaccuracy). */
  ticksSinceLanded: number

  /** Last processed command's sent angles. */
  angles: Angles
  /** Last processed command's desync, already clamped. */
  bodyYawOffset: number
  /** Animated lower-body yaw. */
  legYaw: number

  inventory: Inventory
  activeSlot: WeaponSlot
  /** Server tick at which the active weapon may fire again. */
  nextAttackTick: number
  /** Server tick at which a reload completes (0 when not reloading). */
  reloadEndTick: number
  scoped: 0 | 1 | 2
  /** Extra inaccuracy accumulated from firing; decays per weapon recovery time. */
  fireInaccuracy: number
  lastShotTick: number
  /** Shots fired since spawn; part of the spread seed. */
  shotIndex: number
  /** Movement speed multiplier from being shot ("tagging"), recovers toward 1. */
  velocityModifier: number

  // netcode
  latencyTicks: number
  /** The `tick` of the last processed command (the player's simulation time). */
  simTick: number
  /** Server tick when a command from this player was last processed. */
  lastProcessedTick: number
  /** Charged tickbase ticks available, 0..MAX_CHARGE. */
  chargedTicks: number

  // stats
  kills: number
  deaths: number
  damageDealt: number
}

// ───────────────────────────── records (lag compensation) ─────────────────────────────

/** Server-side snapshot of a player after one processed command. Contains the REAL pose.
 *  Named PlayerRecord in code because `Record` collides with the TypeScript utility type; the glossary term is still "record". */
export interface PlayerRecord {
  serverTick: number
  simTick: number
  pose: PlayerPose
  sentAngles: Angles
  velocity: Vec3
  alive: boolean
  health: number
  weapon: WeaponId
  scoped: 0 | 1 | 2
  /** An attack was processed in this command. */
  shot: boolean
  /** Processed while choked (hide shots): never published to observers. */
  hidden: boolean
}

/** What observers receive about another player. No real yaw, no bodyYawOffset. */
export interface PublicRecord {
  serverTick: number
  simTick: number
  origin: Vec3
  sentAngles: Angles
  legYaw: number
  duck: number
  velocity: Vec3
  alive: boolean
  health: number
  weapon: WeaponId
  scoped: 0 | 1 | 2
  shot: boolean
}

export interface ObservedPlayer {
  id: PlayerId
  name: string
  team: Team
  alive: boolean
  health: number
  armor: number
  weapon: WeaponId
  scoped: 0 | 1 | 2
  /** Newest public record the observer has, or null if none yet. */
  latest: PublicRecord | null
  /** Public records within the lag-compensation window, oldest first, newest last. */
  records: PublicRecord[]
}

export interface ObserverSnapshot {
  /** The observer's view tick = serverTick - latencyTicks(observer). */
  viewTick: number
  serverTick: number
  players: ObservedPlayer[]
}

// ───────────────────────────── world ─────────────────────────────

export interface Brush {
  min: Vec3
  max: Vec3
  material: MaterialId
  /** Hex colour for rendering. */
  color: number
  name?: string
}

export interface MaterialDef {
  id: MaterialId
  penetrable: boolean
  /** CS:GO surfaceprop "penetrationmodifier"-style scalar, higher = easier to shoot through. */
  penetrationModifier: number
  /** CS:GO surfaceprop "damagemodifier"-style scalar. */
  damageModifier: number
  color: number
}

export interface SpawnPoint { origin: Vec3; yaw: number; team: Team }

export interface NavNode {
  id: number
  origin: Vec3
  links: number[]
  tags: Array<'hold' | 'peek' | 'spawn' | 'lane-main' | 'lane-upper' | 'lane-lower'>
}

export interface BuyZone { team: Team; min: Vec3; max: Vec3 }

export interface ArenaDef {
  name: string
  bounds: { min: Vec3; max: Vec3 }
  brushes: Brush[]
  spawns: SpawnPoint[]
  buyZones: BuyZone[]
  nav: NavNode[]
}

export interface TraceResult {
  hit: boolean
  /** 0..1 along the ray (1 = reached maxDist without hitting). */
  fraction: number
  point: Vec3
  normal: Vec3
  /** Index into world.brushes, -1 when nothing was hit. */
  brush: number
  material: MaterialId | null
  startSolid: boolean
}

/** One solid span along a ray, used for penetration. */
export interface TraceSpan {
  brush: number
  material: MaterialId
  enter: number
  exit: number
  enterPoint: Vec3
  exitPoint: Vec3
  enterNormal: Vec3
}

// ───────────────────────────── match ─────────────────────────────

export type MatchPhase = 'warmup' | 'freeze' | 'live' | 'roundEnd' | 'matchEnd'

export interface MatchRules {
  roundTimeSeconds: number
  freezeTimeSeconds: number
  buyTimeSeconds: number
  roundsToWin: number
  /** Deathmatch-style respawn after `respawnSeconds` instead of last-team-standing rounds. */
  respawn: boolean
  respawnSeconds: number
  friendlyFire: boolean
  infiniteMoney: boolean
  startMoney: number
}

export interface PlayerSetup {
  id: PlayerId
  name: string
  team: Team
  isBot: boolean
  latencyTicks: number
  /** Weapons given on every spawn (infinite-money HvH default). */
  loadout: { primary: WeaponId | null; secondary: WeaponId | null; armor: boolean }
}

export interface MatchOptions {
  seed: number
  arena: ArenaDef
  players: PlayerSetup[]
  rules: MatchRules
}

export interface Score { T: number; CT: number }

// ───────────────────────────── events ─────────────────────────────

export type SimEvent =
  | { type: 'tick'; tick: number }
  | { type: 'shot'; tick: number; shooter: PlayerId; origin: Vec3; dir: Vec3; weapon: WeaponId; hidden: boolean; seed: number; shotIndex: number }
  | { type: 'impact'; tick: number; shooter: PlayerId; point: Vec3; normal: Vec3; material: MaterialId; penetrated: boolean }
  | {
      type: 'hit'; tick: number; shooter: PlayerId; target: PlayerId; hitgroup: Hitgroup; hitbox: HitboxId
      damage: number; healthRemaining: number; armorDamage: number; penetrated: boolean
      /** The record serverTick used for lag compensation, or null when the current pose was used. */
      lagCompTick: number | null
      distance: number
    }
  | { type: 'kill'; tick: number; killer: PlayerId; victim: PlayerId; weapon: WeaponId; headshot: boolean; wallbang: boolean; noscope: boolean }
  | { type: 'spawn'; tick: number; player: PlayerId }
  | { type: 'death'; tick: number; player: PlayerId }
  | { type: 'weapon_switch'; tick: number; player: PlayerId; weapon: WeaponId }
  | { type: 'reload'; tick: number; player: PlayerId; weapon: WeaponId }
  | { type: 'buy'; tick: number; player: PlayerId; weapon: WeaponId }
  | { type: 'footstep'; tick: number; player: PlayerId; origin: Vec3 }
  | { type: 'jump'; tick: number; player: PlayerId }
  | { type: 'land'; tick: number; player: PlayerId; speed: number }
  | { type: 'scope'; tick: number; player: PlayerId; level: 0 | 1 | 2 }
  | { type: 'round_start'; tick: number; round: number }
  | { type: 'round_live'; tick: number; round: number }
  | { type: 'round_end'; tick: number; round: number; winner: Team | null; reason: 'elimination' | 'time' | 'warmup' }
  | { type: 'match_end'; tick: number; winner: Team; score: Score }
  | { type: 'chat'; tick: number; player: PlayerId; text: string; teamOnly: boolean }

export type SimEventType = SimEvent['type']
