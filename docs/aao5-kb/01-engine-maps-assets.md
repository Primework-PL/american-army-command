# AAO5 knowledge base 01: engine, maps and assets of America's Army 2.8.5

Written 13 Nov 2026 on the MAC for the PC2 session that builds AAO5 on Unreal Engine 5.8 (`docs/AAO5-PLAN.md`).
Scope: how the original game's packages, levels, meshes, materials, effects and rendering are built, and how each
piece maps to UE5. Gameplay numbers, UI and backend are other chapters.

Marking used in this file:

- **[V]** verified here by reading the data (trial exports, game root listing, code of this repo).
- **[D]** a doc or log of this repo says so; not re-checked for this chapter.
- **[S]** stock Unreal Engine 2 knowledge (UT2003/2004 era), NOT checked against AA 2.8.5 data. Treat as a strong
  hint and confirm before relying on it.

Data sources (all local to the MAC, never in git):

- Trial exports `EXP` = `~/Documents/AAC-dev-scratch/ucc/prefix/drive_c/exp` (made 13 Nov with
  `aao285-ucc.exe Editor.BatchExportCommandlet`): `t3d/myLevel.t3d` (Urban Assault, 4,890,937 bytes, 3481 actors),
  `sm/` (705 static meshes of `M_AA2_Architectural`), `tex/` (6 TGA of the map's own package), `wav/` (116),
  `uc/` (418 class defaults of `AGP_Inventory.u`), `agp/` (245 class defaults of `AGP.u`). Script text is stripped
  in the retail packages, so `.uc` exports hold `defaultproperties` only.
- Game root `ROOT` = `~/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2/work/input-probe/raw-files`.

## 1. Packages and file types of 2.8.5

All are Unreal Engine 2 packages (same container, different extension by content). Package version 128, licensee
version 33 [D: docs/MAPS-STATUS.md, Pool Day note]. Counts and sizes of `ROOT` [V]:

| Folder | Files | Size | Extension | Holds |
|---|---|---|---|---|
| `Maps` | 83 | 1.0 GB | `.aao` | levels (AA's name for `.ut2`/`.unr`); `Urban_Assault.aao` 15,622,224 bytes, `Entry.aao` 347,806 |
| `StaticMeshes` | 60 | 343 MB | `.usx` | static meshes, `M_AA2_*` (2.x art) and `M_AAO_*` (1.x art) |
| `Textures` | 68 | 958 MB | `.utx` | textures AND material objects (Shader, Combiner, FinalBlend, TexPanner ...), `T_AA2_*`, `T_AAO_*`, `InterfaceContent`, `AAO285_Ranks` (ours) |
| `Sounds` | 57 | 828 MB | `.uax` | sounds, `S_AA2_*`, `S_AAO_*` |
| `Animations` | 17 | 208 MB | `.ukx` | skeletal meshes + animation sets, `A_AA2_*`, `A_AAO_*`, `A_AGP_Vehicles`, `A_BCT_Characters` |
| `System` | 340 | 142 MB | 27 `.u`, 55 `.dll`, 97 `.nml`, 47 `.lad`, `.ini`, `.int`, 22 `.dds` | script packages, native modules, LipSinc data (`.lad`, `.nml`), configs |
| `KarmaData` | 1 | 232 KB | `.ka` | `AAKarmaCharacters.ka` (ragdoll skeleton definitions, XML text) |
| `Movies` | 19 | 446 MB | `.bik` | Bink videos (intro, training) |
| `Music` | 2 | 13 MB | `.ogg` | `USArmyMainThemeBoostEQ256.ogg`, `EscapeAndEvade.ogg` |
| `Briefings` | 227 | 908 KB | `.txt` | mission briefing texts per map and team |
| `Help`, `Speech` | 17, 1 | 16 MB | pdf/htm, `default.xml` | manual, speech grammar |

Largest packages [V]: `M_AA2_Vehicles.usx` 91 MB, `M_AA2_Architectural.usx` 49 MB, `M_AAO_Architectural.usx` 33 MB,
`M_AA2_Equipment.usx` 25 MB, `M_AA2_ES2.usx` 23 MB; `T_AA2_Characters.utx` 129 MB, `T_AA2_FX.utx` 107 MB,
`T_AA2_Vehicles.utx` 61 MB, `T_AA2_Skins.utx` 51 MB; `A_AA2_AnimationsMil.ukx` 40 MB, `A_AA2_WeaponsUS.ukx` 28 MB,
`A_AA2_WeaponsOpfor.ukx` 12 MB, `A_AA2_CharactersUS.ukx` 11 MB, `A_AA2_CharactersOpfor.ukx` 5 MB,
`A_AA2_Weapons3P.ukx` 3.6 MB.

Script packages in `System` [V]: `Core, Engine, Editor, UnrealEd, Fire, IpDrv, UTelnet, XInterface, GamePlay`
(engine) and `AGP, AGP_AI, AGP_Armory, AGP_Characters, AGP_Effects, AGP_Game, AGP_Gameplay, AGP_Interface,
AGP_Inventory, AGP_Objects, AGP_Script, AGP_Security, AGP_UI, AGP_Utils, AGP_Vehicles, DBAuth, FSTS` (game), plus
`AAO285UI.u` (this project's own menu package, not original).

Object references everywhere have the form `Class'Package.Group.Name'` (group optional, may nest), e.g.
`StaticMesh'M_AA2_Architectural.stairs.arch2_stairs_adobe_long'`. A level is itself a package: objects embedded in
the map are `Urban_Assault.<group>.<name>` (in the T3D the level is named `myLevel` by the exporter but references
keep `Urban_Assault.`). The exporter writes one file per object named `<Group>.<Name>.<ext>`: the package name is
NOT in the file name, so export every package into its own folder.

## 2. How a level is built

An AA 2.8.5 level is a stock UE2 level with AA actor classes on top. The parts, with Urban Assault numbers [V]:

1. **BSP world ("brushes")**: 509 `Brush` actors, 386 `CSG_Add`, 122 `CSG_Subtract`, 1 without CsgOper (the red
   builder brush, ignore it). UE2 space is **solid by default** [S]: the first real brush (`Brush8`) is a
   `CSG_Subtract` box of 6656 x 6848 x 1312 UU that hollows out the play space; everything else is added into or cut
   out of that hollow, **in actor order**. The compiled result (BSP nodes, surfaces, lightmaps, zones) lives in the
   `.aao` but is NOT in the T3D: T3D carries the source brushes only.
2. **Static meshes**: 2090 `StaticMeshActor` (130 unique meshes from 10 packages) carry most of the visible detail:
   door frames, beams, stairs, windows, litter, power lines, bushes. BSP is the shell (walls, floors, roofs).
3. **Terrain**: 1 `TerrainInfo` (height map + 2 alpha-blended layers). The ground outside and between buildings.
4. **Zones and portals**: 22 `ZoneInfo` + 1 `SkyZoneInfo`; 50 portal sheets (brushes with `PolyFlags=67108873`) split
   the BSP into zones (rooms). Each zone has its own ambient light and distance fog. 36 `AntiPortalActor` are
   occluders (hide what is behind big walls).
5. **Lighting**: static, precomputed. 92 `Light` (point lights), 4 `Sunlight` (directional), per-zone ambient. The
   editor bakes lightmaps for BSP and terrain and per-vertex colours for static meshes (the
   `StaticMeshInstance'Urban_Assault.StaticMeshInstanceN'` on every mesh actor is that baked vertex-light stream;
   it is not exported in T3D) [S for the mechanism; V for the references].
6. **Projectors**: 401 `Projector` actors: textures projected onto BSP as static decals (grime strips along wall
   bases, cracks).
7. **Sky**: a small "sky box" room far outside the map (around X=17500, Y=-13200) containing a `SkyZoneInfo`, sky
   dome/star-sheet static meshes and the `AGP_Sun` actor. The engine draws that room first from the SkyZoneInfo's
   position with the player's rotation, then the world on top wherever a surface has the FakeBackdrop flag
   [S for the mechanism; V for the actors and for flag 0x80 on the outer shell polygons].
8. **Gameplay actors**: player starts (26), objectives (2 PvP + 40 ES2), volumes (blocking 73 + 8, comm 71, physics
   19, ladder 4), movers (4 doors), ambient sounds (16), viewpoints (5), scripted triggers.

There are NO `Emitter` (particle) actors, no `xProcMesh`/water, no `FluidSurfaceInfo`, no `DecoLayers` and no
`MovableStaticMesh` in Urban Assault [V]. Other maps do use them (see sections 5 and 8).

### Units, axes, rotations

- **Length**: the plan's factor is 52.5 UU per metre (1 UU = 1.905 cm), so UE5 cm = UU x 1.905.
  Evidence [V]: `Weapon_M16A2_Rifle.TraceDist=31500` = 600 m (`EXP/uc/Weapon_M16A2_Rifle.uc`); a human cylinder of
  `CollisionRadius 22 / CollisionHeight 49` (half height; `EXP/agp/CubeMapMaker.uc`, and 49 in `AAGameplay.uc`)
  = 98 UU = 1.87 m tall; doorway mesh `arch2_doors_mudbrick_doorway_a` is 96 x 133 UU = 1.83 x 2.53 m; wall brushes
  are 240 UU per storey = 4.57 m (the game's architecture is oversized, as in every UE2 game); `fRunSpeed 220` =
  4.19 m/s, `fWalkSpeed 120` = 2.29 m/s. Confidence: high that 52.5 is the intended scale (UE2's 1 UU = 0.75 inch
  convention [S]); the pawn's own CollisionRadius/Height are NOT in the `AGP_Pawn.uc` export (inherited or native),
  so the 22/49 pair is indirect.
- **Axes**: UE2 and UE5 are both left-handed, Z up, X forward [S]. No axis flip between the two: only the uniform
  scale. A flip (negate Y, reverse triangle winding) is needed only when passing through a right-handed format
  (OBJ, FBX, Blender).
- **Rotation**: integers, 65536 = 360 degrees, `Rotation=(Pitch=..,Yaw=..,Roll=..)`. Degrees = value x 360 / 65536.
  Values are not normalised: `Yaw=147456` (= 2.25 turns = 90 degrees) and `Yaw=65536` (= 0) both occur [V]. Take
  modulo 65536. Same order and meaning as UE5 `FRotator(Pitch, Yaw, Roll)` [S].
- **T3D prints only values that differ from the class default.** A missing `Rotation` means (0,0,0); a missing
  member inside a struct means that member's default: `DrawScale3D=(X=1.001000)` is (1.001, 1, 1), `(Y=0.5)` is
  (1, 0.5, 1), NOT zeros [V: both forms occur; S for the rule]. A missing `DrawScale` is 1.
- Final actor scale = `DrawScale` x `DrawScale3D` (per axis). 4 of 2090 mesh actors have a negative component
  (mirrored mesh: winding flips) [V].

## 3. T3D formats, with excerpts and UE5 mapping

### 3.1 File frame

`Begin Map`, then one `Begin Actor Class=<Class> Name=<Name> ... End Actor` block per actor with one
`Property=Value` per line, then an empty `Begin Surface / End Surface` and `End Map`. ASCII (Latin-1), CRLF. Every actor carries bookkeeping that the importer should ignore: `Level=`, `Region=(Zone=..,
iLeaf=..,ZoneNumber=..)` (which BSP zone the actor sits in: useful to know a light's zone), `Tag=`,
`PhysicsVolume=`, `ColLocation=`, `Touching(n)=`, `Base=`, `RelativeLocation=`, `bIsLocal`, `bLightChanged`,
`bSelected`. `Group="None,Lights"` is the editor group list (useful as a layer name in UE5).

### 3.2 LevelInfo

```
    Title="Urban Assault"
    RadarMapImage=Texture'T_AAO_Maps.SAI.t_maps_sai_urban_assault'
    RadarMapOffset=(X=34.000000,Y=50.000000)
    RadarMapSize=3000.000000
    SkinSetFriendly=SKINS_Desert
    SkinSetEnemy=SKINS_OpInfantry
    MeshEnemy=MESH_OpInfantry
    TeamName(0)="ASSAULT WEST"
    bTeam0HasNVGs=False
```

Also `WeaponSkinSetFriendly=WSKINS_Desert`, `TeamName(1)="ASSAULT EAST"`, `bTeam1HasNVGs=False`.

UE5: world settings + a data asset for the map (radar image and its offset/size for the in-game map, uniform set
per map, team names, night vision off).

### 3.3 StaticMeshActor (2090)

```
Begin Actor Class=StaticMeshActor Name=StaticMeshActor647
    StaticMesh=StaticMesh'M_AA2_Architectural.clothes-line.arch2_clothesline_clothesline3a'
    Location=(X=-714.000000,Y=-2656.000000,Z=496.000000)
    Rotation=(Yaw=98304)
    StaticMeshInstance=StaticMeshInstance'Urban_Assault.StaticMeshInstance363'
    DrawScale3D=(X=1.001000)
    Skins(1)=Shader'T_AA2_Skins.clothesline.skins2_clothesline_clothesline3a_s'
    Skins(2)=Shader'T_AA2_Skins.clothesline.skins2_clothesline_clothesline2a_s'
End Actor
```

How often each property appears in Urban Assault [V]: `Rotation` 1934, `DrawScale3D` 821, `DrawScale` 462,
`Skins(n)` 176 lines, `bShadowCast=False` 404, `bUnlit=True` 16, `bSpecialLit=True` 42, `AmbientGlow` 51,
`NV_AmbientGlow` 463 (night-vision glow, AA specific), `AmbientSound` 12 (a mesh can be a sound source: the hissing
lanterns), collision switches: `bBlockActors=False` 952, `bCollideActors=False` 663, `bBlockKarma=False` 800,
`bBlockZeroExtentTraces=False` 653 (bullets/line traces pass), `bBlockNonZeroExtentTraces=False` 671 (players pass),
`bBlockBulletTraces=False` 653, `bBlockCoronaTraces=False` 781, `bBulletPenetration=True` 443 (AA: bullets go
through, e.g. wooden doors and boards), `bBulletRicochet=True` 35, `SurfaceType` 2.

UE5 mapping: `AStaticMeshActor`; location x 1.905; rotation x 360/65536; scale = DrawScale x DrawScale3D;
`Skins(n)` = material override for material slot n (slots not listed keep the mesh's own material). Collision:
roughly 950 of 2090 are decoration with no player collision: carry `bBlockActors`/`bCollideActors` over as the
collision preset (NoCollision / block-all), and the two trace flags as separate channels (player movement vs
bullets). `bBulletPenetration` belongs in the weapon penetration system (physical material), not in geometry.
Because one mesh is placed hundreds of times (`Arch2_Beam_wood_beaten_five` 441, `fol_bush_desertplant01` 270,
`arch_windowframe_boarded` 159, `ext_litter_garbage` 149), use instanced static meshes per mesh after import.

### 3.4 Static mesh T3D (`EXP/sm/*.t3d`)

```
Begin StaticMesh Name=arch2_stairs_adobe_long
    Version=2.000000 BoundingBox.Min.X=-0.000000 BoundingBox.Min.Y=-480.000000 BoundingBox.Min.Z=0.000001 BoundingBox.Max.X=128.000000 BoundingBox.Max.Y=-29.198999 BoundingBox.Max.Z=240.416000
    Begin Triangle
        Texture T_AA2_Brick.Wall.brk2_wall_oldbrown_longstairs
        SmoothingMask 2
        Vertex 0 45.660801 -29.875401 17.212299 0.977634 0.636890
        Vertex 1 45.039902 -32.054699 28.241600 0.955932 0.641656
        Vertex 2 -0.000000 -29.266399 17.187000 0.977669 0.987421
    End Triangle
    ...
End StaticMesh
```

Facts [V]:

- One `Triangle` block per triangle, no shared vertex list. `Vertex <index> <x> <y> <z> <u> <v>`: position in UU,
  one UV set (0..1 = one texture repeat, may exceed the range for tiling).
- `Texture` = full name of the material on that triangle (it can be a Texture or a Shader etc., the class is not
  written). The mesh's material slots are the distinct `Texture` values; **the slot ORDER (what `Skins(1)` means)
  is not written explicitly**: assume order of first appearance and confirm on one mesh (see section 8).
- `SmoothingMask` = 32-bit smoothing-group bit mask, 3ds Max style (1, 2, 4 ... and combined values; 0 = faceted;
  -2147483648 = bit 31). Two adjacent triangles share a smooth normal when their masks have a common bit. No
  normals are stored: build them from the masks.
- Winding: `cross(v1-v0, v2-v0)` points INTO the solid (checked on the 88 triangles of
  `Arch2_Beam_wood_beaten_five`): clockwise front faces in the left-handed system, the Direct3D default. Reverse the
  order when writing OBJ/FBX with Y negated.
- NOT in this format: collision primitives (Karma hulls, simplified collision model), vertex colours, a second UV
  set, LODs, per-material flags (`EnableCollision`, two-sided). 6 of 705 files are empty shells with only a bounding
  box (`Pipes.pipe_straight_segment_64/128/256` and the `Pipes_low` copies): those meshes failed to export.
- 705 meshes = 222,475 triangles, 71 MB of text. Largest: `buildinghusk1.husk1` 6.5 MB. Groups by count: buildings
  72, misc 70, Windows 53, doors 48, buildinghusk1 48, beams 33, arches_pillars 31, stairs 28, fence 24 ...

UE5 mapping: convert to FBX/OBJ per mesh (one material slot per distinct Texture, smoothing groups to normals),
import as `UStaticMesh` with scale 1.905. Collision in the original is per-triangle against the render mesh unless
the mesh has its own collision model [S]; for 1:1 movement use "complex as simple" collision on the imported mesh
first, then compare with the MAC's live-engine dump.

### 3.5 Brush (BSP source, 509)

```
Begin Actor Class=Brush Name=Brush8
    CsgOper=CSG_Subtract
    MainScale=(SheerAxis=SHEER_ZX)
    PostScale=(SheerAxis=SHEER_ZX)
    Location=(X=-3296.000000,Y=-3232.000000,Z=-96.000000)
    Begin Brush Name=Model9
       Begin PolyList
          Begin Polygon Texture=Engine.DefaultTexture Flags=4194432 Link=0
             Origin   -04096.000000,-04096.000000,-04096.000000
             Normal   -00001.000000,+00000.000000,+00000.000000
             TextureU +00000.000000,+00001.000000,+00000.000000
             TextureV +00000.000000,+00000.000000,-00001.000000
             Vertex   -03328.000000,-03248.000000,-04096.000000
             ... (4 Vertex lines)
          End Polygon
          ...
       End PolyList
    End Brush
    Brush=Model'Urban_Assault.Model9'
    PrePivot=(X=..,Y=..,Z=..)
End Actor
```

Facts [V unless marked]:

- Polygons are convex, 3+ vertices, in brush-local space. World position = `Location + (Vertex - PrePivot)`.
  In Urban Assault EVERY brush and volume has identity `MainScale`/`PostScale` (the `SheerAxis=SHEER_ZX` text is
  just the default struct) and NO `Rotation`: no brush is rotated or scaled. That makes conversion simple here; other
  maps may differ.
- 3885 polygons in the file (all brush-based actors together); polygon header variants: `Texture=.. Link=n` 2759,
  `Link=n` only (no texture: volumes) 1050, with `Flags=` 64, with `Item=Sheet` 50 (portal sheets).
- Texture mapping is planar: for a point P on the polygon, `u = dot(P - Origin, TextureU) / texWidth`,
  `v = dot(P - Origin, TextureV) / texHeight` (in texels before the division) [S]. `TextureU`/`TextureV` length is
  the scale: length 1 = 1 texel per UU, length 2 = texture drawn at half size (values 1, 2, 4 and 0.5 occur).
  Panning is folded into `Origin`: there are no `Pan` lines in this file.
- `Flags` = UE2 PolyFlags bit mask [S for bit names]: values present: `67108873` on the Brush actor and
  `67109129` on its polygon = 0x4000009 / 0x4000109 = Portal | NotSolid | Invisible (| TwoSided): the 50 zone portal
  sheets, textured `T_AA2_Editor.Generic.ED_gen_ZonePortal`; `4194432` = 0x400080 = Unlit | FakeBackdrop (6 polygons:
  the faces of the big subtract box, where the sky shows); `4194304` = Unlit (6); `134217728` = 0x8000000 = AntiPortal (2).
- 33 distinct textures on BSP. Most used: `T_AA2_Brick.Trim.brk2_trim_desert02a` 413 polygons,
  `T_AA2_Brick.Wall.brk2_wall_mudbrick01_a` 292, `brk2_wall_stucco_brick08_a` 291, `brk2_wall_stucco_brick06_b` 247,
  `T_AA2_Terrain.Sand.ter2_sand_pebbles` 221, `brk2_wall_oldbrown_wall` 197, `Engine.DefaultTexture` 115 (hidden or
  never seen faces), `T_AA2_Wood.Wall.wd2_wall_chipped_moldy` 102, `T_AA2_Tile.Floor.til_flr_cer01_white_b` 83.
- Per-surface lightmap scale and other surface properties set after the build are not in the T3D (`Begin Surface /
  End Surface` is empty).

UE5 mapping: BSP has no good equivalent. Convert to static mesh. Route A of the plan (rebuild CSG from these
brushes in order: subtract-first world) gives geometry but must reproduce UE2's CSG exactly; route B (dump the built
BSP surfaces from the live engine on the MAC) gives the exact triangles the game draws and collides with, including
the texture mapping. Portal sheets and invisible polygons must be dropped from render and collision.

### 3.6 Volumes (brush-shaped, no texture)

`BlockingVolume` 73, `PlayerBlockingVolume` 8, `CommVolume` 71, `PhysicsVolume` 19, `LadderVolume` 4. Same
`Begin Brush / PolyList` body as a Brush, polygons without `Texture=`; position rule identical.

```
Begin Actor Class=BlockingVolume Name=BlockingVolume81
    Group="None,blocking_volumes"
    Location=(X=400.000000,Y=2544.000000,Z=156.000000)
    Begin Brush Name=Model688 ... End Brush
    PrePivot=(X=267.000000,Y=-403.000000,Z=8.000000)
    bBlockBulletTraces=False
End Actor
```

- `BlockingVolume`: invisible collision. 6 have `bBlockBulletTraces=False` (players blocked, bullets pass), 3 have
  `bOnlyAffectPawns`. Groups name their purpose: `blocking_volumes`, `cloths_line_blocking`,
  `telephone_pole_blocking_volume`. UE5: `ABlockingVolume` or a convex collision-only mesh, with the bullet channel
  open where the flag says so.
- `PlayerBlockingVolume`: blocks players only [S]. UE5: blocking volume on the pawn channel only.
- `CommVolume` (AA): names a place for radio/location messages: `LocationName="Delta building courtyard"`,
  optional `LocationPriority`. UE5: a trigger volume with a name (HUD location text).
- `PhysicsVolume`: 18 small ones with `TerminalVelocity=500`, `bPushPawnOff=True`, `fPushPawnOffMag=10000`,
  `NextPhysicsVolume=...` (group `physics_volume`): they push a soldier off places he must not stand on. One huge
  one (`FireDamageVolumes`): `DamagePerSec=250`, `DamageType=Class'AGP.AGP_FellDamage'`, `bPainCausing=True`,
  `bDestructive=True`, `bNoInventory=True`: the kill floor around the map. UE5: `APainCausingVolume` / KillZ and a
  small custom push volume.
- `LadderVolume` + `Ladder`: the volume is the climbable space; `WallDir=(Yaw=-16384)` is the direction to the wall
  (absent = yaw 0), `ClimbSound=CSOUND_Wood`, `LocationName=".."`, `bAutoPath=False`. `Ladder` actors (8 = 2 per
  volume, bottom and top) are navigation points for AI: `MyLadder=LadderVolume'..'`. UE5: a custom ladder volume with
  a facing direction; the `Ladder` points are only needed for bots. LadderVolume also repeats fog values
  (`DistanceFogColor/Start/End`, `NV_DistanceFog*`): PhysicsVolume can override fog [S]; ignore.

### 3.7 Light (92)

```
Begin Actor Class=Light Name=Light59
    LightHue=28
    LightSaturation=62
    LightBrightness=90.000000
    LightRadius=4.000000
    bCorona=True
    fCoronaMaxVisDistance=100.000000
    Group="None,Lights,StaticMesh_HangingLanternCorona"
    Location=(X=-522.600586,Y=-922.361816,Z=337.638062)
    Rotation=(Pitch=-13312,Yaw=49152)
    DrawScale=0.200000
    Skins(0)=Texture'T_AA2_FX.Coronas.fx_cor_01'
End Actor
```

Values in Urban Assault [V]: `LightBrightness` 6..128 (most 8..36; lanterns 85..90; two fill lights 128);
`LightRadius` 32 (38 lights), 25 (13), 16 (6), 4 (6), 8 (3), absent on 26 (= class default); `LightHue/Saturation`
28/62 on 19 lights (warm lantern), 37/186 and 44/210 on 3 each; absent on the rest (= default); `bSpecialLit=True`
13; `bCorona=True` 6 with `Skins(0)=Texture'T_AA2_FX.Coronas.fx_cor_01'` (19 lights carry the corona skin);
`bActorShadows=False` 7. No `LightEffect`, `LightType`, `LightCone` or `bDynamicLight` anywhere: all are steady
omnidirectional static lights.

Meaning [S]: colour is HSV with `LightHue` 0..255 around the wheel (0 red, 85 green, 170 blue),
`LightSaturation` 0..255 **inverted** (255 = white, 0 = fully saturated), value = `LightBrightness/255`. World
radius = `25 x (LightRadius + 1)` UU: radius 32 = 825 UU = 15.7 m, radius 4 = 125 UU. Falloff is roughly linear to
zero at the radius, no inverse-square. Class defaults (not in our exports): brightness 64, hue 0, saturation 255,
radius 64. `bSpecialLit` lights only light surfaces/actors that are also `bSpecialLit` (42 meshes, 4 movers here):
a light-channel mechanism. `bCorona` draws the `Skins(0)` texture as a camera-facing glow at the light, sized by
`DrawScale`, faded by `fCoronaMaxVisDistance` / `fCoronaNearClampDistance` / `MinCoronaSize` (the `f...` ones are AA
additions).

UE5 mapping: `APointLight`, colour from HSV as above, `AttenuationRadius` = 25 x (R + 1) x 1.905 cm, inverse-square
falloff OFF with exponent near 1-2 to imitate the UE2 falloff if the original look is wanted; intensity has no
formula: calibrate one lantern room against a 2.8.5 screenshot and scale the rest by `LightBrightness`. Hue 28 /
sat 62 is a warm orange-yellow (about 39 degrees hue, 76 % saturation). `bSpecialLit` -> lighting channels. Corona ->
a small billboard / lens-flare material on the lantern.

### 3.8 Sunlight (4)

```
Begin Actor Class=Sunlight Name=Sunlight5
    LightHue=44
    LightSaturation=210
    LightBrightness=190.000000
    Location=(X=-2817.856689,Y=3482.290527,Z=1019.441528)
    Rotation=(Pitch=-27000,Yaw=9240,Roll=-416)
    DrawScale=5.000000
End Actor
```

Directional light; it lights the zone it stands in [S], which is why there are 4: one in the outdoor zone
(`ZoneInfo13`, brightness 190, hue 44, sat 210 = slightly warm) and three copies in separate zones (brightness 192,
default colour, same direction). Direction = the actor's forward (X) axis: pitch -27000 = -148.3 degrees, yaw 9240
= 50.8 degrees. A pitch beyond -90 flips over: this equals yaw 230.8, pitch -31.7 degrees: **the sun is 31.7
degrees above the horizon** and the light travels toward yaw 230.8 (so the sun stands in the direction of yaw 50.8)
[V for the numbers; S for forward-axis convention; check against shadows in a 2.8.5 screenshot]. UE5: one
`ADirectionalLight` with that rotation.

### 3.9 ZoneInfo (22) and SkyZoneInfo (1)

```
Begin Actor Class=ZoneInfo Name=ZoneInfo13
    bTerrainZone=True
    bDistanceFog=True
    Terrains(0)=TerrainInfo'Urban_Assault.TerrainInfo1'
    AmbientVector=(X=0.301471,Y=0.346869,Z=0.393888)
    AmbientBrightness=74
    AmbientHue=142
    AmbientSaturation=175
    DistanceFogColor=(B=150,G=150,R=150)
    DistanceFogStart=0.000000
    DistanceFogEnd=6000.000000
End Actor
```

- One ZoneInfo per BSP zone (a zone = a region closed by walls and portal sheets). The outdoor zone is
  `ZoneInfo13` (zone number 1): ambient 74 with hue 142 / saturation 175 (a cool blue-grey fill: sky light), and it
  owns the terrain. The 21 indoor zones have ambient 2..12 (nearly black: interiors are lit by their lights and by
  what the lightmap carries), hue default or 255.
- **Fog is the same in all 22 zones**: linear distance fog, colour RGB (150,150,150), start 0, end 6000 UU
  (= 114 m). With start 0 the whole scene is greyed with distance: this is a large part of the "washed-out" original
  look. SkyZoneInfo: fog end 3000.
- `AmbientVector` looks like the editor's precomputed RGB of the HSV triple [V: present on 21 zones; meaning not
  confirmed].

UE5 mapping: zones themselves -> nothing (UE5 needs no zones; optionally precomputed visibility or just occlusion
culling). Ambient -> `ASkyLight` (outdoor colour) plus low indirect; per-room ambient -> post-process volumes or
simply Lumen. Fog -> `AExponentialHeightFog`; to match the original 1:1 use a post-process/material linear fog with
start 0 and end 6000 x 1.905 = 11430 cm, colour (150,150,150)/255 in sRGB. The far clip of the original also sits
at the fog end [S].

### 3.10 TerrainInfo (1)

```
Begin Actor Class=TerrainInfo Name=TerrainInfo1
    TerrainMap=Texture'Urban_Assault.heightmaps.TerrainHeightmap'
    TerrainScale=(X=48.000000,Y=48.000000,Z=48.000000)
    Layers(0)=(Texture=Texture'T_AA2_Terrain.grass.ter_grass_c',AlphaMap=Texture'Urban_Assault.Alphamaps.AlphaLayer2',UScale=4.000000,VScale=4.000000,bLayerFlag=1,TerrainMatrix=(...))
    Layers(1)=(Texture=Texture'T_AA2_Terrain.Sand.ter2_sand_pebbles',AlphaMap=Texture'Urban_Assault.Alphamaps.AlphaLayer',UScale=4.000000,VScale=4.000000,bLayerFlag=1,TerrainMatrix=(...))
    QuadVisibilityBitmap(2)=-1024
    QuadVisibilityBitmap(3)=255
    ...
    EdgeTurnBitmap(255)=4
    Location=(X=32.000000,Y=32.000000,Z=32.000000)
    Rotation=(Yaw=-392)
    DrawScale=5.000000
End Actor
```

- `TerrainMap`: a 16-bit greyscale height texture (format G16) embedded in the map package. **The TGA export of it
  is a 0-byte file** (`EXP/tex/heightmaps.TerrainHeightmap.tga`): the batch exporter cannot write G16 as TGA [V].
  Export it another way (UnrealEd "export" to BMP 16-bit / UModel / live-engine dump). Size: the two alpha maps
  are 128 x 128 [V]; `QuadVisibilityBitmap` indices run to 511 = 16384 bits = 128 x 128 quads [V], so the height
  map is 128 x 128 (or 129).
- `TerrainScale` 48 UU per quad in X/Y: 128 x 48 = 6144 UU across (117 m), matching the 6656 x 6848 hollow.
  Height [S]: `z = Location.Z + (h16 - 32768) x TerrainScale.Z / 256`; the grid is centred on `Location`.
  The actor `Rotation` (Yaw -392 = -2.15 degrees) and `DrawScale=5` are editor leftovers on an Info actor and
  probably do not transform the terrain: NOT verified, check against player-start Z values (starts stand on the
  terrain at Z about 89..110).
- `Layers(n)`: drawn bottom to top; each = a tiling texture + an alpha map (how much of this layer shows) +
  `UScale/VScale` (texture repeats every 4 quads here; exact unit [S]) + rotation/pan (not used here). Layer 0 grass
  (`ter_grass_c`), layer 1 sand with pebbles on top.
- `QuadVisibilityBitmap`: 1 bit per quad, 32-bit signed ints, 0 bit = hole in the terrain (378 of 512 words are not
  all-ones here: big areas are cut out where buildings and BSP floors stand). `EdgeTurnBitmap`: 1 bit per quad =
  the diagonal of that quad is flipped.
- `DecoLayers` (grass/rock decoration meshes scattered by a density map): none in Urban Assault.

UE5 mapping: `ALandscape` from the 16-bit height map with X/Y scale 48 x 1.905 = 91.44 cm per quad and Z scale so
that the full 16-bit range = 256 x 48 x 1.905 cm; landscape layers from the two alpha maps; visibility mask from
the bitmap (landscape hole material). For 1:1 collision in the graybox a plain static mesh generated from the
height map (with the same diagonal per quad and the holes) is safer than Landscape, whose size rules (63/127/255
quads per component) force resampling.

### 3.11 Projector (401)

```
Begin Actor Class=Projector Name=Projector96
    ProjTexture=Texture'T_AA2_FX.Projector.fx2_proj_floortrimA'
    FOV=15
    MaxTraceDistance=196
    bProjectTerrain=False
    bProjectStaticMesh=False
    bProjectParticles=False
    bProjectActor=False
    bLevelStatic=True
    Location=(X=-1173.500732,Y=1391.469604,Z=266.650360)
    Rotation=(Yaw=65536,Roll=32768)
    DrawScale=0.750000
End Actor
```

All 401 are static (`bLevelStatic`) and project **onto BSP only** (terrain, static mesh, particles, actor all
off; `bProjectBSP` is at its default, true [S]). Textures: `fx2_proj_floortrimA` 359 (a dirt band along the foot of
walls), `fx2_proj_cracks` 27, `fx_proj_Grime01` 12, `fx2_proj_rocks` 3. `FOV` 15 (279), 5 (41), absent = 0 =
orthographic (81). `MaxTraceDistance` 196 typical (depth of the projection box along the actor's X axis).
`DrawScale` 0.75 typical: footprint = texture size x DrawScale in UU for FOV 0, widening with distance for FOV > 0
[S]. Blend mode is not written = class default, which in stock UE2 is modulate (multiply: darkens) [S]; none of
these override `FrameBufferBlendingOp`/`MaterialBlendingOp`.

UE5 mapping: `ADecalActor` with a multiply-style (DBuffer / "Stain") decal material; decal box = footprint x
MaxTraceDistance, forward = actor X. Because they only hit BSP, restrict them to the BSP-derived mesh (decal
receiving off on props) or they will stain props the original leaves clean. In the new look (M4) most are replaced
by material detail anyway.

### 3.12 AntiPortalActor (36)

```
Begin Actor Class=AntiPortalActor Name=AntiPortalActor30
    Location=(X=192.000000,Y=832.000000,Z=256.000000)
    AntiPortal=ConvexVolume'Urban_Assault.ConvexVolume1'
End Actor
```

An invisible convex occluder: the renderer skips everything fully behind it. The `ConvexVolume` geometry is not in
the T3D (21 have the reference, 15 have nothing). UE5: nothing. Hardware occlusion / Nanite / HLOD do this job.

### 3.13 Mover (4, the doors)

```
Begin Actor Class=Mover Name=Mover3
    bTwoWayMover=True
    OpeningSound=Sound'S_AA2_Foley.doors.doorcreak'
    bUsePartialSounds=True
    KeyRot(1)=(Yaw=-16384)
    KeyRot(2)=(Yaw=16384)
    BasePos=(X=-376.000000,Y=-374.000000,Z=225.000000)
    BaseRot=(Yaw=-16384)
    StaticMesh=StaticMesh'M_AA2_Doors.wood.door_wood_desert03'
    InitialState="UseControl"
    bBlockBulletTraces=False
    bBulletPenetration=True
End Actor
```

A keyframed static mesh: key 0 = closed (`BasePos`/`BaseRot`), `KeyRot(n)`/`KeyPos(n)` are offsets relative to
the base. Here: a wooden door, opened by the Use key (`UseControl`), swinging 90 degrees either way
(`bTwoWayMover`, AA: opens away from the player), with partial-open sounds (AA doors can be opened slowly/partly).
`MoveTime` etc. are at class defaults (not exported). Bullets pass through it (penetration). UE5: a door actor
(timeline on a hinge), replicated, with the same sounds. The 4 movers are at (-376,-374,225), (-764,-1162,224),
(996,1450,224), (1146,1060,224). The other 57 `doors_wood_old` are plain static meshes (fixed, open or shut).

### 3.14 AmbientSound (16)

```
Begin Actor Class=AmbientSound Name=AmbientSound3
    AmbientSound=Sound'S_AAO_Lvl_CampMackall.hummer.Hummer_Idle'
    Location=(X=-1007.442139,Y=2650.452148,Z=103.000000)
    SoundVolume=255
    SoundRadius=120.000000
End Actor
```

Looping positional sound. `SoundVolume` 0..255, `SoundRadius` in UE2 sound units (NOT plain UU: the audible
distance is a multiple of it; factor not verified, see section 8). Urban Assault: 6 x `Muffled_Howitzer1`, 4 x
distant machine guns, 3 x F-16 pass-by, 1 helicopter (radius 512..1024: whole-map war ambience) and 2 x Humvee idle
(radius 120) at the defence spawn. UE5: `AAmbientSound` with attenuation.

### 3.15 Player starts (26)

```
Begin Actor Class=ClassRiflemanPS Name=ClassRiflemanPS5
    RemoveClassInventory(0)=Class'AGP_Inventory.Throw_M67_Frag'
    bSinglePlayerStart=False
    fBaseScore=290.000000
    bFTLeader=True
    FireTeam=FTEAM_Charlie
    ProxyTag="ASSAULT_Charlie_FTL"
    Group="None,Team1Playerstarts"
    Location=(X=1012.280029,Y=-2252.872070,Z=97.606194)
    Rotation=(Yaw=16384)
End Actor
```

The start's CLASS is the soldier class: `ClassRiflemanPS` (M16A2) 18, `ClassAutomaticRiflemanPS` (M249) 4,
`ClassSniper24PS` (M24) 4: 13 per team = 9 riflemen + 2 SAW + 2 snipers. Each start is one named slot in the squad:
`FireTeam` (Alpha..Delta), `bSquadLeader` (1 per team), `bFTLeader` (4 per team), `ProxyTag`
(`ASSAULT_SL`, `ASSAULT_Alpha_1`, `DEFENSE_Bravo_FTL` ...), `fBaseScore`. `AddedInventory(n)` /
`RemoveClassInventory(n)` change the class loadout per slot (here: remove 3 frag grenades from riflemen; snipers
get 2 stun + 1 frag and lose the smoke). **Team**: `TeamNumber=1` on the 13 `DEFENSE_*` starts (north, Y about
+2300..2540); absent (= 0) on the 13 `ASSAULT_*` starts (south-east, X about 1000..1230, Y about -2030..-2325).
Careful: the editor GROUP names are the other way round (`Team0Playerstarts` holds TeamNumber 1). Z is the pawn
centre (about 98 UU ground level + half height). UE5: `APlayerStart` subclasses with team, class and slot data.

### 3.16 Objectives

```
Begin Actor Class=AGP_ActivatedObjective Name=AGP_ActivatedObjective1
    fTimeToTrigger=10.000000
    bRequiredToWin=True
    bTakeTurns=True
    AttackDescription="Secure Eastern cargo"
    Score_AssaultPlayer=30
    ObjectiveTag="secondary"
    Location=(X=933.787109,Y=1131.112305,Z=252.000000)
    CollisionRadius=55.000000
    CollisionHeight=20.000000
End Actor
```

Also `AccomplishMessage`, `DefenseDescription`, `FailedDefenseMessage`, `Score_AssaultHelper=50`,
`Score_DefenderKill=50`, `bHidden=True`. Two PvP objectives, both `bRequiredToWin`, both need 10 s of holding Use inside a cylinder of radius 55 / half
height 20: "Eastern cargo" at (933.8, 1131.1, 252) and "Western cargo" at (-476.2, -941.2, 250) with `HUDLetter=1`.
The 40 `AGP_CoopESSObjective`, 37 `FlagMeshActor`, 7 `ScriptedTrigger` (`Action_ES2_SetupObjs`) and 3 `ES2Trigger`
belong to the ES2 ("Every Soldier a Sensor") side mode: reportable objects (crates, pagers, bomb material) picked at
random per round. Out of scope for Alpha 1: skip them on import, but note they are `bIsLocal` actors sharing the
map.

### 3.17 AGP_Viewpoint (5)

```
Begin Actor Class=AGP_Viewpoint Name=AGP_Viewpoint1
    Description="Eastern Objective"
    Location=(X=1905.322876,Y=-726.205078,Z=435.310303)
    Rotation=(Pitch=-1464,Yaw=86272)
End Actor
```

Fixed spectator cameras. These are the plan's five comparison views (M0 "done when").

| Description | Location (UU) | Pitch | Yaw | Yaw in degrees (mod 360) |
|---|---|---|---|---|
| Eastern Objective | 1905.3, -726.2, 435.3 | -1464 | 86272 | 113.9 |
| Golf alley | -1209.4, -1531.7, 384.4 | -1092 | 82056 | 90.7 |
| Hotel alley | 9.6, 1778.4, 363.2 | -1012 | 114576 | 269.4 |
| India alley | 1596.2, 1633.2, 381.4 | -1092 | 114928 | 271.3 |
| Western Objective | -1914.2, -26.0, 408.3 | -1628 | 60172 | 330.5 |

### 3.18 AGP_Sun (1)

In the sky box. 13 `LensFlares(n)=(LensFlareMaterial=Texture'T_AA2_FX.sunflares.sunflareA', LensFlareColor=..,
LensFlareOffset=.., LensFlareRadius_Min/Max=..)`, `WhiteOutColorAndAlpha`, `AngleToStartWhiteOut=55`,
`AngleToStartLensFlares=60`, `SunIntensityColorScalar=(B=117,G=186,R=255)`, `Skins(0)=Texture'T_AA2_FX.Corona.fx2_cor_05'`.
AA's own sun: a glare sprite, a lens-flare chain along the screen axis and a white-out when looking into it. UE5:
directional light's sun disc + lens flare / bloom post-process.

## 4. Materials and textures as the game uses them

- A "material" in UE2 is any object derived from `Material`: a plain `Texture`, or a small node object that
  references other materials. They all live in `.utx` packages (or embedded in a map) and are referenced the same
  way. In Urban Assault's T3D the references by class are: `Texture` 611, `Shader` 10, `ColorModifier` 1 [V]. Static
  meshes name their materials inside the `.usx` (the `Texture` line of each triangle, which may be any material
  class: names ending `_shdr` or `_s` are Shaders, e.g. `T_AA2_Metal.Pipes.met2_pipes_rust_b_shdr`) [V for names].
- The UE2 material node classes [S], all seen in this project's work on the engine [D: DEVICE-LOG 4 Nov radar entry
  for TexRotator/TexScaler/TexPanner; DEVICE-LOG 3 Nov..9 Nov menu entries for FinalBlend/ConstantColor; Shader and ColorModifier seen in the Urban Assault T3D; the rest is [S]]:
  - `Shader`: Diffuse, Opacity (alpha source), Specular + SpecularityMask, SelfIllumination + mask, Detail,
    OutputBlending (normal / masked / modulate / translucent / additive), TwoSided. **No normal maps, no per-pixel
    lighting**: "specular" is an added or environment-mapped texture.
  - `Combiner`: two inputs combined by an operation (multiply, add, alpha-blend with mask ...).
  - `FinalBlend`: sets the frame-buffer blend (overwrite, modulate, alpha blend, alpha-modulate, translucent,
    darken, brighten, invisible), Z write/test, two-sided, alpha test + ref.
  - Modifiers: `TexPanner` (scroll), `TexRotator`, `TexScaler`, `TexOscillator`, `TexEnvMap` (sphere/cube
    environment coordinates), `ColorModifier` / `ConstantColor` (tint), `TexCoordSource`, `OpacityModifier`.
  - `Texture` itself has flags: `bMasked` (1-bit alpha test), `bAlphaTexture` (blend by alpha), `bTwoSided`,
    `Detail` (a detail texture multiplied in at close range), `UClampMode/VClampMode`, `LODSet`, and for animated
    textures `AnimNext` / `MaxFrameRate`. Fire.u adds procedural textures (`FireTexture`, `WaveTexture`,
    `WetTexture`): Fire.dll registers 7 native classes [D: docs/FIRE-STARTUP.md].
  UE5 mapping: one master material with parameters (diffuse, opacity mask, emissive, tint, UV pan/rotate/scale,
  blend mode) covers nearly all of it; build material instances by reading each Shader/Combiner/FinalBlend object's
  properties. Those properties are NOT in the exports yet: export them with
  `BatchExportCommandlet <pkg>.utx Shader t3d` / `Combiner` / `FinalBlend` / `TexPanner` etc. (untested, section 8).
- Texture pixel formats the game hands to Direct3D (the set our D3D9 layer had to implement, nothing else was
  ever requested) [V: `work/input-probe/d3d-resources.mjs` TEXTURE_FORMATS]: `DXT1`, `DXT3`, `DXT5`
  (the bulk of world textures), `A8R8G8B8`, `X8R8G8B8`, `R5G6B5`, `A1R5G5B5`, `A4R4G4B4`, `A8`, `L8`, `A8L8`.
  Textures come with their own mip chains; sizes are powers of two, up to 4096 advertised
  [V: `work/input-probe/d3d-caps.mjs`], typical world textures 256..1024 [not measured].
- In-package texture formats [S]: DXT1/3/5, RGBA8, P8 (palettised), L8, G16 (16-bit: terrain height maps). The
  BatchExport `Texture tga` path writes 32-bit TGA; in the trial 2 of 6 came out as **0-byte files**: the G16 height
  map and `del.sfblizzard_window_a` [V: EXP/tex]. Expect failures in every texture package; UModel (exports
  DXT/G16 to PNG/TGA) is the second path, the MAC's live engine the third.
  **Confirmed on PC2 13 Nov (full Urban Assault export, aao5 `tools/export_ue2.py`)** [V]: in all 29 texture packages
  the map and its meshes name, most textures come out 0-byte (T_AA2_Brick 201/201, T_AA2_Metal 322/328, T_AA2_Wood
  179/184, T_AA2_Equipment 470/524 ...); only uncompressed ones have pixels. T_AAO_FX and T_AAO_Vehicles crash the
  exporter (0xC0000005) part way. Textures = UModel.
  **UModel works on AA 2.8.5** (PC2 13 Nov, build 1590, `-game=aa2`) [V]: every object of all 28 texture packages
  exported as PNG; skeletal meshes + animations as PSK / PSA (1st-person weapons with arms, characters, 20 military
  animation sets). It cannot read G16, but the editor's BMP exporter writes the height map's raw 16-bit values
  (128 x 128, 32349..33007): see aao5 SETUP.md.
- The map's own package embeds: `heightmaps.TerrainHeightmap` (G16), `heightmaps.slumsky` (256 x 256),
  `Alphamaps.AlphaLayer`, `AlphaLayer2` (128 x 128, terrain layer masks), `del.fx2_cor_sun` (128 x 128),
  `del.sfblizzard_window_a`, and the ColorModifier `del.suncolor2` (tints the sun sheet mesh) [V].
- Texture naming carries the surface type: `T_AA2_Brick.Wall.brk2_wall_mudbrick01_a`, `T_AA2_Wood...`,
  `T_AA2_Metal...`, `T_AA2_Tile.Floor...`, `T_AA2_Terrain.Sand...`. The engine's real surface type (footstep and
  bullet-impact sound/effect) is the texture's `SurfaceType` property [S] (2 mesh actors in Urban Assault override
  `SurfaceType` on the actor [V]). Needed for UE5 physical materials: export it with the texture properties.
- `T_AAO_Lightmaps.utx` (2.6 MB) exists in `Textures` [V: listing]; what uses it is unknown.

## 5. Effects, sounds, animation, physics: what exists and how it is referenced

**Particles / effects.** Urban Assault places no `Emitter` actor; its effects are all spawned by code [V]. Effect
classes live in `AGP_Effects.u` (script) + `AGP_Effects.dll` (1 native class) [D: docs/EFFECTS-STARTUP.md] with
art in `T_AA2_FX.utx` (107 MB), `T_AAO_FX.utx`, `M_AA2_FX.usx`, `M_AAO_FX.usx`. Weapons reference them by class in
their defaults [V: EXP/uc]: `Weapon_M16A2_Rifle._FPMuzzleFlashClass=Class'AGP_Effects.M16A2MuzzleFlash_1P'`;
`AttachW_M16A2_Rifle._cMuzzleFlashClass=Class'AGP_Effects.M16A2MuzzleFlash'`,
`_cShellEmitterClass=Class'AGP_Effects.Shell_556mm_Emitter'`; AK47: `AK47MuzzleFlash_1P`. Tracers:
`AGP.BaseTracer`, `GreenTracer`. Objects can name an `ExplosionEmitterClass` (3 ES2 objects in Urban Assault).
UE2 particle systems are `Emitter` actors holding `SpriteEmitter` / `MeshEmitter` / `BeamEmitter` /
`SparkEmitter` / `TrailEmitter` sub-objects with keyframed colour/size scales [S]. The defaults of the
`AGP_Effects` classes (textures, rates, lifetimes, velocities) were NOT exported yet: run the commandlet on
`AGP_Effects.u class uc`. UE5: Niagara systems rebuilt from those numbers. Weather (`WeatherEffects`), `DecoLayers`,
coronas, projectors and decals are each a switch in the game's ini (our phone presets turn Decals, Coronas,
Projectors, DetailTextures and HighDetailActors off) [D: DEVICE-LOG 3 Nov "Phone profile"].

**Sounds.** `.uax` packages hold PCM WAV data; the 116 exported from `S_AA2_WeaponsUS.uax` are 16-bit mono
44100 Hz [V: `file` on EXP/wav, 2 samples; groups AT4, Grenades 27, M16A2 6, M249 11, M24 9, m4a1 13, m9 11, m82 9,
M870 7, spr 4, stryker 5 ...]. Per weapon: `SingleFire` (indoor) and `OutdoorSingleFire`, `ReloadSound`,
`ProneReloadSound`, `FixJamSound`, `ChangeFireSound`, `SelectSound`, `SelectChargeSound` [V: EXP/uc]. Pawn sounds
in `AGP_Pawn`: `sBulletWhip(0..3)`, `sBulletCrack(0..5)` (`S_AA2_WeaponFX.Passby`), posture changes
(`S_AA2_Human.Movement`) [V: EXP/agp/AGP_Pawn.uc]. Level sounds: `AmbientSound` actors, `AmbientSound=` on any
actor, mover sounds. Playback is OpenAL through `ALAudio.dll` with EAX reverb (device "DirectSound3D", 44100 Hz
output; the engine commits different reverb environments per area) [D: docs/SOUND-SYSTEM.md]; in UE2 reverb is set
per zone/volume [S] (none set in Urban Assault's ZoneInfos [V]). Music is 2 OGG files, menu only. UE5: import the
WAVs as SoundWaves, attenuation per `SoundRadius`, indoor/outdoor fire variants by a trace or audio volume.

**Skeletal meshes and animation.** `.ukx` packages hold `SkeletalMesh` + `MeshAnimation` objects. References
[V: EXP/uc]: first-person weapons `Mesh=SkeletalMesh'A_AA2_WeaponsUS.m16a2_1P'`,
`SkeletalMesh'A_AA2_WeaponsOPFOR.ak47_1P'` (arms + weapon in one mesh [S]); third-person weapons are STATIC meshes:
`AttachW_M16A2_Rifle.StaticMesh=StaticMesh'M_AA2_Weapons.weapons_3p.m-m16a2_3p'` (`A_AA2_Weapons3P.ukx` also
exists). Soldiers: `A_AA2_CharactersUS.ukx`, `A_AA2_CharactersOpfor.ukx`, animations in `A_AA2_AnimationsMil.ukx`
(40 MB), civilians `A_AA2_CharactersCiv/AnimationsCiv`, weapon mods `A_AA2_ModsUS/ModsOpfor`. Which uniform a
map uses is in LevelInfo (`SkinSetFriendly=SKINS_Desert`, `SkinSetEnemy=SKINS_OpInfantry`,
`MeshEnemy=MESH_OpInfantry`) [V]. Facial animation: LipSinc (Impersonator), 47 controller files
`System/*.lad` + `.nml`, 19.4 MB, all loaded at startup [D: docs/LIPSINC-ENTRY.md]; only needed for talking NPCs.
Nothing skeletal has been exported yet (UModel -> PSK/PSA untested on 2.8.5) [D: DEVICE-LOG 13 Nov 02:10].

**Physics (Karma = MathEngine).** Used for ragdolls and Karma props. `KarmaData/AAKarmaCharacters.ka` (234,520
bytes, XML text) defines the ragdoll skeletons; the engine parses it at startup (10,592 decimal numbers)
[D: docs/KARMA-TEXT-PARSER.md]. The pawn picks one by name: `RagdollOverride="SoldierM"`, with
`KParams=KarmaParamsSkel'AGP.AGP_Pawn.PawnKParams'`, `RagInvInertia=4`, `RagShootStrength=10000`,
`RagSpinScale=13` [V: EXP/agp/AGP_Pawn.uc]. Convex hulls for Karma collision are computed with qhull at map load
(fails on 3 maps and the engine carries on) [D: docs/MAPS-STATUS.md]. Level meshes switch it per actor
(`bBlockKarma=False` on 800 mesh actors in Urban Assault [V]). Player movement and bullets do NOT use Karma: they
use the engine's own cylinder sweep and line traces against BSP, terrain and static mesh triangles [S]. UE5:
Chaos ragdoll from a physics asset; the `.ka` file gives joint limits and body shapes as a starting point.

## 6. Rendering facts learned from the Direct3D 9 emulation

What the original renderer (`D3D9Drv.dll`) actually asks of the GPU, known because this project implemented every
call it makes (`work/input-probe/d3d-device.mjs`, `d3d-geometry.mjs` = WebGL2, `d3d-webgpu.mjs` = WebGPU,
`d3d-resources.mjs`, `d3d-caps.mjs`):

- **Fixed-function only.** Our device reports vertex/pixel shader version 0.0 and the game renders its complete
  picture; shader objects are stored and never executed [V: d3d-caps.mjs]. Everything is transform + per-vertex
  lighting + texture-stage combiners. No normal mapping, no per-pixel lighting, no post-processing, no HDR, no
  shadow maps, no stencil (caps zero). Render-to-texture is not implemented in our layer and the game's world view
  does not need it [D: DEVICE-LOG 4 Nov radar entry].
- **Up to 4 texture stages** (caps `MaxTextureBlendStages 4`) [V]. Stage operations implemented because the game
  uses the D3DTOP set [V: OPS table in d3d-webgpu.mjs]: select arg, modulate, **modulate 2x, modulate 4x**, add,
  add signed (+2x), subtract, add smooth, blend by diffuse / texture / factor / current alpha. Modulate 2x is how
  UE2 applies lightmaps and vertex light (base texture x light x 2: light value 0.5 = unchanged) [S]: the original
  can over-brighten up to 2x, which matters when matching exposure.
- **Texture coordinate transforms per stage** (the TexPanner/TexRotator/TexScaler/TexEnvMap materials); 2D
  coordinates are padded (u, v, 1, 0) and UE2 writes the translation in matrix row 3 [D: DEVICE-LOG 4 Nov].
- **Lighting**: up to 8 D3D lights per draw (point/directional) in camera space plus global ambient and material
  colours, per vertex [V: light block in d3d-webgpu.mjs]. These are the DYNAMIC lights on actors (soldiers, weapons,
  movers, muzzle flashes); static world lighting is baked (lightmaps on BSP/terrain as an extra texture stage,
  colours in the static mesh vertex stream) [S for the split].
- **Fog**: `D3DRS_FOGENABLE` with linear (mode 3), exp or exp2 on camera-space distance; fog colour replaces RGB
  and keeps alpha [V: both backends]. Urban Assault's zones use linear, start 0, end 6000, grey 150.
- **Vertex formats**: FVF and vertex declarations with position (or pre-transformed XYZRHW for HUD/menus), normal,
  diffuse and specular colours (BGRA bytes), up to several 2/3/4-float texcoord sets [V: vertexLayout in
  d3d-geometry.mjs]. Vertex blend weights never needed (skinning is done on the CPU by the engine) [V: the layout
  code only warns; S for CPU skinning].
- **Primitives**: triangle lists, strips and fans, line lists/strips, points; indexed and non-indexed, plus
  `DrawPrimitiveUP` [V: PRIMITIVES, rings in d3d-webgpu.mjs].
- **Render states the picture depends on** [V: createStateStore and pipeline code]: Z enable / write / compare,
  alpha blend with source/dest factors (zero, one, src colour, inv src colour, src alpha, inv src alpha ...) and
  blend op, **alpha test** with function and reference (masked textures: foliage, fences, wires), cull mode,
  colour write mask, texture factor, scissor. Samplers: point/linear min, mag and mip filters; wrap, mirror, clamp
  addressing; no anisotropy offered (caps `MaxAnisotropy 1`).
- **Gamma / brightness**: the game applies Brightness, Contrast and Gamma as a hardware gamma ramp
  (`SetGammaRamp`, 3 x 256 entries) in fullscreen, not in shaders [V: d3d-device.mjs slot 21,
  gpu-init-worker.mjs]. Factory default Gamma is 0.7 [D: DEVICE-LOG "Factory property dump confirms ... default
  Gamma=0.7"]; the launcher writes Brightness / Contrast / Gamma into the ini [D: DEVICE-LOG]. All textures and the
  frame buffer are plain 8-bit, lighting math happens in gamma space (no sRGB decode). For UE5 this means original
  textures are authored for gamma-space modulate-2x lighting: imported as sRGB into a linear PBR pipeline they will
  look different (often flatter and brighter) until albedo and light levels are re-balanced.
- **Cost of a frame**: Urban Assault spawn view = 411 draw calls per frame [D: DEVICE-LOG 7 Nov audit]. In our
  build the translated engine is CPU-bound: 97 fps WebGPU / 94 fps WebGL2 on the MAC for that view after the
  7 Nov optimisation, 56 fps in the 4 Nov headless sweep [D: memory aac-renderer-perf, docs/MAPS-STATUS.md]. For
  UE5 the scene is tiny: about 2100 mesh instances of 130 meshes and a few thousand BSP polygons.
- **Detail settings** the engine exposes (ini, `D3D9Drv` / `WinDrv` / LevelInfo): Decals, Coronas, Projectors,
  DetailTextures, HighDetailActors, SuperHighDetailActors, DecoLayers, WeatherEffects, texture detail levels
  [D: DEVICE-LOG 3 Nov "Phone profile"]. The competitive rule in 2.8.5 is that DecoLayers/WeatherEffects may not be
  turned off (they hide players) [D: same entry, "PAC"]: keep the idea for AAO5's low profile (foliage that hides
  players must not be a quality option).
- **Resolution**: the original offers fixed fullscreen modes and windowed mode; our layer adds the screen's own
  size as an extra mode [D: memory aac-ingame-display-settings]. FOV and HUD scale belong to the gameplay chapter.

What "the original look" is made of, in one line: 8-bit gamma-space textures (mostly DXT) x baked light x 2,
per-vertex dynamic lights, alpha-tested cut-outs, multiply decals on walls, additive coronas and lens flares,
a sky box drawn behind everything, and grey linear fog from the camera to 114 m.

## 7. Urban Assault in numbers

All [V] from `EXP/t3d/myLevel.t3d`.

| Actor class | Count | Note |
|---|---|---|
| StaticMeshActor | 2090 | 130 unique meshes |
| Brush | 509 | 386 add, 122 subtract, 1 builder; 50 of them zone portal sheets |
| Projector | 401 | BSP-only static decals |
| Light | 92 | point lights, 6 with corona |
| BlockingVolume / PlayerBlockingVolume | 73 / 8 | |
| CommVolume | 71 | location names |
| AGP_CoopESSObjective / FlagMeshActor / ScriptedTrigger / ES2Trigger | 40 / 37 / 7 / 3 | ES2 mode only |
| AntiPortalActor | 36 | occluders |
| ZoneInfo / SkyZoneInfo | 22 / 1 | |
| PhysicsVolume | 19 | 18 push-off + 1 kill volume |
| ClassRiflemanPS / ClassAutomaticRiflemanPS / ClassSniper24PS | 18 / 4 / 4 | 13 per team |
| AmbientSound | 16 | |
| Ladder / LadderVolume | 8 / 4 | 4 ladders |
| AGP_Viewpoint | 5 | |
| Sunlight | 4 | same direction |
| Mover | 4 | usable doors |
| AGP_ActivatedObjective | 2 | east and west cargo |
| TerrainInfo, LevelInfo, AGP_Sun | 1 each | |

Static mesh packages used (instances / unique meshes), counting StaticMeshActor, Mover, ES2 objects:

| Package | Instances | Unique | Exported in the trial |
|---|---|---|---|
| M_AA2_Architectural | 999 | 39 | yes (`EXP/sm`, all 705 of the package) |
| M_AA2_Exterior | 422 | 25 | no |
| M_AA2_Foliage | 273 | 2 | no |
| M_AA2_Equipment | 170 | 22 | no |
| M_AA2_Furniture | 113 | 7 | no |
| M_AA2_Doors | 83 | 5 | no |
| M_AA2_Lights | 35 | 3 | no |
| M_AA2_ES2 | 32 | 18 | no (ES2 only) |
| M_AA2_Vehicles | 7 | 5 | no |
| M_AA2_Sky | 4 | 4 | no |

Most placed meshes: `Arch2_Beam_wood_beaten_five` 441, `fol_bush_desertplant01` 270, `arch_windowframe_boarded`
159, `ext_litter_garbage` 149, `ext_misc_powerline` 78, `arch2_doors_mudbrick_doorway_a` 73, `doors_wood_old` 57,
`arch2_clothesline_clothespole1a` 52, `ext_corrugated_fence_single_low` 51, `arch_bridge_footbridge_slat` 41.

Texture packages named directly in the T3D: `T_AA2_Brick`, `T_AA2_Terrain`, `T_AA2_Wood`, `T_AA2_Tile`,
`T_AA2_Concrete`, `T_AA2_Sky`, `T_AA2_FX` (projectors, coronas, sun flares), `T_AA2_Skins`, `T_AA2_Equipment`,
`T_AA2_ES2`, `T_AA2_Editor`, `T_AAO_Maps` (radar). The static meshes pull in more (`T_AA2_Metal`, `T_AA2_Concrete`,
`T_AA2_Windows`, `T_AA2_Doors`, `T_AA2_Foliage` ...). Sound packages named: `S_AA2_Foley` (doors, lantern hiss),
`S_AA2_Amb_Muffled`, `S_AA2_Amb_Misc`, `S_AA2_Amb_Aircraft`, `S_AAO_Lvl_CampMackall` (Humvee idle),
`S_AA2_Explosions`, `S_AA2_ES2*` (ES2 voice lines).

Extent: mesh actors span X -3272..3344, Y -3216..3511, Z -146..809 UU: a play area of about 126 x 128 m, 18 m of
height. Radar map: `RadarMapSize=3000`, offset (34, 50). Editor groups (useful as UE5 layers/folders):
`blocking_volumes, broken_structure, cloths_line_blocking, CommVolumes, Desert_Shrubs, FireDamageVolumes, infos,
LadderVolumes, Lights, Objectives, physics_volume, PlayerBlockingVolumes, power_lines, Projectors_All, rocks,
SkyBox, StaticMesh_Doors, StaticMesh_HangingLanternCorona, StaticMesh_HangingLanterns, StaticMesh_SupportBeams,
StaticMesh_Windows, Team0Playerstarts, Team1Playerstarts, telephone_pole_blocking_volume, Trees, Vehicles,
Viewpoints, ZonePortals, zzsunsheet`.

Performance of the original map in our browser engine: 56 fps headless on the MAC in the 4 Nov sweep
[D: docs/MAPS-STATUS.md], i.e. a mid-weight map.

## 8. Unknown / not verified

- Engine class defaults (`Light`, `Projector`, `ZoneInfo`, `Mover`, `Actor`): `Engine.u` was not exported in the
  trial. Every "default" quoted above for those classes is [S]. PC2: run the BatchExportCommandlet on `Engine.u`
  (`Class uc`) and replace the [S] marks.
- Material slot order of static meshes (what index `Skins(n)` addresses): assumed first-appearance order of
  `Texture` in the mesh T3D. Check on `arch2_clothesline_clothesline3a` (Skins(1) and (2) overridden).
- Static mesh collision: which meshes carry their own collision model or Karma primitives, and per-material
  collision flags, are not in the T3D.
- Whether `TerrainInfo.Rotation` / `DrawScale` affect the terrain; exact terrain origin; the height map itself
  (export failed).
- Built BSP: lightmaps, surface lightmap scale, final CSG result, zone assignment. Needs the live-engine dump (plan
  M0 item 5 B).
- Baked vertex lighting of static meshes (`StaticMeshInstance`): not exported; irrelevant if AAO5 relights.
- `SoundRadius` unit to distance conversion.
- `ConvexVolume` geometry of anti-portals (not needed).
- Material objects (Shader, Combiner, FinalBlend, TexPanner, ColorModifier ...) and Texture properties (bMasked,
  bAlphaTexture, Detail, SurfaceType): no export tried. Without them alpha-test vs blend vs additive per material is
  a guess from the texture's alpha channel.
- (Done on PC2 13 Nov: all 10 mesh packages Urban Assault names exported, 1938 meshes, 1932 with triangles ->
  OBJ, 1,127,982 triangles; the 0-byte TGA problem hits most textures of every package, see section on textures.)
  Texture sizes still not measured (needs UModel).
- (PC2 13 Nov: skeletal meshes, 1st-person arm rigs and animations exported with UModel as PSK / PSA; bone names,
  sockets and how the 1P arms attach not yet read. Not yet in UE5.)
- (Done on PC2 13 Nov: `AGP_Characters.u` 139, `AGP_Gameplay.u` 133, `AGP_Effects.u` 174, `Engine.u` 346 class
  defaults exported to C:/AAC/aao5-export/Urban_Assault/Class; not yet read for numbers.)
- The player pawn's CollisionRadius / CollisionHeight per posture and eye heights: not in `AGP_Pawn.uc` defaults
  (no line there); 22 / 49 comes from `CubeMapMaker.uc` / `AAGameplay.uc` only. Measure in the live game (MAC).
- Lightmap resolution, how many lightmap textures, and whether Urban Assault's static meshes are vertex-lit or
  unlit+ambient: not inspected (would need the built level).
- Distance culling (`CullDistance`), LOD and far-plane behaviour; no `CullDistance` appears in the Urban Assault T3D.
- Whether polygon vertex order / UE2 CSG details (semi-solids, non-solid brushes) matter here: no Semisolid or
  NonSolid brush flags appear except on the 50 portal sheets, which is favourable for route A.
- Fog in the sky zone and how the sky box composes with distance fog (sky surfaces are usually unfogged [S]).
- Reverb/EAX environments per area: none found in the T3D; where the two reverb environments seen in the sound log
  come from is unknown.
- `T_AAO_Lightmaps.utx`: purpose unknown.
- All other 82 maps: nothing here was checked against them. Features absent from Urban Assault but present in the
  game (Emitters in levels, DecoLayers, water/fluid surfaces, vehicles, NPC path nodes, weather, movers other than
  doors, rotated/scaled brushes) will need their own pass.
