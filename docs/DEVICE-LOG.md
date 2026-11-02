# Device log

Shared notebook between the two machines (see CLAUDE.md, "Devices"). Newest entries on top.
Each entry: date, device tag `[MAC]` or `[PC]`, what was asked, what was done or found, what is open.

## 2026-11-02 [PC] First Windows test session

- Asked: where did we stop; start testing the game on Windows.
- State on GitHub: 48d6a0c (one loading screen from Join to map; AAC Test #1 = Urban Assault free roam).
- PC has no Python and no game files, so it uses the MAC as server through an SSH tunnel
  (`ssh -N -L 8767:127.0.0.1:8767 pracaai@192.168.0.105`). Remote Login had to be enabled on the MAC first.
- Result: launcher loads in Chrome 156 on Windows at http://localhost:8767/launcher.html; crossOriginIsolated = true,
  SharedArrayBuffer available, WebGL2 on AMD RX 7900 XTX (ANGLE/D3D11), no console errors.
  Launcher shows 1 player online and server card "Urban Assault, AAC Test #2, 0/24".
- Open: sign in on PC, run AAC Test #1, measure FPS, check mouse/keyboard feel on Windows.
