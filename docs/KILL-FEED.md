# Kill feed: what the 2.8.5 server knows about each kill (MAC research, 4 Nov 2026)

Owner (4 Nov): CS-style feed top right: killer (team colour), weapon icon, victim (team colour), headshot icon,
grenade / fragment kills marked. This file answers the PC's 4 questions (DEVICE-LOG 2026-11-04 [PC] "kill feed")
and describes the server hook that is built (kill-feed.mjs).

Evidence comes from the UnrealScript disassembler on a live dedicated server
(`~/Documents/AAC-dev-scratch/uscript`: dis.js / h.js loaded into a dev copy of aa-server.mjs made by mkdev.sh),
offsets are script offsets inside the function.

## 1. Which function sees each kill, and how aa-server.mjs gets it

Call chain, server side:

```
AGP_Ammunition.ProcessTraceHit (bullet trace, HitBone)  /  GrenadeHelper.GrenHurtRadius  /  Projectile.HurtRadius ...
  -> AGP.AGP_Pawn.TakeDamage(Damage, instigatedBy, HitLocation, Momentum, DamageType, Bone, KillerController, ...)
     0x0619 Died(KillerController, DamageType, HitLocation, MomentumDir, Bone)
  -> AGP.AGP_Pawn.Died(Killer, DamageType, HitLocation, HitDir, Bone)
     0x0184 Level.Game.Killed(Killer, Controller, self, DamageType)
  -> AGP.AGP_GameInfo.Killed(Killer, Killed, KilledPawn, DamageType)
     0x0000 Killer = Killed when Killer is None (world deaths become "self")
     0x02ec stats per DamageType.default.AmmoType / AGP_Weapon(KillerPC.Pawn.Weapon).StatWeaponType
     0x0984 BroadcastDeathMessage(Killer, Killed, DamageType)
     0x0999 GameStats.KillEvent("K"/"TK", ...)  (GameStats is None on our servers: ngStats-style log not active)
     0x0bbc ScoreKill(Killer, Killed, DamageType)  (AGP_GameTeamObjective -> AGP_GameTeam.ScoreKill: PScoreKill /
            PScoreFF for team kills, CheckFriendlyFireLimit = ROE)
     0x0c11 LogFileWrite("ScriptLog", Killer.PRI.PlayerName $ ":Killed:" $ Killed.PRI.PlayerName $ ":" $ string(DamageType))
            only when Killer.bIsPlayer and Killed.bIsPlayer (no NPC / bot kills)
```

**Chosen: the existing log line (0x0c11).** The native LogFileWrite (Core.dll, UObject::execLogFileWrite) appends to
the server match log `..\Logs\<yyyymmddhhmm>.log` as `ScriptLog:<yyyymmdd>:<hhmmss>:<killer>:Killed:<victim>:<Package.DamageType>`.
Seen on the native server under Wine (scratchpad wine-agent Logs/202611041216.log):
`ScriptLog:20261104:123118:WineTest1:Killed:WineTest1:Engine.Suicided`; the same file has `DevNet:...Joined:0:<name>`,
`ScriptLog:...PStart:<name>:...`, `ServerStatus:...Round:Started / Round:Ended / RoundWinner:<n>`.

In the browser engine (test-core.mjs) this file is written with CreateFileW/WriteFile to `C:\AA285\logs\*.log`.
Change: WriteFile on `logs/*` now goes to a new option `onMatchLog(file, bytes)` and is not kept in memory any more
(before, the overlay kept it and **a server running for days would have hit the 1 MB overlay limit and stopped**).

Why not the others: a PRI counter diff (_cumKills/_cumDeaths) cannot say who killed whom; a seed / script hook would
mean translating new code or patching bytecode. The log line is the game's own, exact and per kill.

## 2. Hit zone of the killing shot

