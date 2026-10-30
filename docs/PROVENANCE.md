# Sources and build limitations

The local research pipeline uses the lifter/runtime foundations from https://github.com/th0mk/nfsu2-web at commit dd32a0adfa4ba445d5bcc864c006a51d3273924a. The upstream MIT notice is preserved in NFSU2-UPSTREAM-LICENSE.txt. The upstream checkout and generated game translations are not vendored here. This snapshot does not claim independent ownership of upstream foundations or grant rights to the game.

The included adapters, harness and build orchestration document the AA experiment. Original binaries and derived generated translation units remain local. Prior stages outside work/input-probe are not fully packaged; make a dependency manifest and portable build before claiming reproducibility.

Direct3D structure reference: https://raw.githubusercontent.com/microsoft/win32metadata/main/generation/WinSDK/RecompiledIdlHeaders/shared/d3d9caps.h
Interface reference: https://raw.githubusercontent.com/microsoft/win32metadata/main/generation/WinSDK/RecompiledIdlHeaders/shared/d3d9.h

Evidence is scoped: Node adapter tests validate argument/memory/state behavior. The saved browser report validates initialization through GetDeviceCaps alongside a separate WebGL2 draw/readback diagnostic. It does not validate rendering the game, multiplayer, hardware acceleration or 120 FPS.
