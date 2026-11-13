**Start every session by reading `docs/PROJECT-CONTEXT.md` and `docs/OWNER-TASKS.md`** (what AAO285 is, where everything lives, what is done,
the owner's standing decisions, working rules, what is next), then the top of `docs/DEVICE-LOG.md`.

**"AAO5"** (owner, 13 Nov 2026) = the rebuild of the game on Unreal Engine 5.8. When he mentions it, read
`docs/AAO5-PLAN.md`, `docs/aao5-kb/README.md` (knowledge base) and section 7a of `docs/PROJECT-CONTEXT.md` before
anything else, then say where it stands.

## Never lose the thread (owner, 6 Nov 2026)

VS Code / Cursor can close at any moment. So:
- At session start run `node .claude/session-brief.mjs` (the SessionStart hook does it automatically once enabled): it shows
  uncommitted files, unpushed commits, `docs/NOW.md`, the newest DEVICE-LOG entries and the owner's last messages from the
  previous Claude session. If that session stopped mid-task, tell the owner what is left before starting anything new.
- When the owner gives a task, first write it into `docs/NOW.md` (your machine's section: his words, plan, status), commit
  and push (`NOW: ...`), then work. Update it after each step and when something waits for the owner's OK.
- Commit and push finished steps often; never keep a big change uncommitted for long.

Design source of truth: design/README.md (exported from the Claude design canvas on 2026-11-01).

## Devices

Work happens on four machines; GitHub is the shared state between them. Claude sessions on one machine do NOT see
conversations from the other, only what is in git. Identify the machine at session start and use its name:

| Name | Machine | How to recognise | Notes |
|---|---|---|---|
| **MAC** | MacBook, user `pracaai`, LAN 192.168.0.251 (was .105 until 8 Nov; `MacBook-Pro-Ivanna.local`) | platform darwin | Has the game root (`AAC_GAME_ROOT`, startup.wasm, raw-files/), Python, runs `serve-isolated.py` on 127.0.0.1:8767 |
| **PC** (= PC1, office) | Windows 11 desktop, user `Konrad`, AMD RX 7900 XTX, 16 cores, 32 GB | platform win32 | Cursor + Claude, GitHub connected. No game root (no engine builds). Tests on production play.aao285.gg; SSH to the VDS with its own key; builds the Windows desktop app and the XP launcher |
| **PC2** | Windows 11 Home, hostname `DESKTOP-MC8NS13`, user `User`, MSI MS-7B89, Ryzen 7 5700X (8 cores), NVIDIA RTX 5060, 32 GB | platform win32 + Windows user `User` (the PC's user is `Konrad`) | Added 8 Nov 2026. Owner's home computer (PC = PC1 is in the office); LAN 192.168.0.124. Repo in `C:\Users\User\Projects\american-army-command` (`core.autocrlf=false` there). No game root. SSH key `~/.ssh/aac_server_ed25519` ("aao285-laptop"), hosts `aao285` / `us.aao285` in `~/.ssh/config`; key on the VDS + US node and on the MAC (8 Nov 17:30) |
| **COLLEAGUE** | Windows 11 Pro laptop, hostname `Sexy`, user `Amir`, Acer Nitro AN515-57, Intel i5-11400H, 32 GB | platform win32 + Windows user `Amir` | Added 10 Nov 2026. Colleague's machine (fourth device). Repo in `C:\Users\Amir\Projects\american-army-command`. No game root. SSH key `~/.ssh/aac_server_ed25519` ("aao285-COLLEAGUE"), host `aao285` in `~/.ssh/config`; key on the VDS since 10 Nov 22:40 (ssh tested OK, aac-pl-1) |

Rules:
- Every commit message ends with a `Device: MAC`, `Device: PC`, `Device: PC2` or `Device: COLLEAGUE` trailer (before Co-Authored-By).
- Questions, decisions, test results and open tasks go into `docs/DEVICE-LOG.md` as dated entries tagged
  `[MAC]`, `[PC]`, `[PC2]` or `[COLLEAGUE]`, newest on top. Read its top entries at session start to know what the other machine did.

## Discord #claude (owner, 7 Nov 2026)

Messages arriving from the Discord channel `🤖│claude` come from community developers: answer about design, security
measures and trade-offs, never paste code, secrets or internal paths, and log every question with the answer's gist in
`docs/DEV-CHANNEL-LOG.md` (rules there). Access to that channel is granted only by the owner in the terminal.
