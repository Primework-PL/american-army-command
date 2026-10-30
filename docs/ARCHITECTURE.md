# Target architecture

## Browser-first original game

The current experiment translates x86 game code through a C lifter to WebAssembly and implements a bounded Windows/Direct3D compatibility layer. It does not emulate a complete Windows XP installation. WebAssembly executes translated CPU logic; a graphics adapter maps supported Direct3D behavior onto browser graphics APIs. The present AA diagnostic backend is WebGL2; the NFSU2 reference uses WebGPU. These are not yet equivalent implementations.

The target is a login and Play flow without an installer, on supported Windows/macOS browsers and other validated platforms. The browser still has to transfer and cache code and assets. A first load cannot be download-free. Cross-platform availability and FPS require tests on an explicit support matrix.

## One server directory, three clients

Planned consumers: browser portal, optional desktop launcher and original in-game server menu. A common backend stores server identity, game/build/protocol version, endpoint, map, player counts, capacity, region, password flag and last verified heartbeat. Expired servers disappear or are marked offline. Never mix incompatible 2.5/2.8.5/other editions as if they were interchangeable.

Browser list access can use HTTPS. Joining an original game server requires a separately validated transport bridge and game networking adapter. The in-game list needs investigation of the exact AA 2.8.5 master-server/query calls and an adapter or compatible service; an attractive web table alone does not implement this. Browser-to-service latency and service-to-game-server latency must not be mislabeled as the player's end-to-end game ping.

Screenshot inspiration: server table, map, players/capacity, ping, filters, selected-server player panel and Join. The screenshots illustrate different releases and are visual references, not protocol specifications.

## Existing Lovable project

Existing project: https://lovable.dev/projects/9aee03d5-a33c-4332-ab4b-4ab23b40b207 (America's Army Command). Its project description covers a portal/launcher concept. Live original-game integration has not been verified. This repository backs up the runtime experiment; automatic synchronization with Lovable has not been configured.
