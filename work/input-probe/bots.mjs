// Deathmatch bots (owner, 9 Nov 2026: "na deathmatch to beda boty AI inteligentne poruszajace sie jak prawdziwi gracze,
// ale tylko tutaj na deathmatch, dodaj ich 5"). Server side only: AAC_BOTS=<n> together with AAC_FFA=1.
// Step 1 (this file now): keep <n> stock NPC soldiers alive on the map. The server-only package AAOBots.u (game-ui/AAOBots,
// never a ServerPackage) is added with GameInfo.AddMutator once the level runs; for each bot the spot is written into
// the mutator (vectors cannot be passed to a function through the session) and AAOBots.SpawnBot() calls the game's own
// NPCPlayerStart.CreateNPC (controller + armed pawn, team 2 = enemy of every player).
// Next steps: movement from the map learned from players (walked spots / trails), hearing, leaning, aim like a human.
export const botsOn = (env = process.env) => env.AAC_FFA === '1' && Number(env.AAC_BOTS || 0) > 0;
import fs from 'node:fs';import path from 'node:path';import {createBrain} from './bot-brain.mjs';
export function createBots({ getSession, levelObject = () => true, log = () => {}, count = Number(process.env.AAC_BOTS || 0), mapName = () => '', spotsDir = process.env.AAC_FFA_SPOTS_DIR || '' }) {
  let next = 0, game = 0, mut = 0, lastError = '', lastState = '', made = 0, failures = 0;
  const bots = new Map(); // controller address -> {since, pawn, name}
  // owner, 9 Nov 2026: "nazywac sie Ruble, Marshal, Apollo, Bober, Gunman" (AAC_BOT_NAMES overrides); a dead bot's name
  // goes back to the pool, so the same five names (and their score rows) come back
  const NAMES = String(process.env.AAC_BOT_NAMES || 'Ruble,Marshal,Apollo,Bober,Gunman').split(',').map(x => x.trim()).filter(Boolean);
  const freeName = () => NAMES.find(n => ![...bots.values()].some(b => b.name === n)) || 'Bot' + (made + 1);
  const dist2 = (a, b) => (a.X - b.X) ** 2 + (a.Y - b.Y) ** 2 + (a.Z - b.Z) ** 2;
  // AAC_BOTS_NEAR=1 (Dev tests): the bot appears 600-900 units from a living player instead of far away
  const near = process.env.AAC_BOTS_NEAR === '1';
  let reportAt = 0, steerAt = 0, steerErr = '';
  const brain = createBrain({ log });
  // owner, 9 Nov 2026: "maja sie respawnowac losowo tak jak kazdy": candidate spots = where real players walked on this map
  // (ffa-mode.mjs records them, <spotsDir>/ffa-spots-<map>.json) plus the player starts; the bot appears at one of the
  // spots farthest from every living pawn (players and bots), a little random among the best ones.
  let walked = [], walkedMap = '', walkedAt = 0;
  const loadWalked = now => { const m = String(mapName() || ''); if (m === walkedMap && now < walkedAt) return; walkedMap = m; walkedAt = now + 60000;
    try { const f = path.join(spotsDir, 'ffa-spots-' + m + '.json'); walked = JSON.parse(fs.readFileSync(f, 'utf8')).filter(v => Number.isFinite(v.X)); } catch { walked = []; } };
  const spot = s => {
    const starts = s.liveObjects('AGP_PlayerStart', []).filter(levelObject).map(o => s.readObject(o.address, ['Location']).Location).filter(v => v && Number.isFinite(v.X));
    if (!starts.length) return null;
    const pawns = s.liveObjects('Pawn', ['bDeleteMe']).filter(levelObject).map(p => s.readObject(p.address, ['Location', 'Health'])).filter(v => v.Location && v.Health > 0).map(v => v.Location);
    if (near && !bots.size) { const humans = s.liveObjects('HumanController', ['bDeleteMe']).filter(levelObject).map(c => s.readObject(c.address, ['Pawn']).Pawn).filter(Boolean).map(p => s.readObject(p, ['Location', 'Health'])).filter(v => v.Location && v.Health > 0).map(v => v.Location);
      if (!humans.length) return null; const p = humans[0]; const ok = starts.filter(v => dist2(p, v) > 300 ** 2).sort((a, b) => dist2(p, a) - dist2(p, b)); return ok[0] || null; }
    loadWalked(Date.now()); brain.setMap(walkedMap, walked); const learned = brain.spawnSpots(); const cands = learned.length >= 20 ? learned : starts;
    const ranked = cands.map(v => ({ v, d: pawns.length ? Math.min(...pawns.map(p => dist2(p, v))) : Math.random() })).sort((a, b) => b.d - a.d);
    const top = ranked.slice(0, Math.max(1, Math.ceil(ranked.length / 10)));
    return top[Math.floor(Math.random() * top.length)].v;
  };
  return {
    state: () => ({ count, alive: bots.size, made, failures, lastError }),
    tick(now = Date.now()) {
      // the brain: every ~100 ms the bots move on the map learned from players (bot-brain.mjs)
      if (bots.size && now >= steerAt) { steerAt = now + 100; const s0 = getSession();
        if (s0) try { loadWalked(now); brain.setMap(walkedMap, walked);
          const pawns = [];
          for (const c of s0.liveObjects('HumanController', ['bDeleteMe']).filter(levelObject)) { const p = s0.readObject(c.address, ['Pawn']).Pawn; if (!p) continue; const v = s0.readObject(p, ['Location', 'Health']); if (v.Location && v.Health > 0) pawns.push({ ctrl: c.address, pawn: p, loc: v.Location, isBot: false }); }
          for (const [c, b] of bots) { const p = s0.readObject(c, ['Pawn']).Pawn; if (!p) continue; const v = s0.readObject(p, ['Location', 'Health']); if (v.Location && v.Health > 0) pawns.push({ ctrl: c, pawn: p, loc: v.Location, isBot: true }); }
          brain.steer(s0, [...bots.keys()].map(c => ({ ctrl: c })), pawns, now); steerErr = '';
        } catch (e) { if (e.message !== steerErr) { steerErr = e.message; log('bots: brain ' + e.message); } steerAt = now + 2000; } }
      if (now < next) return; next = now + 2000; const s = getSession(); if (!s) return;
      try {
        const g = s.liveObjects('GameInfo', []).find(levelObject); if (!g) return;
        // also before the first player (PendingMatch): the bots are there when someone joins (Dev test 9 Nov 04:00)
        const st = s.readObject(g.address, []).$state; if (st === 'MatchOver' || st === 'GameEnded') return;
        if (st !== lastState) { lastState = st; log('bots: game state ' + st); }
        if (game !== g.address) {
          game = g.address; mut = 0; bots.clear();
          const r = s.callFunction(g.address, 'AddMutator', { mutname: 'AAOBots.AAOBots', bUserAdded: false });
          log('bots: AddMutator AAOBots ' + (r.ok ? 'ok' : 'failed: ' + r.error));
        }
        if (!mut) { const m = s.liveObjects('AAOBots', []).find(levelObject); if (!m) { if (!failures++) log('bots: AAOBots mutator not found'); return; } mut = m.address; }
        // forget bots whose pawn is gone (dead: the stock NPC does not respawn)
        for (const [c, b] of bots) { const v = s.readObject(c, ['Pawn', 'bDeleteMe']); const p = v.Pawn ? s.readObject(v.Pawn, ['Health']) : null;
          if (v.bDeleteMe || !v.Pawn || !(p?.Health > 0)) { bots.delete(c); brain.forget(c); log('bots: ' + b.name + ' down after ' + Math.round((now - b.since) / 1000) + ' s'); } }
        // every 10 s: where each bot is and what it does (Dev diagnosis: the owner could not see the first bot)
        if (now >= reportAt) { reportAt = now + 10000;
          { const gri = s.liveObjects('GameReplicationInfo', []).find(levelObject); const arr = gri ? s.readObject(gri.address, ['PRIArray']).PRIArray : null;
            const cards = s.liveObjects('PlayerReplicationInfo', ['PlayerName', 'bBot', 'Team', 'bIsSpectator', 'bOnlySpectator']).filter(levelObject).map(p => p.values.PlayerName + (p.values.bBot ? '[bot]' : '') + (p.values.Team ? '' : '[no team]') + (p.values.bIsSpectator ? '[spec]' : ''));
            log('bots: cards ' + cards.join(', ') + ' | GRI.PRIArray ' + (Array.isArray(arr) ? arr.length : typeof arr)); }
          // where the humans are and how far each bot is (owner 9 Nov 06:10: "nie ma botow na mapie"; 100 units ~ 1.9 m)
          { const hs = s.liveObjects('HumanController', ['bDeleteMe']).filter(levelObject).map(c => s.readObject(c.address, ['Pawn']).Pawn).filter(Boolean).map(p => s.readObject(p, ['Location', 'Health'])).filter(v => v.Location);
            const bl = [...bots.keys()].map(c => s.readObject(c, ['Pawn']).Pawn).filter(Boolean).map(p => s.readObject(p, ['Location']).Location).filter(Boolean);
            for (const h of hs) log('bots: human at ' + [h.Location.X, h.Location.Y, h.Location.Z].map(Math.round).join(',') + ' hp ' + h.Health + ' | bots ' + bl.map(b => Math.round(Math.sqrt(dist2(h.Location, b)))).join(' / ') + ' units away'); }
          for (const [c] of bots) { const v = s.readObject(c, ['Pawn', '$state', 'Enemy']); if (!v.Pawn) continue;
            const p = s.readObject(v.Pawn, ['Location', 'Health', 'Physics', 'bHidden', 'Weapon', 'DrawType', 'RemoteRole', 'bAlwaysRelevant', 'Velocity', '$state']);
            const mv = s.readObject(c, ['Destination', 'MoveTimer', 'MoveGoal', 'MoveSerial', 'DoneSerial']); const pp = s.readObject(v.Pawn, ['GroundSpeed', 'WalkingPct', 'bIsCrouched', 'bIsWalking', 'Acceleration', 'AccelRate', 'fNPC_Speed', 'fNPC_RunSpeed', 'fNPC_WalkSpeed']);
            if (process.env.AAC_BOT_NPCSPEED) { const sp = Number(process.env.AAC_BOT_NPCSPEED); s.writeProperty(v.Pawn, 'fNPC_Speed', sp); s.writeProperty(v.Pawn, 'fNPC_RunSpeed', sp); }
            log('bots:   move goal ' + (mv.MoveGoal ? [mv.MoveGoal.X, mv.MoveGoal.Y].map(Math.round).join(',') : '?') + ' dest ' + (mv.Destination ? [mv.Destination.X, mv.Destination.Y].map(Math.round).join(',') : '?') + ' timer ' + (mv.MoveTimer ?? '?') + ' serial ' + mv.MoveSerial + '/' + mv.DoneSerial + ' | ground ' + pp.GroundSpeed + ' walk% ' + pp.WalkingPct + ' crouch ' + pp.bIsCrouched + ' walking ' + pp.bIsWalking + ' accel ' + (pp.Acceleration ? Math.round(Math.hypot(pp.Acceleration.X, pp.Acceleration.Y)) : '?') + ' rate ' + pp.AccelRate + ' npcSpeed ' + pp.fNPC_Speed + '/' + pp.fNPC_RunSpeed + '/' + pp.fNPC_WalkSpeed);
            log('bots: ' + (bots.get(c)?.name || c) + ' [' + (brain.state(c)?.mode || '-') + ' ' + (brain.state(c) ? brain.state(c).pi + '/' + brain.state(c).path.length : '') + '] ctrl ' + (v.$state || '-') + ' enemy ' + (v.Enemy ? 'yes' : 'no') + ' | pawn ' + (p.$state || '-') + ' at ' + (p.Location ? [p.Location.X, p.Location.Y, p.Location.Z].map(Math.round).join(',') : '?') + ' hp ' + p.Health + ' phys ' + p.Physics + ' hidden ' + p.bHidden + ' draw ' + p.DrawType + ' role ' + p.RemoteRole + ' weapon ' + (p.Weapon ? 'yes' : 'no') + ' speed ' + (p.Velocity ? Math.round(Math.hypot(p.Velocity.X, p.Velocity.Y)) : '?')); } }
        if (bots.size >= count) return;
        const at = spot(s); if (!at) { if (lastError !== 'no spot') { lastError = 'no spot'; log(near ? 'bots: waiting for a player to spawn next to' : 'bots: no player start on this map'); } return; }
        // "maja tez do siebie strzelac, bo to kazdy na kazdego": every bot its own NPC team (players are team 0)
        const name = freeName(); s.writeProperty(mut, 'TeamID', 10 + Math.max(0, NAMES.indexOf(name)));
        s.writeProperty(mut, 'SpawnLoc', { X: at.X, Y: at.Y, Z: at.Z + 40 });
        s.writeProperty(mut, 'SpawnRot', { Pitch: 0, Yaw: Math.floor(Math.random() * 65536), Roll: 0 });
        const r = s.callFunction(mut, 'SpawnBot', { N: name });
        const v = s.readObject(mut, ['LastError', 'LastBot']);
        if (r.ok && v.LastBot && !v.LastError) {
          made++; const pawn = s.readObject(v.LastBot, ['Pawn']).Pawn; const pv = pawn ? s.readObject(pawn, ['Health', 'Weapon', 'Location']) : {};
          bots.set(v.LastBot, { since: now, pawn, name });
          log('bots: spawned ' + name + ' (#' + made + ') at ' + [at.X, at.Y, at.Z].map(Math.round).join(',') + ' health ' + pv.Health + ' weapon ' + (pv.Weapon ? 'yes' : 'NO') + ' (' + bots.size + '/' + count + ')');
          lastError = '';
        } else { failures++; const e = (r.ok ? '' : r.error + ' ') + (v.LastError || ''); if (e !== lastError) { lastError = e; log('bots: spawn failed: ' + e); } next = now + 10000; }
      } catch (e) { next = now + 10000; if (e.message !== lastError) { lastError = e.message; log('bots: ' + e.message); } }
    },
  };
}
