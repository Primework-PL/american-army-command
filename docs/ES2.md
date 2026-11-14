# ES2 ("Every Soldier a Sensor") in 2.8.5: how it works

Read from the ORIGINAL bytecode on PC2, 14 Nov 2026 (`aao285-ucc dump` / `dis` through aao5 `tools/dis_ue2.sh`, texts
in `C:/AAC/aao5-dis` on PC2: `dump-AGP_ESSObjective.txt`, `dump-AGP_CoopESSObjective.txt`,
`dis-AGP_GameInfo-ConfigureESSObjectives.txt`, `dis-HumanController-ESSObjectiveReport.txt`,
`dis-HumanController-ServerESSObjectiveReport.txt`, `dis-Action_ES2_SetupObjs-InitActionFor.txt`, ...). Server split:
`deploy/vds/es2-server.md`, `docs/MAPS-STATUS.md`.

## The idea

A side task inside a normal PvP (or co-op) round: odd objects lie on the map (packages, possible IEDs, maps / intel).
A soldier who sees one reports it on the radio FIRST (key **P**, command `ESSObjectiveReport`), the S2 (intelligence)
answers, and only then he examines / uses it. Correct procedure = points; touching it without reporting = reprimand
and no points. The round's win rules do not change.

## Classes (package AGP_Gameplay)

| Class | Role |
|---|---|
| `AGP_ESSObjective` (extends `AGP_ActivatedObjective`) | an odd object: report it, then use it; may unlock a mover / activate a linked objective |
| `AGP_CoopESSObjective` | the richer ES2 object: report distance 300 UU (~5.7 m), observe distance 200, optional dangerous (`bDangerous`, explodes: `bDetonateOnTrigger`, damage radius), destroyable, a flag mesh that appears when reported, "show enemies on radar" for `fShowEnemyTime`, S2 radio lines + voice |
| `AGP_ZombifiedES2Objective` | a variant of AGP_ESSObjective (not read) |
| `ES2Trigger` | a trigger volume that triggers its `ObjectiveReference` |
| `ESSTrigger` | danger zone of a dangerous object: moved onto the chosen object, size 100 x 50 |
| `Action_ES2_SetupObjs` | scripted action in the map: of the ES2 objects with the given group tags it keeps a random `nMinObjs..nMaxObjs` and hides the rest |

## Start of a match (`AGP_GameInfo.StartMatch` -> `ConfigureESSObjectives`)

1. Every ES2 object is put into a **set by its Tag** (same Tag = same set = alternative places for one object).
2. Per set ONE object is picked at random (`Rand`), made visible, enabled, given collision, its BecomeActiveEvent
   fired; all others of the set are hidden and disabled. So every round the objects are in different places.
3. Only if `bDisableESS` is false (`AGP_GameInfo`, default false; nothing in InitGame sets it, so ES2 is always on
   where the map has the objects, Urban Assault and SF maps included).
4. If anything was enabled, each player gets the stats of available objects and, when there are more plain ES2
   objects than co-op ES2 ones, the console line "S2 Radios: Be alert for any unusual or out of place objects and
   report them with your <ESSObjectiveReport> command when encountered." + the S2 introduction voice.

## Reporting (`HumanController.ESSObjectiveReport` -> `ServerESSObjectiveReport`)

- Dead players cannot report. A cooldown: "Wait for radio traffic to clear before trying to report another object".
- A trace from the eyes (also reports civilians: `ReportCivilianEvent`). Nothing seen: "You haven't seen anything odd
  so there's nothing to report." (stat: reporting error).
- Already reported / disabled object: no effect (stat: unnecessary use).
- Too far (co-op ES2: `fReportDistance` 300 UU; plain ES2: 300 UU): "You're too far away from the <object> to report it."
- OK: the object's flag mesh appears, its ReportEvent fires; **points** `Score_AssaultPlayer` through
  `ScoreAGPObjective` + "For following proper procedures you gained N points."; the object shows on the compass for
  the reporter's team; the team hears "<name> Radios: <discovery message>"; stats ObjectReported Lethal / NonLethal;
  after 1.5-4.5 s the S2 answers ("This is Sierra Two, roger your unknown object. Identify the object and report back
  with your findings. Exercise extreme caution. Out."); objects with `bUseOnReport` are accomplished at once.

## Using the object (`AGP_ESSObjective.AccomplishObjective`)

- Before the S2 has finished: "You must wait for the S2's instructions to finish."
- Reported first = good procedure: linked objective keeps the points, sound "objective taken properly".
- Not reported = bad procedure: `Score_AssaultPlayer` of the linked objective set to 0, sound "bad procedure",
  "It would have been wise to radio (<key>) this in before looking inside." / "Proper procedure is to report (<key>)
  items like this to your squad leader before examining them."
- "I have examined the odd package and the location is ..." on the radio; linked movers unlocked, linked objectives
  activated (intel leads to the next object).
- End of round (`AGP_GameTeamObjective.EndGame`): lists reported / unreported ES2 locations and the lethal /
  non-lethal counts (not read in detail).

## What this means for AAO285

- ES2 is the original game script, running inside our server and client unchanged: nothing to write for it to work.
- Key P is kept: launcher `pttkey.mjs` default binds `P = ESSObjectiveReport`, `direct-input.mjs` passes KeyP.
- ES2 also runs on the classic maps that carry the objects (Urban Assault 40 objects, SF Courtyard, SF Hospital,
  SF Extraction), exactly as in the original; the ES2 server is for the maps BUILT for it (ES2 Bridge, ES2 Border).
- To see by a person: one round on ES2 Bridge: P at an odd object -> S2 lines, points, flag; using one without P ->
  reprimand. Then check our game UI / tracker shows those objective points (ScoreAGPObjective -> Score_Objectives).
