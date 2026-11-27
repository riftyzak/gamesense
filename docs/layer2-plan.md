# Layer 2 plan: reconcile netcode with research, then anti-aim

Written after `docs/research/` landed (see README.md §2, §3). Layer 1 was built against the first wording of
`docs/ARCHITECTURE.md`; these are the corrections layer 2 applies before adding anti-aim.

## Netcode corrections (from netcode.md, SDK-backed)

1. **Record cadence**: one `PlayerRecord` per server tick per player, taken AFTER the whole arrived batch is
   processed, and only if the player's simTick advanced. Intermediate states inside a flushed batch are never
   recorded by the server or published to anyone. (Was: one record per processed command.)
2. **Hide shots falls out of (1)**: an attack command that is not the last command of its batch leaves no record
   at the shooting pose, so there is no reveal. Keep `hidden` on the shot event (no tracer / no muzzle for others)
   and drop the "hidden record" concept from netcode (keep the glossary term as a description of the effect).
3. **Shooting reveal**: only when the attack command is the last command of the batch (the record taken after
   it carries the aim yaw as both sent and real yaw for that tick).
4. **Teleport break**: when restoring a target to a record, if the distance between that record's origin and the
   next-newer record (or the current origin) exceeds `LAG_COMP_TELEPORT_DIST` (64 units), lag compensation is not
   applied (current pose used). Add the constant.
5. **Window**: keep `LAG_COMP_WINDOW_TICKS = 12` (0.2 s trust band → 12 ticks valid, 13 not).
6. **Credits**: `MAX_CHOKE = 16` stays (research: 16 credits, up to 17 commands processed; commands beyond credit
   are dropped, not deferred).
7. **Double tap**: research says true tickbase shifting cannot fit two sniper shots under a 16 cap; the game keeps
   the approved rule (spend ≥ 14 → one extra same-tick shot for any weapon) because that is the experienced HvH
   behaviour; document the deviation in ARCHITECTURE.md.
8. **Desync mechanism note**: the server animates once per tick from the FIRST processed command's yaw while the
   networked eye angles come from the LAST command. `bodyYawOffset` is the game's abstraction of that gap, clamped
   to ±58. Document; no code change.

## Constants to update (constants.ts / weapons.ts)

- `DUCK_TICKS` ≈ 8 (m_flDuckSpeed 8), `sv_timebetweenducks` 0.4 s → `DUCK_COOLDOWN_TICKS = 26`.
- Eye heights 64.09 / 46.08 (keep 64 / 46).
- Weapons from research §2.4: AWP mag 5/30, cycle 1.455, scoped speed 100, unzoom after shot; SSG 08 speed 230
  both modes; SCAR-20 scoped 120; Deagle damage 53, head ×3.9, cycle 0.225; R8 damage 86, cycle 0.5 (alt 0.4),
  speed 180 (220 alt); penetration 2.5 / 2 (file units); zoom FOV AWP 40→10, others 40→15; reload AWP 3.67,
  SSG 3.7, SCAR 3.07, Deagle 2.17, R8 2.3.
- Inaccuracy and spread are file ×1000 values (`INACCURACY_SCALE = 0.001` confirmed by the doc's convention).
- Armor overflow: `final = damage − 2 × armor_remaining`, armor → 0; damage truncated to integer.

## Menu corrections (menu.md) for a later polish pass

- Interior #0c0c0c, frame 1px #0c0c0c / 1px #3c3c3c / 3px #282828 / 1px #3c3c3c, 2px gradient strip under the
  top edge, accent rgb(154,197,39), Tahoma-style 7pt bold titles, 8×8 checkboxes, value text at the slider fill
  end, menu ~630×510, two columns at x 99 / 356 width 238.
- Hotkey mode names: "Always on", "On hotkey", "Toggle", "Off hotkey". Default menu key: Delete (keep Insert
  too).
- Hit-log wording: `Hit <name> in the <group> for <dmg> damage (<hp> health remaining)`;
  `Missed <name> (<group>) due to <reason>` with reasons spread / prediction error / death / ? (resolver).

## HvH server convention (scene.md)

- HvH servers are usually deathmatch-style (respawn, buy anywhere, free armor, infinite reserve ammo, friendly
  fire off). Keep the approved 3v3 rounds as the default match type and offer "Deathmatch" in the lobby.
