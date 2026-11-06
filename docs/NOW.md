# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Now (owner 6 Nov ~14:40: "wgraj profil, dawaj launcher i nową tabelę w grze, rb od razu"; restart OK now):**
1. AAO285 logo click must open https://aao285.gg (browser), never hide the sign-in screen.
2. Deploy: jacket round 2 + sign-in launcher + merged Score table (AAO285UI.u) + backend; aac-launcher restart
   (+ dm-preview / score-preview). Owner sends a screenshot of the weapon problem after joining.
Status: starting.

**New task (owner 6 Nov ~14:00, dictated):**
A. Jacket: AAO285 logo top-left also on a player's jacket; still too wide -> bigger side margins, aligned; matchmaking
   card without "Last 5"; public card without "Tracked servers" label / tracker tile; overview tiles only Kills,
   Deaths, K/D, Score, Time played (no Rounds); no "Founder" badges; PAC section: short 8-char GUID, tidier "clean"
   layout; clan card also shows the clan's flag; honor bar shows only % (what is left on hover); tracker position on
   the jacket (trophy for #1/#2/#3, "#N in Tracker"), e.g. where Founder was.
B. Launcher rebuild: no Home in the launcher; on start always a dedicated full-screen sign-in screen like the
   owner's "25Assist Login" reference (our background, AAO285 / America's Army logo, "playable on Windows, Mac" with
   the Windows / Mac / Linux icons from the website, Discord + language top right, username / password, sign in <->
   register switch, forgot password, remember me); resizable / full screen.
Status: A committed 16a7f61 (deploy blocked by auto mode, needs the owner's explicit OK; static files only, clan flag needs
   an aac-launcher restart). B committed (see git log): screenshots desktop + phone OK; launcher.js/launcher.html also carry
   the merged Astra changes (favorites API in serve-isolated.py), so B goes live together with the Score table deploy +
   launcher restart. Still open from before: owner's answers on the weapon bug; Score table deploy (1ae0531).

**Current task (owner 6 Nov ~13:45: "wgraj profil i zrób tabele żeby wszystko działało wedle najnowszych rzeczy"):**
- DONE: jacket live on play + aao285.gg/tracker (backup /root/backup-jacket-20261106124438, md5 checked).
- DONE (not live): merge 1ae0531 of Astra's feat/player-card into main (conflicts resolved, FFA list kept), menu
  without scene dimming, table panel 45 % opaque; AAO285UI.u built (28,153,893 bytes, sha256 7b0d90e2...1761,
  game-ui/build/, built with ~/Documents/AAC-dev-scratch/ingame-ui-fonts-venv/bin/python game-ui/build.py);
  npm test green. Deploy = package into raw-files + files.json + pac-manifest, restart all game servers (players!).
- Weapon stuck (reload / looks holstered, native client): NOT found yet. Facts: pl1 healthy (64 ticks/s, no script
  errors) while the owner played 11:35-11:42 UTC alone; Deathmatch had NO joins since its 11:02 UTC restart, so the
  owner's DM case was before the UI rollout -> UI rollout less likely the cause. Candidates: key-up lost when the Esc
  menu opens (stuck sprint = weapon lowered), native helper patches (no-busy / fast grenade), server NextSwapAllowed
  clearing (server-control.mjs fastGrenade, since 4 Nov). Asked the owner: since when, native only?, after Esc?
- Local test kit: own launcher `AAC_GAME_ROOT=~/Documents/AAC-dev-scratch/ingame-ui-runtime AAC_DATA_DIR=<tmp>
  serve-isolated.py --port 8950 --udp-offset 36000` + aa-server on its relay; headless client (uscript/client.mjs,
  set localStorage aaJoinWith=browser) got "Bad User Name" on a fresh local account (to solve). Runtime package =
  new build; Astra's old one kept as raw-files/System/AAO285UI.u.astra-0213.bak.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Current task:** (PC session: write here when you start one)