- AA 2.8.5 traces bullets per bone: `AGP_Weapon.DoTrace 0x0031 BoneTrace(...HitBone...)` -> `ProcessTraceHit(... HitBone ...)`.
  HitBone is `Engine.Actor.BoneInfo` {HitBone int, Name str, DamageModifier float, PenetrationDepth float, BoneRegion byte}.
- `AGP_Inventory.AGP_Ammunition.ProcessTraceHit`: 0x005d damage *= HitBone.DamageModifier; **0x006e if the shooter is a
  HumanController and HitBone.Name ~= "Head" or "Neck": Stats.PlayerStats[shooter].StatEvent_CombatHeadshots()**
  (STS2_PlayerStatsInfo.iESSCombatHeadshots++), then 0x010e TakeDamage(..., MyDamageType, HitBone, ...).
- The Bone struct goes on to Died / PlayDying / ClientDying (ragdoll) but is **not stored** on the pawn, controller or
  PRI (checked all properties of Pawn, AGP_Pawn, AGP_Character, Controller, PlayerController, HumanController, PRI).
  Pawn keeps only TakeHitLocation, HitDamageType, LastHitBy.
- So the headshot flag = the killer's iESSCombatHeadshots went up in the same tick as the kill (kill-feed.mjs snapshots
  the counters every 250 ms and compares when a kill line comes). Only for bullet damage types; never for suicides.
  The stats object exists on our LAN servers ("Created Stats object Urban_Assault.STS2_DBAuthStatsInfo").
- ROE / medic code does not keep zones either (AGP_Pawn.TakeDamage 0x0af2 RecordFriendlyFire(KillerPRI, self, ROE)).

## 3. Damage types and weapons -> icons

Damage types are **per calibre**, not per weapon (M16A2, M4A1 share ProjectileDamage556mm), so for bullets the icon
comes from the killer's weapon at the moment of the kill (`Pawn.Weapon` class; AGP_GameInfo.Killed reads the same at
0x03d1). Explosives keep their own damage type, so a grenade kill is a grenade even after the thrower switched weapon.
Names from the FName table of a running server (all linked packages):

