Design source of truth: design/README.md (exported from the Claude design canvas on 2026-11-01).

## Devices

Work happens on two machines; GitHub is the shared state between them. Claude sessions on one machine do NOT see
conversations from the other, only what is in git. Identify the machine at session start and use its name:

| Name | Machine | How to recognise | Notes |
|---|---|---|---|
| **MAC** | MacBook, user `pracaai`, LAN 192.168.0.105 | platform darwin | Has the game root (`AAC_GAME_ROOT`, startup.wasm, raw-files/), Python, runs `serve-isolated.py` on 127.0.0.1:8767 |
| **PC** | Windows 11 desktop, user `Konrad`, AMD RX 7900 XTX, 16 cores, 32 GB | platform win32 | No Python, no game files. Tests the game in Chrome through an SSH tunnel to the MAC: `ssh -N -L 8767:127.0.0.1:8767 pracaai@192.168.0.105`, then http://localhost:8767/launcher.html |

Rules:
- Every commit message ends with a `Device: MAC` or `Device: PC` trailer (before Co-Authored-By).
- Questions, decisions, test results and open tasks go into `docs/DEVICE-LOG.md` as dated entries tagged
  `[MAC]` or `[PC]`, newest on top. Read its top entries at session start to know what the other machine did.
