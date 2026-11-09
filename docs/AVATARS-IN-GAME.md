# Account avatars inside the game (plan, PC, 9 Nov 2026)

Owner, 9 Nov 2026: "jak ktos kliknie na czyjs profil to musi mu sie jego avatar pokazac" + "upewnij sie ... czy wszystko sie
ladnie synchronizuje z gra" -> "3 ok" (plan it). Today the launcher, Tracker and jackets show account avatars, but inside
the game every player card draws the default soldier (`AAOScore.uc`: `class'AAOArt'.static.DrawDefaultAvatar` in the
player card at line ~1075 and the compact card at ~2371).

## What the engine allows (checked 9 Nov)

| Fact | Source | Consequence |
|---|---|---|
| UnrealScript cannot decode a JPEG/PNG or set pixels of a texture | UE2 / OWNER-TASKS "dynamic profile images" | pixels must come from outside the script |
| `Engine.ScriptedTexture` exists (render-to-texture with Canvas `DrawTile`) | `aao285-ucc dump Engine ScriptedTexture` | a drawn mosaic would work natively, but... |
| our browser D3D9 does NOT render into textures | `d3d-device.mjs`: render-target draws are "recorded and skipped" | ...not in the browser: no ScriptedTexture route |
| `AAOGameState` replication is already at its bunch limit | `AAOGameState.uc` comment (8 Nov: the actor stopped reaching clients) | no pixel data through the game server |
| the browser worker reads/writes live script objects | `gpu-init-worker.mjs` `watchMenuAction` (AAOScore.ActionSerial) / `watchSpeaking` (AAOVoiceHud.MicLevel) | browser: a ready channel |
| the native helper finds live objects through Core.dll's `GObjObjects` and writes fields found by marker ints | `desktop/native/aao285-run.cs` `--mic-level` (`FindMicLevel`, MicMagicA/B) | native: the same technique works |

So: **pixels go client-side** (each client downloads the avatar from our API, like the launcher does), and the game only
gets a **texture slot** filled by the client next to the script.

## Design

- **AAO285UI.u**: a new class `AAOAvatars` (one live object per client, spawned by `AAOScore`) with
  - `Want` (string, account name the card wants to show; written by the script when a card opens),
  - `Ready` (string, account name whose pixels are in the slot; written by the client side),
  - `Slot` = one `Texture` 64x64 RGBA8 (TEXF_RGBA8) defined in the package, plus marker ints for the native helper.
  The card draws `Slot` when `Ready == Want`, else the default soldier (today's look; no flicker, no wrong face).
  Small enough to cache 8 faces later (8 slots = 128 KB) if the owner wants avatars in Score rows too.
- **Browser** (`gpu-init-worker.mjs`, next to `watchSpeaking`): every 250 ms read `AAOAvatars.Want`; on change fetch
  `/api/avatar/<name>` (exists; 302 to the default when none), decode + resize to 64x64 in an OffscreenCanvas, write the
  RGBA into the slot texture's mip memory in the guest heap, bump the texture revision so D3D9Drv uploads it again, then
  write `Ready`. Cache by name + ETag.
- **Native** (`aao285-run.exe`, new `--avatars`): the desktop app passes "A <name> <base64 rgba>" lines on stdin (it has
  the session cookie and fetches/resizes with Chromium); the helper finds `AAOAvatars` by its marker ints, follows
  `Slot` to the texture's mip data (UTexture Mips at 0xc4, DEVICE-LOG 6 Nov), writes pixels + revision, then `Ready`.
  The app learns `Want` from the helper ("W <name>" on stdout).
- **Server**: nothing new for the game servers. `/api/avatar/<name>` already serves the bytes (5 min cache, ETag).

## Steps and estimate

1. Spike (0.5 day): which UTexture field forces D3D9Drv to re-upload a changed mip (Revision / bRealtimeChanged), checked
   with the browser engine's texture upload path and `aao285-ucc` on the original classes.
2. Package + browser (1 day): `AAOAvatars`, card drawing, worker channel; Dev server + local browser test at 1920 and
   800 px; owner sees it on Dev first. Package deploy = safe restart + the ETag check (d940f95) for browser players.
3. Native (1-1.5 days): helper `--avatars`, app side, desktop release (Windows) after a test with ArmyOps.exe on Dev.
4. Optional: avatars in Score rows (needs the 8-slot cache), voice radio card.

## Risks

- Every AAO285UI.u change touches the in-game menu (6 Nov: a package change broke weapons): Dev server first, owner OK.
- A native client without the new app keeps the default soldier (safe fallback, no crash).
- Avatar content: avatars are already public on the Tracker; staff removal (Edit profile / admin) applies in game on the
  next card open (cache by ETag).
