# HvH

A standalone browser game that recreates CS:GO hack-vs-hack: every player, human or bot, runs a built-in cheat, and the match is decided by how the cheats are configured against each other. The game simulates Source-style tick networking in-process so the cheat mechanics are real rather than cosmetic.

## Language

### Angles

**Real angle**:
The view angle the simulation uses to pose a player's hitboxes on a given tick. The angle shots are resolved against.
_Avoid_: true angle, server angle

**Sent angle**:
The view angle a player claims in the command they submit for a tick. May differ from the real angle.
_Avoid_: fake angle, network angle

**Visual angle**:
The angle other players see a player's model animated at. Derived from the sent angle, never from the real angle.
_Avoid_: animated angle, client angle

**Desync**:
The yaw gap between a player's sent angle and their real angle on a tick.
_Avoid_: body yaw, fake yaw (when meaning the gap itself)

### Cheat mechanics

**Anti-aim**:
A player's rule for choosing sent and real angles each tick in order to make opponents miss.
_Avoid_: AA (fine in UI copy, not in code or docs)

**Resolver**:
The part of an aimbot that estimates an opponent's real angle from their visual angle and the history of shots at them.

**Hitchance**:
The minimum estimated probability of a shot landing that an aimbot requires before it fires.
_Avoid_: hit chance, accuracy threshold

**Backtrack**:
Firing at a position an opponent occupied on an earlier tick that the lag-compensation window still honours.

**Fake lag**:
Deliberately withholding a player's commands for several ticks so their position shown to others is stale.
_Avoid_: choke (use only for the packet count itself)

**Double tap**:
Firing two shots in the same tick by spending withheld ticks at once.
_Avoid_: DT (fine in UI copy, not in code or docs)
