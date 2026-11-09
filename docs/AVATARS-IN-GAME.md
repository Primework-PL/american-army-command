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

## Spike result (9 Nov 2026, owner "start") - feasible in both clients

Measured on the original Engine.dll / Engine.u with `aao285-ucc mips <Package> <Texture>` (new command) and capstone:

- **FMipmap = 0x28 bytes** (Texture.Mips TArray at UTexture+0xc4; WhiteSquareTexture 32x32 6 mips, DefaultTexture 128x128
  8 mips): `+0x00` DataPtr, `+0x04` USize, `+0x08` VSize, `+0x0c` UBits/VBits, `+0x10` TLazyArray's FLazyLoader
  (vtable, `+0x14` SavedAr, `+0x18` SavedPos = file offset), `+0x1c` Data, `+0x20` ArrayNum, `+0x24` ArrayMax. Not yet
  loaded mips have Data 0 / Num 0 and a SavedPos.
- **Re-upload trigger** (`FStaticTexture::GetRevision`, Engine.dll RVA 0x262210): if `UTexture+0x98` bit 0x80
  (bRealtimeChanged) is set, Revision (`FStaticTexture+0x10`) is incremented and the bit cleared -> D3D9Drv uploads the
  texture again.
- **No reload from disk** (`GetRawTextureData` RVA 0x263840 / `UnloadRawTextureData` RVA 0x2638e0): with
  `UTexture+0x98` bit 0x40 (bParametric) the lazy loader is never called and the system copy is never freed; the
  renderer takes `Mips[i].Data` as it is.
- **Browser**: the WebGPU backend versions textures by the writes to each level (`d3d-webgpu.mjs` resource.levels[].writes)
  and re-uploads on change, so D3D9Drv's second LockRect/copy reaches the GPU.

Recipe (browser through the worker's guest memory helpers, native through WriteProcessMemory / VirtualAllocEx):
1. the slot texture (AAO285UI, 64x64, Format 5 = RGBA8, one mip) found by name;
2. 16 KB allocated, pixels written as FColor (B, G, R, A bytes);
3. Mips[0]: Data = DataPtr = block, ArrayNum = ArrayMax = 16384, SavedPos = 0, SavedAr = 0;
4. `+0x98 |= 0x40 | 0x80`; then `AAOAvatars.Ready = <name>` so the card draws it.

## Step 2 code (9 Nov 2026, owner "dalej")

- `AAO285UI/Classes/AAOAvatars.uc`: WantId / ReadyId ints (PlayerID + 1; ints, so neither client has to write an FString)
  after the markers AvMagicA = 1098273073, AvMagicB = 2051241547 (native helper), `Slot` = `AAO285UI.UI.AvatarSlot`
  (build.py writes a 64x64 32-bit TGA; imported as Format 5, one mip of 16384 bytes). `Draw(C, P, X, Y, Size)` draws the
  slot when ReadyId == WantId, else `AAOArt.DrawDefaultAvatar`. AAOScore: `Avatars()` (one object per Score page) used
  by the player card and the compact card.
- `test-core.mjs` session: `setTexturePixels(texture, bgra)` = textureData (lazy Load, so the bytes stay in the engine's
  own allocation: no foreign pointer for the engine to free) + bParametric + copy + bRealtimeChanged; `liveObjects` also
  reads ObjectProperty values (the Slot address).
- `avatar-slot.mjs` (worker, every 250 ms): WantId -> PRI name -> `api/avatar/<name>` (redirect: manual; 302 = no own
  avatar = soldier stays) -> centred 64x64 BGRA -> setTexturePixels -> ReadyId. 5 min cache per name; a ReadyId whose
  PlayerID now has another name is cleared. `test-avatars.mjs`.
- Native (step 3) cannot call the lazy loader: the helper must write only while Mips[0].Data is loaded, or allocate
  through the game's GMalloc (remote thread); decide in step 3.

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
