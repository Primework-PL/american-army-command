// Deathmatch bots, movement (owner, 9 Nov 2026: "biegaly ... zapamietywaly sciezki innych graczy ... musza uczyc sie mapy").
// The multiplayer maps carry no AI navigation (map survey 9 Nov), so the bots move on a map learned from the players:
// ffa-mode.mjs records every spot a living player stood on (256-unit grid, ffa-spots-<map>.json). Two recorded spots in
// neighbouring grid cells at a similar height are taken as walkable between each other; that graph is the bots' map and
// grows with every game. Each bot hunts the nearest other pawn (player or bot) along the graph, else roams to a far
// spot; every ~100 ms the next route point goes to the bot's AAOBotController (engine MoveTo: real run); no progress for
// 1.5 s -> next node or a new route. With an enemy in sight the game's own NPC soldier AI fights (aim, fire, cover).
const GRID = 256, STEP_Z = 72, REACH = 110;
const key = (x, y) => Math.round(x / GRID) + ',' + Math.round(y / GRID);
export function createNav(spots = []) {
  const nodes = [], cell = new Map();
  for (const v of spots) { if (!Number.isFinite(v.X)) continue; const k = key(v.X, v.Y); const list = cell.get(k) || []; if (list.some(n => Math.abs(n.Z - v.Z) < STEP_Z)) continue; const n = { X: v.X, Y: v.Y, Z: v.Z, i: nodes.length, k, nb: [] }; nodes.push(n); list.push(n); cell.set(k, list); }
  for (const n of nodes) { const [cx, cy] = n.k.split(',').map(Number);
    // owner 9 Nov: 12 separate parts kept the bots away from the players -> also cells two apart (about 5 m); a link a bot
    // fails on is dropped (bad links), so the map corrects itself
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { if (!dx && !dy) continue; const far = Math.abs(dx) === 2 || Math.abs(dy) === 2; for (const m of cell.get((cx + dx) + ',' + (cy + dy)) || []) if (Math.abs(m.Z - n.Z) < (far ? STEP_Z / 2 : STEP_Z)) n.nb.push(m.i); } }
  const d2 = (a, b) => (a.X - b.X) ** 2 + (a.Y - b.Y) ** 2 + ((a.Z - b.Z) * 2) ** 2;
  const nearest = v => { let best = -1, bd = Infinity; for (const n of nodes) { const d = d2(n, v); if (d < bd) { bd = d; best = n.i; } } return best; };
  // A* over the grid graph
  const bad = new Set(); const dropLink = (a, b) => { bad.add(a + '>' + b); bad.add(b + '>' + a); };
  const route = (a, b) => { if (a < 0 || b < 0) return []; if (a === b) return [a]; const open = new Map([[a, 0]]), from = new Map(), g = new Map([[a, 0]]); const h = i => Math.sqrt(d2(nodes[i], nodes[b]));
    while (open.size) { let cur = -1, best = Infinity; for (const [i, f] of open) if (f < best) { best = f; cur = i; } if (cur === b) { const p = [b]; while (from.has(p[0])) p.unshift(from.get(p[0])); return p; }
      open.delete(cur); for (const nb of nodes[cur].nb) { if (bad.has(cur + '>' + nb)) continue; const t = g.get(cur) + Math.sqrt(d2(nodes[cur], nodes[nb])); if (t < (g.get(nb) ?? Infinity)) { g.set(nb, t); from.set(nb, cur); open.set(nb, t + h(nb)); } }
      if (g.size > 6000) break; }
    return []; };
  const edges = nodes.reduce((n, x) => n + x.nb.length, 0) / 2;
  // connected parts of the learned map: bots spawn only in the big ones (an isolated roof cell has no route anywhere)
  let comps = 0; for (const n of nodes) { if (n.c !== undefined) continue; const q = [n]; n.c = comps; let k = 0; while (q.length) { const c = q.pop(); k++; for (const m of c.nb) if (nodes[m].c === undefined) { nodes[m].c = comps; q.push(nodes[m]); } } n.cs = k; comps++; }
  const compSize = new Map(); for (const n of nodes) compSize.set(n.c, (compSize.get(n.c) || 0) + 1);
  const big = nodes.filter(n => compSize.get(n.c) >= Math.max(20, nodes.length * 0.1));
  const inComp = c => nodes.filter(n => n.c === c);
  return { nodes, nearest, route, size: nodes.length, edges, comps, big, inComp, dropLink, bad };
}
export function createBrain({ log = () => {} } = {}) {
  let nav = null, navKey = '';
  const st = new Map(); // controller -> {path, pi, goalAt, lastPos, progressAt, mode}
  const flat = (a, b) => Math.hypot(a.X - b.X, a.Y - b.Y);
  return {
    setMap(name, spots) { const k = name + ':' + spots.length; if (k === navKey) return; navKey = k; nav = createNav(spots); log('bots: learned map ' + name + ': ' + nav.size + ' spots, ' + nav.edges + ' walkable links, ' + nav.comps + ' parts, ' + nav.big.length + ' spots in the big parts'); },
    spawnSpots() { return nav ? nav.big : []; },
    forget(c) { st.delete(c); },
    // pawns: [{ctrl, pawn, loc, isBot}] alive; bots: the bot controllers to steer
    steer(s, botList, pawns, now) {
      if (!nav || nav.size < 10) return;
      for (const b of botList) {
        const me = pawns.find(p => p.ctrl === b.ctrl); if (!me) continue;
        let x = st.get(b.ctrl); if (!x) { x = { path: [], pi: 0, goalAt: 0, lastPos: me.loc, progressAt: now, mode: '' }; st.set(b.ctrl, x); }
        if (now >= x.goalAt || x.pi >= x.path.length) {
          // players a little first (a bot counts as 500 units farther); everyone against everyone (owner 9 Nov 06:20)
          const others = pawns.filter(p => p.ctrl !== b.ctrl).sort((p, q) => (flat(p.loc, me.loc) + (p.isBot ? 500 : 0)) - (flat(q.loc, me.loc) + (q.isBot ? 500 : 0)));
          const target = others[0] && flat(others[0].loc, me.loc) < 6000 ? others[0].loc : nav.nodes[Math.floor(Math.random() * nav.size)];
          const from = nav.nearest(me.loc);
          x.path = nav.route(from, nav.nearest(target)); x.pi = 0; x.goalAt = now + 3000; x.mode = others[0] && target === others[0].loc ? 'hunt' : 'roam';
          // no route to the target (another part of the map): patrol inside the own part
          // no route but the target is close and at a similar height: run straight at it (the engine slides along walls)
          if (x.path.length < 2 && others[0] && x.mode === 'hunt' && flat(others[0].loc, me.loc) < 1300 && Math.abs(others[0].loc.Z - me.loc.Z) < 120) { x.direct = others[0].loc; x.path = [-1]; x.pi = 0; x.goalAt = now + 1500; x.mode = 'chase'; }
          else if (x.path.length < 2 && from >= 0) { const mine = nav.inComp(nav.nodes[from].c); const t = mine[Math.floor(Math.random() * mine.length)]; x.path = nav.route(from, t.i); x.pi = 0; x.goalAt = now + 6000; x.mode = 'patrol'; }
        }
        while (x.pi < x.path.length && x.path[x.pi] !== -1 && flat(nav.nodes[x.path[x.pi]], me.loc) < REACH) x.pi++;
        if (x.pi >= x.path.length) continue;
        // in a fight (the NPC AI has an enemy) the brain does not interfere
        const cv = s.readObject(b.ctrl, ['Enemy', 'MoveSerial']); if (cv.Enemy) { x.mode = 'fight'; x.progressAt = now; continue; }
        const n = x.path[x.pi] === -1 ? x.direct : nav.nodes[x.path[x.pi]];
        // the next route point goes to AAOBotController (game-ui/AAOBots), which runs there with the engine's MoveTo
        if (x.sent !== x.path[x.pi] || now - (x.sentAt || 0) > 2500) { x.sent = x.path[x.pi]; x.sentAt = now;
          s.writeProperty(b.ctrl, 'MoveGoal', { X: n.X, Y: n.Y, Z: n.Z }); s.writeProperty(b.ctrl, 'MoveSerial', ((cv.MoveSerial | 0) + 1) & 0x7fffffff); }
        if (flat(me.loc, x.lastPos) > 40) { x.lastPos = me.loc; x.progressAt = now; }
        else if (now - x.progressAt > 1500) { x.progressAt = now; if (x.pi > 0 && x.path[x.pi] !== -1 && x.path[x.pi - 1] !== -1) { nav.dropLink(x.path[x.pi - 1], x.path[x.pi]); log('bots: learned: no way ' + x.path[x.pi - 1] + '>' + x.path[x.pi] + ' (' + nav.bad.size / 2 + ' bad links)'); } x.goalAt = 0; }
      }
    },
    state: c => st.get(c),
  };
}
