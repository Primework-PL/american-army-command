// Kill events for the kill feed (owner, 4 Nov: CS-style feed, top right, weapon icons, headshot / grenade marks).
// Source (docs/KILL-FEED.md): the original AGP.AGP_GameInfo.Killed (script offset 0x0c11) writes one line per kill
// between two players into the server match log with LogFileWrite("ScriptLog", Killer.PRI.PlayerName $ ":Killed:" $
// Killed.PRI.PlayerName $ ":" $ string(DamageType)); the native log file adds "ScriptLog:<yyyymmdd>:<hhmmss>:".
// test-core.mjs hands those writes to onMatchLog. Killer = victim for suicides and world deaths (falling): Killed()
// sets Killer = Killed when there is none. Bots and NPCs (bIsPlayer False) are not logged by the game.
// The rest is read from the engine right after the tick that logged the kill (never from inside it): teams from the
// PlayerReplicationInfo, the killer's weapon from his pawn (bullet damage types are per calibre: 5.56 mm is M16A2,
// M4A1 and SPR alike), headshot = the killer's STS2_PlayerStatsInfo.iESSCombatHeadshots went up since the last
// snapshot (AGP_Ammunition.ProcessTraceHit 0x006e counts a hit whose bone name is "Head" or "Neck").

// Damage type (class name without package) -> icon id. Bullets fall back to the killer's weapon.
const DAMAGE={
 GrenadeExplosionDamage:'frag',GrenadeM67Damage:'frag',FragDamage:'frag',MILESGrenadeDamage:'frag',
 ProjectileDamageUS40mmGrenade:'m203',
 RocketExplosionDamage:'rocket',RocketFragDamage:'rocket',RocketAT4Damage:'at4',RocketRPGDamage:'rpg7',
 RocketJavelinDamage:'javelin',JavelinImpactDamage:'javelin',JavelinFragDamage:'javelin',
 RocketDemolitionDamage:'bdm',BDMRocketDemolitionDamage:'bdm',BDM_ImpactDamage:'bdm',
 BreacherExplosionDamage:'breach',BreacherFragDamage:'breach',ExplosionDamage:'explosion',
 IncendiaryDamage:'incendiary',IncendiaryBurnDamage:'incendiary',Burned:'incendiary',
 MortarExplosionDamage:'mortar',Mortar_60mm_ImpactDamage:'mortar',Mortar_60mm_FragDamage:'mortar',Mortar_120mm_ImpactDamage:'mortar',
 MortarDamage:'mortar',ArtilleryDamage:'artillery',HowitzerDamage:'artillery',MissileDamage:'missile',MaverickMissileDamage:'missile',
 FallDamage:'fall',MinorFallDamage:'fall',AGP_FellDamage:'fall',fell:'fall',FellLava:'fall',
 Suicided:'suicide',Crushed:'crushed',Gibbed:'explosion',DamTypeTelefragged:'crushed',Impact:'impact',
 VehicleDamage:'vehicle',DamRanOver:'vehicle',HelicopterBladeDamage:'vehicle',BleedDamage:'bleed'};
const GRENADES=new Set(['frag','m203']);
// Weapon / throwable class name -> icon id and readable name.
export const WEAPONS={
 Weapon_M16A2_Rifle:['m16a2','M16A2'],Weapon_M16A2_Trainer:['m16a2','M16A2'],Weapon_M4A1_Rifle_Mod:['m4a1','M4A1'],
 Weapon_AK47_Rifle:['ak47','AK-47'],Weapon_AK74su_Rifle:['aks74u','AKS-74U'],Weapon_MP5_Rifle:['mp5','MP5'],Weapon_MP5_FoldedStock_Rifle:['mp5','MP5'],
 Weapon_M249_SAW:['m249','M249 SAW'],Weapon_RPK_SAW:['rpk','RPK'],
 Weapon_M24_Sniper:['m24','M24'],Weapon_M82_Sniper:['m82','M82'],Weapon_SVD_Sniper:['svd','SVD'],Weapon_MosinNagant_Sniper:['mosin','Mosin-Nagant'],
 Weapon_SPR_Sniper:['spr','SPR'],Weapon_Vintorez_Sniper:['vintorez','Vintorez'],Weapon_M870_Shotgun:['m870','M870'],
 Weapon_M9_Pistol:['m9','M9'],Weapon_Makarov_Pistol:['makarov','Makarov'],
 Weapon_M203_Gren:['m203','M203'],Weapon_GP30_Gren:['gp30','GP-30'],
 Weapon_AT4_Rocket:['at4','AT4'],Weapon_RPG7_Rocket:['rpg7','RPG-7'],Weapon_Guerilla_RPG7_Rocket:['rpg7','RPG-7'],Weapon_NPC_RPG7_Rocket:['rpg7','RPG-7'],
 Weapon_PG7VR_Rocket:['rpg7','RPG-7'],Weapon_BDM_Rocket:['bdm','BDM'],WEAPON_Javelin:['javelin','Javelin'],
 Weapon_M2_HMG:['m2','M2 .50'],Weapon_BTR_HMG:['hmg','KPVT'],Weapon_T62_Coax:['hmg','Coax MG'],
 Throw_M67_Frag:['frag','M67 frag'],Throw_RGD5_Frag:['frag','RGD-5 frag'],Throw_MILES_Grenade:['frag','MILES grenade'],
 Throw_M14_Incendiary:['incendiary','M14 incendiary'],Throw_M84_Stun:['flashbang','M84 flashbang'],Throw_M83_Smoke:['smoke','M83 smoke'],
 Throw_M83_GreenSmoke:['smoke','M83 smoke']};
