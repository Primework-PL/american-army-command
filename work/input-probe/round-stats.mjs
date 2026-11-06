// Per-player counters for the Tracker medals that the engine's own _cum* counters do not have (owner, 5 Nov 2026:
// "kill 3 / 5 / 10 in one round", headshots, grenades; tracker.py adds the differences like the other counters).
// Fed by kill-feed.mjs: onKill(event) for every kill and onRound('started'|'ended') from the match log's
// ServerStatus Round lines. Counters only grow while the server runs:
//   hs   headshot kills          gren  grenade / explosive kills
//   k3   rounds with 3+ kills    k5    rounds with 5+ kills    k10  rounds with 10+ kills
//   best the most kills in one round (a maximum, not a sum: tracker.py keeps the highest per player and per map)
//   fk / fd  kills / deaths on a free-for-all server (deathmatch stats, tracker.py 'ffa'; the engine's _cumKills miss them)
// Kills of teammates and suicides do not count, except on free-for-all servers (everyone on one team: ffa=true).
export function createRoundStats({ffa=false}={}){
 const total=new Map(),round=new Map();
 const rec=name=>{let r=total.get(name);if(!r){r={hs:0,gren:0,k3:0,k5:0,k10:0,best:0,fk:0,fd:0};total.set(name,r);}return r;};
 const closeRound=()=>{for(const [name,n] of round){const r=rec(name);if(n>=3)r.k3++;if(n>=5)r.k5++;if(n>=10)r.k10++;if(n>r.best)r.best=n;}round.clear();};
 return {
  onKill(ev){if(ffa&&ev?.victim)rec(ev.victim).fd++;   // every death counts in a deathmatch (suicides and falls too)
   if(!ev||!ev.killer||ev.suicide||ev.killer===ev.victim)return;if(ev.teamkill&&!ffa)return;
   const r=rec(ev.killer);if(ffa)r.fk++;if(ev.headshot)r.hs++;if(ev.grenade)r.gren++;
   const n=(round.get(ev.killer)||0)+1;round.set(ev.killer,n);if(n>r.best)r.best=n;},
  // a round that never logged its end (map change, server restart) is closed by the next start
  onRound(kind){closeRound();},
  of(name){const r=total.get(name);return r?{...r}:{hs:0,gren:0,k3:0,k5:0,k10:0,best:0,fk:0,fd:0};},
  roundKills(name){return round.get(name)||0;}};
}
