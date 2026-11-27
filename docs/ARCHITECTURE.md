# 64tick — Architecture

A standalone browser game that recreates CS:GO hack-vs-hack. Every player, human or bot, runs the same built-in
cheat; a match is decided by how the cheats are configured against each other. The simulation runs a Source-style
64-tick server loop in-process, with per-player latency, packet choke, lag-compensation records and a tickbase
budget, so cheat mechanics are mechanically real rather than cosmetic.

Vocabulary is fixed in `/CONTEXT.md`. Use those terms in code and docs. Numeric facts (weapon data, engine
constants) live in `docs/research/*.md`; `src/sim/constants.ts` and `src/sim/weapons.ts` must cite the doc they
take a value from. When research and memory disagree, research wins; when research is silent, mark the value
`// unverified`.

## Principles

1. **The sim is pure.** `src/sim` and `src/cheat` import nothing from the DOM or Three.js. They are plain
   TypeScript over plain data and run unchanged in Vitest.
2. **Deterministic.** All randomness flows through one seeded `Rng` owned by the `Match` (derived sub-streams per
   player and per shot). Same seed + same command stream → identical match. Replays are command logs.
3. **One cheat.** `src/cheat` is the only place aimbot / anti-aim / resolver logic lives. The local player and
   every bot call the same `Cheat.produce(intent, ctx)`; they differ only in the `Config` they are given and in
   how `intent` is produced (input vs AI).
4. **Observers see only public data.** Nothing outside the server step may read another player's real angle.
   Observers get `PublicRecord`s (sent angles, origin, pose fraction) delayed by their latency. The real yaw is the
   resolver's problem, exactly as in the real game.
5. **Render is a view.** `src/render` and `src/ui` read sim state and events; they never mutate it except via the
   local player's `Command`.

## Directory map and ownership

