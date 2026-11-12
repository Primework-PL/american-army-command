# Sound system switch (Classic / New)

Owner, 12 Nov 2026: the player picks the sound system of the original game in the launcher, Settings > Audio.
Background and sources: `reports/Dźwięk AA 285 jak na XP.md`.

| Mode | Library | Where |
|---|---|---|
| Classic | the game's own `DefOpenAL32.dll` (Creative "DS3D Wrapper Implementation" 0.99, sha256 `1eb60a5e...33e03`) | the only mode on Windows XP (AAO285 Classic); the way back elsewhere |
| New | OpenAL Soft 1.25.2, official Win32 `soft_oal.dll` (sha256 `606cf8b4...ea4b0`) | default in the Windows desktop app; Mac runtime (untested) |

The browser engine has its own OpenAL (openal.mjs on Web Audio): no switch there.
Owner's decision: no forced single mode in matches, ranked included.

## Facts read from the binaries (12 Nov)

- `ALAudio.dll` loads `DefOpenAL32.dll` by that fixed name, unconditionally (the only two references to the name are
  the load and its error message). `UseDefaultDriver` ("System Driver") does not pick another library. It then opens
  the device by name: "DirectSound3D", "DirectSound" or "MMSYSTEM". OpenAL Soft knows these three names.
- The official OpenAL Soft 1.25.2 Win32 build imports `AVRT.dll` (Vista and later): it cannot load on Windows XP.
  A New mode on XP would need an older release or an own build; not planned.
- OpenAL Soft reads `alsoft.ini` from the program's folder and from `ALSOFT_CONF` (wins over `%AppData%\alsoft.ini`).

## How it works

- Game root (server) carries two extra files, listed in `files-extra.json` and so in `pac-manifest.json`:
  `System/SoundNew/soft_oal.dll` and `System/SoundClassic/DefOpenAL32.dll` (a copy of the original).
- `desktop/src/sound-system.js`: before every game start the app makes `System/DefOpenAL32.dll` a copy of the chosen
  library, writes `System/alsoft.ini` for New (headphones = HRTF, or speakers; EAX on; no Windows spatial output) and
  removes it for Classic; the game gets `ALSOFT_CONF` (Windows only).
- `game-files.js` (ALT): the swapped file counts as installed while its size is one of the two copies.
- `pac.js` (ALT): the hash of either copy passes; any other file there is still "modified" (PAC-F01).
- `launcher.js`: settings `soundSystem` (classic / new) and `soundOutput` (headphones / speakers), shown only when the
  app reports `soundSwitch`. New also writes `Use3DSound=True`, `UseEAX=True`, `CompatibilityMode=False`.
- Game files without the two copies (before the deploy): the app stays on Classic and touches nothing.

## Deploy (only on the owner's "wgraj")

1. VDS game root, as the owner of the game files:
   `mkdir -p raw-files/System/SoundNew raw-files/System/SoundClassic`;
   `soft_oal.dll` from `deploy/game-root/System/SoundNew/` of the commit (binary, check the sha256 above);
   `cp -p raw-files/System/DefOpenAL32.dll raw-files/System/SoundClassic/`;
   add both paths with their sizes to `files-extra.json`; `python3 pac_manifest.py /opt/aac/game-root`.
2. Backend `accounts.py` (two new settings keys): `aac-safe-restart aac-launcher --wait`.
3. Launcher statics: `launcher.js`, `i18n/*.json`.
4. Desktop release (Windows build on the PC, Mac on the MAC) with `sound-system.js`; `latest.json`.
   Until a player has that app version the two settings rows do not show.
5. Licence: OpenAL Soft is LGPL; `COPYING.txt` and the source link (https://openal-soft.org/, 1.25.2) go on the
   launcher's Licences page with the release.

## First runs (12 Nov, PC, Windows 11, offline map Pipeline)

Three starts with soft_oal.dll in place of DefOpenAL32.dll (helper aao285-run.exe, ALSOFT_LOGFILE): the game loads
the library, opens "DirectSound3D" = the default Windows output through WASAPI, "1st order + Full HRTF rendering
enabled, using Built-In HRTF", 256 sources, the map comes up, no crash, clean shutdown. With UseEAX=True the library
sets up its EAX effect slots and logs the game's reverb commits (two different environments); with UseEAX=False it
does not. So the old ALAudio does drive EAX on OpenAL Soft. The game asks for 44100 Hz (device 48000: converter).
Seen on the way: the game opens the microphone through OpenAL (ALC_EXT_capture) although UseVoIP=False (Classic
logs "Using DirectSound to record audio" at the same place); OpenAL Soft also reads the player's own
%AppData%lsoft.ini before ours (our keys win, his other keys stay): pin more keys or block that file later.
NOBODY HAS LISTENED YET: logs only.

Owner after that: no fuss with a choice: XP = the original, every later Windows = OpenAL Soft. Default is New;
Classic stays in Settings as the way back.

## Not tested yet

Nothing here was heard in the game. Open: whether the old ALAudio turns EAX on with OpenAL Soft (it asks for
"EAX3.0" / "EAX2.0"), 2D sounds (music, menu, radio) through HRTF (openal-soft issue 837), volume balance against
Classic, the Mac runtime (Wine), voice capture (ALAudio uses ALC_EXT_capture or DirectSound; team voice is ours, not
the game's). First test: one PC, offline map, both modes; `ArmyOps.log` lines "ALAudio: using EAX" / "Device supports".