const LABELS={frag:'Frag grenade',m203:'40 mm grenade',rocket:'Rocket',at4:'AT4',rpg7:'RPG-7',javelin:'Javelin',bdm:'BDM',breach:'Breaching charge',
 explosion:'Explosion',incendiary:'Incendiary',mortar:'Mortar',artillery:'Artillery',missile:'Missile',fall:'Fall',suicide:'Suicide',crushed:'Crushed',
 impact:'Impact',vehicle:'Vehicle',bleed:'Bled out',bullet:'Gunfire'};

// One parsed match-log line, or null: "ScriptLog:20261104:123118:A:Killed:B:Engine.Suicided".
// Round lines of the same match log (`ServerStatus:<date>:<time>:Round:Started`, `...:Round:Ended`): round-stats.mjs counts
// the kills of each round between them (medals: kills in one round).
export function parseRoundLine(line){const m=/^ServerStatus:.*?:Round:(Started|Ended)/.exec(line);return m?m[1].toLowerCase():null;}
export function parseKillLine(line){const m=/^ScriptLog:\d{8}:\d{6}:(.*?):Killed:(.*):([A-Za-z0-9_]+\.[A-Za-z0-9_]+)\s*$/.exec(line);
 return m?{killer:m[1],victim:m[2],damageType:m[3]}:null;}

// weaponClass: class name of the killer's weapon at the kill (null if none / unknown).
export function describeKill({killer,victim,damageType},{killerTeam=null,victimTeam=null,weaponClass=null,headshot=false}={}){
 const dt=damageType.split('.').pop(),self=killer===victim;let weapon=DAMAGE[dt]||null,weaponName=weapon?LABELS[weapon]:null;
 const w=weaponClass&&WEAPONS[weaponClass];
 if((!weapon||weapon==='bleed')&&!self){if(w){weapon=w[0];weaponName=w[1];}else if(!weapon){weapon='bullet';weaponName=LABELS.bullet;}}
 else if(weapon==='frag'&&w&&w[0]==='frag')weaponName=w[1];
 if(!weapon){weapon=self?'suicide':'bullet';weaponName=LABELS[weapon];}
 const bullet=/^Projectile/.test(dt)&&dt!=='ProjectileDamageUS40mmGrenade';
 return {killer,killerTeam,victim,victimTeam,weapon,weaponName,damageType,headshot:!!(headshot&&bullet&&!self),grenade:GRENADES.has(weapon)||/Grenade|Frag/.test(dt),
  suicide:self,teamkill:!self&&killerTeam!==null&&killerTeam===victimTeam};}

// One chat log line, or null. BroadcastHandler.WritePRIChatLog (called by AGP.CommoHandler.Broadcast 0x02d9 for every
// say / teamsay / whisper / shout / radio) writes "<name> (Team:<n>) (<Type>): <text>" ("(Admin/Team:" for admins)
// through the native WriteChatLog into ChatLogs\ChatLog-<date>.log after a "<yyyymmdd>:<hhmmss> (MT: m:ss): " prefix
// (fprintf + fputs, test-core.mjs chatLogWrite); system lines have no player.
export function parseChatLine(line){const m=/^(?:\d{8}:\d{6} \(MT: [^)]*\): )?(.{1,40}?) \((?:Admin\/)?Team:(-?\d+)\) \((\w+)\): (.*)$/.exec(line);
 return m?{name:m[1].trim(),team:Number(m[2]),type:m[3],text:m[4].replace(/\s+$/,'')}:null;}

