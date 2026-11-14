# ES2 server on the VDS (LIVE since 14 Nov 2026 ~11:15, pl3, play.aao285.gg:1730; DEVICE-LOG [PC2] 14 Nov)

Owner, 14 Nov 2026: three servers, maps never mixed: **Public** = classic maps, **Coop** = fights against the bots,
**ES2** = the ES2 maps. Code side: `work/input-probe/map-kinds.mjs` (kind `es2` = ES2 Bridge + ES2 Border, the owner
picked ES2 Border for the ES2 server), test `test-map-kinds.mjs`. Deploy only on the owner's "wgraj".

## Env file `/opt/aac/servers/pl3.env` (proposal)

```
AAC_MAP=ES2Bridge
AAC_NAME=AAO285.gg | ES2
AAC_KIND=es2
AAC_MAP_VOTE=1
# ES2 Border is an AI map: live travel between the AI maps breaks the server (DEVICE-LOG [PC] 12 Nov 16:15),
# so the map change goes through the restart fallback, as on Coop.
AAC_LIVE_MAP_CHANGE=0
AAC_ADMIN_NO_PLAYER_FLAG=1
AAC_BADGE_GROUPS=dev=1,owner=1,rank=0
AAC_BADGE_SYNC=0
AAC_GAME_UI=1
AAC_LIST_ORDER=3
AAC_STAFF_AUTO_ADMIN=1
AAC_CONTROL_PORT=18803
# AAC_PUBLIC_PORT_BASE: see "Ports" below (owner's pick)
# AAC_TICKRATE: Coop runs 20 because of the AI; ES2 Bridge is PvP -> start without (64) and watch ES2 Border
```

## Read on the VDS (14 Nov 2026 10:50, read-only, owner's OK)

- Units: `aac-game@pl1` (Public, control 18801, ports 1716/1717/8777), `aac-game@pl2` (Coop, 18802, 1728/1729/8783),
  `aac-dm-preview` (Deathmatch, 18807, 1724/1725/8781); ranked mm1/mm2 env files (18811/18812, ports 1718+2N while a
  match runs). New server = `/opt/aac/servers/pl3.env` + `systemctl enable --now aac-game@pl3` (same template unit).
- Firewall (ufw): UDP 1716-1730 and 8777-8790 open.
- Machine: 4 cores, 24 GB RAM (14.7 GB available), each game server ~3 GB RSS, 8-12 % CPU idle: one more fits.

## Ports (native PC players)

Every even game-port base in 1716-1728 is taken (native-ports.mjs): 1716 pl1, 1718 filtered (H.323), 1720 / 1722 /
1726 ranked mm1 / mm2 / mm4, 1724 Deathmatch (and mm3), 1728 Coop. Options:
1. **base 1730** (1730/1731, query 8784): native-ports.mjs must accept 1730, ufw `1731/udp` must be opened (1730 is
   already open); test with UDP datagrams from outside first (1720 / 1726 lost packets on 5 Nov).
2. browser players only (no AAC_PUBLIC_PORT_BASE, like mm5): no firewall change, PC game cannot join.
3. take mm4's 1726: ranked matches then have one native set fewer.

The Deathmatch server has `AAC_LIST_ORDER=3` today: give ES2 3 and move Deathmatch to 4, or give ES2 4.

## Steps (after "wgraj")

1. Read-only first: pl1.env, pl2.env, the systemd unit / drop-ins of the PL servers, free ports, the relay's port
   mapping (`publicPorts`), firewall / Cloudflare rules for the new public ports.
2. Deploy the code (map-kinds.mjs, aa-server.mjs, map-vote.mjs, tracker.py, launcher) with a backup, as in the
   12 Nov deploy.
3. Create pl3.env, enable the unit, `aac-safe-restart` at 0 players for pl1 / pl2 (their lists change: Public loses
   the ES2 maps, Coop loses ES2 Border).
4. Check: `/api/servers` lists "AAO285.gg | ES2" (kind es2), `maplist` there = "ES2 maps (2)", on Public no ES2 map,
   on Coop 2 maps; a browser bot joins ES2 Bridge and ES2 Border.
5. US node: old code; the same split needs deploy-region.sh (MAC) later.

## Still unknown

How ES2 itself works in a round (reporting key, points, HUD): the rules are in the bytecode of `AGP_ESSObjective`,
`AGP_CoopESSObjective`, `ES2Trigger`, `Action_ES2_SetupObjs`, not read yet. Nobody has played an ES2 round on our
servers yet.
