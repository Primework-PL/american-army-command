# DOS.Zone research — 2026-10-30

Scope: reference research only. No change to AA runtime architecture, no imported engine, no deployed service. The current AA boundary remains MSVCR71.dll!wcstombs.

## Verified findings
- [js-dos overview](https://js-dos.com/overview.html) describes a frontend with DOSBox/DOSBox-X backends, browser WebAssembly, Windows 9x support, local persistence and network facilities. This is one technology family on the site, not evidence that every game uses DOSBox.
- The live [HLDM lobby](https://dos.zone/mp/?lobby=hldm) credits Xash3D FWGS and links to ololoken/xash3d-fwgs as its web engine.
- That repository's [build configuration](https://github.com/ololoken/xash3d-fwgs/blob/master/wscript), inspected at blob f5ea3baa140192f86c6da283408a59b68ee9689f, explicitly handles Emscripten/wasm and selects WEBGL2 for Emscripten. This supports a browser engine-port architecture; it does not establish the exact revision deployed by DOS.Zone.
- Xash3D targets Half-Life/GoldSrc compatibility. It is not a compatible replacement for the AA engine or its packages.
- The project’s [CS/HL dedicated-server guide](https://github.com/caiiiycuk/awesome-doszone/wiki/CS-HL-Dedicated-Server) identifies Xash3D and a specially adapted browser/server stack. It separates TCP signaling, UDP game data and FastDL asset delivery. It lists TURN/STUN integration as planned for that dedicated-server package, so do not claim all dedicated connections already use TURN.
- The [MP hosting guide](https://github.com/caiiiycuk/awesome-doszone/wiki/Host-own-MP-server) and [TURN/STUN guide](https://github.com/caiiiycuk/awesome-doszone/wiki/Host-TURN-STUN-server) describe infrastructure for peer connectivity. P2P rooms and dedicated game servers must be distinguished.

## Application to AA (recommendations, not completed work)
Keep one-game product scope: login, Play, server list and session. Separate asset download/cache, lobby discovery and actual game packet transport. Test a browser-compatible gateway against one controlled AA server before claiming compatibility with existing servers. Evaluate WebRTC plus relay fallback for transport; do not copy GoldSrc protocol handling into AA. Measure client-to-gateway and gateway-to-server latency separately.

Continue current original-code-to-WASM work at wcstombs, then original graphics initialization and first Bridge frame. Keep the planned NFSU2 WebGPU backend reuse audit. Neither DOSBox nor Xash3D is a justified drop-in replacement based on this research.

## Readiness assessment
The working CS/HL examples demonstrate feasibility of browser FPS delivery, not AA readiness or 120 FPS. Our measured work covers a bounded startup prefix and independent graphics diagnostics. Actual map rendering, playable controls/audio, multiplayer and performance remain unverified. Similar release dates are not a reliable complexity estimate.

Research inspected documentation, source configuration and lobby UI; it did not run a match, capture packets or benchmark DOS.Zone. No claim of universal connection to arbitrary legacy CS servers is made.
