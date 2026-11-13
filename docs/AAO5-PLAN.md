# AAO5: development plan, first release = Urban Assault + six weapons on Unreal Engine 5.8

Written 13 Nov 2026 on the MAC for the owner (zibi). **Knowledge base: `docs/aao5-kb/README.md` (read it before any
AAO5 work).** Background, audit and the reasons for UE 5.8:
`reports/AAO5 na Unreal Engine 5 - audyt i plan.md`. This file is the working plan: every AAO5 session starts here.

Owner's order (13 Nov): "development plan na przygotowanie wykonanie wersji AAO5 z 1 mapa jaka jest Urban Assault z
broniami takimi jak m4, snajperka, AR, kalach, mos oraz RPK tak jak w oryginale ... ale ma byc na totalnie nowym
silniku ... instrukcje krok po kroku od czego zaczynamy a ja odpale zadanie na nowym komputerze" (= PC2, his home PC).

## 1. Scope of the first release ("AAO5 Alpha 1")

One map, two teams, six weapons, played on our accounts and tracker. Nothing else.

| Part | In | Not in Alpha 1 |
|---|---|---|
| Map | Urban Assault, layout and collision 1:1 with 2.8.5 | every other map, co-op, ES2 |
| Round | the original mission (ASSAULT WEST v ASSAULT EAST, symmetric, 2 objectives either team may take), 13 v 13, round timer, team and class pick | training, honor gates, map vote |
| Weapons | see the table below | pistols, rockets, M203, shotgun, weapon mods |
| Soldier | walk, run, sprint, crouch, prone (both crawls), lean, jump, mantle, ladders, fatigue, health / bleeding as in 2.8.5 | medic treatment (decision 3), vehicles |
| Online | dedicated server (Linux), sign-in with the AAO285 account, tracker, server list, launcher entry | matchmaking queues, clans features in game |
| Look | new materials, lighting, sky, effects in the style of the owner's reference picture | final art for every prop |

Weapons, with the original class each one is copied from (`AGP_Inventory.u`, numbers already exported):

| Owner's word | Original class | Role on the map |
|---|---|---|
| M4 | `Weapon_M4A1_Rifle_Mod` (no mods in Alpha 1) | rifleman. Note: the original Urban Assault rifleman carries the **M16A2** (`ClassRiflemanPS`, 18 of 26 starts); the M4A1 is the SF rifle. Both get built: same family, one extra data row |
| snajperka | `Weapon_M24_Sniper` | `ClassSniper24PS`, 4 starts |
| AR | `Weapon_M249_SAW` | `ClassAutomaticRiflemanPS`, 4 starts |
| kalach | `Weapon_AK47_Rifle` | what the enemy sees in an M16A2 rifleman's hands, and what you pick up from him. The M4A1's enemy view in the data is the **AKS-74U** (`AttachW_AK74su_Rifle`), not in the owner's list: decision 6 |
| mos | `Weapon_MosinNagant_Sniper` | the enemy's view of the M24 |
| RPK | `Weapon_RPK_SAW` | the enemy's view of the M249 |

"Tak jak w oryginale" includes the game's signature rule: **each team sees itself as U.S. soldiers with U.S.
weapons and the other team as the opposing force with AK / RPK / Mosin** (`EnemyAttachmentClass`). A picked-up enemy
weapon is the OPFOR one, with its own numbers and sounds. This is in scope from the first weapon on.

## 2. Standing rules for AAO5 work

- **Production is not touched.** No AAO5 work changes play.aao285.gg, the VDS services or the 2.8.5 game without the
  owner's "wgraj". Backend additions for AAO5 are built and tested locally first, like everything else.
- **Own repository, private.** The UE project does not go into `american-army-command` (size, Git LFS). New private
  repo `aao5` in the owner's GitHub organisation; the PC2 session creates it only after the owner says yes.
- **Original files stay out of git and out of public places.** Exports of the 2.8.5 packages (T3D, meshes, textures,
  sounds) live in a local folder (`C:/AAC/aao5-export`), never in a public repo or download. Whether original assets
  may ship in AAO5 at all is the owner's open decision 1; until then they are reference and placeholder only.