| Damage type (class name) | Icon id (kill-feed.mjs) |
|---|---|
| ProjectileDamage556mm, _SAW, _SPR, 762mm, 762mm_RPK, 762mm_Vintorez, 762Sniper, 545mm, 9x19mm, 870Shotgun, 127Sniper, 127HMG, US50cal, LargeArms, SmallArms, M240B762mm, PKS762mm, BTR60127mm, BMPAutoCannon, T62A115mmHE | killer's weapon (below), else `bullet` |
| GrenadeExplosionDamage, GrenadeM67Damage, FragDamage (the fragments), MILESGrenadeDamage | `frag` (grenade: true) |
| ProjectileDamageUS40mmGrenade | `m203` (grenade: true) |
| RocketExplosionDamage, RocketFragDamage / RocketAT4Damage / RocketRPGDamage / RocketJavelinDamage, JavelinImpactDamage, JavelinFragDamage / RocketDemolitionDamage, BDMRocketDemolitionDamage, BDM_ImpactDamage | `rocket` / `at4` / `rpg7` / `javelin` / `bdm` |
| BreacherExplosionDamage, BreacherFragDamage | `breach` |
| IncendiaryDamage, IncendiaryBurnDamage, Gameplay.Burned (also ThrowWeapon.BlowUp self-burn) | `incendiary` |
| Mortar*, ArtilleryDamage, HowitzerDamage, MissileDamage, MaverickMissileDamage, ExplosionDamage | `mortar` / `artillery` / `missile` / `explosion` |
| AGP.FallDamage, MinorFallDamage, AGP_FellDamage, Engine.fell (TakeDamage 0x0159 makes the victim his own killer) | `fall` |
| Engine.Suicided (console suicide, PlayerController.KillPawn) | `suicide` |
| Crushed, DamRanOver, VehicleDamage, HelicopterBladeDamage, Impact, BleedDamage (bleed-out: shooter's weapon) | `crushed` / `vehicle` / `impact` / weapon |

Weapons (class -> icon id, name): Weapon_M16A2_Rifle m16a2 · Weapon_M4A1_Rifle_Mod m4a1 · Weapon_AK47_Rifle ak47 ·
Weapon_AK74su_Rifle aks74u · Weapon_MP5_Rifle / _FoldedStock_Rifle mp5 · Weapon_M249_SAW m249 · Weapon_RPK_SAW rpk ·
Weapon_M24_Sniper m24 · Weapon_M82_Sniper m82 · Weapon_SVD_Sniper svd · Weapon_MosinNagant_Sniper mosin ·
Weapon_SPR_Sniper spr · Weapon_Vintorez_Sniper vintorez · Weapon_M870_Shotgun m870 · Weapon_M9_Pistol m9 ·
Weapon_Makarov_Pistol makarov · Weapon_M203_Gren m203 · Weapon_GP30_Gren gp30 · Weapon_AT4_Rocket at4 ·
Weapon_RPG7_Rocket (+Guerilla/NPC/PG7VR) rpg7 · Weapon_BDM_Rocket bdm · WEAPON_Javelin javelin · Weapon_M2_HMG m2 ·
Weapon_BTR_HMG / Weapon_T62_Coax hmg · Throw_M67_Frag / Throw_RGD5_Frag / Throw_MILES_Grenade frag ·
Throw_M14_Incendiary incendiary · Throw_M84_Stun flashbang · Throw_M83_Smoke / _GreenSmoke smoke.
Not killing: Throw_M583_Flare, Throw_PDM_Munition, Throw_POM_2S (not mapped; would show `bullet` if ever).

Team kill (ROE): killer and victim on the same team and not the same player -> `teamkill: true` (the game scores it at
AGP_GameTeam.ScoreKill 0x06ba PScoreFF + CheckFriendlyFireLimit). Suicide: killer == victim (also grenade at own
feet, falling; Engine.GameInfo.BroadcastDeathMessage prints "killed self" for these).

## 4. A client-side script package for native ArmyOps.exe

Effectively blocked; not worth building:
- Native clients ship `[IpDrv.TcpNetDriver] AllowDownloads=False` (Default.ini) and Engine.dll refuses with
  "Downloading '%s' not allowed"; the server cannot push a new package.
- AA's CPS (Core.dll AGP_CPS.cpp: CPSValidateSignedPackage, CPSValidateListOfSignedPackages, "Version "%s" Package
  "%s" failed signature test"; Engine.dll "Package to CPS test: %s") checks package signatures. Our LAN-mode servers
  print "Cheat protection disabled", so the native client in our launcher (LAN flags) may skip it, but that is unproven.
- Even with the package shipped by our launcher (files.json, like the rest) and listed in ServerPackages, it would
  need compiling UnrealScript for AA's own bytecode (AA permutes the token numbers, packages are obfuscated): no
  compiler for that exists here.
- **Seen in the test (browser client, same HUD code as native):** the HUD console printed
  `DuelB_9kja was killed by DuelA_r4ug's grenade.` for a grenade kill. So the original game already shows a text death
  message per kill; native players get that, not icons.
- What a native client already gets per kill: AGP_GameInfo.BroadcastDeathMessage -> Engine.GameInfo.BroadcastDeathMessage
  BroadcastLocalized(DeathMessageClass, switch 0/1/3, KillerPRI, VictimPRI, DamageType) to every player
  (bDeathMessages True on our servers). How AA's HUD shows that (if at all) is up to the original HUD; a different
  look needs client code. So: the icon feed is for the browser / our launcher overlay; native players at most get
  what the original HUD does.

## The server hook (built)

- `test-core.mjs`: WriteFile on `logs/*` -> `options.onMatchLog(file, bytes)` (not kept). `readObject` also returns
  `$class` (class name of the object). Chat log (below): CreateDirectoryW, `ChatLogs/ChatLog-*.log` writes.
- `kill-feed.mjs`: parses the lines, after the engine tick reads teams / killer weapon / headshot counters and emits
  `{t, killer, killerTeam, victim, victimTeam, weapon, weaponName, damageType, headshot, grenade, suicide, teamkill}`.
  Server log: `kill: A [m16a2 headshot] B (AGP_Inventory.ProjectileDamage556mm, Weapon_M16A2_Rifle)`.
- `aa-server.mjs` -> relay: `{kills:[event]}` over the server's /net WebSocket (virtual-network.mjs `kills()`).
  `udp_relay.py` keeps the last 30 per server, numbered `n`; **`GET /api/kills?server=<address from /api/servers>&since=<n>[&wait=20]`**
  (`wait`: long poll, the answer comes with the next kill or after that many seconds, at most 25; 7 Nov 2026)
  returns `{kills:[...], last}` (serve-isolated.py). `AAC_KILL_FEED=0` stops sending.
- PC: draw the overlay from /api/kills (long poll with `since=last&wait=20` while in game; the first call without `wait`) or push it to the player's
  /net socket; icons are ours (ids above).

## Chat hook (map vote)

AA's broadcast handler AGP.CommoHandler.Broadcast calls `WritePRIChatLog(PRI, Msg, Type)` (0x02d9 / 0x0953) for every
say / teamsay / whisper / shout / radio; Engine.BroadcastHandler.WritePRIChatLog writes `<name> (Team:<n>) (<Type>): <text>`
through the native WriteChatLog **only if bLogChats and iLogChatLevel >= 1** (both off by default). The native
(Engine.dll execWriteChatLog 0x103e7510) makes `ChatLogs`, fopen("ChatLogs\ChatLog-<date>.log", "a+"), fprintf
"<yyyymmdd>:<hhmmss> (MT: m:ss): ", fputs the line, fputs "\n", fclose. kill-feed.mjs switches both flags on in the
live BroadcastHandlers (every 2 s, after each map change), test-core.mjs hands the fprintf/fputs text to onMatchLog,
and aa-server.mjs logs `AACChat <name>: <text>` (the line map-vote.mjs reads through watchLog).

## Tests (MAC, 4 Nov, local dedicated server + two headless browser players, duel.mjs copy)

- `kill: DuelA_iehm [suicide] DuelA_iehm (Engine.Suicided)` (console suicide), `kill: DuelA_iehm [m16a2 headshot]
  DuelB_m1l3 (AGP_Inventory.ProjectileDamage556mm, Weapon_M16A2_Rifle)` and `[m16a2]` without headshot, `[frag]
  (AGP_Inventory.GrenadeM67Damage)`: the rifle / grenade kills were made on the server (victim pawn TakeDamage with
  that damage type from the killer's pawn, headshot counter bumped through StatEvent_CombatHeadshots), through the
  game's own Died -> Killed -> log line. A real thrown frag did not kill the headless player (thrown, but not lethal
  where it landed); its log line is the same function.
- A player leaving (or timing out) dies as `X:Killed:X:Engine.Suicided` after his controller is gone: dropped
  (`kill: X left (not in the feed)`).
- `GET /api/kills?server=10.88.0.1&since=0` -> `{"kills":[{... "weapon":"m16a2","headshot":true,"n":2}],"last":2}`.
- Chat: `AACChat DuelA_iehm: maplist`, `votemap 2` -> `map vote: DuelA_iehm -> Bridge_SE`, `AACChat DuelB_m1l3: yes`
  (teamsay) -> `map vote passed: Bridge_SE`. The change itself failed only locally (`ENOENT /opt/aac/servers/kfdev.json.tmp`,
  server-control saves the settings file there; with AAC_SERVER_ID set on a Mac). On the VDS that directory exists.
- Unit tests: test-kill-feed.mjs (parsing, mapping, headshot delta, leave filter, chat), test-udp-relay.py (kill storage).
