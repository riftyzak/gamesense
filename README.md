# 64tick

A standalone browser game that recreates CS:GO hack-vs-hack. Every player, you and the bots alike, runs the same
built-in cheat, and a match is decided by how the cheats are configured against each other. A Source-style 64-tick
server runs in-process with per-player latency, packet choke, lag-compensation records, the 200 ms trust band, the
64-unit teleport break and a tickbase budget, so anti-aim, fake lag, backtrack, double tap and hide shots are
mechanically real rather than cosmetic. It is not a cheat for the real game and does not touch it.

## Play

- Build once: `pnpm install && pnpm build`, then open `dist/index.html` from any static server (`pnpm preview`).
- Dev server with hot reload: `pnpm dev`.
- Controls: click to lock the mouse, WASD, Space, Ctrl duck, Shift walk, LMB shoot, RMB scope, 1 2 3 weapons,
  **Insert** menu (right-click a checkbox to bind a key), **B** buy menu, **Tab** scoreboard, **T** third person
  (shows what enemies see plus the red real-pose ghost), **F3** netcode debug strip. The hvh preset binds
  double tap E, hide shots Q, inverter R, body aim B (hold), safe point X (hold), minimum damage override V,
  manual anti-aim arrows.
- URL options: `?lobby=0` skips the lobby, `?spectate=1` overhead camera, `?seed=N`, `?mode=rounds`, `?sens=2`.

## What is in it

| Layer | Contents |
|---|---|
| 1 | Deterministic 64-tick sim, arena, Source movement (bhop, air strafe, stamina), 13-capsule player model, AWP / SSG 08 / SCAR-20 / Deagle / R8 from Valve's item file, damage with armor, falloff and penetration, renderer, gamesense-style menu |
| 2 | Netcode: latency, choke, one record per tick, lag compensation window and teleport break, hidden shots and the shooting reveal, movement fix; every anti-aim feature; fake lag; bot roster with distinct anti-aims |
| 3 | Aimbot: hitchance by seed sampling, multipoint and safe points, autowall, backtrack, brute-force resolver, double tap and hide shots sequences, hit log with miss attribution (spread / resolver / prediction error / death) |
| 4 | Lobby (mode, team size, difficulty, roster re-roll), rounds with freeze and buy time, buy menu, scoreboard, auto buy, synthesized audio |
| 5 | Indicators, keybind list, spectator list, kill-say chat, animated clantag, performance staggering |

## Design notes

- `CONTEXT.md` is the glossary; `docs/ARCHITECTURE.md` the contract; `docs/research/` the sourced facts the
  numbers come from, with confidence tags and open questions.
- Known deviations from the real engine, on purpose: double tap grants the extra shot for every weapon but the AWP
  (true tickbase shifting cannot cover a bolt-action cycle; the HvH experience being recreated had scout double
  tap); desync is modelled as a per-command `bodyYawOffset` clamped to 58° rather than the animation-layer quirk
  behind it; material penetration modifiers are tuned, not Valve's.

## Develop

`pnpm typecheck`, `pnpm lint`, `pnpm test` (Vitest, sim and cheat logic), `pnpm build`, `pnpm smoke` (Playwright
boot test that also takes screenshots: `node scripts/smoke.mjs click wait:1000 key:KeyT shot:tp.png`).