```
src/
  main.ts            bootstrap: creates Game, exposes window.__hvh for tooling
  game.ts            orchestration: fixed-step loop, prediction, wiring sim ↔ render ↔ ui ↔ audio
  core/
    rng.ts           seeded PRNG (sfc32 or mulberry32), fork(streamName), hash helpers
    math.ts          Vec3/Angles ops, degrees helpers, normalizeYaw, anglesToForward, ray/capsule/AABB helpers
    events.ts        typed EventBus<T> with on/off/emit and a drain() for per-tick consumers
  sim/               PURE
    types.ts         every shared interface (contract; change only via the integration agent)
    constants.ts     engine constants (tick, movement, lag comp, desync, damage)
    weapons.ts       WeaponDef table + inaccuracy / spread model (seeded)
    world.ts         World: brushes, materials, traceRay / traceThrough (entry+exit per brush), AABB sweeps
    arena.ts         the arena data: brushes, spawns, buy zones, nav nodes (see "Arena")
    movement.ts      Source movement: friction, accelerate, airaccelerate, jump, duck, stamina, step/slide vs brushes
    pose.ts          PlayerPose → Hitbox[] (capsules); model proportions; head offset; pitch bend
    damage.ts        hitgroup multipliers, armor, distance falloff, penetration (autowall)
    shooting.ts      fire pipeline: seed → spread → lag-comp hitboxes → world trace → penetration → damage → events
    netcode.ts       per-player inbox (latency), choke buffer, tickbase charge/spend, records, lag-comp validity,
                     observer snapshots
    player.ts        PlayerState factory, inventory, buy
    match.ts         Match: owns everything above; submit(cmd) / step(); round state machine; score
    replay.ts        record + replay command logs; state hash
  cheat/             PURE, runs for local and bots
    config.ts        Config type, DEFAULT_CONFIG, presets (hvh / legit / nn), Hotkey model
    hotkeys.ts       hotkey state machine (always / hold / toggle / release) from key events or bot intent
    view.ts          helpers over ObserverSnapshot: visible enemies, best records, reconstruct hitboxes w/ guess
    antiaim.ts       sent angles + bodyYawOffset per tick (pitch, yaw base, offset, jitter, body yaw, inverter,
                     freestanding, manual keys)
    fakelag.ts       choke decision per tick (limit, variance, triggers), tickbase charging
    resolver.ts      per-target candidate real-yaw offsets, shot history, update from hit/miss outcomes
    hitchance.ts     seed sampling → P(hit) for a candidate aim point
    aimbot.ts        target selection, backtrack record choice, multipoint / safe point, autowall min damage,
                     hitchance gate, double tap / hide shots, autoscope, quick stop → AimDecision
    cheat.ts         Cheat.produce(intent, ctx): applies movement helpers (bhop, autostrafe, slow walk),
                     anti-aim, aimbot, fake lag → Command; emits CheatEvents (hit log lines, resolver notes)
  bots/
    roster.ts        named bots: archetype → Config + Personality
    navigation.ts    nav graph search over arena nodes
    bot.ts           BotController: hold / peek / push behaviours → Intent; difficulty scaling
  input/
    keyboard.ts, mouse.ts, pointerlock.ts
    local.ts         LocalController: raw input → Intent (+ menu-open guard)
  render/            Three.js
    renderer.ts      scene, camera (z-up), resize, frame interpolation, first/third person
    arenaMesh.ts     brushes → meshes (flat colours, grid floor)
    playerMesh.ts    blocky humanoid, one mesh per hitbox capsule; chams / glow / backtrack / fake-ghost variants
    viewmodel.ts     first-person weapon block, scope overlay, zoom FOV
    effects.ts       tracers, impacts, muzzle flashes (pooled)
    overlay.ts       2D canvas HUD layer: ESP boxes, names, health, skeleton, hitmarkers, damage numbers, crosshair
  ui/                DOM, gamesense-style homage (structure and colour language only; no assets, no name)
    theme.css        tokens: panel greys, single green accent, fonts, sizes
    menu/            framework: Menu, Tab, Groupbox, controls (Checkbox, Slider, Combo, MultiSelect, Hotkey,
                     ColorPicker, Button, TextBox, ListBox), bind(configPath), keybind popup on right-click
    tabs/            rage.ts antiaim.ts visuals.ts misc.ts config.ts players.ts — declarative tab definitions
    hud/             watermark, indicators, keybindList, spectatorList, hitLog, killFeed, scoreboard, buyMenu,
                     chat, roundHud (timer / health / ammo / money)
    lobby.ts         team size, difficulty, roster preview, re-roll, start
  audio/
    synth.ts         WebAudio synthesized: shots per weapon, hitsounds, headshot, kill, footsteps, menu clicks
tests/               cross-module tests (replay determinism, full-match smoke)
scripts/smoke.mjs    Playwright: build → open → wait for ticks/frames → screenshot → fail on console errors
```

File ownership during a parallel build: each agent owns the files it is assigned and may add new files inside its
own directory. `types.ts`, `constants.ts`, `config.ts` are shared contracts; an agent that needs a change to them
writes the proposed change in its report instead of editing, and the integration agent applies it.

## Conventions

- **Units**: Source units (1 unit = 1/16 ft). Player bbox 32×32×72 standing, 32×32×54 ducked; eye 64 / 46.
- **Coordinates**: +z up. Yaw 0 looks down +x, yaw +90 looks down +y (counter-clockwise from above). Three.js is
  configured z-up (`Object3D.DEFAULT_UP.set(0,0,1)`); no axis swapping in the sim.
- **Angles**: degrees. `pitch` positive = looking down, clamped to [-89, 89]. `yaw` normalized to (-180, 180].
  `anglesToForward({pitch,yaw}) = (cos p cos y, cos p sin y, -sin p)` with p,y in radians.
- **Ticks**: 64 per second. Durations in the sim are integer ticks; seconds appear only at the config / UI edge
  and in `constants.ts` where the source value is in seconds (convert once, export ticks too).
