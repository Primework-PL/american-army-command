# Regional nodes (USA first) — 7 Nov 2026

**Live since 7 Nov 2026:** `us` = Hetzner CPX21 Ashburn 178.156.249.172 (root key = the MAC key; root password in
~/Documents/AAC-dev-scratch/region-us/), one server us1 Public/MapVote. Update: `SERVERS=us1 deploy-region.sh 178.156.249.172`
(restarts the relay and the server: only when the node is empty, check /api/servers first).

Owner, 7 Nov: "robmy USA ... 3 serwery im zrobić: deathmatch, public i coop", "IP amerykańskie, żeby ludzie z Ameryki
mieli lepszy ping". The game traffic of a browser player and of a native PC player both pass through the UDP relay of
the machine that runs the game server, so a short ping needs the **relay and the game servers** in that region. The
launcher, accounts, chat, stats and the admin console stay on the VDS in Wrocław.

```
 player in the USA ──(wss://us.play.aao285.gg/net?ticket=…)──> us node: relay_node.py ──> aa-server.mjs us1/us2/us3
 native PC in the USA ──(UDP game-us.aao285.gg:1716/1724/1728)──┘        │
                                                                         │ SSH tunnel 127.0.0.1:8768 -> VDS:8767
 launcher play.aao285.gg (accounts, list, chat, stats) <─────────────────┘ reports every 2 s, tracker, identity
```

## Pieces

| Where | What |
|---|---|
| `work/input-probe/relay_node.py` | The node process: own relay (`udp_relay.Relay`, virtual addresses 10.89.x.y), `/net` for players and servers, `/ping`, `/api/game/identity` answered with the relay's knowledge, `/api/tracker`, `/api/servers`, `/api/mm` forwarded to the central over the tunnel, server list reported to the central (`POST /api/region/report`). |
| `work/input-probe/regions.py` | Central store: node reports (12 s TTL), net tickets (90 s, one use). |
| `serve-isolated.py` | `/api/servers` merges regional servers (`id srv:us:<addr>`, `country`, `region`, `relay`, `nativeAddress` = node host:port); `/api/kills` for them; `/api/net-ticket` (signed in) + `/api/net-ticket/verify` (server key); `/api/region/report`, `/api/region/status` (key or local). |
| `gpu-init-worker.mjs` | Opens `data.relay` (with the ticket) instead of the same-origin `/net` when the launcher names one. |
| `launcher/launcher.js` | Fetches a net ticket before joining a regional server; ping column measured per node (`HEAD /ping` every 30 s); seat check by `id`. |
| `udp_relay.py` | `extra_origins`: the launcher's host may open sockets on a regional relay. |
| `deploy/region/` | `deploy-region.sh` (from the MAC), `install-node.sh` (on the node), units `aac-tunnel`, `aac-relay`, `aac-game@`, `nginx-node.conf`, server env files `us1` Public/MapVote (1716), `us2` Deathmatch/FFA (1724), `us3` Coop (1728). Owner 7 Nov: the bought node is a CPX21 (3 vCPU, 4 GB), so it gets ONE server (`SERVERS=us1 deploy-region.sh`); us2/us3 after a rescale to CPX31 (two) or CPX41 (three). |

## Security

- The node authenticates to the central with the server key (`/etc/aac/tracker.env`, same as the game servers); the key
  travels only inside the SSH tunnel. The tunnel user `aacnode` on the VDS can do nothing but forward to 127.0.0.1:8767
  (`restrict,port-forwarding,permitopen`, `Match User` block in sshd_config).
- Calls through the tunnel arrive at the central as local ("trusted") traffic; the node forwards only
  `/api/tracker`, `/api/servers`, `/api/mm/`, `/api/game/` and refuses the rest, so a compromised node still cannot
  reach the admin or account APIs through it.
- A browser socket on the node carries a one-use ticket minted by the central for the signed-in account; without it the
  socket is a guest (same as the central: listed without a name, double-join check impossible).
- Public on the node: only 443 (`/net`, `/ping`), 80 (certbot), 22 and the game UDP ports.

## Setting up the US node (owner + MAC)

1. Owner buys the VPS: Hetzner Cloud **Ashburn**, CPX41 (8 vCPU, 16 GB; every game server takes ~2.7 GB RSS on the
   VDS), Ubuntu 24.04, the MAC key `~/.ssh/aac_server_ed25519.pub` added at creation. Alternative: Vultr New Jersey /
   Chicago, 4 vCPU / 16 GB.
2. Owner adds DNS (dhosting): `us.play.aao285.gg` A → node IP (relay, HTTPS), `game-us.aao285.gg` A → node IP
   (native PC players). Both plain records, no Cloudflare proxy (UDP).
3. MAC: `work/input-probe/deploy/region/deploy-region.sh <node ip>`: tunnel key, repo, game root (VDS → node),
   server env files, `install-node.sh` (packages, units, nginx, certbot, ufw). Re-run after a repo change.
4. Check: `ssh root@<vds> curl -s http://127.0.0.1:8767/api/region/status` shows `us` live with 3 servers; the
   launcher lists them with the US flag and a measured ping; a native client connects to `game-us.aao285.gg:1716`.

## Ranked matches and regions (7 Nov)

- A match gets its region when it is made (`matchmaking.pick_region`): the region most players are closest to
  (Americas -> `us`, South America -> `br`, the rest -> `pl`), among the regions that have a free match pool now; ties
  and unknown countries go to the central. The lobby shows "Server: USA · Ashburn" with the flag from the veto on, and
  "the nearest free server; the USA pool is full or not open yet" when it fell back to the central.
- A node offers a match pool with `AAC_REGION_MM=mm1,mm2` in /etc/aac/region.env (each match server needs ~2.7 GB,
  so not on the CPX21). The central's PoolAllocator queues `match` / `matchstop` requests for that node
  (`Regions.control`), the node takes them with its next report and drops them into /opt/aac/control for its own
  aac-control helper (installed by install-node.sh). The match server reports itself with the match id; the central
  finds it in the node's report, the browser joins through the node's relay, native players through host:port.
- Match chat: `POST /api/mm/chat {match, text}`, kept in the match (80 messages), shown to the match's players from
  the veto to the end (launcher/matchmaking.mjs `chatPanel`, team-coloured names).

## Later

- Brazil: the same files with region `br` (`br.play.aao285.gg`, `game-br.aao285.gg`, prefix 10.90).
- Admin console start/stop/restart for regional servers (today: `systemctl` on the node; `aac-control` is per machine).
- Ranked match servers in a region (`/api/mm/server` already forwards; the pool allocator is central only).
