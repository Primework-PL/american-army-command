# AAO285 Classic launcher for Windows XP (plan, 4 Nov 2026)

Owner: the launcher must also run on Windows XP SP3 (and Vista/7/8), because 2.8.5 is an XP-era game; it will be tested
on a real XP machine. The current desktop app (Electron 45, Chromium 156) cannot run there and never will:
Electron/Chromium dropped XP in 2016 (Chromium 49 was the last), and the browser engine path needs WebGPU/WebGL2 and
SharedArrayBuffer that no XP browser has. On Windows our launcher already starts the original ArmyOps.exe, and that
exe runs natively on XP. So the XP launcher is a small native launcher around ArmyOps.exe.

## Findings that shape the design
- **TLS:** play.aao285.gg and aao285.gg accept TLS 1.2/1.3 only, with ECDSA/ECDHE-GCM/ChaCha ciphers (checked 4 Nov).
  XP's Schannel (also IE8, WinHTTP, .NET 4.0 on XP) speaks at most TLS 1.0 with RSA/3DES/RC4: it cannot connect.
  We will NOT lower the server's TLS (accounts and sessions run over it). The XP launcher brings its own TLS 1.2
  stack: mbedTLS (C, static) or BouncyCastle (C#, net40).
- **Certificates:** XP has no modern root CAs; the launcher ships the ISRG Root X1/X2 roots (Let's Encrypt) and pins them.
- **Game start:** desktop/native/aao285-run.cs (PC) already starts ArmyOps.exe as a debuggee and writes the LAN flags
  (Core.dll G_AGPResetFlagsMask=0x88, G_AGPFlags|=0x80, G_AGPFlags4|=0x80) and the account name into User.ini. The debug
  API it uses (CreateProcess DEBUG_ONLY_THIS_PROCESS, Read/WriteProcessMemory, DebugActiveProcessStop) exists on XP SP1+.
- **Native ports:** each server publishes its own UDP port (pl1 1716, pl2 1718; /api/servers publicPort/nativeAddress).

## What it does (same flow as the Windows app: sign in -> install -> play)
1. Sign in (account name + password, or a one-time code from play.aao285.gg for Google/Discord accounts), session kept.
2. Game files: the same files.json (842 files, ~4.5 GB) + preload lists; parallel range downloads with resume and size/ETag
   checks, Repair; install folder choice (default C:\AAO285).
3. Server list from /api/servers (name, map, players, ping, class), Join -> starts ArmyOps.exe with the server's
   nativeAddress; training/free roam offline.
4. Settings: resolution (800x600 up to the screen), window mode, sensitivity, volumes; checked by /api/settings/check (PAC).
5. Update check via https://aao285.gg/downloads/latest.json (key "xp": url + sha256), downloads and verifies the new exe.
6. UI: one window, our dark style, EN/PL first, then the other languages from launcher/i18n.

## Build options (pick one)
- **A (recommended): C/C++ Win32 + mbedTLS**, built with an XP-targeting toolchain (MSVC with the v141_xp toolset, or
  i686 mingw-w64 with _WIN32_WINNT=0x0501 and the static CRT). One exe of a few MB, no runtime needed, runs on XP SP3
  32-bit, Vista, 7, 8, 10, 11. Built on the PC (Windows).
- **B: C# WinForms on .NET Framework 4.0 + BouncyCastle TLS.** Faster to write (reuses aao285-run.cs), but XP users must
  install .NET 4.0 (not built into XP) and BouncyCastle adds ~3 MB.

## Compatibility mode on newer Windows
- The exe gets a manifest with supportedOS for Vista, 7, 8, 8.1 and 10/11 and asInvoker; it runs normally on 10/11 and
  also under "Run this program in compatibility mode for Windows XP (Service Pack 3)".
- ArmyOps.exe itself: the launcher can set the AppCompat layer (HKCU\...\AppCompatFlags\Layers "WINXPSP3") for it on
  Windows 10/11 if the owner wants (option, off by default; DX9 runs on 10/11 without it).

## Testing
- On the owner's real XP SP3 PC (32-bit): first start, sign in, install (resume after a reboot), join Official #1 and
  Coop #2, Exit back to the launcher, settings, update check.
- A VM needs an XP installation ISO and licence from the owner (we can't download one). The MAC is Apple silicon: XP would
  run under QEMU/UTM emulation (slow but enough for the launcher, not for the game). The PC could run it in VirtualBox/
  Hyper-V at full speed, including the game (VirtualBox has 3D for XP guests only partly).