- **Ids**: `PlayerId` is a small integer; the local is always id 0.
- **Record** in the glossary is `PlayerRecord` in code (TypeScript's `Record<K, V>` owns the bare name); the public,
  observer-facing projection is `PublicRecord`.
- **Naming**: follow `/CONTEXT.md` (local, bot, player, config, command, record, hitbox, hitgroup, sent/real/
  visual angle, desync, hitchance, backtrack, fake lag, double tap, hide shots, multipoint, safe point, autowall,
  freestanding, resolver).
- **Tests**: Vitest, colocated `*.test.ts`. Every sim module ships with tests. Tests never touch Three or DOM.
- **No `any`**, `strict` on, `noUncheckedIndexedAccess` on.

## The tick

```
for each player p (local first, then bots):
    ctx   = { self: serverState(p), view: match.observe(p), world, rng: p.rng, tick }
    intent = controller(p).intent(ctx)              // input or AI
    cmd    = cheat(p).produce(intent, ctx)          // anti-aim, aimbot, fake lag, movement helpers
    match.submit(p, cmd)                            // → netcode: choke buffer or inbox with arrival = tick + latency
match.step():
    tick += 1
    for each player p:
        batch = netcode.arrived(p, tick)            // 0..MAX_CHOKE commands whose arrival tick ≤ tick
        for cmd in batch (in order):
            clamp cmd.bodyYawOffset to ±MAX_DESYNC; apply weapon switch; movement.step(p, cmd)
            weapon timers advance by 1 tick (+ cmd.spendTicks charged ticks, see Tickbase)
            if cmd.buttons.attack and weapon ready: shooting.fire(p, cmd, tick)
            netcode.pushRecord(p, { serverTick: tick, simTick: cmd.tick, pose: realPose(p), ... })
        if batch empty: nothing changes for p (their simTick stays; observers see them frozen)
    round logic; emit 'tick'
```

The local's camera uses a **predicted** copy of their state: `Game` runs `movement.step` on it immediately with the
same command, before the server processes it `latency` ticks later. Prediction is exact because the sim has no
player-vs-player collision and movement is deterministic. The camera looks along the local's *intended* view
angles (from `Intent`), never along the anti-aim angles.

## Netcode rules (the contract for layer 2 and 3)

- **Latency.** Each player has `latencyTicks = round(ping / 2 / TICK_MS)`. A command created at player tick `t`
  arrives at the server at `t + latencyTicks`. An observer at server tick `T` sees public records with
  `serverTick ≤ T - latencyTicks(observer)`.
- **Choke (fake lag).** A command flagged `choked` is held in the player's choke buffer. The next un-choked command
  flushes the buffer: all held commands plus itself are sent together and arrive together. The server processes at
  most `MAX_CHOKE` (16) commands from one player per server tick; extras are dropped. Observers receive one public
  record per *server tick* per player, reflecting the last command processed in that tick; the intermediate states
  of a flushed batch are never seen by anyone.
- **Records and lag compensation.** The server stores one `PlayerRecord` per processed command (real pose, simTick,
  serverTick). A shot carries `viewTick`; the server rewinds the target to the latest record with
  `serverTick ≤ viewTick` and uses it **only if** `tick - record.serverTick ≤ LAG_COMP_WINDOW_TICKS` (12 at 64 tick,
  = 200 ms). Otherwise the target's *current* server pose is used (this is how fake lag above the window breaks lag
  compensation, and how cheats get "prediction error" misses). Backtrack is simply choosing an older `viewTick`.
- **Tickbase budget.** A player gains 1 charged tick per tick they withhold (choke) up to `MAX_CHARGE` (16). A
  command may `spendTicks = k`. Spending advances that player's weapon timers by `k` ticks instantly. Spending
  `k ≥ DOUBLE_TAP_COST` (14) additionally grants one extra shot in the same server tick, ignoring cycle time (this
  is the modelled effect of CS:GO tickbase shifting). After any spend the charge is 0 and must be rebuilt by
  choking; while recharging the player is, by construction, fake-lagging.
- **Hide shots.** An attack command that is itself choked (the flush happens on a later tick) is processed in the
  flush, and its record is marked `hidden`: no public record is emitted for that command, no tracer or muzzle
  event is visible to others, and the sent-angle reveal below does not happen.
