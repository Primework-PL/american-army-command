# How sound works today in our build of America's Army 2.8.5 (AAO285): files, settings, launcher and engine code

Research date: 12 Nov 2026, machine PC, read-only. Sources are repository files (paths relative to
`C:/Users/Konrad/Projekty/american-army-command`, with line numbers of the working tree on that day) and read-only
commands on the VDS 83.168.68.126 (`/opt/aac/game-root`). "VDS:" marks a fact read on the server.

## 1. Which AudioDevice class and which OpenAL DLL does the game load by default? Default values of the ALAudio ini section

### Takeaway
The shipped game uses `ALAudio.ALAudioSubsystem` (the UE2 OpenAL audio subsystem) and the only OpenAL library in the
game folder is `System/DefOpenAL32.dll`: a 2003-era **Creative Labs "OpenAL32" 0.99, "Creative DS3D Wrapper
Implementation", OpenAL 1.0**, which outputs through DirectSound3D / DirectSound / MMSYSTEM (waveOut) and reaches EAX
only through DirectSound. Defaults are `UseEAX=False`, `Use3DSound=False`, `UseDefaultDriver=True`, `Channels=32`.

### Cited Findings
- Audio files in the game's `System` folder (VDS: `/opt/aac/game-root/raw-files/System`): `ALAudio.dll` 192,512 bytes
  (md5 `166b86d51ca8f02fc28cdb174bde0485`, sha256 `775896ad...338c7edc`), `DefOpenAL32.dll` 159,744 bytes (md5
  `ad96ef882895d970bfcbceac38e2dcd3`, sha256 `1eb60a5e...df433e03`), `ALAudio.int` 260 bytes, `ogg.dll` 11,264,
  `vorbis.dll` 135,168, `vorbisfile.dll` 17,920. There is NO `OpenAL32.dll`, `wrap_oal.dll`, `ct_oal.dll`, `eax.dll`,
  `dsound.dll` or `a3d` file anywhere in the game root (find over the tree, depth 4). — VDS `ls`/`find`/`md5sum`
- Version resource of `DefOpenAL32.dll`: CompanyName "Creative Labs", FileDescription "OpenAL32", ProductName
  "Creative Labs OpenAL32", OriginalFilename "OpenAL32.dll", Comments "Creative DS3D Wrapper Implementation",
  FileVersion / ProductVersion begin "0.99" (the characters after 0.99 are not reliable: the server has no `strings`,
  values were extracted with `tr -d '\0' | grep -a`). — VDS
- ASCII strings inside `DefOpenAL32.dll`: "OpenAL 1.0", "Creative Labs Inc.", device names "DirectSound3D",
  "DirectSound", "MMSYSTEM"; imports `WINMM.dll` (`waveOutOpen`, `waveOutWrite`, ...); extension names "EAX", "EAX1.0",
  "EAX2.0", "EAX2.0Emulated", "EAX2.5", "EAX3.0", "EAX3.0Emulated", "EAX-AC3", `EAXGet`, `EAXSet`, "eaxac3.dll",
  "EAX 2.0, EAX 3.0, EAX Unified, and EAX-AC3". — VDS
