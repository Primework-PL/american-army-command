// Kill feed over the browser game (owner, 4 Nov 2026: "CS style, top right, who killed whom with what, headshot and
// grenade icons, no text"). Events come from the game server (kill-feed.mjs -> relay, docs/KILL-FEED.md):
// GET /api/kills?server=<address>&since=<n>&wait=20 (long poll) while the player is in a server game.
// Row: killer, weapon icon (+ headshot / team kill marks), victim; your team blue, the other team red, rows you are in
// get a gold frame. At most 6 rows, each fades after 6 s. Icons are our own silhouettes per weapon family; the exact
// weapon name is in the row's tooltip. Styles: kill-feed.css.
const P=d=>`<svg viewBox="0 0 64 20" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
// weapon families (simple side silhouettes, 64x20)
const ICON={
 rifle:P('M2 9h26l2-2h14l1 1h9l1 2h6v2h-6l-1 1h-8l-3 6h-5l2-5h-7l-3 3h-6l2-3H2z'),
 carbine:P('M6 9h22l2-2h12l1 1h8l1 2h4v2h-4l-1 1h-7l-3 6h-5l2-5h-6l-3 3h-5l2-3H6z'),
 smg:P('M10 8h20l2-2h10v3h6v3h-6l-2 1h-4l-2 5h-4l1-5h-6l-2 2h-5l1-2h-9z'),
 lmg:P('M1 9h28l2-2h16v2h8l1 2h5v2h-6l-1 1h-9l-1 2h-6l-2-2h-4l-2 6h-5l2-6h-6l-3 3H8l2-3H1z'),
 sniper:P('M1 10h30l1-2h4v-2h10v2h-6v1h5l1 1h6l1 1h9v2h-9l-2 1h-6l-3 5h-4l2-5h-6l-4 2h-6l2-2H1z'),
 shotgun:P('M2 9h34l2-2h10v2h10l1 2h3v2h-14l-2 1h-4l-3 5h-5l2-5h-7l-3 1H2z'),
 pistol:P('M22 6h22v5h-4l-1 2h-6l-2 6h-6l2-7h-5z'),
 launcher:P('M2 7h56v6H2zM18 13h5l-1 5h-4zM30 13h5l-2 4h-4z'),
 hmg:P('M0 8h36l2-2h12v3h6l1 2h7v2h-8l-2 1h-12l-1 5h-6l1-5h-9l-4 3h-6l2-3H0z'),
 frag:P('M30 2h6v3h3l1 2c4 2 6 5 6 8 0 4-4 5-10 5s-10-1-10-5c0-3 2-6 6-8l1-2h3zM37 3h6v2h-6z'),
 incendiary:P('M30 4h6v3h2v13H26V7h4zM32 0c1 2 3 2 2 4h-3c-1-2 1-2 1-4z'),
 smoke:P('M28 4h8v3h2v13H26V7h2z'),
 explosion:P('M32 1l3 6 6-3-2 7 7 1-6 4 4 4-7-1-1 3-4-4-4 4-1-3-7 1 4-4-6-4 7-1-2-7 6 3z'),
 fall:P('M30 1h4v12l5-5 3 3-10 9-10-9 3-3 5 5z'),
 vehicle:P('M8 9l6-5h20l6 5h10l3 4v3h-4a4 4 0 0 1-8 0H22a4 4 0 0 1-8 0H8z'),
 skull:P('M32 2c7 0 11 4 11 9 0 3-1 4-3 5v3h-3v-2h-2v2h-6v-2h-2v2h-3v-3c-2-1-3-2-3-5 0-5 4-9 11-9zm-4 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm8 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'),
 bullet:P('M18 8h22c5 0 9 1 12 2-3 1-7 2-12 2H18z')};
const FAMILY={m16a2:'rifle',ak47:'rifle',m4a1:'carbine',aks74u:'carbine',mp5:'smg',m249:'lmg',rpk:'lmg',m24:'sniper',m82:'sniper',svd:'sniper',
 mosin:'sniper',spr:'sniper',vintorez:'sniper',m870:'shotgun',m9:'pistol',makarov:'pistol',m203:'launcher',gp30:'launcher',at4:'launcher',rpg7:'launcher',
 bdm:'launcher',javelin:'launcher',rocket:'launcher',m2:'hmg',hmg:'hmg',frag:'frag',flashbang:'frag',breach:'explosion',incendiary:'incendiary',smoke:'smoke',
 mortar:'explosion',artillery:'explosion',missile:'explosion',explosion:'explosion',fall:'fall',suicide:'skull',crushed:'vehicle',vehicle:'vehicle',impact:'vehicle',bullet:'bullet'};
const HEAD='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="10" r="2.2" fill="currentColor"/><path d="M10 0v5M10 15v5M0 10h5M15 10h5" stroke="currentColor" stroke-width="2"/></svg>';

export function initKillFeed(x){
 const {el,api}=x;
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('kill-feed.css',import.meta.url).href;document.head.appendChild(l);}
 let box=null,timer=0,since=0,server='',myTeam=null,teamAt=0;const key=n=>String(n||'').toLowerCase();
 const MAX=6,SHOW_MS=6000;
 function ensureBox(){if(box&&box.isConnected)return box;box=el('div','kfeed');box.setAttribute('aria-live','off');x.stage().appendChild(box);return box;}
 async function refreshTeam(){if(Date.now()-teamAt<5000)return;teamAt=Date.now();
  try{const d=await api('servers');const s=(d.servers||[]).find(v=>v.address===server);const me=(s?.playerList||[]).find(p=>key(p.name)===key(x.me()?.username));
   myTeam=me&&(me.team===0||me.team===1)?me.team:null;}catch{}}
 function side(team,name){const mine=key(name)===key(x.me()?.username);
  const s=el('span','kf-n '+(mine?'me':myTeam==null?'t'+team:team===myTeam?'ours':'theirs'),name);return s;}
 function add(ev){const b=ensureBox();const meIn=[ev.killer,ev.victim].some(n=>key(n)===key(x.me()?.username));
  const r=el('div','kf-row'+(meIn?' me-in':'')+(ev.teamkill?' tk':''));r.title=[ev.killer,ev.weaponName||ev.weapon,ev.victim].filter(Boolean).join(' · ');
  const fam=FAMILY[ev.weapon]||(ev.grenade?'frag':'bullet');const ico=el('span','kf-w');ico.innerHTML=ICON[ev.suicide&&fam==='bullet'?'skull':fam]||ICON.bullet;
  if(!ev.suicide)r.append(side(ev.killerTeam,ev.killer));
  r.append(ico);
  if(ev.headshot){const h=el('span','kf-hs');h.innerHTML=HEAD;r.append(h);}
  if(ev.teamkill){const t=el('span','kf-tk','TK');r.append(t);}
  r.append(side(ev.victimTeam,ev.victim));
  b.prepend(r);while(b.children.length>MAX)b.lastChild.remove();
  setTimeout(()=>{r.classList.add('out');setTimeout(()=>r.remove(),400);},SHOW_MS);}
 // One request at a time, long-polled: the first call for a server answers at once (only remembers where the feed is),
 // every next one waits on the server for the next kill or 20 s (?wait=20) - no more one request a second per player
 // (7 Nov 2026). gen: start/stop or a server change ends an older loop whenever its request comes back.
 let gen=0;
 async function loop(g){
  while(g===gen){const a=x.address();if(!x.inGame()||!a){stop();return;}
   if(a!==server){server=a;since=0;myTeam=null;teamAt=0;}
   let ok=true;
   try{refreshTeam();const d=await api('kills?server='+encodeURIComponent(server)+'&since='+since+(since?'&wait=20':''));if(g!==gen)return;
    const list=(d.kills||[]).filter(k=>typeof k.n==='number'&&k.n>since);
    // first answer for this server: only remember where we are (old kills are not shown again)
    if(since===0){since=d.last||list.reduce((m,k)=>Math.max(m,k.n),0)||0;if(!since)since=-1;}
    else{for(const k of list.sort((a,b)=>a.n-b.n)){since=Math.max(since,k.n);add(k);}
     if(typeof d.last==='number'&&d.last>since)since=d.last;}}
   catch{ok=false;}
   if(g!==gen)return;await new Promise(r=>setTimeout(r,ok?100:2000));}}
 function start(){if(timer)return;since=0;timer=1;loop(++gen);}
 function stop(){gen++;timer=0;since=0;server='';box?.remove();box=null;}
 return {start,stop,add,ICON,FAMILY};}