- **Physics and numbers come from the original, never from taste.** Every gameplay number in UE5 has a source: an
  exported default, a disassembled function, or a measurement of 2.8.5. Record the source next to the value.
- **Graybox first.** No art work on a system before its 1:1 test passes.
- Logs as always: `docs/NOW.md` before work, `docs/DEVICE-LOG.md` entries, `Device:` trailer.

## 3. Who does what

| Machine | Role |
|---|---|
| **PC2** (home, Ryzen 7 5700X, RTX 5060, 32 GB) | UE 5.8 workstation: project, C++ gameplay, export pipeline, level import, tests in the editor |
| **MAC** | The original as the measuring instrument: bot runs in 2.8.5 that record movement and shot data; built-BSP dump from the live engine; backend changes (game tag, server registration); VDS |
| **PC** (office, RX 7900 XTX) | Later: lighting and art passes, performance on a strong card, Windows builds of the launcher |
| **VDS** | Later: the first AAO5 dedicated server for tests (own unit, own ports, off the public list) |

## 4. Milestones

Each one ends with something that runs, and a check anyone can repeat. Times assume the owner working with AI
sessions and no 3D artist; they are estimates, not promises.

### M0. Foundation and pipeline (PC2, 2-3 weeks)

1. UE 5.8 + Visual Studio installed, empty C++ project `AAO5` builds and starts; repo `aao5` (Git LFS for `Content/`).
2. `tools/export_ue2.py`: runs the game's own exporter for everything Urban Assault needs:
   `aao285-ucc.exe Editor.BatchExportCommandlet <package> <Class> <ext> <dir>` (the commandlet needs its full name;
   on PC2 the exe runs natively in `C:/AAC/ucc/game/System`, see DEVICE-LOG [MAC] 13 Nov 02:10 for what was tried).
   Level -> T3D, the static mesh packages the T3D names (M_AA2_Architectural, _Exterior, _Foliage, _Equipment,
   _Furniture, _Doors, _Lights, _ES2 ...) -> T3D, their textures -> TGA, sounds -> WAV, `AGP.u` + `AGP_Inventory.u`
   + `AGP_Characters.u` classes -> defaults.
3. `tools/t3d_mesh_to_fbx.py` (static mesh T3D -> FBX or OBJ with UVs and material names) and
   `tools/t3d_level_to_json.py` (actors: class, location, rotation, scale, mesh, skins, light values).
   Unit scale: 2.8.5 uses 16 units per foot = 52.4934 units per metre (M67 radii are exactly 5 m and 25 m), UE5
   uses centimetres: factor 1.905,
   left-handed Z-up in both; rotations are 65536 per turn. Confirm with one measured distance before importing.
4. `tools/ue_import_level.py` (Unreal Python, run in the editor): imports meshes and textures, makes placeholder
   materials from the diffuse textures, places every StaticMeshActor, light, player start, volume and objective.
5. World geometry (509 brushes) and terrain: two routes, try A, keep B as the check.
   (Terrain: the height map did NOT export with the editor, 0-byte file: see aao5-kb chapter 1.)
   A. convert the brushes to UE5 brush T3D (UT4X-Converter does this for UE4), let UE5 build them, convert to a
      static mesh. B. the MAC dumps the **built** BSP (the triangles the original really collides with and draws)
      from the live engine as OBJ. Terrain from `TerrainInfo` + its height map texture.
6. Skeletal meshes and animations (soldier, 1st-person arms, the six weapons): UModel -> PSK / PSA -> Blender ->
   FBX. NOT tried yet: if UModel cannot read AA 2.8.5 packages, the MAC dumps them from the live engine.

Done when: Urban Assault opens in UE5 as a graybox with original meshes in the right places; a plain character walks
it; five screenshots from the map's own `AGP_Viewpoint` cameras sit next to the same views from 2.8.5 and line up.

### M1. The soldier moves like 2.8.5 (PC2 + MAC, 3-4 weeks)

