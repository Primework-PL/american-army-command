# Join timeline: Join click -> map on screen

Owner's report (2026-11-03): at the end of "Joining the game" the map's sounds play but the picture does not show yet;
sound and picture must start together, and loading should be faster and smooth.

## How it was measured

MAC, local: `serve-isolated.py` (throwaway `AAC_DATA_DIR`) + `node aa-server.mjs --map Urban_Assault` (Team
Objective) on its relay + headless Chrome 156 (WebGPU, sound on). The driver (scratch `jt.mjs`, now in
~/Documents/AAC-dev-scratch/join-timeline.mjs) signs up, joins the listed server through the real launcher flow (no
`?map=`), stamps every worker message (LOG lines, FILES, AUDIO with play/queue ops, LIVE, FRAME) relative to the Join
click and screenshots the page. "Warm" = game files already in the browser store (every start after the first).
The MAC was shared with other agents' test games; under heavy load (load average 25-40) every stage stretched 2-4x,
so the table uses runs taken at normal load. Times in seconds after the click.

| Stage | before, cold | before, warm | after, warm |
|---|---|---|---|
| worker running, map preload list ready (1112 pages; cold: downloaded in 1.5 s, warm: from the store) | 1.8 | 0.3 | 0.4 |
| Entry level up (engine started) | 11.2 | 11.1 | 9.7 |
| `dms1.americasarmy.com` lookup (Tours.ini check; "not found" at once, does not wait) | 12.9 | 12.9 | 11.3 |
| original menus built (no log lines for ~14 s, CPU in the engine; ends at "BadgeName") | 27.8 | 26.9 | 23.5 |
| engine live loop, connected to the server, Entry precached | 31.9 | 30.9 | 27.2 |
| garbage collection #1 ("Cleaning up old level") | 36.0-38.4 | 34.9-37.4 | 30.9-32.9 |
| "Connecting To Audio Driver" -> "Configuring sounds" | 38.5-40.5 | 37.5-39.8 | 33.0-35.2 |
| Bringing Level urban_assault | 40.5 | 39.8 | 35.2 |
| login on the server ("Login complete" / "New Player") | 43.0 | 42.5 | 37.5 |
| "completed loading" -> garbage collection #2 (frees 1 object: 76746 -> 76745) | 45.9-48.5 | 45.5-48.1 | 40.3-42.5 |
| map "Finished precaching textures" | 49.6 | 49.2 | 43.6 |
| **first sound** (first OpenAL play ops reach the page) | **49.6** | **49.3** | 43.6 (silent, held) |
| "has successfully joined the server" | 49.7 | 49.3 | 43.7 |
| a few black frames (5-13 draws: console, empty HUD) | 49.7 | 49.3 | 43.7 |
| **first scene frame** presented (team menu over the map, ~600 draws; this one frame takes ~2.4 s: textures and pipelines go to the GPU) | 52.1 | 51.8 | **46.1** |
| "Authorization complete" | never | never | never |
| **loading card leaves** | **~130** (90 s fallback after Bringing Level) | **~130** | **46.1** (+0 ms after the scene frame), sound fades in with it |

Cold start downloaded 1048 MB from the network; warm starts 100-260 MB (code revalidation, pages outside the preload
list) and read 1.3-1.45 GB from the browser store.

## Root cause

The launcher (launcher.js `loadingStage`) kept the loading card on a server until the client logged "Authorization
complete", because the client used to wait ~25 s for the gone auth servers with a blank screen. Since 48f0ce1
(2026-11-02) our dedicated servers run with `bRequireAuthorization=False` (aa-server.mjs; `AAC_REQUIRE_AUTH=1` keeps the
original), so the client never asks for authorization and that line never comes: the card stayed up until its 90 s
fallback after "Bringing Level", ~80 s after the map's sounds had started. The auth wait itself is already gone at its
source (server setting); the client has no other wait: it is in the game ~0.1 s after precaching ("Server is not
running in authorized mode" / "successfully joined"), and honor sync (`_iTrust`) and auto-admin run on the server as
before (seen in the server log: `honor: <name> 15 -> 10`).

## Fix

- gpu-init-worker.mjs + d3d-device.mjs: the device counts draws per Present (`globalThis.aacPresent(draws)`); after
  each "Finished precaching textures" the worker reports the next presented frames with at least 40 draws as
  `{status:'FRAME', n, draws, ms}` (the black frames before the scene have 5-13).
- launcher.js: the game is revealed at the first FRAME after the map's precache (not tied to authorization any more),
  with a 320 ms crossfade over the loading card and slideshow (they are removed after the fade, so it does not pass
  through black). Safety fallbacks kept: 15 s after precaching, 20 s (local map) / 90 s (server) after the map started
  loading, 180 s after the engine went live.
- audio-player.mjs `hold()` / `release(ms)`: game sound is held silent from Join (when a map is entered) and fades in
  over the same 320 ms at the reveal; sounds keep playing on schedule meanwhile, so ambient loops are in place when
  they become audible. Any other way into the game (crash screen, fallback) releases it too. The menu flow (no map) is
  unchanged.

Local maps (training / free roam, `?map=Urban_Assault`) use the same signal: revealed 80 ms after precaching, at the
first frame (before: a fixed 400 ms after precaching).

Result: picture and sound start together at the first real frame; the card leaves ~84 s earlier than before (warm:
~130 s -> ~46 s after the click, on this machine).

## Further load time (measured, not changed)

- Menus on the way in (~14 s, Entry): the join starts the original Entry level and its menus before connecting. CPU
  in the translated engine; no safe launcher-side cut found.
- Garbage collection #2 after "completed loading" (~2.5 s) frees one object. Skipping it would need an IAT hook on
  `UObject::CollectGarbage` (cdecl) in the module that calls it (Engine or AGP); test-core's `stdcall_nested`
  forwarding is stdcall-only and an earlier GC hook crashed, so it was left alone. Best remaining candidate (~5%).
- Audio driver connect (~2 s): OpenAL buffers of the map's sounds are converted and sent to the page.
- First scene frame (~2.4 s): one-time texture decode/upload and WebGPU pipeline creation; with the sound held this no
  longer desynchronises picture and sound. Pre-creating pipelines from a cached list during loading could shave part.
- Map files: the map's preload list is already fetched in parallel at engine start (1112 pages in 1.5 s cold), and
  warm starts read from the browser store; downloads are not the bottleneck locally.

## Open: client crash right after precaching (not caused by this change)

3 of 10 local joins stopped with `UNTRANSLATED_GUEST_FUNCTION at 0x30b7230` (ecx 0, vtable 0, caller 0x32b4e59) in the
first tick after the map's precache, right after "Server is not running in authorized mode."; other agents' test
clients on the same tree hit it too (outputs/browser-init-*.json). It happens with and without the server's auto-team
and match start in that tick, and also without this change: 2 of 5 joins on a clean HEAD worktree (5a2ded0, own
launcher + server) crashed the same way. The path needs a translation-loop seed for 0x30b7230 (Engine, export #8342
+ 0x20); the player sees the crash message instead of the map.