// getSession: the live engine session; emit(event) gets each finished event; onChat(name, text, type) each chat line
// (needs the chat log on: chatLog() sets bLogChats / iLogChatLevel 1 on the live BroadcastHandlers).
export function createKillFeed({getSession,emit,onChat=null,onRound=null,log=()=>{},levelObject=()=>true}){
 let text='',chatText='';const chats=[];const pending=[];let scheduled=false;const headshots=new Map();
 const players=()=>{const s=getSession();const out=new Map();if(!s?.liveObjects)return out;
  for(const pc of s.liveObjects('PlayerController',['bDeleteMe']).filter(levelObject)){/* destroyed controllers (bDeleteMe) wait for GC */const c=s.readObject(pc.address,['PlayerReplicationInfo','Pawn']);if(!c.PlayerReplicationInfo)continue;
   const pri=s.readObject(c.PlayerReplicationInfo,['PlayerName','Team']);const name=String(pri.PlayerName||'').trim();if(!name)continue;
   const team=pri.Team?s.readObject(pri.Team,['TeamIndex']).TeamIndex:null;out.set(name,{team:team===0||team===1?team:null,pawn:c.Pawn});}
  return out;};
 const headshotCounts=()=>{const s=getSession();const out=new Map();if(!s?.liveObjects)return out;
  for(const o of s.liveObjects('STS2_PlayerStatsInfo',['PlayerName','iESSCombatHeadshots']).filter(levelObject)){const n=String(o.values.PlayerName||'').trim();if(n)out.set(n,o.values.iESSCombatHeadshots|0);}
  return out;};
 const snapshot=()=>{try{const now=headshotCounts();headshots.clear();for(const [k,v] of now)headshots.set(k,v);}catch{}};
 const weaponOf=pawn=>{const s=getSession();if(!pawn)return null;const w=s.readObject(pawn,['Weapon']).Weapon;return w?s.readObject(w,[]).$class||null:null;};
 const run=()=>{scheduled=false;const list=pending.splice(0);let roster=new Map(),counts=new Map(),read=false;
  try{roster=players();counts=headshotCounts();read=true;}catch(e){log('killfeed: '+e.message);}
  for(const k of list){
   if(k.round){try{onRound?.(k.round);}catch{}continue;}
   // A player who leaves (or times out) dies as "X:Killed:X:Engine.Suicided" (Logout) after his controller is gone:
   // not a kill for the feed.
   if(k.killer===k.victim&&/\.Suicided$/.test(k.damageType)&&read&&!roster.has(k.victim)){log(`kill: ${k.victim} left (not in the feed)`);continue;}
   const a=roster.get(k.killer)||{},b=roster.get(k.victim)||{};let weaponClass=null;try{weaponClass=k.killer!==k.victim?weaponOf(a.pawn):null;}catch{}
   const before=headshots.get(k.killer),after=counts.get(k.killer);
   const ev={t:k.t,...describeKill(k,{killerTeam:a.team??null,victimTeam:b.team??null,weaponClass,headshot:before!==undefined&&after>before})};
   if(after!==undefined)headshots.set(k.killer,after);
   log(`kill: ${ev.killer} [${ev.weapon}${ev.headshot?' headshot':''}${ev.teamkill?' TK':''}] ${ev.victim} (${ev.damageType}${weaponClass?', '+weaponClass:''})`);
   try{emit(ev);}catch{}}
  snapshot();};
 // between kills the headshot counters are refreshed every 250 ms, so a kill compares with the state just before it
 const timer=setInterval(()=>{if(!pending.length&&(globalThis.aacPlayersActive?.()??true))snapshot();},250);timer.unref?.();
 let chatTick=0;const chatLog=()=>{const s=getSession();if(!onChat||!s?.liveObjects)return;
  for(const o of s.liveObjects('BroadcastHandler',['iLogChatLevel']).filter(levelObject)){if(o.values.iLogChatLevel>=1&&s.readObject(o.address,['bLogChats']).bLogChats)continue;
   s.writeProperty(o.address,'bLogChats',true);s.writeProperty(o.address,'iLogChatLevel',1);log('chat log on: '+o.path);}};
 const chatTimer=onChat?setInterval(()=>{try{chatLog();}catch(e){if(chatTick++<3)log('chat log: '+e.message);}},2000):null;chatTimer?.unref?.();
 return {
  // test-core onMatchLog(file, bytes): called inside the engine tick, so only parse and queue here.
  onMatchLog(file,bytes){const wide=bytes.length>1&&bytes[1]===0;const chunk=wide?new TextDecoder('utf-16le').decode(bytes):Buffer.from(bytes).toString('latin1');
   if(/ChatLogs\//i.test(file)){if(!onChat)return;chatText+=chunk;let j;
    while((j=chatText.search(/\r?\n/))>=0){const line=chatText.slice(0,j);chatText=chatText.slice(j+(chatText[j]==='\r'?2:1));const c=parseChatLine(line);
     if(c){chats.push(c);if(chats.length===1)setImmediate(()=>{for(const x of chats.splice(0)){try{onChat(x.name,x.text,x.type);}catch{}}});}}
    if(chatText.length>4096)chatText='';return;}
   text+=chunk;
   let i;while((i=text.search(/\r?\n/))>=0){const line=text.slice(0,i);text=text.slice(i+(text[i]==='\r'?2:1));const k=parseKillLine(line),rd=k||!onRound?null:parseRoundLine(line);
    if(k||rd){pending.push(k?{...k,t:Date.now()}:{round:rd,t:Date.now()});if(!scheduled){scheduled=true;setImmediate(run);}}}
   if(text.length>4096)text='';},
  stop(){clearInterval(timer);if(chatTimer)clearInterval(chatTimer);}};
}
