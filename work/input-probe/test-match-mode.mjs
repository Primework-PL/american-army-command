// node work/input-probe/test-match-mode.mjs: the ranked match logic of match-mode.mjs on a fake engine session.
// 4 Nov (Pool Day 1v1): the engine never moved TeamInfo.Score, the HUD said 17 rounds, the match did not end after the
// deciding round. Here: rounds are won by elimination, the match ends at 4 wins of 7, the winner is announced, the
// players are sent back to the launcher, the HUD round count is the config's.
import assert from 'assert';
process.env.AAC_MATCH_ID='9';process.env.AAC_MATCH_KEY='k';process.env.AAC_ROUNDS='7';process.env.AAC_TIME_LIMIT='3';
const posts=[];
globalThis.fetch=async(url,o={})=>{if(o.method==='POST'){posts.push(JSON.parse(o.body));return {ok:true,json:async()=>({})};}
 return {ok:true,json:async()=>({players:[{name:'zibi',team:0},{name:'Vakster',team:1}]})};};
const later=[];const realST=globalThis.setTimeout;globalThis.setTimeout=(fn,ms)=>{if(ms>=10000){later.push(fn);return {unref(){}};}return realST(fn,ms);};
const {createMatchMode}=await import('./match-mode.mjs');
// fake engine: two controllers with PRI, team and pawn; one AGP_GameTeam with its state
const E={state:'MatchInProgress',remaining:120,alive:{zibi:true,Vakster:true},kicks:[]};
const team={0:{TeamIndex:0,Score:0},1:{TeamIndex:1,Score:0}};
const session={
 liveObjects:(cls)=>cls==='HumanController'?[{address:'pc1'},{address:'pc2'},{address:'pc3',values:{bDeleteMe:true}}]/* pc3: a destroyed controller still in the object table (ghost) */:cls==='AGP_GameTeam'?[{address:'game'}]:cls==='GameInfo'?[{address:'gi'}]:cls==='AGP_TeamInfo'?[]:[],
 readObject:(a,props)=>{
  if(a==='pc3')return {PlayerReplicationInfo:'pri1',Pawn:'pw1'};
  if(a==='pc1')return {PlayerReplicationInfo:'pri1',Pawn:E.alive.zibi?'pw1':null};if(a==='pc2')return {PlayerReplicationInfo:'pri2',Pawn:E.alive.Vakster?'pw2':null};
  if(a==='pri1')return {PlayerName:'zibi',Team:'t0',DesiredTeam:0,bBot:false,_cumKills:0,_cumDeaths:0,_cumTotal:0};
  if(a==='pri2')return {PlayerName:'Vakster',Team:'t1',DesiredTeam:1,bBot:false,_cumKills:0,_cumDeaths:0,_cumTotal:0};
  if(a==='t0')return team[0];if(a==='t1')return team[1];if(a==='pw1'||a==='pw2')return {Health:100};
  if(a==='game')return {$state:E.state,RemainingTime:E.remaining};return {};},
 callFunction:(o,f,args)=>{if(f==='KickByController')E.kicks.push([args.C,args.Reason]);return {ok:true};},
 setIntProperty:()=>{}};
const said=[],log=[];
const mm=createMatchMode({getSession:()=>session,log:m=>log.push(m),launcherBase:'http://x',trackerKey:'',broadcast:m=>said.push(m),levelObject:o=>!o.values?.bDeleteMe});  // aa-server's filter: ghosts out
// the HUD round count is the config's (not rounds+10)
let ini='';mm.iniOverrides('',(t,sec,k,v)=>{if(k==='RoundsPerMatch')ini=v;return t;});assert.equal(ini,'7');
await new Promise(r=>realST(r,20));  // roster
mm.onJoin('zibi','10.88.200.1');mm.onJoin('Vakster','10.88.200.2');
mm.step();assert(log.some(l=>l.includes('all players in')),log.join('\n'));
E.state='RoundOver';mm.step();E.state='MatchInProgress';mm.step();assert(log.some(l=>l.includes('live, round wins counted')));
// a round: zibi kills Vakster (elimination), the engine's score does not move
const round=(winner)=>{E.state='MatchInProgress';E.alive={zibi:true,Vakster:true};mm.step();
 if(winner==='zibi')E.alive.Vakster=false;else if(winner==='Vakster')E.alive.zibi=false;mm.step();E.state='RoundOver';mm.step();};
round('zibi');round('Vakster');round(null);round('zibi');round('zibi');
assert(!mm.phase||mm.phase()!=='over','ended too early: '+log.join('\n'));
assert(said.some(m=>m.startsWith('Round 1: zibi · 1 - 0')),said.join('\n'));
round('zibi');  // 4th win of zibi
assert.equal(mm.phase(),'over');
const res=posts.find(p=>p.event==='result');assert(res&&res.score[0]===4&&res.score[1]===1&&res.reason==='finished',JSON.stringify(posts));
assert(said.some(m=>m.startsWith('zibi wins the match 4 - 1')),said.join('\n'));
// the round log for the match page: six rounds, the winner of each (a draw is null), who was alive, the second it ended
assert.deepEqual(res.rounds.map(r=>r.w),[0,1,null,0,0,0]);assert.deepEqual(res.rounds[0].alive,[1,0]);assert.deepEqual(res.rounds[2].alive,[1,1]);
assert.ok(res.rounds.every(r=>Number.isInteger(r.t)&&r.t>=0));
// everybody back to the launcher after the announcement
assert.equal(later.length,1);later[0]();assert.equal(E.kicks.length,2);assert(E.kicks[0][1].startsWith('zibi wins the match'));
console.log('PASS match mode: HUD rounds from the config, round wins by elimination, draw not counted, ends at 4 of 7 with the winner announced, players sent back');
process.exit(0);
