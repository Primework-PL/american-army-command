# Maps status

Last full sweep: 2026-11-04 (MAC, engine agent). Every map of the launcher's Training -> Free roam list
(`FREE_ROAM_MAPS` in launcher.js) was started through the real launcher in headless Chrome (WebGPU, own launcher,
throwaway accounts), loaded, walked for 3 s and kept running 20 s without a stop (driver: engine-agent `fr.mjs`).
fps numbers are headless Chrome on the MAC with up to three game clients and a server running at the same time:
compare maps with each other, not with a real player's machine.

"Dedicated server + browser client" = a local `aa-server.mjs` dedicated server ran the map and a browser player loaded it
and spawned (server travel from another map with the player connected, or a fresh join), see DEVICE-LOG 2026-11-04.
Maps with "verified" are `confirmed` in matchmaking.py `MAPS`.

Community maps in the list (credit kept in the launcher's free-roam card and here):

- **Pool Day** (`Maps/Pool_day.aao`, 1,232,553 bytes, SHA-256 45b6e959...8fdde0): "[mAAp] Pool Day" by
  **ruption & avalanche** (LevelInfo/LevelSummary Author; title "Pool day"). Small CQB map (an indoor swimming pool and tiled
  rooms), in the ranked 1v1 pool since 4 Nov. Source: owner's archive "Battlecommunity maps 1.rar" (same file as the
  copy in the repo's raw-files). It is a 2.8.5 package (version 128/33) that loads only stock 2.8.5 packages; the
  mAAp packs (T-/M-/S-/A-mAAp_Pack_6..8) are not needed. Briefings Pool_day*.txt come from the AA 2.5 install
  (MP_Pool_Day*.txt).

What was fixed for the maps that failed before (sweeps of 2026-11-03):

- Border, Canyon, Dusk (UNTRANSLATED 0x317bd15): seeded.
- District, ES2 McKenna, Recruiting Station, SF Hospital SE, SF PCR (guest allocator exhausted): browser sessions get
  +256 MB guest heap (gpu-init-worker.mjs); Recruiting Station also needed binkw32 seeds 0x12f19c70, 0x12f26190.
- River Basin, Steamroller, Swamp Raid (MSVCR71 longjmp): qhull (Karma convex hulls) leaves through longjmp; its two
  setjmp functions now run through a longjmp-aware host wrapper (engine-extra/build.py + test-core.mjs + harness.c);
  the engine then logs "(Karma): QHull failed, exitcode = 1" and goes on, as the original does.
- SF Snake Plain, Interdiction, ES2 Border ("Maximum call stack size exceeded" in garbage collection): the GC marking
  recursion (FArchiveTagUsed::operator<<) is depth-limited with a queue (paths/build.py + test-core.mjs).
- Javelin Training (write of Technical.ini), M24 Range (MSVCR71 _wfopen), M82 Range (vorbisfile.dll ov_open): test-core.mjs.

| Map | File | Group | Free roam (browser) | Dedicated server + browser client |
|---|---|---|---|---|
| Border | Border | mp | works (40 fps headless) | - |
| Bridge Crossing | Bridge | mp | works (73 fps headless) | verified (join/travel, spawn) |
| Bridge SE | Bridge_SE | mp | works (89 fps headless) | - |
| Canyon | Canyon | mp | works (18 fps headless) | - |
| District | District | mp | works (20 fps headless) | - |
| Dusk | Dusk | mp | works (156 fps headless) | - |
| ES2 Border | ES2Border | mp | works (14 fps headless) | - |
| ES2 Bridge | ES2Bridge | mp | works (80 fps headless) | - |
| ES2 McKenna | ES2McKenna | training | works (19 fps headless) | - |
| FLS Assault | FLS | mp | works (147 fps headless) | verified (join/travel, spawn) |
| HQ Raid | HQ_Raid | mp | works (36 fps headless) | verified (join/travel, spawn) |
| Insurgent Camp | Insurgent_Camp | mp | works (117 fps headless) | - |
| Interdiction | Interdiction | mp | works (17 fps headless) | - |
| JRTC Farm Raid | JRTC_Farm | mp | works (154 fps headless) | verified (join/travel, spawn) |
| Leavenworth | Leavenworth | mp | works (474 fps headless) | - |
| MOUT McKenna | MOUT_McKenna | mp | works (82 fps headless) | verified (join/travel, spawn) |
| Mountain Ambush | Mountain_Ambush | mp | works (22 fps headless) | - |
| Mountain Pass | Mountain_Pass | mp | works (71 fps headless) | verified (join/travel, spawn) |
| Mountain Pass SE | Mountain_Pass_SE | mp | works (50 fps headless) | - |
| Pipeline | Pipeline | mp | works (106 fps headless) | verified (join/travel, spawn) |
| SF Pipeline | Pipeline_SF | sf | works (95 fps headless) | - |
| Pool Day ([mAAp], community) | Pool_day | mp | works (~330 fps headless) | verified (fresh join, 1v1: spawn, rounds, deaths) |
| Radio Tower | Radio_Tower | mp | works (307 fps headless) | verified (join/travel, spawn) |
| Pball (community) | Pball | mp | works (55 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Big Room (community) | BigRoom | mp | works (71 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Bunker (community) | Bunker | mp | works (50 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Glass Killhouse (community) | GlassKillhouse | mp | works (15 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Depot (Cruchot, community) | Depot_Cruchot | mp | works (113 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Capitol Building (Maccam912, community) | Capitol_Building_Maccam912 | mp | works (53 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Office Ambush (Overburned, community) | Office_Ambush_Overburned | mp | works (20 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Army Raid (community) | Army_Raid | mp | works (9 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Breakdown (community) | Breakdown | mp | works (18 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Insanity (community) | Insanity | mp | works (5 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Residence 26P (community) | Residence26P | mp | works (7 fps headless, 7 Nov, machine at load 5-18) | not verified (7 Nov: the MAC at load 18, browser clients could not join any server; rerun on a quiet machine) |
| Recruiting Station | Recruiting_Station | mp | works (31 fps headless) | - |
| River Basin | River_Basin | mp | works (106 fps headless) | - |
| Rummage | Rummage | mp | works (33 fps headless) | verified (join/travel, spawn) |
| Steamroller | Steamroller | mp | works | - |
| Swamp Raid | Swamp_Raid | mp | works (97 fps headless) | - |
| Collapsed Tunnel | Tunnel | mp | works (123 fps headless) | verified (join/travel, spawn) |
| Urban Assault | Urban_Assault | mp | works (56 fps headless) | verified (join/travel, spawn) |
| Weapons Cache | Weapons_Cache | mp | works (185 fps headless) | verified (join/travel, spawn) |
| Weapons Cache SE | Weapons_Cache_SE | mp | works (169 fps headless) | - |
| Woodland Outpost | Woodland_Outpost | mp | works (103 fps headless) | - |
| SF Courtyard | SFCourtyard | sf | works (51 fps headless) | - |
| SF Dockside | SFDockside | sf | works (40 fps headless) | verified (join/travel, spawn) |
| SF Hospital SE | SFHospitalSE | sf | works (52 fps headless) | - |
| SF PCR | SFPCR | sf | works (32 fps headless) | - |
| SF Snake Plain | SFSnakePlain | sf | works (15 fps headless) | verified (join/travel, spawn) |
| SF Water Treatment | SFWaterTreatment | sf | works (41 fps headless) | - |
| SF Arctic | SFarctic | sf | works (59 fps headless) | - |
| SF Blizzard | SFblizzard | sf | works (63 fps headless) | - |
| SF CSAR | SFcsar | sf | works (105 fps headless) | - |
| SF Extraction | SFextraction | sf | works (60 fps headless) | - |
| SF Hospital | SFhospital | sf | works (74 fps headless) | - |
| SF Oasis | SFoasis | sf | works (98 fps headless) | - |
| SF Recon | SFrecon | sf | works (39 fps headless) | - |
| SF Sandstorm | SFsandstorm | sf | works (58 fps headless) | - |
| SF Taiga | SFtaiga | sf | works (58 fps headless) | - |
| SF Village | SFvillage | sf | works (50 fps headless) | - |
| River Village | SMU_GH_RiverVillage | sf | works (35 fps headless) | - |
| SF Floodgate | SMU_GH_SFFloodgate | sf | works (77 fps headless) | - |
| SF Old Town | SMU_GH_SFOldTown | sf | works (70 fps headless) | - |
| SF Refinery | SMU_GH_SFRefinery | sf | works (44 fps headless) | - |
| BRM Range | BRM_Range | training | works (35 fps headless) | - |
| Eagle Tower | Eagle_Tower | training | works (18 fps headless) | - |
| E and E | EandE | training | works (35 fps headless) | - |
| Javelin Training | JavelinTraining | training | works (12 fps headless) | - |
| Jump Tower | Jump_Tower | training | works (37 fps headless) | - |
| Live Jump | Live_Jump | training | works (85 fps headless) | - |
| M24 Range | M24_Range | training | works (53 fps headless) | - |
| M82 Range | M82_Range | training | works (52 fps headless) | - |
| Medic Field | Medic_Field | training | works (56 fps headless) | - |
| Medic Training 1 | Medic_Training1 | training | works (107 fps headless) | - |
| Medic Training 2 | Medic_Training2 | training | works (130 fps headless) | - |
| Medic Training 3 | Medic_Training3 | training | works (71 fps headless) | - |
| Shoot House | ShootHouse | training | works (58 fps headless) | - |
| Vehicle Training: Driver | Vehicle_Training_Driver | training | works (20 fps headless) | - |
| Vehicle Training: Gunner | Vehicle_Training_Gunner | training | works (26 fps headless) | - |
| Weapons Familiarization | Weapons_Fam | training | works (15 fps headless) | - |
| Camp Mackall | camp_mackall | training | works (27 fps headless) | - |

## Community maps from the owner's archive (OWNER-TASKS 22, 7 Nov 2026, MAC)

Fifteen small maps were extracted from `04-Mapy-spolecznosci` (Battlecommunity maps 1.rar, "1a-Over write maps and 7
new ones.rar"), staged in the local game root with generic briefings ("SITUATION: Kill all of the enemy.") and started in
browser free roam through the local launcher (record-preload.mjs, headless Chrome, SwiftShader). Eleven load and run (rows
above; preload lists `preload/<Map>.json`, thumbnails `<slug>.jpg` in launcher/admin/site assets, 256x256 from the
free-roam view). The four krustyklown CQB maps (fx_cqb_quickdraw / bloodbath / tunnel_war / snowglobe) stop the
translated engine at init ("Engine init boundary: ORIGINAL_CPP_EXCEPTION" after repeated opens of `<map>.int`); an empty
`System/<map>.int` did not help; they are left out. Not mirrored to the VDS yet: the game-root step (maps + briefings +
files.json / raw-files.json + pac manifest) is in DEVICE-LOG 2026-11-07 [MAC] "community maps" for the PC.

## Map census: co-op and ES2 (12 Nov 2026, PC)

Every multiplayer map of the VDS game root (53, the training ranges left out) was started on a dedicated server
(`aa-server.mjs` with `AAC_MAP_CENSUS=1`, isolated: private relay, not listed, low priority) and its level read 15 s
after it was up. 52 load; **Recruiting Station** stops the translated engine on a dedicated server ("Null callback").
What decides the kind (`work/input-probe/map-kinds.mjs`):

- **co-op** = start points for the game's own ENEMY AI (`NPCPlayerStartGrunt`, `NCO`, `Commando`, `Officer`,
  `MortarSpotter`);
- **ES2** = Every Soldier a Sensor objects (`AGP_CoopESSObjective` / `AGP_ESSObjective`, `ES2Trigger`);
- civilians alone (`NPCPlayerStartCivilian`) do not make a map co-op.

| Map file | Kind | Enemy AI starts | Civilian starts | ES2 objects | Vehicle starts |
|---|---|---|---|---|---|
| District | PvP | - | 20 | - | - |
| ES2Border | co-op | 154 | 35 | 54 | - |
| ES2Bridge | PvP | - | - | 145 | - |
| ES2McKenna | PvP | - | - | 100 | - |
| Interdiction | co-op | 67 | - | - | 2 |
| SFCourtyard | PvP | - | - | 50 | - |
| SFHospitalSE | PvP | - | 24 | - | - |
| SFSnakePlain | co-op | 110 | 7 | - | 6 |
| SFextraction | PvP | - | 4 | 29 | - |
| SFhospital | PvP | - | 23 | 26 | - |
| SMU_GH_SFRefinery | PvP | - | 9 | - | - |
| Urban_Assault | PvP | - | - | 40 | - |

All other maps have none of these (plain PvP): Border, Bridge, Bridge_SE, Canyon, Dusk, FLS, HQ_Raid, Insurgent_Camp, JRTC_Farm, Leavenworth, MOUT_McKenna, Mountain_Ambush, Mountain_Pass, Mountain_Pass_SE, Pipeline, Pipeline_SF, Pool_day, Radio_Tower, River_Basin, Rummage, SFDockside, SFPCR, SFWaterTreatment, SFarctic, SFblizzard, SFcsar, SFoasis, SFrecon, SFsandstorm, SFtaiga, SFvillage, SMU_GH_RiverVillage, SMU_GH_SFFloodgate, SMU_GH_SFOldTown, Steamroller, Swamp_Raid, Tunnel, Weapons_Cache, Weapons_Cache_SE, Woodland_Outpost.

Findings:
- The original 2.8.5 files hold exactly three maps with enemy AI: **SF Snake Plain**, **Interdiction**, **ES2 Border**.
- **SF Hospital SE** has 24 civilians and no enemy AI: a PvP map with civilians (VIP), not a map against bots.
- ES2 is a separate file only for ES2 Bridge / ES2 Border / ES2 McKenna (training). **Urban Assault, SF Courtyard,
  SF Hospital and SF Extraction carry their ES2 objects in the normal map file**; SF Floodgate has none here.
- The map vote offers a server only the maps of its kind: Co-op server = the three co-op maps; every other server = the
  rest, ES2 maps tagged `[ES2]` in `maplist`.
- **14 Nov 2026 (owner, PC2): never mixed, one server per kind** (map-kinds.mjs; live only after "wgraj", draft
  `deploy/vds/es2-server.md`): **Coop** = SF Snake Plain, Interdiction; **ES2** = ES2 Bridge, ES2 Border (the owner put
  ES2 Border there, its AI included); **Public / every other kind** = the classic maps (Urban Assault, SF Courtyard,
  SF Hospital, SF Extraction stay classic although they carry ES2 objects). No `[ES2]` tags any more.

