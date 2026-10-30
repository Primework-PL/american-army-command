# Roadmap and acceptance gates

1. **Source backup: complete for current adapter snapshot.** Private GitHub repository, independent tests and explicit progress evidence. Next build-system work: replace local paths with configuration, pin tools, inventory preceding generated stages, and reproduce the initialization result from a clean checkout plus separately supplied game files.
2. **Original graphics initialization: in progress.** GetDeviceCaps now returns a conservative profile. CheckDeviceFormat now rejects five unsupported resource formats truthfully. Translate Core FString::GetCharArray (0x1003cc0), inspect subsequent requirements, then connect original CreateDevice to a real backend. Reject unsupported formats rather than claiming success. Audit reuse of the NFSU2 WebGPU backend before extending the smaller WebGL diagnostic backend further.
3. **Bridge first frame: not complete.** Deserialize original packages, supply textures/geometry/materials and prove that the original renderer draws Bridge. Byte-exact file reading does not satisfy this gate.
4. **Playable local session: not complete.** Camera movement, mouse capture, keyboard, audio, resizing/context recovery and repeatable gameplay without initialization traps.
5. **Online vertical slice: not complete.** Join one controlled AA 2.8.5 server from the browser; validate transport, session/authentication and protocol compatibility. Then expose the same real server in external and in-game lists.
6. **Performance: not measured.** Target 120 FPS means roughly 8.33 ms per frame. Record resolution, hardware, browser, graphics settings, median and p95/p99 frame times, input latency and server latency. No promise of 120 FPS on every device. Optimize after measuring a real map.
7. **Product delivery: later.** Browser login, automatic asset loading/cache, server filters and players panel. Optional downloadable launcher uses the same service; it is not a prerequisite for browser players.

Current next renderer boundary: `UNTRANSLATED_GUEST_FUNCTION at 0x1003cc0` (Core FString::GetCharArray). Browser evidence reports renderer initialization as PARTIAL and gpuDeviceCreated/drawingStarted as false.