- `ALAudio.dll` has no version resource. Its strings: device names "DirectSound3D", "DirectSound", "MMSYSTEM";
  "Couldn't locate %s - giving up." next to "DefOpenAL32.dll"; "ALAudio: no OpenAL devices found."; "ALAudio: using
  EAX", `EAXGet`, `EAXSet`, "EAX2.0", "EAX3.0", "EAX3.0Emulated"; "CheckingForEAX"; exported
  `UALAudioSubsystem::SetEAXEffect`, `alEAXGet`, `alEAXSet`; imports `DSOUND.dll` (voice capture: "ALAudio: Using
  DirectSound to record audio." / "Using ALC_EXT_capture to record audio."), `vorbisfile.dll`; Speex voice codec
  strings; build path `C:\dev\Depots\CIS\cruisecontrol\distro\AA2\ALAudio\Src\ALAudioSubsystem.cpp`. The only OpenAL
  library file name in the binary is "DefOpenAL32.dll" (no separate "OpenAL32.dll" string). — VDS
- `ALAudio.int`: `[ALAudioSubsystem] ClassCaption="OpenAL Audio for Windows"`. — VDS
- `Default.ini` (39,223 bytes; it becomes the player's `ArmyOps.ini`), `[Engine.Engine]` line 36:
  `AudioDevice=ALAudio.ALAudioSubsystem`; line 98 `UseSound=True`. Other sections: line 513 `AudioDevice=ALAudio...`,
  lines 521 and 651 `AudioDevice=None` (other engine classes). — VDS `Default.ini`
- `Default.ini` lines 241-265, complete `[ALAudio.ALAudioSubsystem]` section, exact values:
  `UseEAX=False`, `Use3DSound=False`, `UseDefaultDriver=True`, `CompatibilityMode=False`, `MaxEAXVersion=255`,
  `UsePrecache=True`, `ReverseStereo=False`, `Channels=32`, `MusicVolume=0.250000`, `AmbientVolume=0.500000`,
  `SoundVolume=0.500000`, `VoiceVolume=4.000000`, `VolumeScaleRec=0.100000`, `DopplerFactor=1.0`, `Rolloff=1.0`,
  `TimeBetweenHWUpdates=15`, `DisablePitch=False`, `LowQualitySound=False`, `UseVoIP=True`, `UseVAD=False`,
  `UseSpatializedVoice=False`, `SpatializedVoiceRadius=100000`, `EnhancedDenoiser=False`, `LocalZOffset=0.0`. — VDS
- Other audio-related defaults in `Default.ini`: line 876-877 `[Engine.AmbientSound] AmbientVolume=0.25`; line 892
  `bLowSoundDetail=False`; lines 367-372 an unused `[XBoxAudio.XBoxAudioSubsystem]` section; lines 69-70
  `Paths=../Sounds/*.uax`, `Paths=../Music/*.umx`; line 64 `MusicPath=../Music`. — VDS
- `DefUser.ini` (16,535 bytes) has no audio-device keys; only voice / announcer items: line 393
  `TextToSpeechVoiceVolume=1.0`, 398 `AnnouncerVolume=4`, 439 `VoiceChatCodec="CODEC_48NB"`, 440
  `VoiceChatLANCodec="CODEC_96WB"`. — VDS
- `server.ini` has its own `[ALAudio.ALAudioSubsystem]` (line 231; `Use3DSound=False`, `MusicVolume=0.10000`,
  `SoundVolume=0.30000`), irrelevant for clients. — VDS
- Sound content: `raw-files/Sounds` 57 files, 829 MB (`.uax`); `raw-files/Music` 13 MB (`.ogg`, e.g.
  `USArmyMainThemeBoostEQ256.ogg`). — VDS `du`/`ls`

### Inferences
- Because `ALAudio.dll` only names `DefOpenAL32.dll`, a system-wide `OpenAL32.dll` (Creative router, OpenAL Soft
  installed in System32) is most likely never used by this build, whatever `UseDefaultDriver` says; the audio path on
  every Windows client is ALAudio -> DefOpenAL32.dll (Creative 0.99 wrapper) -> DirectSound3D / DirectSound / waveOut.
  (Inference from strings; not verified by running the game.)
- On Windows Vista and later DirectSound has no hardware layer, so that old wrapper gets software DirectSound and
  cannot find EAX; on XP with a Creative card the same DLL could use hardware DirectSound3D + EAX. With the default
  `UseEAX=False` / `Use3DSound=False` a stock install uses plain 2D panning ("Use3DSound" is what selects the
  DirectSound3D device in UE2 ALAudio; inference from the device strings and general UE2 behaviour).
- The DLL swap candidates for "one sound core on XP and 11" would be: replacing `DefOpenAL32.dll` itself (same file
  name), or adding a `dsound.dll` (DSOAL-style) next to ArmyOps.exe. Both collide with PAC file checks, see section 4.

### Gaps
- The exact FileVersion digits after "0.99" (needs a proper version-resource reader; no `strings`/`python` step was
  run on the server).
- Which device ALAudio actually opens on a Windows 11 machine and what `ArmyOps.log` prints ("AL_RENDERER",
  "AL_EXTENSIONS", "ALAudio: using EAX"): no game log was read (the PC rule forbids starting the game here).
- What `UseDefaultDriver=False` and `CompatibilityMode=True` do in this binary (no disassembly was done).

## 2. Windows desktop app and XP "AAO285 Classic": what they write, ship or check for audio; what Settings expose

### Takeaway
Neither launcher ships, replaces or patches any audio DLL: the game files (including `ALAudio.dll` and
`DefOpenAL32.dll`) are installed unchanged from the server manifest. At every start they write only three ALAudio keys
into `ArmyOps.ini`: `SoundVolume`, `MusicVolume` (0 while joining a server) and, in the desktop app, `UseVoIP=False`.
`UseEAX`, `Use3DSound`, `UseDefaultDriver`, `CompatibilityMode`, `Channels`, `LowQualitySound` are never touched for
the native game; they stay as in the player's own ini (default: all off / 32 channels).

### Cited Findings
- Windows desktop app: the ini files for ArmyOps.exe are the account's own `ArmyOps.ini` / `User.ini` (or the files on
  disk, or `Default.ini` / `DefUser.ini`), then the launcher's `settings.set` list is applied key by key, then the
  server's settings policy fixes banned values, then both files are written to `System`. — `desktop/src/native-game.js`
  lines 14, 36-67
- The `settings.set` list for the native game (web launcher code running inside the app) contains for audio only:
  `ALAudio.ALAudioSubsystem SoundVolume = min(1, master*effects)`, `MusicVolume = min(1, master*music)` (always
  written) and `UseVoIP=False` (the engine's own voice chat is replaced by our team voice). —
  `work/input-probe/launcher/launcher.js` lines 1543-1544, 1551
- On a server join the app also sets `MusicVolume=0.000000` (menu music silent while connecting); after the game
  `unquietIni` puts the player's music level back before the files go to the account. — `launcher.js` lines 1576-1586
- After the game the launcher reads `SoundVolume` / `MusicVolume` back from the game's ini into the account settings
  (changes made in the game's own Audio menu survive). — `launcher.js` lines 1568-1570, 2420-2424
- Settings > Audio in the launcher (`launcher.js` lines 1096-1114): group Device = sound card (`audioDevice`), speaker
  layout (Stereo / 3D phones `hrtf` / 4.0 / 5.1), sample rate (auto / 44,100 / 48,000), audio latency (low /
  balanced); group Team voice (mode, push-to-talk key, microphone); group Volume = master (0-2), effects, music, mute
  in background. Rows flagged `web:true` (speaker layout, sample rate, latency, mute in background) and the sound-card
  row are hidden when the app runs the native game (`NATIVE_SET`, lines 1070, 1098, 1149). So on Windows with
  ArmyOps.exe the player sees only Team voice + the three volume sliders; there is no EAX / 3D sound / channels /
  quality switch in our UI (the game's own in-game Audio menu remains).
- Defaults of the account settings: `speakerLayout:'stereo'`, `sampleRate:'auto'`, `audioLatency:'balanced'`,
  `masterVolume:1`, `effectsVolume:1`, `musicVolume:1`, `muteInBackground:true`. — `launcher.js` line 1035; server-side
  ranges `masterVolume (0,2)`, `effectsVolume (0,1)`, `musicVolume (0,1)` — `work/input-probe/accounts.py` line 29
- The ArmyOps.exe runner `desktop/native/aao285-run.cs` contains no sound / audio / dsound / openal / winmm code
  (grep, no matches); it handles LAN-mode flags, borderless and push-to-talk only.
- XP "AAO285 Classic": `native_settings()` writes `SoundVolume` and `MusicVolume` (same formulas), nothing else in the
  ALAudio section; `quiet_join` writes `MusicVolume=0.000000`; `collect_ini()` restores the music level after the game;
  `settings_from_game()` reads both volumes back. Its Settings have an AUDIO tab with master / effects / music volume
  keys (`masterVolume`, `effectsVolume`, `musicVolume`). — `desktop/xp/src/main.c` lines 44, 55, 62, 87-96, 111-121,
  501; `desktop/xp/src/game.c` lines 98-108
- Game files are installed from the server's file list, which includes `System/DefOpenAL32.dll` (159,744) and
  `System/ALAudio.dll` (192,512); `System/User.ini` and `System/ArmyOps.ini` are the only "local config" files. — VDS
  `/opt/aac/game-root/files.json`; `desktop/src/game-files.js` line 15
- The desktop app's own sounds (menu music mp3, match-found sound, team voice through LiveKit) are launcher features
  played by Chromium, separate from the game engine's audio. — `docs/DEVICE-LOG.md` lines 1034-1042, 2834-2849

### Inferences
- Windows 10/11 desktop players and XP Classic players run the same binaries with the same defaults; any difference
  they hear comes from the operating system's DirectSound (hardware DS3D/EAX on XP with a suitable card, software
  mixer on Vista+), not from our code.
- A player's ini is shared through the account between computers, so a player who turns on `UseEAX` / `Use3DSound` in
  the game's menu carries that to every PC (and into the browser engine's ini, where it has no EAX effect).

### Gaps
- Whether Classic runs the PAC file scan (not read in `desktop/xp/src`); see section 4.
- No listening test or log of the native game on Windows 11 or XP exists in the repository.

## 3. Browser engine: how OpenAL / ALAudio is satisfied

### Takeaway
The original `ALAudio.dll` is translated to WebAssembly and runs unchanged, but `DefOpenAL32.dll` is NOT translated:
it is replaced by a virtual module whose 76 `al*` / `alc*` entries are implemented in JavaScript (`openal.mjs`) and
rendered with Web Audio (`audio-player.mjs`). 3D sources go through a `PannerNode` with `panningModel='HRTF'` and
distance attenuation; there is no EAX, no reverb, no Doppler, no DirectSound / waveOut emulation.

### Cited Findings
- `ALAudio` is one of the translated native game modules (`work/input-probe/game-modules.json` line 132; VDS:
  `/opt/aac/game-root/alaudio/` holds its translation: `functions.c` 2.7 MB, `relocated.dll`, `exports.json`).
- When the game calls `LoadLibrary("DefOpenAL32.dll")`, the emulator returns a virtual module at base `0x7e000000`
  ("OpenAL over WebAudio") whose exports are the JavaScript functions of `createOpenAL`; `GetProcAddress` on that
  base resolves from `openal.exports`. Only in game sessions with a sound sink (`options.onAudio`); the dedicated
  server and tests get "OpenAL library not provided by this runtime; audio playback unavailable" (error 126). —
  `work/input-probe/test-core.mjs` lines 34-36, 233-239, 245
- `openal.mjs` (171 lines) is an OpenAL 1.1 state machine kept next to the guest so queries (source state, processed
  buffers) are answered synchronously in game time; playback is emitted as a list of operations. It reports device
  name "AAC WebAudio", `AL_VENDOR` "American Army Command", `AL_VERSION` "1.1", `AL_RENDERER` "WebAudio", empty
  `AL_EXTENSIONS`; `alIsExtensionPresent` always 0; `ALC_FREQUENCY` 44100, refresh 60, 28 mono + 4 stereo sources
  (`maxSources=32`); capture functions return 0. — `work/input-probe/openal.mjs` lines 1-4, 21-32, 83-103
- EAX is not offered: `al.resolve('EAXSet')===0` is asserted in the test. — `work/input-probe/test-openal.mjs` line 11
- `alBufferData` converts PCM (8-bit unsigned / 16-bit signed, mono / stereo) to Float32 planes at the buffer's own
  frequency and emits a `buffer` op. — `openal.mjs` lines 126-133
- Source parameters forwarded to the page: gain, pitch, position, looping, source-relative, reference distance,
  rolloff factor, max distance; listener position, orientation, gain; distance model. Stored but NOT rendered: source
  and listener velocity, Doppler factor / velocity, speed of sound, direction and cones, min / max gain. —
  `openal.mjs` lines 57-73, 104-116
- The worker collects the operations and posts them to the page once per frame (`status:'AUDIO'`, PCM planes
  transferred). — `work/input-probe/gpu-init-worker.mjs` lines 30-31, 274; page side `launcher.js` line 1704
- `audio-player.mjs` (51 lines): one `AudioContext({latencyHint:'interactive'})` (no sample rate given, so the device
  rate; buffers keep their own rate, clamped 3,000-384,000 Hz, and the browser resamples), master `GainNode`; each
  OpenAL source = `GainNode -> PannerNode -> master`, with `panner.panningModel='HRTF'` for every source; sources
  marked relative to the listener bypass the panner; distance model `inverse` (AL inverse / inverse-clamped) or
  `linear`; `refDistance`, `rolloffFactor`, `maxDistance` from the game; pitch = `playbackRate`; queued stream buffers
  are scheduled back to back; listener gain multiplies the master gain. No `ConvolverNode` / reverb, no filters. —
  `work/input-probe/launcher/audio-player.mjs` lines 1-51
- The player is created on the Join click with volume `masterVolume*effectsVolume`, held silent while the loading
  card covers the map and faded in with the first map frame. — `launcher.js` lines 1700-1701, 1865;
  `docs/JOIN-TIMELINE.md` lines 29-34, 59-67
- ALAudio's own streaming thread is registered but never run ("sound effects play from the main thread, streamed
  in-game music waits for cooperative threads"). — `test-core.mjs` lines 167-171
- `dsound.dll` is not provided: `LoadLibrary` fails with "DirectSound not provided by this runtime; Bink movies play
  without sound"; `DirectSoundCaptureCreate` returns `DSERR_NODRIVER`, so the engine's voice capture is unavailable. —
  `test-core.mjs` lines 232, 421-423. From `winmm.dll` only timers are emulated (`timeGetTime`,
  `timeBeginPeriod`), no `waveOut`. — `test-core.mjs` lines 140-141
- Ini written for the browser engine: `SoundVolume` / `MusicVolume` only when a volume differs from the default,
  `Use3DSound=True` when the speaker layout is "3D phones" (`hrtf`), always `UseVoIP=False`. — `launcher.js` lines
  1348, 1356-1359. In-game volume changes go through `set ini:Engine.Engine.AudioDevice SoundVolume|MusicVolume` plus
  the Web Audio master gain. — `launcher.js` lines 2505-2506; `docs/LEAVE-AND-SETTINGS.md` lines 44-45
- The Settings rows sound card, sample rate and latency feed `audioOptions()` / `openAudio()`, which are used by the
  device probe and the test tone; `createAudioPlayer` receives only `volume`. — `launcher.js` lines 1239-1248, 1701;
  `audio-player.mjs` lines 5-7

### Inferences
- Browser players already get binaural HRTF panning for every positioned source regardless of the "speaker layout"
  setting, i.e. a different (in direction cues arguably richer) sound picture than Windows desktop players with the
  default `Use3DSound=False`. The three clients do not share one sound core today.
- Effects volume is applied twice in the browser when it is not the default (engine `SoundVolume` and the Web Audio
  master both carry `master*effects`). `setVolume` clamps to 1.0 but the constructor does not, so a master above 1
  behaves differently at start and after a change. (Read from the code, not measured.)
- The chosen sound card, sample rate and latency apparently do not reach the game's `AudioContext` (only the probe /
  test tone and team voice use them).
- In-game streamed music (ogg through ALAudio's stream thread) probably does not play in the browser engine.

### Gaps
- Not measured by ear or with captures: how close the Web Audio attenuation curve is to the Creative wrapper's.
- Whether ALAudio in the browser takes its "3D" code path only with `Use3DSound=True` (the JavaScript OpenAL accepts
  any device name; the effect of that key on ALAudio's calls was not traced).

## 4. PAC anticheat: audio settings and files it checks; would replacing an OpenAL DLL be flagged?

### Takeaway
Yes. `pac-manifest.json` lists SHA-256 hashes of every game file including `System/ALAudio.dll`,
`System/DefOpenAL32.dll`, `ogg.dll`, `vorbis.dll`, `vorbisfile.dll` and all sound packages, so a replaced
`DefOpenAL32.dll` is a "modified" finding (block, code PAC-F01), and any added `.dll` in `System` (for example
`OpenAL32.dll`, `dsound.dll`, `soft_oal.dll`) is "extra-code" (block, PAC-F02). The only audio setting rule is
`AmbientVolume >= 0.10`.

### Cited Findings
- VDS `/opt/aac/game-root/pac-manifest.json` (106,962 bytes, format 1, generated 12 Nov 14:00) contains
  `"System/ALAudio.dll":{"size":192512,"sha256":"775896ad5aed9945e7ef696beb8a76a80f42c2641ead828dc0300ef1338c7edc"}`,
  `"System/DefOpenAL32.dll":{"size":159744,"sha256":"1eb60a5e43d9db584de47e807ae90adc6d6ff67f7d2274ee254f7fe0df433e03"}`,
  `System/ALAudio.int`, `System/Default.ini`, `System/ogg.dll`, `System/vorbis.dll`, `System/vorbisfile.dll`. Hashes
  match the files on the server (sha256sum).
- Desktop client check before ArmyOps.exe starts for a server: every installed file of the manifest except
  `System/User.ini` and `System/ArmyOps.ini` is hashed; a different hash = finding `modified`. Then the folders
  `System`, `System/save`, `Textures`, `Maps`, `StaticMeshes`, `Sounds`, `Animations`, `Music`, `KarmaData` are scanned
  for files not in the manifest with code extensions (`.dll .exe .asi .u .flt` = `extra-code`) or content extensions
  (`.utx .usx .ukx .uax .umx .aao .int` = `extra`). An `allowExtra(rel, sha256)` hook exists for files the launcher
  itself adds (macOS: DXVK's `System/d3d9.dll`, exact build only). — `desktop/src/pac.js` lines 1-16, 31-32, 41-62
- Server decision for the files layer: `modified` -> action `block`, code `PAC-F01`; `extra-code` -> `block`,
  `PAC-F02`; otherwise ok. — `work/input-probe/pac.py` lines 5, 22, 169-171
- Process layer while the game runs (every 10 s, Windows only): program names and the modules loaded into
  ArmyOps.exe (`tasklist /M`) are matched against a watch list sent by the server. — `desktop/src/pac.js` lines 64-77
- Settings policy (10 rules): the single audio rule is `ArmyOps.ini [ALAudio.ALAudioSubsystem] AmbientVolume` minimum
  0.10 (default 0.500000), reason "Ambient sound muted or nearly muted: map noise gone, footsteps and gunfire stand
  out". Violations are set back to the default and reported (PAC-C01). No rule on `UseEAX`, `Use3DSound`,
  `SoundVolume`, `MusicVolume`, `Channels`, `LowQualitySound`, `Rolloff`, `DopplerFactor`; the docstring says "music
  ... free". — `work/input-probe/settings_policy.py` lines 1-34; tests `test-settings-policy.py` lines 39-44
- The check runs at start and after the game in the desktop app (`/api/settings/check`) and in Classic
  (`check_files(files,"exit")`). — `desktop/src/main.js` lines 236-240; `desktop/src/native-game.js` lines 63, 68-72;
  `desktop/xp/src/game.c` line 108
- Plan table: "ini cvars: ambient sound off, FOV, turn speed, no grass/fog ... settings policy (live)". —
  `docs/PAC-PLAN.md` line 16

### Inferences
- Shipping a different OpenAL implementation to players is possible only as an official change: put the new DLL into
  the game root on the server so that `files.json` / `pac-manifest.json` carry its hash (then every client gets the
  same file and PAC accepts it), or add an `allowExtra` entry for an added file. A player doing the swap alone would
  be blocked from joining.
- A system-level wrapper outside the game folder (e.g. Creative ALchemy's registry / its own `dsound.dll` placed in
  the game folder is how ALchemy normally works, which would be an extra-code file) is not covered by the file scan
  unless it sits in the scanned folders; a foreign module loaded into ArmyOps.exe is only reported if its name is on
  the server's module watch list (list contents not read).
- Keys that could give an audio advantage besides ambience (`Rolloff`, `SoundVolume` vs `AmbientVolume` ratio,
  `[Engine.AmbientSound] AmbientVolume`) are currently unrestricted.

### Gaps
- Contents of the server's process / module watch list (not opened).
- Whether AAO285 Classic (XP) performs the manifest file scan like the Electron app; only its settings check was seen.
- `docs/PAC-1.0.md` contains no mention of audio, sound or OpenAL (grep), so there is no written policy on audio DLLs.

## 5. Mac Wine runtime (brief)

### Takeaway
On Apple-silicon Macs the same ArmyOps.exe, ALAudio.dll and DefOpenAL32.dll run inside the bundled Wine (Windows
version set to "winxp"); sound goes through Wine's DirectSound to CoreAudio. Nothing audio-specific is configured and
nobody has listened to it in a documented test.

### Cited Findings
- Test table: "Sound | DirectSound -> winecoreaudio loads, ALAudio initialises ("Using DirectSound"), no errors; not
  listened to (agent has no audio)." and, under "Not tested", "sound by ear". — `docs/MAC-WINE-TEST.md` lines 35, 172
- Runtime manifest environment: `WINEDLLOVERRIDES=d3d9=n,b`, `WINEDEBUG=-all`, `windowsVersion: winxp`; the launch
  adds `mshtml=d;winemenubuilder.exe=d`. No dsound / openal override. — `desktop/mac-runtime/build-runtime.sh` line
  46; `desktop/mac-runtime/README.md` line 85; `desktop/src/mac-native.js` line 129
- The Mac path reuses the Windows ini handling (`native-game.js`), so the same three ALAudio keys are written. —
  `desktop/src/mac-native.js` line 3
- Early entry: "menu renders ... DirectSound/CoreAudio and input load". — `docs/DEVICE-LOG.md` line 7335

### Inferences
- Wine's DirectSound is a software mixer with DirectSound3D emulation and no EAX, so Mac players are in the same
  position as Windows 10/11 players.

### Gaps
- No audible verification on a Mac; the MAC machine was not reachable from this task.

## 6. Earlier notes about sound quality, EAX, OpenAL or player complaints

### Takeaway
There are none before 12 Nov 2026: the repository documents only how browser sound was brought up and synchronised
with the picture. The first mention of the topic is the owner's request of 12 Nov ~21:25 that started this research.

### Cited Findings
- Owner's request (Polish, voice note): can the sound be reworked to be like on Windows XP, which sound engine
  earlier versions used, why they are emulated by the new system, how players coped (forums, aa25 / Assist), "zeby gra
  miala jeden rdzen dzwiekowy, ten sam dzwiek na XP i na 11"; plan: research only, no code, no deploy. —
  `docs/NOW.md` lines 238-246
- Searching `docs/` for openal / alaudio / eax / dsound / DirectSound / "3D sound" / HRTF finds only: the join
  timeline ("Connecting To Audio Driver" ~2 s: OpenAL buffers of the map's sounds are converted and sent to the page;
  first OpenAL play ops at 49.6 s before the fix, sound held and faded in afterwards) — `docs/JOIN-TIMELINE.md` lines
  24-34, 59-79; `docs/DEVICE-LOG.md` lines 7875-7890; in-game volume changes — `docs/LEAVE-AND-SETTINGS.md` lines
  44-45; the Mac Wine table above. No entry about EAX, sound quality, positional audio or a player complaint about
  how the game sounds.
- Early engine evidence files record the path before the JavaScript OpenAL existed (ALAudio attach failing, "audio
  unavailable"). — `evidence/alaudio-startup.json`, `evidence/audio-unavailable-startup.json`
- Bug reports have a "sound" category in the web launcher and in Classic. — `docs/BUG-REPORTS.md` line 15;
  `desktop/xp/src/main.c` lines 36-37
- Project context states only "joins in ~45 s with picture and sound together". — `docs/PROJECT-CONTEXT.md` line 48

### Inferences
- The topic is new for the project; no prior decision constrains the choice of approach, apart from the standing
  rules "Windows XP must play the same" and cross-play fairness (PAC).

### Gaps
- Bug reports filed by players under the "sound" category live in the production database and were not read
  (out of scope and player data); Discord discussions were not searched.
