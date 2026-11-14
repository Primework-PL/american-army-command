# ES2 server on the VDS (draft, NOT deployed)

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
# TO CHECK ON THE VDS before use (read pl1.env / pl2.env / the DM drop-in / mm*.env and the firewall):
# AAC_CONTROL_PORT=<free control port>
# AAC_PUBLIC_PORT_BASE=<free base; used now: 1716 Public, 1724 Deathmatch, 1728 Coop>
# AAC_TICKRATE=<20 like Coop if ES2 Border's AI is as heavy as on Coop>
# every other line that pl2.env has (staff auto admin, game class ...) copied as on Coop
```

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
