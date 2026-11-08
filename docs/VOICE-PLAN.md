# Team voice chat with a speaking overlay (plan, 2026-11-04)

Owner's request: built-in voice for each team; when someone talks, his **flag + nickname + speaker icon** light up as
an overlay over the game, in the browser, the Windows app (original ArmyOps.exe) and the Mac app (Wine).

## Decision

- **SFU, self-hosted LiveKit** (Apache-2.0, one Go binary) on the VDS. Each client sends one Opus stream; the server
  forwards it to teammates without decoding. Peer-to-peer mesh is out (N-1 uploads per player, IPs exposed, no
  moderation). Hosted options (LiveKit Cloud, Agora, Vivox) cost money, move voice data out of our EU server, or have
  weak browser support.
- **One room per server and team**: `srv:<serverId>:t0` / `t1` (later `:all`, squads). Spectators get no token.
- **Tokens from our backend** (`POST /api/voice/token`, serve-isolated.py, signed with the LiveKit key): the session
  account must be in the latest roster of that server (aa-server sends it every 2 s) on team 0/1, not voice-banned.
  Grants: that room only, `canPublish` (false when muted), `canSubscribe`, `canPublishSources:['microphone']`, no data,
  identity = account id, name/flag in metadata (not editable by the client), ttl 10 min.
- **Kick loop**: every 2 s the backend compares LiveKit participants with the roster; anyone no longer on that server
  or team is removed (a team switch cannot keep listening to the old team).
- **Push-to-talk by default** (V, rebindable; Caps Lock / Mouse4 if V is taken in User.ini); voice activation as an
  option. Voice is **off until the player turns it on** (mic permission, code of conduct line).
- **Overlay** (changed by the owner, 8 Nov 2026): radio card at the RIGHT edge under the HUD block, one row per talker:
  radio icon + flag + rank insignia + name; the Score table (AAO285UI) lights a green speaker next to the name.
  Was: list at the left edge (CS2 style), up to 6 rows: flag 20x14 + name + speaker icon pulsing with the level,
  team colour edge; appears at once, stays 1.5 s after speech, fades 300 ms; own "mic open" / "muted" marker.

## Clients

| Client | Voice | Push-to-talk key | Overlay |
|---|---|---|---|
| Browser (play.aao285.gg, phones) | livekit-client in the page | keydown/keyup on the page (same page as the game canvas) | HTML layer over the canvas, inside the fullscreen element |
| Windows app (ArmyOps.exe) | livekit-client in the app window (stays open, `backgroundThrottling:false`) | **uiohook-napi** global key down/up (Electron globalShortcut has no key-up and swallows the key) | transparent, click-through, always-on-top window over the game window; position from the native helper (EnumWindows + GetWindowRect) |
| Mac app (Wine) | same as Windows; mic entitlement + `askForMediaAccess` | uiohook-napi (Accessibility permission) | same window; game window bounds via CGWindowList |

**Exclusive fullscreen hides any overlay window** (Discord/Steam inject a DLL into the game for that; we will not:
antivirus and anticheat flags, D3D8 hooks, crashes inside the game). So the Windows app gets a **Borderless** display
mode (StartupFullscreen=False, window = desktop size, caption removed by the helper) as the default; in exclusive
fullscreen voice still works, the overlay does not (a notice says so).

## Scale (one VDS)

Opus speech ~32 kbps (+ overhead ~48 kbps per stream), DTX and RED on. 2 servers x 24 players with push-to-talk
(~2 talking per team): about 4-5 Mbps out; worst case everyone talking ~25 Mbps. Forwarding without decoding: well
under one CPU core, ~200 MB RAM. LiveKit runs with a lower CPU weight than the game servers.

## Ports

LiveKit signalling through nginx: `wss://play.aao285.gg/voice/` -> 127.0.0.1:7880. Media UDP 50000-60000 (or one
UDP port), embedded TURN on 3478/UDP and 5349/TLS for networks that block UDP. Firewall opened for those.

## Moderation and privacy

- Per-player mute and volume on the client (muted players are also not received).
- Staff: server mute (canPublish off, stored on the account with an end time), kick from voice, voice ban.
- Report a player from the overlay / scoreboard: metadata only (who, when, server, speaking times). **No recording**
  (no LiveKit Egress), only connection metadata kept 30 days. New accounts start listen-only until N matches.
- GDPR: voice is relayed live and never stored; privacy policy text PL/EN; under-16s: voice off by default.

## Phases

| Phase | What ships | Days |
|---|---|---|
| P0 spike | LiveKit on the VDS, nginx, firewall, TURN; test page joins a room; latency PC/MAC/phone | 1-2 |
| P1 browser | token endpoint + roster check, room switch on team change, kick loop; PTT, mute, volume, enable toggle; HTML overlay; settings (device, PTT/VA) | 4-6 |
| P2 Windows app | voice during the native game, global PTT (uiohook-napi), overlay window following the game, Borderless mode default; desktop 0.2.0 | 4-6 |
| P3 Mac app | mic entitlement, Accessibility prompt, Wine window bounds, overlay over a fullscreen Space | 2-4 |
| P4 moderation | staff mute/kick/ban (admin + play staff tools), report, auto-mute after N reports, privacy text | 3-4 |
| P5 later | All channel (warmup / round end), squads, spectator listen-only room for casting | - |

About 15-22 working days in total. Risks: exclusive fullscreen (Borderless default), antivirus on the global key hook
(signed builds; Raw Input fallback), V key clash, up to 2 s roster lag on a team switch, Safari needs a click before
audio plays (`room.startAudio()` on the enable click), CPU on low-end phones, UDP blocked (TURN/TLS).

## Tests

Unit: token refused for wrong server, wrong team, spectator, banned, expired session. Integration: two browsers on
different teams cannot hear each other; team switch moves the player within 3 s; leaving the server drops voice;
server mute applies live and after a reconnect. Clients: Chrome, Edge, Firefox, Safari, Android Chrome, iOS Safari,
Windows app (window / borderless / fullscreen), Mac app. Network: 5 % loss + 150 ms; UDP blocked -> TURN. Load:
`lk load-test` with 48 audio publishers; game tick rate stays steady.

Sources: LiveKit (github.com/livekit/livekit, docs.livekit.io: tokens and grants, self-hosting, firewall), LiveKit and
Agora pricing pages, Unity Vivox FAQ, Electron docs (globalShortcut, window customisation, systemPreferences),
uiohook-napi (npm), Vesktop push-to-talk PR #326, Discord Games Overlay help, WSGF / Steam UT2004 borderless threads.
