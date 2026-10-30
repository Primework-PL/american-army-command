# LipSinc controllers and entry into LoadMap — 2026-10-30

Historical checkpoint. Subsequent work is recorded in [native game modules](NATIVE-GAME-MODULES.md).

## Verified result

Original startup fully reads and closes all 47 staged LipSinc controller files, totaling 19439364 bytes. The original Karma loader still returns 1 and closes its file. Original UGameEngine::LoadMap is entered once and reads 5990 bytes in 20 reads from the 347806-byte Entry.aao package. Neither full map deserialization nor speech playback/facial animation has been demonstrated.

Fixed-clock, live-clock, tick-wrap and live-browser tests all pass this bounded checkpoint. The browser's WebGL triangle remains an independent diagnostic; original game drawing has not started. Bridge, multiplayer and 120 FPS remain unverified.

## Changes

- Stage user-supplied original controllers, System/Packages.md5 and Maps/Entry.aao locally. SHA-256 is checked after each copy; conflicting existing staged contents are rejected. Nothing is downloaded or modified in the original installation.
- Include eight more Core paths functions/blocks (564 to 572) and 757 Engine functions/blocks (5548 to 6305), including LoadMap and discovered callees. Inclusion does not imply every branch has executed.
- Record successful file closes, per-controller read/close counts, Entry reads and original LoadMap entry. Assertions require all 47 controllers fully read and closed, and the observed initial Entry reads.
- Increase the diagnostic execution budget from 20 million entries/15 seconds to 100 million entries/45 seconds. The earlier limit stopped during a progressing controller read; the completed checkpoint records 37100502 diagnostic entry calls. Both bounds remain active. These counts are not instructions or FPS.
- Increase the bounded Engine translation budget from 6000 to 8000 functions because LoadMap discovery exceeded the former bound; the final count is 6305.

## Local staging

With the pre-existing experiment prerequisites from README, run:

```sh
python3 work/input-probe/stage-startup-assets.py /path/to/AA285_non_installer
node work/input-probe/test.mjs
```

The staging helper adds 49 files (47 controllers, package manifest, Entry map) to the local raw-files manifest. That manifest and original files are not published here. The helper does not replace missing compiler/runtime prerequisites; this remains a source snapshot rather than a standalone game build.

## Next boundary

`Module not loaded: C:\AA285\System\AGP_Gameplay`

The original DLL is present locally and already staged as bytes, but has no executable mapping/translation in this runtime. Its PE declares preferred base 0x10000000, image size 24576 bytes, entry 0x100016d6, 21 exports, and imports Core.dll/MSVCR71.dll. The preferred base overlaps the mapped D3D9Drv module, so the next step requires a deliberate non-overlapping mapping with relocation, original process attach, export linking and verification of native class registration. Do not merely return a fabricated module handle.

See evidence/lipsinc-entry-browser.json and evidence/lipsinc-entry-node.json. Earlier Karma evidence remains historical.
