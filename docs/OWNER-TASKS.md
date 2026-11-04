# Owner's task list (zibi) — every ask until it is done

One checklist for both machines so nothing gets lost. When you finish or change a task, update its line in the same
commit; details stay in `docs/DEVICE-LOG.md`. Status: **todo**, **doing**, **built** (not live), **live** (needs the
owner's test), **done** (owner confirmed), **owner** (waits for the owner), **later**.

| # | Task (owner's words, short) | Who | Status | Notes |
|---|---|---|---|---|
| 1 | Fast grenade draw like 2.5, no "You are still busy initiating the last action" | PC (+MAC browser check) | **doing** | Cause: Engine.dll UInput::ExecInputCommands 0.2 s block (one .rdata double, RVA 0x3bb738). Native: zero written at Engine.dll load (aao285-run.cs, Classic game.c; tested on the PC). Browser: same write in test-core.mjs (MAC: confirm the translated code reads it). Release: desktop 0.2.1, Classic 0.1.3, test-core.mjs. |
| 2 | Join from the launcher without the original AA login screen and its music, as smooth as possible | PC | **doing** | Native ArmyOps.exe shows Entry (login + music) while it connects. |
| 3 | Map vote: `maplist` (numbered), `votemap <n or name>`, `yes`; more than half of the players (22 -> 12); server name "Multiplayer" -> "MapVote" | PC | **todo** | aa-server.mjs: read chat, live map change. |
| 4 | Kill feed with icons in the top right (CS style): killer / weapon icon / victim, team colours, headshot icon, grenade and fragment kills, no text | MAC research, then PC | **todo** | No per-kill data yet (DEVICE-LOG 4 Nov "kill feed"). Browser overlay certain; native only if a server package can draw it. |
| 5 | New scoreboard like CS2/CS:GO in our style: avatars, rank, Elo, stats; click a player -> card with stats, medals, rank, Elo; keep the settings panels on top | PC (browser), MAC (native limits) | **todo** | Browser: our own overlay from the server roster (every 2 s) + profiles. Native: only what 2.8.5's scoreboard can draw (task 6). |
| 6 | Scoreboard rank icon for every player; owner/dev rank icon AND DEV icon; no ADMIN/MOD icons | MAC | **doing** | DEV icon (_Group 1) live since 20:30. |
| 7 | Windows XP must play the same as Windows 10 | PC | **live** | AAO285 Classic 0.1.2 on /download; owner tests on his real XP PC. |
| 8 | Settings in Classic like ours or better (graphics, sound, ini upload) | PC | **live** | Tabs Video/Audio/Controls/Game/.ini/Game files; 0.1.2 adds Auto and game-menu read-back. |
| 9 | Team voice chat (push-to-talk V, speaking overlay) | PC + owner | **owner** | Backend live; owner runs install-livekit.sh on the VDS, then PC builds the client. |
| 10 | Browser: changes in the game's own menu come back into the account | PC | **todo** | Needs an 'ini' message from gpu-init-worker on leave. |
| 11 | Staff join: "You do not have sufficient rights to be a player administrator" message | PC | **todo** | |
| 12 | test-matchmaking.py fails on the VDS (1v1 pool) | PC | **todo** | Not from recent changes. |
| 13 | Half-time side swap after 6 rounds? (now after 4) | owner | **owner** | Say yes -> roundsPerMatch 12. |
| 14 | Native "Failure: BG" check with the DEV icon | owner | **owner** | Join + leave twice with ArmyOps.exe. |
| 15 | Click through launcher tabs (#/servers, #/settings ...) and /download | owner / PC | **live** | Chrome on the PC did not answer. |
| 16 | "US Army" badge for real soldiers | MAC | **later** | Group 5 (U.S. Army Active). |
| 17 | Each new site page gets its own OG image; the app is called "Launcher" | both | **rule** | |
