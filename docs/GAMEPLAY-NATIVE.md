# Original Gameplay.dll startup — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node checks pass. The original Gameplay DLL is relocated from 0x10000000 to 0x11d00000 with image size 0xe000. Its CRT initializer range was verified from the original call arguments (RVA 0x9000 through 0x9214), containing three nonzero callbacks. All three complete, the original DLL entry returns 1 with balanced ABI, and AScriptedController registers correctly. 170 original functions are translated; dispatch coverage verifies 15251 targets.

Nine game modules now initialize with 87 native classes registered. Existing module, dependency, Karma, LipSinc and package-read assertions remain enabled. System/GamePlay.u was staged from the original installation (155791 bytes, SHA-256 2a04a36d693caff6b0ed112bcb2da891db9d61c4f04fa3f7cea321eceb36124c); evidence records the actual partial reads. No new API stubs or synthetic module returns were added.

Current boundary: `File content not loaded: StaticMeshes/M_AAO_AttachmentsNPC.usx`.

Next stage the requested original NPC attachments package and continue the observed startup path. The name Gameplay refers to a library, not proof of playable gameplay. Latest browser verification remains pending; there is no rendered Bridge map, multiplayer or FPS result.

See [Node evidence](../evidence/gameplay-native-node.json). Reproduction requires the separately staged local originals and existing build-game-modules.py/build-wasm.py workflow, followed by test.mjs. Original assets and generated binary-derived artifacts remain excluded from GitHub. The repository remains a source snapshot, not a standalone game distribution.
