// Playability test add-on for gpu-init-worker.mjs (appended by playtest.cjs to its own copy of the worker; never served
// to players). Message {kind:'aacTest', id, op:'probe'|'exec', command?} -> {status:'AACTEST', id, ...}.
// probe: the local player as the engine sees it: name, team, spectator, pawn, health, weapon in hands (class, state,
// ammo-like fields), pending weapon, the whole inventory chain.
;(()=>{const prev=self.onmessage;
 const s=()=>liveSession;
 const num=v=>typeof v==='number'?v:null;
 const ammoFields=cls=>{try{return (s().properties(cls,'(ammo|clip|round|mag|ready|bweaponup|load)')||[]).map(x=>String(x)).filter(x=>/:(IntProperty|ByteProperty|BoolProperty|FloatProperty)\b/.test(x)).map(x=>x.split(':')[0]).filter(n=>/^\w+$/.test(n)).slice(0,30);}catch{return [];}};
 const probe=()=>{const S=s();if(!S)return {error:'no session'};
  const ctrl=(S.liveObjects('PlayerController',[])||[]).filter(o=>!/^Entry\./i.test(o.path))[0];
  if(!ctrl)return {stage:'no controller'};
  const c=S.readObject(ctrl.address,['Pawn','PlayerReplicationInfo','StartSpot']);
  const out={stage:'connected',controller:c.$class,controllerState:c.$state};
  if(c.PlayerReplicationInfo){const p=S.readObject(c.PlayerReplicationInfo,['PlayerName','Team','bIsSpectator','bOnlySpectator','bWaitingPlayer','bOutOfLives']);
   out.name=p.PlayerName;out.spectator=!!(p.bIsSpectator||p.bOnlySpectator);out.waiting=!!p.bWaitingPlayer;out.outOfLives=!!p.bOutOfLives;
   if(p.Team){const t=S.readObject(p.Team,['TeamIndex']);out.team=num(t.TeamIndex);}}
  out.startSpot=c.StartSpot?S.objectClass(c.StartSpot)+':'+(S.readObject(c.StartSpot,[]).$class||''):null;
  if(!c.Pawn){out.stage=out.spectator?'spectating':'no pawn';return out;}
  const pw=S.readObject(c.Pawn,['Weapon','PendingWeapon','Health','Inventory']);
  out.stage='alive';out.pawn=pw.$class;out.pawnState=pw.$state;out.health=num(pw.Health);
  if(pw.Weapon){const cls=S.objectClass(pw.Weapon);const f=ammoFields(cls);const w=S.readObject(pw.Weapon,f);out.weapon={class:cls,state:w.$state,...Object.fromEntries(f.map(k=>[k,w[k]]))};}
  else out.weapon=null;
  out.pendingWeapon=pw.PendingWeapon?S.objectClass(pw.PendingWeapon):null;
  const inv=[];let it=pw.Inventory,guard=0;while(it&&guard++<16){inv.push(S.objectClass(it));it=S.readObject(it,['Inventory']).Inventory;}
  out.inventory=inv;return out;};
 self.onmessage=async ev=>{const d=ev.data;
  if(d&&d.kind==='aacTest'){let r;try{r=d.op==='exec'?(s()?s().exec(String(d.command||'')):{error:'no session'}):probe();}catch(e){r={error:String(e&&e.message||e)};}
   self.postMessage({status:'AACTEST',id:d.id,...(r&&typeof r==='object'?r:{value:r})});return;}
  return prev?prev(ev):undefined;};
})();