- **Shooting reveals.** On a non-hidden attack command the server forces `bodyYawOffset = 0` for that command:
  the real yaw equals the aim yaw for that tick and the public record shows it. Backtracking to that record is the
  classic way to punish a shooter.
- **Visual pose.** Observers build a pose from a public record as `{origin, yaw: sentYaw + guess, pitch, legYaw,
  duck}`. The `guess` is the resolver's; the server uses the record's real yaw. `legYaw` follows the movement
  direction while moving and eases toward the sent yaw when still (public, animated, not exploitable).

## Damage pipeline

```
seed      = hash(matchSeed, serverTick, shooterId, shotIndex)    (never knowable by clients in advance)
dir       = spread(weapon, shooterState, seed)                   (radial inaccuracy + spread circles, CS:GO style)
candidates: each enemy's lag-comp hitboxes (see above); traceRay vs capsules → nearest player hit
world     : traceThrough(origin, dir) gives ordered brush entries/exits
penetrate : for each surface before the player hit, reduce damage by material + thickness + weapon penetration;
            stop after MAX_PENETRATION_SURFACES or when damage ≤ 0
damage    = base × falloff(dist) × hitgroupMultiplier, then armor if the hitgroup is armored
events    : 'shot' (with final dir), 'impact' per surface, 'hit' with hitgroup, damage, remaining, lagCompTick
```

Hitchance is estimated client-side by the cheat with `HITCHANCE_SAMPLES` (256) seeds against the *reconstructed*
hitboxes; the server's seed is independent, so hitchance is probabilistic, as in the real game.

## Arena

One symmetric 2048×1152 arena, +x from T spawn (west) to CT spawn (east). Main lane down the middle with staggered
cover boxes keeping a cross-map sightline open; upper lane (north, raised 64u, ramps, waist-high ledge); lower lane
(south, ground, alternating wood 8u and metal 16u wall segments for autowall); enclosed spawn rooms with a buy zone
and two exits each. Materials: concrete (not penetrable), metal (penetrable by snipers), wood (penetrable by all).
Nav nodes tagged `hold` / `peek` at corners and lane mouths. `arena.ts` is data; `world.ts` is behaviour.

## Rendering and UI

- Fixed-step accumulator at 64 Hz; render at display rate interpolating between the last two public records of
  each remote player and between the last two predicted states of the local.
- Players are blocky humanoids: one `CapsuleGeometry` per hitbox from `pose.ts`, flat-shaded team colours. Chams
  are material variants on the same meshes; glow is a scaled additive duplicate; backtrack chams draw the oldest
  valid record; fake chams draw the local's *real* pose as a ghost.
- The 2D overlay canvas sits above the WebGL canvas and below the DOM menu. ESP projects hitbox bounds.
- The menu is DOM, bound to `Config` through `bind(path)`; every control is a small class with `mount()`,
  `update()` and emits `change`. Right-click on a checkbox opens the hotkey popup (Always / On hotkey / Toggle /
  Off hotkey). The menu is draggable, toggled with Insert, and pauses pointer lock.
- `window.__hvh` exposes `{ ticks(), frames(), state(), config, match }` for the smoke script and debugging.

## Layers

1. Foundation: core, sim (world, arena, movement, pose, hitboxes, weapons, damage, shooting, player, match with
   respawn), render, input, dumb bots, menu shell with Rage + Anti-aim tabs bound to Config, smoke script.
2. Netcode + anti-aim: netcode rules above, every anti-aim feature, third person, fake chams, replay tests.
3. Aimbot: hitchance, multipoint / safe point, autowall, resolver, double tap, hide shots, min damage, quick stop,
   autoscope, hit log with miss reasons; bots on full configs.
4. Game: rounds, buy menu, scoreboard, kill feed, roster, lobby, difficulty, Visuals / Misc / Config tabs, audio.
5. Polish: menu motion, indicators, keybind list, spectator list, chat, performance, full tests.