- Own `CharacterMovementComponent` subclass with the original states and numbers (`AGP_Pawn`: fWalkSpeed 120,
  fRunSpeed 220, fCrouchSpeed 60, fFastCrouchSpeed 100, crawls 68 / 25, JumpZ 400, AccelRate 2048, LeanSpeed 4,
  fMantleSpeed 50, eye heights and collision sizes per posture), fatigue and its speed penalty, fall damage,
  ladders, posture change times.
- MAC: reference runs in 2.8.5 (a scripted player on fixed routes: straight 20 m in every posture, stairs, a jump,
  a mantle, a ladder, posture changes), positions sampled every tick, saved as JSON in `aao5/reference/movement/`.
- PC2: the same routes as an automated UE5 test that reads those files.

Done when: every route's time and end position is within 2 % of the original, and the owner says it feels right.

### M2. Six weapons that shoot like 2.8.5 (PC2 + MAC, 6-8 weeks)

Order: M16A2 / M4A1 -> AK47 -> M249 -> RPK -> M24 -> Mosin-Nagant. One data asset per weapon, filled from the
exported defaults (accuracy and recoil structs, TraceDist, FireAdjust, fWeight, iMisFire, zoom FOV, sounds, shell
and muzzle classes), logic from the disassembled `AGP_Weapon` states.

- Systems: fire modes, recoil with blend, accuracy by posture / movement / fatigue / health, breathing and scope sway
  for the snipers, bipod / supported fire for M249 and RPK, reload and partial magazines, jams and fix-jam,
  misfire chance, wall check (`WallTraceDist`), penetration and damage by hit zone, tracers, suppression if the
  original has it for these weapons (check the bytecode, do not invent).
- The U.S. / OPFOR view rule from section 1, pickups, dropped weapons.
- Sounds: the original WAVs (indoor / outdoor fire, reload, fix-jam, select) through MetaSounds with distance
  filtering; replacements later if decision 1 says so.
- MAC: reference shots in 2.8.5: 30-round groups at a wall at 25 m per weapon, posture and fire mode; view kick per
  shot; time to reload; damage per zone at 3 ranges. JSON in `aao5/reference/weapons/`.

Done when: group sizes and recoil paths match the reference within the run-to-run spread of the original itself;
1 v 1 on a listen server works; grenades are in only if the owner picks decision 2.

### M3. Online round on our infrastructure (PC2 + MAC, 4-6 weeks)

- Dedicated server target (Linux and Windows). Needs the engine built from source: the owner links his Epic account
  to GitHub once (step in section 5).
- Round logic of Urban Assault from the map's objectives (`AGP_ActivatedObjective` x2) and the original game rules:
  teams, 13 slots a side with the original class counts, spawn, round timer, win conditions, scoring, ROE basics.
- Our backend: the launcher starts the client with a one-time ticket, the server checks it with the backend; the
  server registers on the server list and reports kills / deaths / score / round results to the tracker with a
  `game=aao5` tag (new, separate from the 2.8.5 numbers until the owner decides to merge them). Backend changes on
  the MAC, local first.
- Launcher: an "AAO5 (alpha)" entry for chosen accounts only; download as one zip for now.

Done when: two signed-in players on different machines play a full round on a test server on the VDS and the
round shows in a hidden tracker view.

### M4. The look (PC2 + PC, 2-4 months)

Reference: the owner's three pictures in `design/aao5/reference/` with the rules in `design/aao5/README.md`
(inspiration only: layout stays the original's; warm low sun, long shadows, weathered plaster, wires, laundry,
clutter, distant city).
Materials for plaster / concrete / wood / dirt, the 30 most seen props remodelled or replaced, Lumen with a baked /
low profile for old cards, sky and distant skyline, foliage, decals in place of the 401 projectors, muzzle flash,
impacts, dust, smoke, ambient sound from the map's 16 AmbientSound actors. Collision stays the M0 geometry: new art is
dressing only, so sight lines and jumps do not change. Target hardware from decision 4.

Done when: the same five camera views are judged by the owner against the picture, and the low profile holds the
agreed frame rate on the agreed card.

