# AAO5 knowledge base 02: gameplay rules, weapons, movement, script structure

Written 13 Nov 2026 on the MAC for the PC2 session that writes the UE5 gameplay code. Plan: `docs/AAO5-PLAN.md`. Everything here describes the ORIGINAL America's Army 2.8.5 (Unreal Engine 2, build 3339, 2009-04-22).

## 0. How to read this chapter

Source tags used on every number:

| Tag | Meaning |
|---|---|
| **[D]** | VERIFIED from data: a class default exported from the original packages, or the level T3D. File named next to it |
| **[M]** | VERIFIED from the live engine's memory (class default object dumped with the MAC's tools, `ucc/dump-*.txt`) |
| **[B]** | read from disassembled UnrealScript bytecode (`ucc/dis-*.txt`, `uscript/d-*.txt`) |
| **[W]** | behaviour of OUR server wrapper (`work/input-probe/*.mjs`), not of the original game |
| **[DOC]** | claimed in our docs or in player documentation, not re-checked against data |
| **[G]** | my inference / guess. Do not ship a number tagged [G] without a measurement |

Paths: `EXP` = `/Users/pracaai/Documents/AAC-dev-scratch/ucc/prefix/drive_c/exp` (MAC only; PC2 re-creates the same files with `aao285-ucc.exe Editor.BatchExportCommandlet`). `EXP/uc/*.uc` = package `AGP_Inventory`, `EXP/agp/*.uc` = package `AGP`, `EXP/t3d/myLevel.t3d` = Urban Assault. The exports contain ONLY `defaultproperties` (script text is stripped from the shipped packages), and a class file lists only the values that DIFFER from its parent. A value missing from a file is inherited; struct values are also partial (e.g. `_RecoilDirInfo=(PitchMean=0.9,...)` overrides two fields and keeps the parent's others).

Units: the game is built at **16 UU per foot = 52.4934 UU per metre** (the plan rounds to 52.5). Evidence [D]: the M67's `_fDamageRadius=1312.335938` and `_fKillRadius=262.467194` are exactly 25 m and 5 m at 52.4934 UU/m, and M16A2 `TraceDist=31500` is 600 m at 52.5. UE5 factor: 1 UU = 1.905 cm. Rotations: 65536 units per turn.

NOT exported yet (PC2 must export them, they hold much of what Alpha 1 needs): `AGP_Characters.u` (`AGP_Character`, all `Class*` soldier classes and `Class*PS` player starts), `AGP_Gameplay.u` (`AGP_GameTeam`, `AGP_GameTeamObjective`, `AGP_ActivatedObjective`, `FragDamage`, `GrenadeExplosionDamage`...), `AGP_Effects.u`, `Engine.u` (`Pawn`, `Weapon`, `Ammunition`, `DamageType` defaults).

## 1. The game loop

### 1.1 Game classes [M `ucc/classes-agp-gameplay.txt`, `ucc/dump-team-objective.txt`]

`GameInfo` -> `AGP.AGP_GameInfo` -> `AGP_Gameplay.AGP_GameMultiPlayer` (login, honor range, vote kick) -> `AGP_GameDeathMatch` (match / round state machine, timer) -> `AGP_GameTeam` (two teams, class slots, spawn, ROE, balance, EndGame) -> **`AGP_GameTeamObjective`** (objectives, CheckTeamWon; the class every PvP server runs) -> `AGP_GameTournament` / `AGP_GameCoOp`. Objectives: `BaseObjective` -> `AGP_Objective` -> `AGP_TriggeredObjective` -> **`AGP_ActivatedObjective`** (-> `AGP_ESSObjective` -> `AGP_CoopESSObjective`, `AGP_CarryObjective`); `AGP_DestroyableObjective`. Team: `TeamInfo` -> `AGP_TeamInfo`. Score: `PlayerReplicationInfo` (the AA engine fork keeps the AA fields in the Engine class), `GameReplicationInfo`.

Function names per class (bodies mostly unread) are in `ucc/dump-team-objective.txt`; the important ones: `AGP_GameTeamObjective`: `CheckIfGameOver`, `CheckTeamWon`, `GetAliveTeam`, `ResetAllObjectives`, `ScoreKill`, `ScoreAGPObjective`, `SetFirstObjective`, `GetNextObjective`, `SetupRandomObjectives`. `AGP_GameTeam`: `PickTeam`, `RequestChangeTeam`, `AutoBalanceTeams`, `MaybeAutoBalanceTeams`, `AssignClassAndRole`, `AssignStartPoints`, `FindPSSets`, `ValidSet`, `CheckClassWithPlayerStart`, `FindPlayerStart`, `CanRespawn`, `RecordFriendlyFire`, `CheckFriendlyFireLimit`, `NotifyKilled`, `EndGame`, `CanSpectate`. `AGP_GameDeathMatch` states: `PendingMatch`, `DelayedMatchInProgress`, `MatchInProgress`, `MatchOver`, `ForceReportLogout`.

### 1.2 Class defaults of the game mode [M `ucc/dump-team-objective.txt`; config values as loaded with the stock ini]

| Field | Value | Meaning |
|---|---|---|
| `AGP_GameTeam.MaxTeamSize` | 13 | players per team |
| `GameInfo.MaxPlayers` / `MaxSpectators` / `MaxAdmins` | 16 / 2 / 2 | stock ini; our servers pass `?MaxPlayers=` (default 24 in the wrapper's publish) |
| `GameInfo.TimeLimit` | 10 (minutes) | round length; OUR servers set 3 [W] (section 6) |
| `AGP_GameDeathMatch.RoundsPerMatch` | 8 | |
| `MatchesBeforeCycle` | 1 | matches before the map cycles |
| `InitialWarmupTime` | 30 s | before the first match |
| `NetWait` / `MinNetPlayers` | 4 s / 1 | |
| `CountDown` | 3 | pre-round countdown |
| `RestartWait` | 5 s | between rounds |
| `AGP_GameInfo.iDelayedRoundStartTimeSeconds` | 10 s | "Mission Preparation Period": players are spawned but locked |
| `AGP_GameTeam.FFScoreLimit` | 400 | ROE limit (1.7) |
| `AGP_GameMultiPlayer.MinHonor` / `MaxHonor` | 10 / 100 | honor gate of a server |
| `VoteKick_Cooldown` | 3 | |
| `IdlePlayerKickRounds` | 10 | |
| `GameInfo.MaxIdleTime` | 120 s | |
| Bools (values not in the dump) | `bPlayersBalanceTeams`, `bAutoBalanceBetweenRounds`, `bNeverAutoBalance`, `bSpectatePlayersOnly`, `bSpectateFirstPersonOnly`, `bSpectateFriendsOnly`, `bSpectateBodies`, `bEnableROEKickTimer`, `bEnableROEKick`, `bEnableROEKickDeath`, `bPlayersMustBeReady`, `bCycleMaps`, `bRunOverTime`, `bOpenAllWeaponClassSlots` | |

### 1.3 Round state machine [B `uscript/d-dm.txt`, `ucc/dis-gri-timer.txt`]

1. `PendingMatch` (Timer, 1 Hz): waits `InitialWarmupTime` on the first match, then for players (`NumPlayers == MaxPlayers` or `ElapsedTime > NetWait && NumPlayers >= MinNetPlayers`), then `CountDown` 3..0.
2. `DelayedMatchInProgress.BeginState`: `StartMatch()` (spawns everyone), every `HumanController` with a pawn goes to state `DelayedStart`, message "Mission Preparation Period.  Check your gear while you wait for the 'Move Out' order in N seconds.", `GRI.RemainingTime = GRI.iDelayedStartTimeRemaining = iDelayedRoundStartTimeSeconds` (10). Timer counts down, then `GotoState('MatchInProgress')`. Skipped when the value is 0, the level forbids it (`Level.bDelayedSpawnNotAllowed`) or in co-op.
3. `MatchInProgress.BeginState`: `GRI.RemainingRounds--` (when `RoundsPerMatch > 0`). Timer, 1 Hz: if `!bRunOverTime && TimeLimit > 0`: `RemainingTime--`, replicated to `GRI.RemainingTime` (and `RemainingMinute` every full minute); at 0 -> `EndGame(None, "TimeLimit")`. An admin can suspend the round (`GRI.bRoundIsSuspended`, `SecsTillRoundResume`; damage is 0 while suspended [B `dis-td.txt` 0x00f9]). A pending end (`bPendingEnd`, `pendingEndTime`, `pendingReason`, `pendingWinner`) delays `EndGame` a few seconds after the deciding event.
4. `AGP_GameTeam.EndGame(Winner, Reason)` [B `ucc/dis-team-endgame.txt`], reasons and radio messages (`CommoEventRadio.Msg*`):

| Reason | Winner | Winner hears | Loser hears |
|---|---|---|---|
| `"TeamDead"` | the team that is not dead (both dead: nobody) | MsgEnemyDead | MsgSquadDead |
| `"Objective"` | `Winner.Team` | MsgMissionCompleted | MsgMissionFailed |
| `"ObjectiveImpossible"` | `Winner.Team` if any | MsgMissionCompleted | MsgMissionImpossible |
| `"TimeLimit"` | none: BOTH teams lose | | MsgMissionFailed |
| `"NoScore"`, `"NoWinner"`, `"EndWarmup"` | none | | MsgMissionImpossible / Failed |

   Then `Teams[winner].ScoreRound(true)`, `Teams[loser].ScoreRound(false)`; with no winner team 0 gets `ScoreRound(false)` (except "NoScore").
5. `AGP_TeamInfo.ScoreRound(bWon)` [B `ucc/dis-team-score-round.txt`]: `teamScore++` when won; if `GiveCredit_Wins()` every member's PRI gets `ScoreRound(bWon)`, else `NotifyNoScore(Reason)` with `NoEnemy`, `SmallGame`, `CheatServer` or `ShortGame`; stats `StatEvent_RoundWon / RoundLost` per player. So the original withholds win credit in empty / tiny / short rounds (thresholds inside `CheckIf_*`, not read).
6. `MatchOver`, `RestartWait` 5 s, next round; after `RoundsPerMatch` rounds the match ends and the map may cycle.

No respawn inside a round: `AGP_GameTeam.CanRespawn` returns false unless `Level.bAllowRespawn` (not set on Urban Assault) [B `ucc/dis5.txt`]. A dead player spectates (`ShouldSpectate`: dead -> `bOutOfLives`; a late joiner spectates unless `Level.bAllowLateJoin`) [B `ucc/dis8.txt`]. Spawn: `AGP_GameInfo.RestartPlayer` [B `ucc/dis7.txt`]: destroy old pawn, `FindPlayerStart` (in `AGP_GameTeam` this ONLY returns the controller's pre-assigned `StartSpot` while `bWaitingToStartMatch`; no spot = "Unable to find a starting spot for you (the server may be full). You will need to watch this round."), spawn `PawnClass` at the start, possess, apply the start's `GetInitialHealth()` if lower than 100 (`BleedMax` = the difference), `ClientLockPlayer`, `AddDefaultInventory`, fire the start's `Event`.

### 1.4 Teams, class slots and loadouts on Urban Assault [D `EXP/t3d/myLevel.t3d`]

`LevelInfo`: `Title="Urban Assault"`, `TeamName(0)="ASSAULT WEST"`, `TeamName(1)="ASSAULT EAST"`, `SkinSetFriendly=SKINS_Desert`, `SkinSetEnemy=SKINS_OpInfantry`, `MeshEnemy=MESH_OpInfantry`, `WeaponSkinSetFriendly=WSKINS_Desert`, `bTeam0HasNVGs=False`, `bTeam1HasNVGs=False`, `bAddSLBinocs=True`, `bAddFTBinocs=True`, `DefaultBinoc=BINOC_M24`, radar map `T_AAO_Maps.SAI.t_maps_sai_urban_assault` (`RadarMapSize=3000`, offset (34,50), zoom levels 40/20/10). No respawn / late-join / co-op flags are set.

A class slot IS a player start actor: 26 `Class*PS` actors, 13 per team (field **`TeamNumber`**: absent = 0, `TeamNumber=1` = team 1). Each carries `FireTeam`, `bSquadLeader` / `bFTLeader`, `fBaseScore` (slot priority: the higher-scored slots are offered first [G]), `AddedInventory(n)`, `RemoveClassInventory(n)`. Identical on both sides:

| Slot | Start class | Fire team | Leader | `fBaseScore` | Grenade changes vs. the class default |
|---|---|---|---|---|---|
| 1 | ClassRiflemanPS | none | Squad leader | not set | -3 M67 |
| 2 | ClassRiflemanPS | Alpha | FT leader | 490 | -3 M67 |
| 3 | ClassAutomaticRiflemanPS | Alpha | | 480 | +1 M83 smoke, +2 M84 stun, -2 M67 |
| 4, 5 | ClassRiflemanPS | Alpha | | 470 | -3 M67 |
| 6 | ClassRiflemanPS | Bravo | FT leader | 390 | -3 M67 |
| 7 | ClassSniper24PS | Bravo | | 380 | +2 M84 stun, +1 M67, -1 M83 smoke |
| 8 | ClassRiflemanPS | Charlie | FT leader | 290 | -3 M67 |
| 9 | ClassRiflemanPS | Charlie | | 190 | -3 M67 |
| 10 | ClassAutomaticRiflemanPS | Charlie | | 180 | +1 M83, +2 M84, -2 M67 |
| 11 | ClassRiflemanPS | Charlie | | 170 | -3 M67 |
| 12 | ClassRiflemanPS | Delta | FT leader | 170 | -3 M67 |
| 13 | ClassSniper24PS | Delta | | 380 | +2 M84, +1 M67, -1 M83 |

Per team: 9 riflemen (M16A2), 2 automatic riflemen (M249), 2 snipers (M24) = 18 + 4 + 4 starts. Team 0 starts around (1100, -2180, 100) facing Yaw 16384; team 1 around (-1060, 2390, 100) facing Yaw -16384 (CommVolumes "East insertion point" / "West insertion point"). The base loadout of `ClassRifleman` / `ClassAutomaticRifleman` / `ClassSniper24` (rifle, magazine count, default grenades) is in `AGP_Characters.u`: NOT exported, so the final grenade counts are unknown (the map removes 3 frags from every rifleman, so the class default has at least 3). `ucc/objs-ua.txt` (live object list) also names `ClassRiflemanM4A1AutoPS` objects in Urban_Assault; the T3D export has none: unexplained, check on PC2. Weapon class names used by `AdminForceClass` [B `ucc/dis-afc.txt`]: `AGP_Characters.ClassRifleman`, `ClassRiflemanM4A1Auto`, `ClassRiflemanM4A1AutoIron`, `ClassRiflemanM4A1Mod`, `ClassAutomaticRifleman`, `ClassSniper24_US`, and OPFOR `ClassRiflemanAK`, `ClassAutomaticRiflemanRPK`, `ClassGuerrillaSniper`, `ClassRiflemanAK74SU` ... Changing class: `HumanController.newTeamClass` spawns the `SoldierClass` actor, `adjustAttributes`, `EmptyInventory`, `addClassInventory`, `addTeamInventory` [B `ucc/dis-ntc.txt`]. `HumanController.DesiredTeamClassName` default `"AGP_Characters.ClassRifleman"` [D].

Team choice [B `ucc/dis-pick.txt`]: `PickTeam(Num)`: 255 = spectate; co-op always team 0; with `bPlayersBalanceTeams` the request goes to `GetSmallerTeamIndex`; a full team (`Size >= MaxTeamSize` or team `MaxSize`) also falls back to the smaller team. Friend test: `PRI.IsFriend` = same `Team` object (co-op: everyone) [B `ucc/dis-if-PlayerReplicationInfo.txt`].

### 1.5 The mission: two objectives [D `EXP/t3d/myLevel.t3d`]

| Field | `AGP_ActivatedObjective1` | `AGP_ActivatedObjective2` |
|---|---|---|
| Name on HUD | "Secure Eastern cargo" / "Defend Eastern cargo" | "Secure Western cargo" / "Defend Western cargo" |
| `HUDLetter` | 0 (default) = A [G] | 1 = B [G] |
| Location (UU) | (933.79, 1131.11, 252) | (-476.22, -941.24, 250) |
| Collision radius / height | 55 / 20 | 65 / 20 |
| `fTimeToTrigger` | 10 s (hold the use key this long [G]) | 10 s |
| `bRequiredToWin` | True | True |
| `bTakeTurns` | True | True |
| `AttackTeam` | not set: class default 255 [D `EXP/agp/AGP_Objective.uc`] = either team [G] | same |
| `Score_AssaultPlayer` / `Score_AssaultHelper` / `Score_DefenderKill` | 30 / 50 / 50 | 30 / 50 / 50 |
| `ObjectiveTag` | "secondary" | "secondary" |
| Messages | "Eastern cargo positively secured." / "Enemy secured Eastern cargo" | "Western cargo positively secured." / "Enemy secured Western cargo" |
| Progress sound | None (silent capture) | None |

`AGP_Objective` class defaults [D]: `bFirstObjective=True`, `AccomplishedBy=255`, `AttackTeam=255`, `fROE_Damage_Multiplier=1.0`, `ProgressSoundStart=20`, `ProgressSoundInterval=41`, sound `S_AA2_Objective.Generic.objectiveaccomplished`. Urban Assault is therefore SYMMETRIC ("ASSAULT WEST" vs "ASSAULT EAST"): no fixed attacker; both cargo points can be secured by either side. HOW the two `bRequiredToWin` + `bTakeTurns` objectives combine into a win (one team must secure both? alternating availability?) is decided in `AGP_GameTeamObjective.CheckTeamWon` / `AGP_ActivatedObjective` bytecode: NOT read. Disassemble on the MAC or observe in 2.8.5 before coding M3. Win conditions certain from bytecode: enemy team dead; objective(s) accomplished; time limit = both lose. The map also carries 40 `AGP_CoopESSObjective` + 3 `ES2Trigger` + 7 `ScriptedTrigger` (`Action_ES2_SetupObjs`): "Every Soldier a Sensor" report-an-object side objectives, out of Alpha 1 scope. 5 `AGP_Viewpoint` cameras ("Eastern Objective", "Western Objective", "Golf alley", "Hotel alley", "India alley").

Location names (71 `CommVolume` actors, field `LocationName`, shown on the HUD / radio): Alpha / Bravo / Charlie / Delta buildings (West, East, central, ruins, courtyard), Echo and Foxtrot vantage points, Foxtrot ruins / North building, Golf / Hotel / India alleys (West, central, East), Juliet / Kilo alleys (North, central, South), corners and intersections of those, "Eastern Objective (building)", "Western Objective (Building)", "East / West insertion point". Other volumes: 73 BlockingVolume, 8 PlayerBlockingVolume, 19 PhysicsVolume (18 with `TerminalVelocity=500`), 8 Ladder + 4 LadderVolume, 4 Movers, zone fog 0..6000 UU grey (150,150,150).

### 1.6 Scoring and honor

PRI fields [M `ucc/dump-PRI.txt`]: round scores `Score_Total`, `Score_Leadership`, `Score_Wins`, `Score_Objectives`, `Score_Deaths`, `Score_Kills`, `Score_ROE`; career `_cumTotal`, `_cumKills`, `_cumDeaths`, `_cumObjectives`, `_cumLeadership`, `_cumWins`, `_cumROE`, `_cumRounds`; `_iTrust` (= honor shown, `GetHonor()` returns it), `_Experience`, `_Group` (scoreboard icon), `FT` (fire team), `bIsMedic`, `bDead`, `bQualified*`, `sCurrentWeaponClass`. These are POINTS, not counts: one death = `Score_Deaths` -10 (measured, DEVICE-LOG 5 Nov); `PScoreKill` awards 1 / 5 / 10 points depending on mode [DOC DEVICE-LOG 5 Nov, no disassembly file kept]; objective capture 30 to the capturing player, 50 to helpers, 50 for a defender kill [D, per objective]. Real kill / death counts live in `STS2_PlayerStatsInfo` (`StatEvent_*`, e.g. `iESSCombatHeadshots`). Honor: in the original the Army's auth servers turned accumulated score into honor (0-100) and sent it at login; servers gate with `MinHonor` / `MaxHonor` (10 / 100). The conversion table is not in the game files we read; AAO285 computes honor in its own backend (`aac_stats.RANKS`) and writes it into `_iTrust` (section 6). Alpha 1: "honor gates" are out of scope (plan).

### 1.7 ROE (rules of engagement = friendly fire) [B `ucc/dis-td.txt`, `dis-RecordFriendlyFire.txt`, `dis-CheckFriendlyFireLimit.txt`]

In `AGP_Pawn.TakeDamage`, when victim and attacker are friends and not the same player:
- `FFMultiplier = DamageType.default.FFMultiplier` (per damage type; values not exported, Engine/AGP defaults); x2 when `Level.Game.GetTimeElapsed() < 45` (first 45 s of a round = spawn killing); x2 again for bullet / MILES damage when the shooter is closer than `GetTraceDistance()` (point blank; `iTraceDistance=788` UU = 15 m [G that this is the value used]).
- `ActualROE = int(FFMultiplier * Damage)` -> `AGP_GameInfo.RecordFriendlyFire(KillerPRI, victim, ActualROE)`; shooter sees "Cease Fire - You are hitting a friendly."; all players see "<name> Attacked Teammate <victim>!"; radio event `CommoEventRadio` 0; `ShooterPRI.PScoreFF(FFScore)` (subtracts from `Score_ROE`).
- If `FFMultiplier == 0` for that damage type the damage is treated as self-inflicted (no kill credit).
- `CheckFriendlyFireLimit`: with `bEnableROEKickTimer`, a hit in the first 8 + 10 x FRand() seconds sets `Score_ROE` straight to `-FFScoreLimit`; with `bEnableROEKick`, `Score_ROE <= -FFScoreLimit` (-400) kicks (`Kick(name, "ROE")`), or with `bEnableROEKickDeath` kills the player ("You have been killed due to ROE violations!", `Suicided`).
- `ROEVolume` actors [D]: `DefaultDamage=90`, `DamageMultiplier=0.333`, "Cease Fire!" (none placed on Urban Assault).
- Jail: the only repo evidence is that the client anti-cheat (`HumanController.PlayerTick` "Failure: BG") can load the map `Leavenworth` [DOC DEVICE-LOG]. Whether ROE offenders were sent there is NOT verified here. Our own ROE + jail feature is an owner request of 2 Nov, not built. Not needed for Alpha 1.

`TakeDamage` also shows the bleed model exactly [B `dis-td.txt` 0x033a-0x0430]: `BleedDamage = Damage * DamageType.default.DamageBleedPercent`; if it exceeds the current `BleedHealth`: (if already bleeding, the old `BleedHealth` is taken off `Health` at once), `fHealPercent = 0`, and if the hit is not lethal: `BleedMax` grows (`BleedMax + BleedDamage/2`, or `BleedDamage + BleedMax/2` when `BleedDamage >= BleedMax`), `BleedHealth = BleedDamage`, `Damage -= BleedHealth`, `fpBleedRate = 5`. Then `Health = max(0, Health - Damage)`, `BleedHealth = min(BleedHealth, Health)`. So part of every wound is applied at once and part (`BleedHealth`) is lost over time by `BleedTick` until treated; `DamageBleedPercent` per damage type is NOT in the exports (`ProjectileDamage*` do not override it; base value in `AGP_DamageType` native defaults). Side effects spawn only when `Damage > 5`. `MilesDamage` is always 30. Momentum: `Momentum / Mass`, x0.6 when self-inflicted, Z at least 0.4 of its size when walking.

## 2. The soldier

Class chain [M `ucc/dump-Char.txt`]: `AGP_Character` (package AGP_Characters) -> `AGP_Pawn` (AGP) -> `Pawn` (Engine) -> `Actor`. Player controller: `HumanController` -> `PlayerController` [M `ucc/dump-HC.txt`]. `AGP_GameInfo` defaults name them: `DefaultPlayerClassName="AGP_Characters.AGP_Character"`, `PlayerControllerClassName="AGP.HumanController"` [D `EXP/agp/AGP_GameInfo.uc`].

### 2.1 Movement numbers

All from `EXP/agp/AGP_Pawn.uc` [D], cross-checked with the class default object of `AGP_Character` in `ucc/dump-Char.txt` [M]. m/s at 52.4934 UU/m.

| Field | Value (UU/s) | m/s | Meaning |
|---|---|---|---|
| `fWalkSpeed` | 120 | 2.29 | standing walk |
| `fWalkRearPct` | 0.83 | | multiplier when moving backwards [G from name] |
| `fRunSpeed` | 220 | 4.19 | standing run (default gait) |
| `fRunSidePct` | 0.60 | | multiplier when strafing [G from name] |
| `fSprintMod` | 1.5 [M] | | sprint multiplier; 220 x 1.5 = 330 UU/s = 6.29 m/s IF it multiplies fRunSpeed [G]; the real factor comes from native/script `GetSprintModifier` (not read) |
| `fCrouchSpeed` | 60 | 1.14 | crouch walk |
| `fFastCrouchSpeed` | 100 | 1.90 | crouch run |
| `fHCrawlSpeed` | 68 | 1.30 | high crawl (prone, fast) |
| `fLCrawlSpeed` | 25 | 0.48 | low crawl (prone, slow) |
| `GroundSpeed` | 90 | 1.71 | engine default; overwritten at run time by `UpdateGroundspeeds` [G from function name] |
| `LadderSpeed` | 200 [M] | 3.81 | |
| `WaterSpeed` | 300 | 5.71 | |
| `AirSpeed` | 1200 | | |
| `AccelRate` | 2048 UU/s^2 | 39.0 m/s^2 | |
| `JumpZ` | 400 | 7.62 | initial vertical speed of a jump |
| `AirControl` | 0.35 | | UE2 air control |
| `MaxFallSpeed` | 750 | 14.29 | UE2: above this landing speed fall damage applies in stock `Pawn`; AA has its own `GetFallingDamage` |
| `fFallDamageSpd` | -500 | -9.52 | fall-damage threshold on Z velocity [G from name]; formula not read |
| `fMantleSpeed` | 50 | 0.95 | speed while mantling |
| `fMaxGrabHeight` | 64 UU | 1.22 m | highest ledge that can be mantled |
| `fGrabBufferDist` | 5 UU | | |
| `fRollTime` | 1.5 s | | combat roll (prone) duration |
| `LeanSpeed` | 4 | | lean interpolation rate |
| `LeanOffsetRight` / `Left` | (2,16,-4) / (-2,16,4) UU | | view offset at full lean |
| `LeanRollView` | 2000 rot units | 11.0 deg | view roll at full lean |
| `WalkingPct` / `CrouchedPct` | 0.42 / 0.5 [M, Pawn] | | stock UE2 fields; AA uses its own f*Speed fields [G] |
| `fSpeedPenalty` | 1.0 | | run-time multiplier set by side effects (see 2.4) |
| `PitchUpLimit` / `PitchDownLimit` | 18000 / 49153 [M] | +98.9 / -90 deg | view pitch clamp |

Gravity is the level's zone gravity. **AA 2.8.5's own `Engine.u` sets `PhysicsVolume.Gravity=(Z=-1500)`** [D PC2 13 Nov,
`Class/Engine/PhysicsVolume.uc` from `export_ue2.py`], not the stock -950; Urban Assault's volumes do not override it
[D level T3D]. So a jump (JumpZ 400) peaks at 400^2 / (2 x 1500) = 53.3 UU = 1.02 m [derived, to measure in M1].

### 2.2 Collision and eye heights

From the `AGP_Character` class default object [M `ucc/dump-Char.txt`]. Heights are HALF-heights of the collision cylinder (UE2 convention).

| Posture | Radius (UU) | Half-height (UU) | Full height (m) | Eye height above centre (UU) |
|---|---|---|---|---|
| Standing | 22 (`CollisionRadius`) | 50 (`CollisionHeight`) | 1.91 | 40 (`BaseEyeHeight`) |
| Crouched | 22 (`CrouchRadius`) | 32 (`CrouchHeight`) | 1.22 | 28 (`CrouchEyeHeight`) |
| Prone | 22 (`ProneRadius`) | 12 (`ProneHeight`) | 0.46 | 13 (`ProneEyeHeight`) |

Other: `PrePivot=(Z=-38)` [D AGP_Pawn], `HeadRadius=9`, `HeadHeight=6` [M], `ExtendedRadius=68`, `ExtendedHeightScalar=2` [M, purpose not read], `bUseAuxCollision=True` [D] with `FrontAuxCyl` / `BackAuxCyl` / `BoneAuxCyl` actors: the prone body is covered by extra cylinders in front of and behind the main one (native). `ProneFireOffset=(X=25)` [D AGP_Weapon]. `iTraceDistance=788`, `iShortTraceDistance=128` [M]: use / action trace lengths [G].

### 2.3 Postures and states

Flags on `AGP_Pawn` [M]: `bIsProne`, `bWantsToProne`, `bInProneTransition`, `bIsSprinting`, `bWantsToSprint`, `bIsHipShooting`, `bWantsToRollLeft/Right`, `bCanProne=True`, `bCanSprint=True`, `bCanCrouch=True`, `bCanClimbLadders=True`, `bCanWalkOffLedges=True`. `LeanDirection` byte, `LeanParam` float.

Script states of `AGP_Pawn` [M function/state list in `ucc/dump-Char.txt`]: `BusyPostureChange`, `BusyProning`, `BusyDiving`, `BusyCrouching`, `BusyStanding`, `BusyRolling`, `BusyJumping`, `BusyLanding`, `BusyReloading`, `BusyDrawing`, `BusyDrawingBack`, `BusyGuardingWeapon`, `BusyPullingPinGrenade`, `BusyThrowingGrenade`, `BusySignaling`, `BusyAnimating`, `PlayerClimbing`, `BusyPLF`, `BusyParachuting`, `Dying`, `TimingOut`, `Hidden`. The "Busy*" states are how the original blocks other actions during an animation (`IsBusy`, `CanUseWeapon`, `CanChangePosture`, `CanLean`, `CanLeanInAnimationState`, `CanSprint`, `CanJump`, `CanMantle`, `CanCombatRoll`). Their durations are animation lengths (not in the defaults): measure.

### 2.4 Health, bleeding, medic, side effects

| Field | Value | Source |
|---|---|---|
| `Health` / `HealthMax` | 100 / 100 | [M Pawn section of dump-Char.txt] |
| `fpBleedRate` | 5.0 | [D AGP_Pawn] unit not read ([G] seconds per bleed tick or health per tick) |
| `fHealDivisor` | 5.0 | [D AGP_Pawn] |
| `BleedHealth`, `BleedMax`, `VirtualHealth` | run-time ints, default 0 | [M] |
| `BleedDamage.DamageBleedPercent` | 0 | [D `EXP/agp/BleedDamage.uc`], death text "%o bled to death." |
| `HealLocalMessage.Lifetime` | 25 | [D] |

Functions that implement it (names only, bodies not read) [M]: `TakeDamage`, `AbsorbDamage`, `DoBleed`, `BleedTick`, `GetBleedTime`, `StopBleeding`, `FlashBleeding`, `IsBleeding`, `IsWounded`, `GetInjuryPenalty(test_health)`, `GetWoundSeverity`, `GetHealthCondition`, `CanHealMe`, `MedicHealSelf`, `HealLock`, `HealingInterrupted`, `HealingCanceled`, `SendHealingPercentage`, `SendHealingComplete`, `GetHealScore`, `PressingSelfHealAction`.

Side effects on being hit [D `EXP/agp/SideEffect*.uc`], attached per damage type (`SideEffects(n)`):

| Damage type | Slow (`SpeedPenalty`, duration) | View shake | Weapon drop (lowered weapon, duration) |
|---|---|---|---|
| `ProjectileDamage` (bullets) | `SideEffectSlowProjectile`: 0.70, 1.0 s | `SideEffectViewShakeProjectile`: ShakeMaxBase 3135, RateBase 50211, MinDev 455, MaxDev 1365, DamageBase 35 | none |
| `ExplosionDamage` | `SideEffectSlowExplosion`: 0.625, 5 s | `...Explosion`: MaxBase 13650, RateBase 60211, MinDev 910, MaxDev 2730 | 3.0 s |
| `AGP_FellDamage` (fall) | `SideEffectSlowFell`: 0.625, 2 s | `...Fell`: AngleBase 32769, AngleDev 5460, MaxBase 9650, RateBase 60211, MinDev 910, MaxDev 2000 | 1.0 s |
| Concussion / Shrapnel / Flashed variants | 0.625, 5 s | same numbers as Explosion | 2.0 s (Concussion, Shrapnel) |
| `SideEffectSlowHop` (after a jump [G]) | 0.70, 1.0 s, `bReplaceExtantEffects=False` | | |

Base classes: `SideEffect.EffectDuration=1.0`, `bThereCanBeOnlyOne`, `bReplaceExtantEffects`; `SideEffectSlow`: `SpeedPenalty=0.625`, `FadeTimeProportion=0.5` (the penalty fades out over the last half [G]), `bServerEffect`; `SideEffectViewShake` base: `ShakeAngleDeviation=65535`, `ShakeMaxBase=1729`, `ShakeRateBase=28211`, `ShakeMinDeviation=182`, `ShakeMaxDeviation=91`, `ShakeRateDeviation=1365`, `DamageScalar=1`, `DamageBase=100`; `SideEffectWeaponDrop.EffectDuration=0.75`.

### 2.5 Fatigue / "combat effectiveness"

The original has no stamina bar; it has **Combat Effectiveness (CE)**, a 0..1 meter shown on the HUD (`HUDCombatEff`) that feeds weapon accuracy. Defaults [D AGP_Pawn]: `CE_MeterValue=1.0`, `CE_RecoveryPenalty=1.0`, `bNewAccuracy=True`. Structure [M function list]: `UpdateCombatEffectiveness(DeltaTime)` with coefficients `COEFF_Pos`, `COEFF_Wea`, `COEFF_Mor`, `COEFF_Pan` and components `GetPostureComponent`, `GetWeapEffectivenessComponent`, `GetMoraleComponent` (`GetFriendlyMorale`), `GetPanicComponent`, `GetHealthSubcomponent`, `GetBleedingSubcomponent`, plus `GetMovementFactor`, `GetInjuryFactor`, `GetWeapQualifyFactor`, `GetActivityFlag`, `RecoveryTick`, `CombatEffectivenessEvent(ECombatEffectEvent)`, `BreatheCycle` (`BreathInSound` / `BreathOutSound`). The coefficients are constants inside the bytecode: NOT read yet (section 7). Carried weight: `fStrength=20` [M], `SoldierClass.fOriginalStrength=20`, `nativeBonus=1.1` [D `EXP/agp/SoldierClass.uc`], functions `GetInventoryWeight`, `RecalcInvWeight`, `CheckInventoryOverload`, `GetSpeedModifier`; each weapon and magazine has `fWeight` (kg [G]).

### 2.6 Inventory slots

[D `EXP/uc/Inv*.uc`] containers and capacity: `InvHands` 1, `InvShoulder` 1, `InvAltShoulder` 1, `InvHip` 1, `InvHolster` 1, `InvUtility` 10. `AGP_Weapon.MaxClips=16` [D]. Pawn functions `SwapHands`, `SwapAltShoulder`, `SwapHip`, `SwapHolster`, `DropAndSwap`, `TossWeapon`, `DropWeaponsAfterDeath`, `DropUtilityInventory` [M]. `HumanController.bAutoSwapFromGrenade=True` [D].

## 3. Weapons framework

### 3.1 Class hierarchy [M `ucc/dump-Inv.txt`, `ucc/dump-AGP.txt`]

```
Engine.Weapon
 AGP.AGP_Weapon                     all shared numbers (3.2)
   AGP.TraceWeapon                  hitscan weapons; adds no defaults
     Weapon_M16A2_Rifle
       Weapon_M4A1_Rifle_Mod        inherits every M16A2 value it does not override
       Weapon_M203_Gren, Weapon_M16A2_Trainer
     Weapon_AK47_Rifle
       Weapon_RPK_SAW               inherits AK47
       Weapon_AK74su_Rifle -> Weapon_MP5_Rifle
     Weapon_M249_SAW
     Weapon_M870_Shotgun
     AGP.PistolWeapon -> Weapon_M9_Pistol -> Weapon_Makarov_Pistol
     AGP_Inventory.SniperRifle      only fpWeaponThreatLevel=4
       Weapon_M24_Sniper
         Weapon_MosinNagant_Sniper  inherits M24 (including its SOUNDS and ammo)
       Weapon_M82_Sniper, Weapon_SPR_Sniper, Weapon_SVD_Sniper, Weapon_Vintorez_Sniper
   AGP.ThrowWeapon                  grenades (section 4)
   AGP.RocketWeapon, AGP.ProjWeapon, AGP.FixedWeapon, AGP.Item_Binoculars
Engine.Ammunition -> AGP_Ammunition -> Ammo_556mm_30_Mag, Ammo_556mm_200_Belt, Ammo_762mm_30_Mag,
                                       Ammo_762mm_100_Drum, Ammo_762mm_5_Rounds ...
Engine.WeaponAttachment -> AGP.BaseWeaponAttachment -> AttachW_* (3rd-person weapon; holds EnemyAttachmentClass)
Engine.Pickup -> AGP.AGP_WeaponPickup -> PickupW_* (holds EnemyPickupClass)
Actor -> AGP.BaseScope -> ScopeW_* (zoom FOV, overlay)
DamageType -> AGP_DamageType -> ProjectileDamage -> ProjectileDamage556mm (-> _SAW), ProjectileDamage762mm
                                                    (-> _RPK, -> 762Sniper)
```

There is NO `RifleWeapon` class; rifles and SAWs derive straight from `TraceWeapon`. The weapon kind is the enum `weaponType` (`WEAPON_Rifle`, `WEAPON_SAW`, `WEAPON_Sniper`, `WEAPON_Pistol`).

### 3.2 `AGP_Weapon` base defaults [D `EXP/agp/AGP_Weapon.uc`]

| Field | Base value | Meaning (evidence) |
|---|---|---|
| `bWpnAccuracy`, `bWpnRecoil` | True, True | master switches |
| `BaseAccuracyModifier` | 0.10 | [G] floor multiplier of the accuracy cone at best conditions |
| `BaseRecoilModifier` | 0.10 (SAWs 0.15) | [G] same for recoil |
| `GlobalRecoilScaler` | 1.45 | scales all recoil |
| `ShotsToStartRecoilBlend` | 3 | shot count at which recoil starts blending from `_RecoilDirInfo` to `_AutoRecoilDirInfo` [G from names + `bUseAutoRecoil`] |
| `ShotsForMaxRecoil` | 7 | shot count at which the blend / build-up is complete |
| `_AccuracyDirInfo` | per weapon | random aim deviation: `PitchMaxDeviation`, `YawMaxDeviation`, `Pitch/YawFalloff`, flags `bPitch`, `bYaw` |
| `_RecoilDirInfo` | per weapon | per-shot view kick: `PitchMean` +- `PitchMaxDeviation`, `YawMean` +- `YawMaxDeviation`, falloffs |
| `_AutoRecoilDirInfo` + `bUseAutoRecoil` | per weapon | second recoil set used in sustained fire |
| `_ZoomDirInfo` | Pitch dev 0.9, Yaw dev 3.5, falloff 1 | sway of the zoomed sight / scope [G] |
| `TraceAccuracy` | 1.0 | |
| `TraceDist` | 18000 UU (342.9 m) | maximum hitscan range |
| `WallTraceDist` | none in base | [G] muzzle-to-wall check: closer than this the weapon cannot be aimed/fired normally |
| `FireAdjust` | none in base | per weapon 1.0-3.5; meaning NOT established (candidate: aim-point correction of the 1st-person model). Do not guess: measure |
| `AutoFiringRate`, `SingleFiringRate` | 2.0, 2.0 | seconds between shots [G]; only the M4A1 overrides (0.088 / 0.100). For all other weapons the cycle is evidently driven elsewhere (fire animation length / native): MEASURE |
| `BurstPendingShots`, `AutoPendingShots` | 2, 2 | [G] shots queued after the first in burst (3-round burst = 1 + 2) |
| `eROF` | `ROF_Single` | starting fire mode; enum has at least `ROF_Single`, `ROF_Auto` (+ burst [G]); available modes per weapon are in script, not defaults |
| `bMisFire` | True | jams enabled (M24 / Mosin: False) |
| `iMisFire` | per weapon | jam chance parameter (M16A2 1500, AK47 4000, SAWs 52000). Direction and scale NOT read; see 7 |
| `fRuinedPct` | per weapon | [G] share of jams that cannot be cleared ("ruined") |
| `MaxClips` | 16 | magazine slots |
| `bAllowsPlusOneLoading` | True | reloading with a round chambered gives mag + 1 (False on M249, M24, Mosin) |
| `weapmFov` | 24 | |
| `DisplayFOV` | 55 | FOV used to draw the 1st-person weapon |
| `fZoomAnimFOV`, `fZoomAnimTime`, `vZoomAnimOffset` | 10, 0.19 s, (1.6,-4.3,-22.5) | 3D-sight zoom animation: weapon-model FOV, time, model offset |
| `AuxfZoomAnimFOV` | 25 | same for the auxiliary (reflex) sight |
| `rSupportedLimit` | Pitch 7000, Yaw 5461 | view limits while supported / on bipod: +-38.5 deg pitch, +-30 deg yaw |
| `bCanSupport` | False | True on M249, RPK, M24; Mosin sets it back to False |
| `ProneFireOffset` | (X=25) | |
| `_fShotNoise`, `_fHitNoise` | 1.0, 0.5 | AI hearing |
| `FiringTweenTime` | 0.01 | |
| `_bCanBeMiles` | True | MILES (laser training) variant exists |
| `num_mods`, `WM_Default(0..5)` | -1, "NoMod" | six mod slots (M4A1 only) |
| Animations | `Fire/FireB/FireC`, `SupportedFire*`, `ZoomFire*`, `SupportedZoomFire*`, `Reload`, `SupportedReload`, `ZoomStill` | three random fire anims per stance |
| `DryFireSound` | `S_AA2_WeaponsUS.General.WeaponsUS_General_DryFire` | |

Fire-mode / jam / reload entry points on the pawn [M]: `ChangeFireMode`, `FixJam`, `InduceJam`, `ServerReload`, `ClientReload`, `DoReload`, `ReloadWithThisClip`, `SetSupported`, `SupportablePosition`, `IsSupported`, `SetZoomed`, `IsZoomed`, `GetZoomMultiplier`, `WeaponEffectivenessBonus`, `NotifyFire`, `NotifyTrace`.

### 3.3 The enemy-attachment rule (each side sees itself as U.S.)

Data [D `EXP/uc/AttachW_*.uc`, `PickupW_*.uc`]: every 3rd-person attachment names an `EnemyAttachmentClass`, every pickup an `EnemyPickupClass`, every tracer an enemy emitter, every weapon mod an `EnemyModClass`.

| Real weapon (what the owner fires) | Enemy sees attachment | Dropped: enemy sees / picks up |
|---|---|---|
| M16A2 | `AttachW_AK47_Rifle` | `PickupW_AK47_Rifle` |
| M4A1 (mod) | `AttachW_AK74su_Rifle` (NOT in Alpha 1's weapon list: owner decision needed, see 8) | `PickupW_AK74su_Rifle` |
| M249 | `AttachW_RPK_SAW` | `PickupW_RPK_SAW` |
| M24 | `AttachW_MosinNagant_Sniper` | `PickupW_MosinNagant_Sniper` |
| AK47 | `AttachW_M16A2_Rifle` | `PickupW_M16A2_Rifle` |
| RPK | `AttachW_M249_SAW` | `PickupW_M249_SAW` |
| Mosin-Nagant | `AttachW_M24_Sniper` | `PickupW_M24_Sniper` |
| M67 frag | `AttachT_RGD5_Frag` | `PickupT_RGD5_Frag` |
| M83 smoke, M84 stun | themselves | themselves |
| Tracer `BaseTracer` (red [G]) | `GreenTracerEmitter` | |

So both teams spawn with U.S. weapons and U.S. numbers; the OPFOR weapon exists as a real weapon only after an enemy's dropped weapon is picked up (`InventoryType` of the enemy pickup, e.g. `Weapon_AK47_Rifle`, with its own recoil, sounds, `bWeaponIsOpFor=True`). The shooter always hears / computes his real weapon; what the enemy HEARS (U.S. or OPFOR fire sound) is decided in code not read here: measure. See also `memory/aac-weapon-replication-root-cause.md` (section 5).

### 3.4 Alpha 1 weapons side by side

"inh" = not in the class file, inherited from the named parent. Sources: `EXP/uc/Weapon_*.uc`, `Ammo_*.uc`, `ScopeW_*.uc`, `ProjectileDamage*.uc` [D].

| Field | M16A2 | M4A1 (Mod) | AK47 | M249 | RPK | M24 | Mosin-Nagant |
|---|---|---|---|---|---|---|---|
| Parent | TraceWeapon | M16A2 | TraceWeapon | TraceWeapon | AK47 | SniperRifle | M24 |
| `weaponType` | Rifle | Rifle (inh) | Rifle | SAW | SAW | Sniper | Sniper (inh) |
| `bWeaponIsOpFor` | no | no | True | no | True (inh) | no | True |
| `eROF` default | Single (inh base) | Single (inh) | Single (inh base) | Auto | Auto | Single (inh base) | Single (inh) |
| `AmmoName` | Ammo_556mm_30_Mag | inh M16A2 | Ammo_762mm_30_Mag | Ammo_556mm_200_Belt | Ammo_762mm_100_Drum | Ammo_762mm_5_Rounds | inh M24 |
| Magazine (`MaxAmmo`) | 30 | 30 | 30 | 200 | 75 | 5 | 5 |
| `PickupAmmoCount` | 30 | 30 (inh) | 30 | 200 | 75 | 5 | 5 (inh) |
| `bAllowsPlusOneLoading` | True (base) | True | True | False | True (inh AK47/base) | False | False (inh) |
| Ammo `Damage` | 30 (inh AGP_Ammunition) | 30 | 45 | 30 (inh) | 45 | 70 | 70 |
| Ammo `MomentumTransfer` | 2000 (inh) | 2000 | 2000 | 2000 | 2000 | 20000 | 20000 |
| Tracer (`_iTracerCount`) | -1 = none (inh) | none | none | every 5th, BaseTracer | every 5th, GreenTracer | none | none |
| Magazine `fWeight` | 0.5 | 0.5 | 0.5 | 2.0 | 0.4 | 0.5 | 0.5 |
| `OwnerDamageType` | ProjectileDamage556mm | inh | ProjectileDamage762mm | ProjectileDamage556mm_SAW | ProjectileDamage762mm_RPK | ProjectileDamage762Sniper | inh M24 |
| `TraceDist` UU (m) | 31500 (600) | 21000 (400) | 18000 (343) inh base | 18000 (343) inh base | 18000 inh | 40000 (762) | 40000 inh |
| `WallTraceDist` UU | 65 | 55 | 60 | 60 | 60 (inh AK47) | 77 | 77 (inh) |
| `FireAdjust` | 3.5 | 1.0 | 2.5 | 2.7 | 2.665 | not set (base, no default shown) | inh |
| `fWeight` | 3.4 | 3.4 (inh) | 4.87 | 6.85 | 4.6 | 5.4 | 4.0 |
| `iMisFire` | 1500 | 1500 (inh) | 4000 | 52000 | 52000 | n/a | n/a |
| `bMisFire` | True (base) | True | True | True | True | **False** | False (inh) |
| `fRuinedPct` | 0.05 | 0.05 (inh) | not set (0 [G]) | 0.25 | 0.25 | not set | not set |
| `RapidFireShotsNeeded` / `RapidMisFirePct` | | | | 4 / 0.5 (`RapidFireShots=-1`) | not set (M249-only fields) | | |
| `BaseRecoilModifier` | 0.10 (base) | 0.10 | 0.10 | 0.15 | 0.15 | 0.10 | 0.10 |
| `ShotsToStartRecoilBlend` | 1 | 1 (inh) | 1 | 1 | 1 (inh) | 3 (base) | 3 |
| `ShotsForMaxRecoil` | 7 (base) | 15 | 10 | 20 | 16 | 7 (base) | 7 |
| `bUseAutoRecoil` | no | True | True | True | True (inh) | no | no |
| `AutoFiringRate` / `SingleFiringRate` | 2.0 / 2.0 (base) | **0.088 / 0.100** | base | base | base | base | base |
| `bCanSupport` (bipod) | no | no (Harris bipod is a mod) | no | True | True | True | **False** |
| `fpWeaponThreatLevel` (AI) | 10 | 14 | 11 | 16 | 17 | 11 | 11 (inh) |
| `DisplayFOV` | 47 | 50 | 50 | 55 (base) | 50 (inh) | 50 | 45 |
| `fZoomAnimFOV` | 25 | 25 (inh) | 12 | 15 | 15 | 30 | 10 |
| `_cScopeClass` | ScopeW_M16A2_Rifle | None; sight comes from mod `WeaponMod_Ironsight` -> ScopeW_M4_Rifle | ScopeW_AK47_Rifle | ScopeW_M249_SAW | inh AK47 | ScopeW_M24_Sniper | ScopeW_MosinNagant_Sniper |
| Scope `aZoomFOV(0)` | 70 | 70 | 70 | 70 | 70 | **8.5** | **21.25** |
| Scope `fZoomMultiplier` | 1 (base) | 1 | 1 | 1 | 1 | 10 | 4 |
| Scope flags | overlay | `b3dSights` | `b3dSights` | overlay | `b3dSights` | `bInstantZoom`, `bUseAimAdjust`, `iPitchOffset=2`, `iYawOffset=3` | same + `b3dSights` |
| `ItemName` | "M16A2" | "M4A1" | "AK-47" | "M249" | "RPK" | "M24" | "Mosin Nagant" |

Accuracy and recoil structs (degrees [G]; fields: Mean / MaxDeviation, all `Falloff=1.0` unless noted):

| Weapon | `_AccuracyDirInfo` Pitch/Yaw MaxDev | `_RecoilDirInfo` Pitch Mean/Dev | `_RecoilDirInfo` Yaw Mean/Dev | `_AutoRecoilDirInfo` Pitch Mean/Dev | `_AutoRecoilDirInfo` Yaw Mean/Dev | `_ZoomDirInfo` Pitch/Yaw dev |
|---|---|---|---|---|---|---|
| M16A2 | 2.25 / 2.25 | 0.85 / 0.60 | 0.60 / 0.55 | none | none | 0.9 / 3.5 (base) |
| M4A1 | 2.40 / 2.40 | 0.90 / 0.65 | 0.60 / 0.55 (inh M16A2) | 1.20 / 0.90 | 0.60 / 0.70 | base |
| AK47 | 2.55 / 2.55 | 1.30 / 0.80 | 0.70 / 0.80 | 1.70 / 1.00 | 0.80 / 0.90 | base |
| M249 | 3.05 / 3.05 | 1.00 / 0.65 | 0.60 / 0.55 | 1.30 / 0.90 | 0.60 / 0.70 | base |
| RPK | 2.55 / 2.55 (inh AK47) | 1.30 / 0.80 (inh) | 0.70 / 0.80 (inh) | 1.70 / 1.00 (inh) | 0.80 / 0.90 (inh) | base |
| M24 | 3.25 / 3.25 | 8.0 / 8.0 | 5.0 / 5.0, `YawFalloff=0.75` | none | none | 2.0 / 5.0 |
| Mosin | 3.45 / 3.45 | 9.0 / 9.0 | 6.0 / 6.0, YawFalloff 0.75 (inh) | none | none | 3.75 / 5.0 (yaw inh M24) |

Damage by hit zone [D `EXP/uc/ProjectileDamage*.uc`]: `DirectDamage(0..5)`. Index 0 = 1000 (instant kill: head [G]); the meaning of indices 1-5 (body zones or range bands) is NOT established from data: it needs the `TakeDamage` bytecode or a measurement.

| Damage type | Used by | fCaliber | (0) | (1) | (2) | (3) | (4) | (5) | KDamageImpulse |
|---|---|---|---|---|---|---|---|---|---|
| `ProjectileDamage556mm` | M16A2, M4A1 | 5.56 | 1000 | 30 | 25 | 20 | 25 | not set | 10000 (inh ProjectileDamage) |
| `ProjectileDamage556mm_SAW` | M249 | 5.56 | 1000 | 40 | 30 | 25 | 20 | not set | 10000 |
| `ProjectileDamage762mm` | AK47 | 7.62 | 1000 | 45 | 35 | 25 | 15 | 10 | 35000 |
| `ProjectileDamage762mm_RPK` | RPK | 7.62 | 1000 | 45 | 35 | 25 | 15 | 0 | 35000 |
| `ProjectileDamage762Sniper` | M24, Mosin | 7.62 | 1000 | 70 | 60 | 50 | 40 | 30 | 40000 |

Death messages: "%o was shot by %k." (`ProjectileDamage`), "%o was sniped by %k." (762Sniper). Penetration: `AGP_Pawn.bBulletPenetration=True` [D], damage types carry `fCaliber` and `bBulletHit`; the penetration rules themselves (materials, thickness, damage loss) are not in the defaults (section 7).

Sounds [D]: package `S_AA2_WeaponsUS.<Weapon>.WeaponsUS_<Weapon>_*` and `S_AA2_WeaponsOPFOR.<AK47|RPK>.*`: `SingleFire` = `_Indoorfire`, `OutdoorSingleFire` = `_Outdoorfire`, `ReloadSound`, `ProneReloadSound`, `ReloadFullSound` (M4A1, M249: separate empty / full reloads), `FixJamSound`, `ProneFixJamSound`, `ChangeFireSound` (M16A2, AK47), `SelectChargeSound`, `SupportingSound` / `UnSupportingSound` (M249, M24, M4A1; the RPK reuses the M249's), M24 `ReloadStartSound` / `ReloadEndSound` (round-by-round reload). The Mosin-Nagant class sets NO sounds: it plays the M24's. WAVs: `EXP/wav/`.

Weapon-specific notes:
- **M16A2**: fire modes semi + 3-round burst in the real weapon; in data only `eROF=ROF_Single` default and `BurstPendingShots=2` (base) [D]; the mode list is script. `ChangeFireSound` present.
- **M4A1 (Mod)**: `WM_Default` = Ironsight + 4 x Heatshield + virtual cone suppressor; `LegalModList` = Acog4x, Flare_Gren, Harris_Bipod, HeatShield, Ironsight, M203_Gren, M4qd_Suppressor, M68_AimPoint, Reflex, Virtual_Cone_Suppressor. Alpha 1 ships the default set only. `bCanUse3dSights=True`, `special_tag="_new"`, separate `ReloadEmpty` / `ReloadFull` animations, `AmmoRoundClass=AmmoRound_556_Bullet`, `NumAmmoRounds=2` (visible rounds in the 1st-person magazine).
- **M249**: belt-state animations `FireAnimsLowAmmo(0..9)` / `StillLowAmmo` (the visible belt shortens for the last 10 rounds); `RapidFireShotsNeeded=4`, `RapidMisFirePct=0.5` ([G] after 4 rapid shots the jam chance is modified by 0.5); separate prone reload and prone fix-jam sounds.
- **RPK**: 75-round drum (`Ammo_762mm_100_Drum` has MaxAmmo 75 despite its name), green tracer every 5th.
- **M24**: bolt action (cycle = fire animation, measure), 5 single rounds, never jams, scope FOV 8.5 (10x), `bCanSupport`.
- **Mosin-Nagant**: M24 with more recoil and sway, 4x scope (FOV 21.25), lighter (4.0), no bipod support.

## 4. Grenades and damage

[D `EXP/agp/ThrowWeapon.uc`, `EXP/uc/Throw_*.uc`, `GrenadeM67Damage.uc`, `EXP/agp/ThrowWeaponPickup.uc`]

| Field | ThrowWeapon base | M67 frag | M84 stun (flashbang) | M83 smoke | RGD5 (enemy view of M67) |
|---|---|---|---|---|---|
| `_fMinFuseTime` + `_fAddFuseTime` (s) | 4.0 + 1.5 | inh | 1.5 + 0 | inh | inh |
| `_fThrowSpeed` / `_fThrowTime` | 1145 UU/s (21.8 m/s) / 0.2 s | inh | inh | inh | inh |
| `_fTossSpeed` / `_fTossTime` (underhand) | 600 UU/s (11.4 m/s) / 0.2 s | inh | inh | inh | inh |
| `_fDamage` | | 100 | 10 | | 100 |
| `_fDamageRadius` UU (m) | | 1312.34 (25) | 1000 (19.05) | | 1574.80 (30) |
| `_fKillRadius` UU (m) | | 262.47 (5) | 150 (2.86) | | 262.47 (5) |
| `_fMomentum` | | 20000 | 20000 | | 20000 |
| `_fEffectDuration` (s) | | 10 | 12 | | |
| `_fMaxAudIntensity` / `_fMaxVisIntensity` | | 1.0 / - | 1.0 / 1.0 | | |
| `InvGrenadeIndex` | 255 | 0 | 2 | 1 | 0 |
| Damage type | | `GrenadeM67Damage` | `AGP_Gameplay.FragDamage` | | FragDamage / GrenadeExplosionDamage |

`GrenadeM67Damage` [D]: `SplashDamage(0..5)` = 1000, 500, 300, 200, 150, 75; `DirectDamage(0)=1000` (index meaning: distance bands [G]). Thrown grenade actor `ThrowWeaponPickup`: `_fBounceDamp=0.4`, `_fBounceSpin=40000`, collision 3 x 2 UU, `bBounce`, `NetUpdateFrequency=16`, bounce sounds per surface (wood, dirt, metal, muffled, default). Cooking: `PullSound`, `PopSpoonSound` exist; pawn states `BusyPullingPinGrenade`, `BusyThrowingGrenade`. Flashbang effect on the victim: `CamEffect_FlashBang`, `HumanController.FlashBangDistortion` sound, `SideEffectSlowFlashed` (0.625 for 5 s).

Other damage types [D]: `AGP_FellDamage` ("%o left a small crater", `bLocationalHit=False`), `FallDamage` / `MinorFallDamage` (bone-break / "oomph" sounds), `AGP_Suicided` ("%o had a sudden heart attack."), `BleedDamage`, `ExplosionDamage` ("%o was blown up by %k.", KDamageImpulse 35000). `ROEVolume`: `DefaultDamage=90`, `DamageMultiplier=0.333`, text "Cease Fire!". `OutOfBoundsVolume.TimeToKillPlayer=15` s.

Hit zones [B, DOC `docs/KILL-FEED.md` section 2]: bullets are traced per bone: `AGP_Weapon.DoTrace` -> `BoneTrace(... HitBone ...)` -> `AGP_Ammunition.ProcessTraceHit`: `damage *= HitBone.DamageModifier`, then `TakeDamage(..., MyDamageType, HitBone, ...)`. `Engine.Actor.BoneInfo` = {`HitBone` int, `Name`, `DamageModifier` float, `PenetrationDepth` float, `BoneRegion` byte}. A headshot for stats is `HitBone.Name` "Head" or "Neck". The per-bone `DamageModifier` / `PenetrationDepth` / `BoneRegion` table belongs to the skeletal mesh / pawn setup (not exported). `BoneRegion` is the likely index into `DirectDamage(n)` [G].

## 5. Networking behaviour observed

| Item | Value | Source |
|---|---|---|
| Original defaults | 20 updates/s, 10000 / 15000 bytes/s per client | [DOC comment in `aa-server.mjs`, from the stock ini] |
| Our servers | `NetServerMaxTickRate = LanServerMaxTickRate = 64` (co-op 30); idle servers sleep at 10 | [W] `aa-server.mjs` (`--tickrate`, `AAC_TICKRATE`, `AAC_IDLE_TICKRATE`) |
| `MaxClientRate = MaxInternetClientRate` | max(20000, tickRate x 512) = 32768 at 64 ticks | [W] |
| Why | UE2 gives a connection `NetSpeed / TickRate` bytes per tick (`UNetConnection` QueuedBits); one packet is at most 512 bytes; 20000 at 64 ticks = 312 B/tick = a packet only every other tick | [DOC DEVICE-LOG 7 Nov] |
| Client `ConfiguredInternetSpeed` | launcher "standard" 20000, "high" 32768 (32 KB/s = 0.26 Mbit/s per player) | [DOC DEVICE-LOG 7 Nov] |
| `ConnectionTimeout` / `InitialConnectTimeout` | 30 s / 600 s | [W] |
| Thrown grenade `NetUpdateFrequency` | 16 | [D ThrowWeaponPickup] |
| `AGP_ServerInfo.NetUpdateFrequency` | 5 | [D] |
| Authority | `TakeDamage` returns at once when `Role < ROLE_Authority (4)`: damage is server-only | [B dis-td.txt 0x0000] |
| Reload / fire-mode / jam | client asks, server decides: `ServerReload` / `ClientReload` / `ClientDoReload`, `ServerChangedWeapon`, `ClientWeaponActionFailed`, `ClientTossWeapon`, `ClientSpawnSideEffect` + `ServerSpawnSideEffect` | [M function names] |

Weapon replication trap (2.8.5 bug, `memory/aac-weapon-replication-root-cause.md`): a freshly spawned weapon sits in state `WaitingForReplication` until `sleeve_tag`, `num_mods` (-1 until replicated) and `Owner` arrive; Engine.dll `UActorChannel::ReceivedBunch` throws away 29 of 30 weapon property bunches when the local PRI has a non-null `Texture` (an anti-cheat-like gate), which left players with a rifle that would not fire. Lesson for AAO5: the original gates firing on full replication of the weapon actor and its mods; any `?Mutator=` on the URL also broke it. Do not copy the gate, do copy the "no fire until the weapon is fully set up" behaviour. A server frame over 100 ms is logged as "slow frame" [W]; a 120 ms stall every 15 s was enough for players to report "bullets don't arrive" [DOC DEVICE-LOG 7 Nov]: keep the AAO5 server's stat reporting off the game thread.

## 6. What OUR server wrapper adds around the engine [W]

`work/input-probe/aa-server.mjs` runs the original engine (WebAssembly) under node and adds, all outside the game code. AAO5's dedicated server must reproduce the outputs (stats, list entry, classes), not the mechanisms.

| Feature | File | Behaviour |
|---|---|---|
| Start | `aa-server.mjs` | `--map Urban_Assault --game AGP_Gameplay.AGP_GameTeamObjective --options ?MaxPlayers=24 --tickrate 64 --name ...`; settings per server in `/opt/aac/servers/<id>.json` (name, start map, rotation, round time, bans) |
| ini overrides | `aa-server.mjs` | `TimeLimit` = `AAC_TIME_LIMIT` or **3** minutes (FFA 20); FFA `RoundsPerMatch=1`; `bPlayersBalanceTeams=True`, `bNeverAutoBalance=False`, `bAutoBalanceBetweenRounds=True`; tick and rate keys (section 5); `GameReplicationInfo.ServerName`; `AccessControl.GamePassword` |
| Auto team | `aa-server.mjs` (`autoTeam`) | a player who picked no team is placed on the smaller team after `AAC_AUTO_TEAM_DELAY` (20 s) before a round, or in the last `AAC_AUTO_TEAM_LAST` (15 s) of a running round (plays next round). When both sides first have players, or nobody is alive, `RemainingTime` is cut to `AAC_AUTO_TEAM_RESTART` (10 s) with "New round in 10 seconds: get ready to deploy" |
| Tracker report | `aa-server.mjs` (`trackerRead`) | every 15 s POST `/api/tracker` with header `X-Tracker-Key`: `{server, address, map (LevelInfo.Title), players[], config, mode?:'ffa'}`; each player `{name, spectator, bot, team (0/1/null), cum:{total,kills,deaths,objectives,leadership,wins,roe,rounds, hs,gren,k3,k5,k10,fk,fd,kl,dt}, best, round:{total,objectives,leadership,roe}}` (`cum` from PRI `_cum*`, `round` from `Score_Total/Objectives/Leadership/ROE`) |
| Round stats | `round-stats.mjs` | counters the engine lacks: `hs` headshot kills, `gren` grenade kills, `k3/k5/k10` rounds with 3+/5+/10+ kills, `best` most kills in a round, `kl/dt` kills/deaths (the engine's `_cumKills/_cumDeaths/_cumTotal` stay 0 without the Army stats servers; only `_cumRounds` moves), `fk/fd` for FFA. Team kills and suicides are not kills; every death counts |
| Kill feed | `kill-feed.mjs`, `docs/KILL-FEED.md` | parses the game's own match log: `ScriptLog:<yyyymmdd>:<hhmmss>:<killer>:Killed:<victim>:<Package.DamageType>` (written by `AGP_GameInfo.Killed` 0x0c11, players only; killer = victim for suicide / world), `ServerStatus:...:Round:Started / Round:Ended / RoundWinner:<n>`. Event: `{killer, killerTeam, victim, victimTeam, weapon (icon id), weaponName, damageType, headshot, grenade, suicide, teamkill}`; weapon = killer's current weapon class for bullet types (calibres are shared), headshot = killer's `iESSCombatHeadshots` rose in that tick |
| Chat | `kill-feed.mjs` | chat log line `<name> (Team:<n>) (<Type>): <text>` (say / teamsay / whisper / shout / radio) |
| Honor sync | `aa-server.mjs` (`honorSync`) | every second writes each PRI's `_iTrust` = the account's honor level from `/api/stats/player/<name>` (`stats.honor.level`); bots fixed 100; without it everyone shows 15 |
| Rank badge | `aa-server.mjs` (`badgeSync`) | PRI `_Group` 25..37 rank icon, 38..50 rank + DEV |
| Server class | `server-control.mjs`, `docs/SERVER-CLASSES.md` | publishes live config (cheats, `ForceGameplay`, force-classing, ServerPackages); backend answers official / authorized / unauthorized / modded; engine mode bits set so the HUD shows "(Official Server)"; only official / authorized are tracked |
| Admin / bans / PAC | `server-control.mjs` | auto admin login for staff, kick / ban (name, hours, reason), PAC ban check on join and every 60 s, control channel on 127.0.0.1 |
| Map vote | `map-vote.mjs` | console / chat `maplist`, `votemap <number or name>`, `yes`; passes with more than half of the players; maps limited to the server's kind (`map-kinds.mjs`: PvP / co-op) |
| FFA (deathmatch) | `ffa-mode.mjs`, `bots.mjs` | `AAC_FFA=1`: everyone on team 0, instant respawn, ROE off (`RecordFriendlyFire` patched to return, `FFScoreLimit` 1e9), optional stock NPC bots |
| Ranked matches | `match-mode.mjs`, `docs/COMPETITIVE-PLAN.md` | 1v1 7 rounds (first to 4) 3 min; 4v4 / 5v5 9 rounds (first to 5) 4 min; engine `RoundsPerMatch` = rounds + 10; password, roster lock, result report |
| In-game UI state | `game-ui-state.mjs` | `AAC_GAME_UI=1`: replicated actor with kill events `{KillerTeam, VictimTeam, bHeadshot, bSuicide, bTeamkill}`, streaks, talking names; counts from STS2 events, never from `Score_Kills` (points) |
| Server list | relay datagrams (`publishFor`) | `{name, map, game, tickRate, kind (standard / mapvote / ffa), order, maxPlayers, players, class}` |

Owner's standing decisions that touch gameplay (`docs/PROJECT-CONTEXT.md` section 5): "Tracker" never "ranking"; "Hooah" never translated; map vote as above; **fast grenade draw like 2.5** (no "You are still busy initiating the last action" block); cross-play, one server pool; ranked 1v1 only on small maps; never restart a server with players on it. Settings policy (`docs/PAC-1.0.md` / PAC-PLAN): client ini values are checked; network speed minimum 20000.

## 7. NATIVE or bytecode-only: must be disassembled or measured, not read from defaults

The exports give numbers, not formulas. These are NOT in any file read for this chapter:

| Topic | Where it lives | How to get it |
|---|---|---|
| Accuracy cone as a function of posture, movement, CE, health, zoom, support | `AGP_Weapon` script (`bNewAccuracy`, `BaseAccuracyModifier`, `_AccuracyDirInfo`) + native random-direction helper for the `*DirInfo` structs (Mean / MaxDeviation / Falloff) | MAC: disassemble `AGP_Weapon` fire / `DoTrace` / accuracy functions; measure 30-round groups (plan M2) |
| Recoil per shot and its blend (`ShotsToStartRecoilBlend`, `ShotsForMaxRecoil`, `GlobalRecoilScaler`, `BaseRecoilModifier`), recoil recovery | `AGP_Weapon` script | disassemble + record view angles per shot |
| Rate of fire of every weapon but the M4A1; burst timing; bolt cycle | fire animation lengths (`A_AA2_WeaponsUS/OPFOR` anim packages) + `AGP_Weapon` states | measure shots per second; read anim lengths from PSA |
| Reload, fix-jam, weapon swap, posture-change, grenade pull / throw durations | animation lengths | measure / PSA |
| Jam probability (`iMisFire`, `fRuinedPct`, `RapidMisFirePct`) | `AGP_Weapon` script | disassemble the misfire check (search `iMisFire`) |
| Meaning of `FireAdjust`, `WallTraceDist`, `DirectDamage(1..5)` indices | script | disassemble `TraceWeapon` / `ProcessTraceHit` |
| Bone damage modifiers, penetration depth per bone and per material | native `BoneTrace` (Engine.dll) + mesh data; material types | measure damage per zone at 3 ranges (plan M2); UModel / live dump of bone info |
| Movement integration: acceleration, friction, step height, slope limit, air control, ladder, crouch / prone transitions, prone body collision (`FrontAuxCyl`...) | native `APawn::physWalking` etc. (Engine.dll) + `UpdateGroundspeeds`, `GetSpeedModifier`, `GetSprintModifier` script | reference runs (plan M1); disassemble the three script functions |
| Combat effectiveness coefficients, breathing / scope sway | `AGP_Pawn.UpdateCombatEffectiveness`, `BreatheCycle` script | disassemble |
| Fall damage formula | `AGP_Pawn.GetFallingDamage`, `TakeFallingDamage`, `SaveFallSpeed` script | disassemble |
| Bleed tick, heal time, medic rules | `AGP_Pawn.BleedTick`, `GetBleedTime`, `MedicHealSelf`, `CanHealMe`... | disassemble |
| Objective capture rules, `bTakeTurns`, win check | `AGP_ActivatedObjective`, `AGP_GameTeamObjective.CheckTeamWon` | disassemble |
| Points per kill, win credit thresholds | `PRI.PScoreKill`, `AGP_TeamInfo.CheckIf_SmallGame` ... | disassemble |
| Grenade flight (bounce, drag, fuse cooking), blast falloff, wall blocking | `ThrowWeaponPickup` script + `GrenadeHelper.GrenHurtRadius` | disassemble + measure |
| Sound attenuation, indoor / outdoor choice | native audio + zone flags | measure |

**Update 14 Nov 2026 (PC2): the disassembler runs natively on Windows (PC2):** `aao5/tools/dis_ue2.sh <Package>
<Class> <Function> [State]`; formulas read that night (accuracy, recoil, misfire, combat effectiveness, breathing,
sprint / speed modifiers, fall damage, bleeding) are implemented in AAO5 with [B] tags; see aao5 `docs/DEV-PLAN.md`.
The MAC notes below stay for reference.

The disassembler (MAC; it needs the translated engine and the game root):
- `~/Documents/AAC-dev-scratch/ucc/dis.sh <Package> <Class> <Function> [State]` runs `aao285-ucc.exe dis ...` (our commandlet inside the translated engine, under Wine) and strips engine noise; output like the `dis-*.txt` files: one line per statement, `offset: expression`, natives named (`UObject.Less_FloatFloat`), casts as `castNN`.
- `aao285-ucc.exe dump <Package> [Class]` (source `ucc/src/aao285-ucc.c`) made the `ucc/dump-*.txt` files: the classes of a package (name, parent), or for one class and each parent in its chain every function (name, parameters, bytecode size), state, enum and every property with its offset and default value.
- `~/Documents/AAC-dev-scratch/uscript/dis.js` + `h.js`: the same disassembler as JavaScript for a LIVE session of the browser engine (`session.readMemory`): `H.find(name, cls)`, `H.cl(name)`, `H.kids(struct)`, `H.chain(class)`, `H.disasm(function)`; outputs `d-dm.txt` (match states, ConfirmReady, StartMatch), `d-mp.txt` (AGP_GameMultiPlayer login path), `d-pc.txt` / `d-hc.txt` (team selection calls).
- Already read (files in `ucc/`): `AGP_Pawn.TakeDamage` (dis-td), `AGP_GameTeam.EndGame`, `RecordFriendlyFire`, `CheckFriendlyFireLimit`, `PickTeam`, `CanRespawn`, `FindPlayerStart`; `AGP_GameInfo.RestartPlayer`, `ShouldSpectate`, `CanRespawn`; `AGP_TeamInfo.ScoreRound`; `GameReplicationInfo.Timer`; `HumanController.newTeamClass`, `AdminForceClass`; `AGP_Character.IsFriend`, `SetSkinsAndMeshes`; `PRI.IsFriend`, `IsSquadLeader`, `isTeamLeader`; HUD / menu functions. NOTHING of `AGP_Weapon`, movement, objectives or CE has been disassembled yet: that is the MAC's next job for M1 / M2.
- PC2 cannot run it; the MAC commits the text. Ask for a function by `Package Class Function [State]`.

## 8. Unknown / not verified

1. Base loadouts (rifle, magazines, grenades, binoculars) of `ClassRifleman`, `ClassAutomaticRifleman`, `ClassSniper24`: `AGP_Characters.u` not exported. Export it first on PC2.
2. `AGP_Gameplay.u` defaults (`AGP_ActivatedObjective`, `FragDamage`, `GrenadeExplosionDamage`, `GrenadeImpact`) and `Engine.u` defaults (`Pawn`, `Weapon`, `DamageType.FFMultiplier`, `DamageBleedPercent`): not exported.
3. Bool defaults of the game classes (ROE kick on / off, balance, spectate rules): the dump prints no bool values.
4. Fire rates of M16A2, AK47, M249, RPK, M24, Mosin; available fire modes per weapon (M16A2 semi + burst, AK47 semi + auto, M4A1 semi + auto are the real-world expectation: [G] until read from script).
5. Sprint speed (only `fSprintMod=1.5` is known) and all fatigue / CE formulas.
6. What `FireAdjust`, `fRuinedPct`, `iMisFire`, `RapidMisFirePct`, `BaseAccuracyModifier`, `ExtendedRadius`, `DirectDamage` indices 1-5 and `SplashDamage` indices mean exactly.
7. How the two Urban Assault objectives combine (`bTakeTurns`, both `bRequiredToWin`, no `AttackTeam`).
8. Which fire sound the ENEMY hears for a U.S. weapon (own or the `EnemyAttachmentClass` weapon's).
9. The M4A1's enemy view is the AKS-74U (`AttachW_AK74su_Rifle`), a weapon outside the Alpha 1 list; the plan's table maps "kalach" to the rifleman only. Owner decision: build the AKS-74U view model or show an AK47.
10. `ClassRiflemanM4A1AutoPS` objects named in `ucc/objs-ua.txt` versus none in the T3D export.
11. Honor formula of the original Army servers; points per kill by mode (1 / 5 / 10 claimed in DEVICE-LOG).
12. Gravity and other `Engine` physics defaults ([G] -950) and whether units are exactly 52.4934 or 52.5 UU/m (the plan asks to confirm with one measured distance).
13. Player documentation in `~/Documents/AA285-Archiwum/07-Dokumentacja` ("Gameplay 2.8.5", "Holy info") was checked: it is server schedules and map lists (slots, objective names per map), no mechanics numbers.
