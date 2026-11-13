# AAO5 knowledge base

What the American Army Command project knows about America's Army 2.8.5 that the Unreal Engine 5 rebuild needs.
Distilled from the whole repo on 13 Nov 2026 (MAC). **Read this page, then the chapter for the work at hand.** The
working plan is `docs/AAO5-PLAN.md`; the audit is `reports/AAO5 na Unreal Engine 5 - audyt i plan.md`.

A Claude session knows nothing about this project except what it reads. This folder is how a new session, on any
machine, gets loaded for AAO5.

| Chapter | Read it before |
|---|---|
| `01-engine-maps-assets.md` | the export pipeline, level import, materials, lighting, anything about Urban Assault's geometry |
| `02-gameplay-rules-weapons.md` | movement, weapons, damage, round rules, the dedicated server's game logic |
| `03-ui-menus-design.md` | any menu, HUD or launcher screen; holds the design tokens, every existing screen, the owner's dated decisions and the UMG / glass proposal |
| `04-backend-launcher-interfaces.md` | sign-in, tickets, server list, tracker reports, launcher start and updates; says what exists and what is missing for AAO5 |

The look we aim at for Urban Assault: the owner's reference pictures and the rules for using them,
`design/aao5/README.md` (inspiration only; the layout always comes from the original map).

Every chapter marks facts as verified in data, claimed in a doc, or guessed, and ends with an "Unknown / not
verified" list. Treat those lists as the to-do list of research; never fill a gap by taste.

## How ready are we (13 Nov 2026)

| Area | Knowledge | What stands on it |
|---|---|---|
| Map layout of Urban Assault | **Strong.** Every actor, brush, light, volume, start and objective read from the level export | graybox and collision 1:1 |
| World brushes (BSP) | **Strong.** 509 brushes, none rotated or scaled, 33 textures | direct conversion |
| Terrain | **Gap.** The height map did not export (0-byte file); size, scale, layers and holes are known | needs UModel or a live-engine dump (MAC) |
| Static meshes | **Medium.** Triangles, one UV set, material names; no normals, no collision, 6 of 705 empty; 9 more packages to export | usable for graybox; collision must come from the built level |
| Textures and materials | **Medium.** Textures export; material objects (shaders, combiners, masks, surface types) not read | placeholders now, a material table later |
| Original look | **Strong for what it is**: fixed function, baked light, grey linear fog, static projectors | tells us what to keep (sight lines, fog distance) and what to replace |
| Skeletal meshes, animations | **None.** Nothing exported yet | first risk of M0 |
| Weapon and soldier numbers | **Strong** for defaults of all seven weapons, pawn speeds, sizes, eye heights | data assets |
| Weapon and movement LOGIC | **Weak.** Fire rates of six weapons, fire modes, accuracy and fatigue formulas, fall damage, bleeding are in script or native code not yet read | disassembly on the MAC + measurements of the original |
| Round rules of Urban Assault | **Good.** Objectives, slots, timers, ROE formula, scoring from data and bytecode; the win check for two objectives unread | M3 |
| Menus and HUD | **Strong.** Tokens, all screens, data sources, owner's decisions | UMG rebuild with real blur |
| Backend interfaces | **Strong**, with a list of what is missing (ticket verify route, game tag, UE5 server listing, AAO5 download) | M3 |
| Unreal Engine 5.8 itself | **Not project knowledge.** Nothing has been built in it here; version details are checked against Epic's documentation as we go | everything |

Corrections these chapters made to the first plan (already carried into AAO5-PLAN.md):
- Unit scale is 16 units per foot = 52.4934 units per metre (factor 1.90500 to centimetres), not a round 52.5.
- Urban Assault is symmetric: "ASSAULT WEST" against "ASSAULT EAST", two objectives either team may take; the editor
  names of the starts say ASSAULT / DEFENSE but the mission is not attack and defence.
- The enemy's view of the M4A1 is the AKS-74U, not the AK47 (the AK47 is the M16A2's). Owner's decision.
- The Mosin-Nagant extends the M24 and sets no sounds or ammunition of its own.
- Packages not exported yet and needed first: `AGP_Characters.u`, `AGP_Gameplay.u`, `AGP_Effects.u`, `Engine.u`.
  (PC2 13 Nov: exported; plus all mesh / sound packages of Urban Assault. Textures need UModel: the editor's TGA
  export leaves most of them 0-byte. Chapter 1.)

## Keeping it true

- New fact learned (an export, a disassembled function, a measurement): put it in the right chapter with its source
  and take the item off that chapter's unknown list, in the same commit as the work.
- Original files, exports and anything secret never go in here: names and numbers only.