### M5. Closed alpha (1-2 months)

Menu and HUD after `design/f1-menu` in UMG, settings, key binds like 2.8.5, voice, a client integrity check, crash
reports to our bug page, 5 v 5 and then 13 v 13 evenings with players from Discord.

Rough total to M5: 8-12 months part time. A graybox 1 v 1 with M4 and AK (end of M2) is about 3 months in.

## 5. Step by step: how PC2 starts

Owner, by hand (things that need his accounts or a click):

1. Free 150 GB on an SSD of PC2.
2. Install the Epic Games Launcher, sign in, Unreal Engine > Library > install **5.8** with the default options.
3. In the Epic account settings connect GitHub (Apps and accounts), accept the invitation to the EpicGames
   organisation from the e-mail. Needed later for the dedicated server; costs nothing.
4. Open Cursor in `C:\Users\User\Projects\american-army-command`, `git pull`, paste the prompt below.

The PC2 session then does the rest and asks before each install or account action:

5. Visual Studio 2022 with the "Game development with C++" workload (the version UE 5.8's release notes name),
   Git LFS, Blender, UModel, Python packages.
6. Check `C:/AAC/ucc/game` still builds (`python build.py --text-only` is not enough: run one
   `Editor.BatchExportCommandlet` on `AGP_Inventory.u`), and that its ini Paths reach the full game files (Maps,
   StaticMeshes, Textures, Sounds, Animations).
7. Create the private repo `aao5` (asks the owner first), UE C++ project `AAO5`, `.gitignore`, LFS rules, README
   with the rules of section 2.
8. M0 items 2-6 in order, a DEVICE-LOG entry after each, pictures for the owner at the end.

### 5a. Files from the MAC's archive (uploaded 13 Nov 2026 for PC2)

The MAC keeps the original AA files in `~/Documents/AA285-Archiwum` (off GitHub: size and rights). What AAO5 needs
from it is on the VDS in **`/root/aao5-transfer`** (mode 700, root only, NOT served by nginx), with `SHA256SUMS`:

| Path | What |
|---|---|
| `editor/UnrealEd.AA.Overmatch.7z` (336 MB) | UnrealEd for America's Army: opens the maps on Windows, to look, measure and export geometry |
| `editor/Extract and find unrealed in system.rar` (1.6 GB) | a second editor package (from an AA 2.5 install), spare if the first does not open 2.8.5 maps |
| `editor/Converteer 2.8.5 maps.rar`, `Build 2.8.5and 2.5 maps.docx`, `how to juse editor from begin.docx`, `picker.rar` | map converter and the community's editor guides |
| `docs/*` | Gameplay 2.8.5 and "Holy info" descriptions of the game's mechanics (PDF / DOCX), `tours.ini` versions, PvP map list, console commands |

PC2 fetches them (its key is on the VDS):

```
mkdir C:\AAC\aao5-archive
scp -r aao285:/root/aao5-transfer/* C:/AAC/aao5-archive/
cd C:/AAC/aao5-archive && sha256sum -c SHA256SUMS      (Git Bash)
```

- These programs came from MediaFire and were never run by us: scan them (Windows Defender) before unpacking, and
  point the editor at a COPY of the game files (`C:/AAC/ucc/game` or a new copy), never at the launcher's own
  `AppData/Roaming/AAO285/game-files`.
- They stay out of git and out of public places, like every original file.
- When PC2 has them and the sums match, say so in DEVICE-LOG; the MAC then deletes `/root/aao5-transfer`.
- NOT needed from the MAC: the game files (PC2 has them from the launcher: check that Maps, StaticMeshes, Textures,
  Sounds, Animations are all there) and the trial exports (PC2 exports again with its own aao285-ucc.exe). If the
  game files on PC2 are incomplete, ask the MAC for `01-Gra-klient-2.8.5/AA285_non_installer.zip` (3 GB).
- Stays on the MAC: the bytecode disassembler (needs the translated engine); the MAC commits what it reads as text.

### 5b. PC2 must be able to rebuild all of this from nothing

Everything PC2 sets up for AAO5 is written down so a new session, or a reinstalled PC2, gets back to the same place:

- At the first AAO5 session PC2 saves a memory of its own (Claude memory on that machine): what AAO5 is, that the
  plan is `docs/AAO5-PLAN.md`, where its local folders are (`C:/AAC/aao5-archive`, `C:/AAC/aao5-export`, the UE
  project, the `aao5` repo), and that original files never go to git.
- The `aao5` repo gets `SETUP.md`: every tool with its version and install command, every local path, the exact
  export commands, and a `tools/setup_check.py` that says what is missing. Kept current with each change.
- Rule of thumb: nothing needed to continue may exist only on PC2's disk without a written way to make it again.
  Exports are re-made by `tools/export_ue2.py`; the archive comes back from the MAC; the project comes from git.

Prompt for the first PC2 session:

```
git pull, then read docs/AAO5-PLAN.md, docs/aao5-kb/README.md (and the chapters you need) and reports/AAO5 na Unreal
Engine 5 - audyt i plan.md. You are PC2. First save
AAO5 to your own memory on this machine as section 5b says. Then start milestone M0 from step 5 of section 5: check
what is installed (Unreal Engine 5.8, Visual Studio, Git LFS, Blender, UModel), tell me what is missing and install
it after my OK; fetch the archive files of section 5a from the VDS and check the sums. Then do M0 items 1-6 in
order and keep SETUP.md current so everything can be rebuilt. Write the task into docs/NOW.md (PC2) first. Ask me
before creating the GitHub repo. Do not touch production or the 2.8.5 game. Report in Polish, short, with pictures
when the map opens in Unreal.
```

MAC, in parallel, when the owner says go: the BSP dump (M0 item 5 B) and the movement reference runs for M1.

## 6. Open decisions (owner)

1. **Rights and brand**: ship original assets and Army marks, or AAO5 without the marks and with new art (recommended;
   originals stay as reference). Must be settled before anything is public, not before M0-M3.
2. **Grenades in Alpha 1** (M67 frag, smoke, flash): the original round has them; they add about 2 weeks to M2.
3. **Medic and bleeding treatment in Alpha 1**: part of the original feel; adds about 2 weeks to M3.
4. **Target hardware** for the low profile (e.g. GTX 1060, 60 fps at 1080p) and for the full look.
5. **Time split** with 2.8.5, and whether a 3D artist or a budget joins for M4.
6. **Enemy view of the M4A1**: keep the original's AKS-74U (one more weapon model), or show the AK47 for both rifles.

## 7. Owner's decisions (13 Nov 2026, evening, after walking the graybox on PC2)

- **Target look = modern realistic shooter** ("niczym Battlefield 5/6, Call of Duty ... symulator wojny"): new
  realistic soldiers, weapons, materials, lighting, physics and combat effects (flash white-out + ringing, camera
  shake, controller vibration, suppression, hit reactions). The 2.8.5 assets in the graybox are placeholders and the
  measuring instrument; gameplay numbers stay 1:1.
- **Order: in parallel.** M1 / M2 continue to 1:1 with the original; beside them PC2 builds a **look slice**: one
  street of Urban Assault (the alley with the van wreck, reference picture 02) in the target look, on the M0
  collision, with a performance check on PC2's RTX 5060. Gameplay layout never changes for art.
- **Sound: two sets, selectable in settings**: "Classic" (the original 2.8.5 sounds) and "Realistic". Realistic is a
  hybrid: gunshots from a professional library of real weapon recordings; ambience, foley, gear and voices may come
  from ElevenLabs Sound Effects (owner's account / key; licence terms checked before use).
- **Local only for now** (owner, 13 Nov evening): all AAO5 work, builds, test servers and assets stay on the local
  machines (PC2); nothing runs on or is uploaded to the VDS / US node, so the live 2.8.5 servers are not loaded. M3's
  "test server on the VDS" waits for his OK. Full consent for Fab / Megascans, ElevenLabs and a weapon sound library
  (show price and licence before a purchase).