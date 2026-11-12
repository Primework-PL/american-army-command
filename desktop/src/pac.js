// PAC Anticheat, the desktop client side (docs/PAC-PLAN.md). Before ArmyOps.exe starts for a server:
//   status  - account or machine banned? (server: /api/pac/status) and what to watch for
//   files   - every installed game file against pac-manifest.json (SHA-256, cached by size + time), and extra code
//             files in the game folders (proxy d3d9.dll, packages dropped into System\save like ShadowBot)
// While the game runs (every 10 s): running programs (name + window title) and the modules loaded into ArmyOps.exe,
// matched here against the server's watch list; only matches are sent (/api/pac/report). The server decides
// (ok / fixed / block / review / ban). What PAC looks at: the game folder, the game process and program names. Nothing else.
// PAC 1.0 (owner, 4 Nov): the status call also sends the MAC addresses of the network cards, so a PAC ban covers the
// computer (bans on IP + MAC, staff lookup by MAC). Shown in the privacy policy.
const os=require('os');const fs=require('fs');const fsp=fs.promises;const path=require('path');const crypto=require('crypto');const {execFile}=require('child_process');

const SCAN_DIRS=['System','System/save','Textures','Maps','StaticMeshes','Sounds','Animations','Music','KarmaData'];
const CODE_EXT=new Set(['.dll','.exe','.asi','.u','.flt']);// executable code or UnrealScript packages
const CONTENT_EXT=new Set(['.utx','.usx','.ukx','.uax','.umx','.aao','.int']);
const LOCAL=new Set(['System/User.ini','System/ArmyOps.ini']);
const CACHE='aao285-pac-cache.json';
// the launcher's own swap between two server files (sound-system.js): either library's hash is the right one
const {ALT}=require('./sound-system');

const run=(cmd,args)=>new Promise(r=>execFile(cmd,args,{windowsHide:true,maxBuffer:16*1024*1024},(e,out)=>r(e?'':String(out))));
// Machine id: a salted hash of the Windows MachineGuid / macOS platform UUID (the raw id never leaves the machine).
let hwidCache=null;
function macs(){const out=[];for(const list of Object.values(os.networkInterfaces()))for(const n of list||[]){const m=String(n.mac||'').toUpperCase();if(!n.internal&&/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(m)&&m!=='00:00:00:00:00:00'&&!out.includes(m))out.push(m);}return out.slice(0,8);}
async function machineId(){
 if(hwidCache)return hwidCache;let raw='';
 if(process.platform==='win32'){const o=await run('reg',['query','HKLM\\SOFTWARE\\Microsoft\\Cryptography','/v','MachineGuid']);raw=(/MachineGuid\s+REG_SZ\s+(\S+)/i.exec(o)||[])[1]||'';}
 else if(process.platform==='darwin'){const o=await run('ioreg',['-rd1','-c','IOPlatformExpertDevice']);raw=(/"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(o)||[])[1]||'';}
 return hwidCache=raw?crypto.createHash('sha256').update('aao285-pac:'+raw.toLowerCase()).digest('hex'):null;
}
function sha256(file){return new Promise((res,rej)=>{const h=crypto.createHash('sha256');fs.createReadStream(file).on('data',d=>h.update(d)).on('error',rej).on('end',()=>res(h.digest('hex')));});}

class Pac{
 // allowExtra(rel, sha256): files the launcher itself adds (macOS: DXVK's System/d3d9.dll, exact build only)
 constructor({gameDir,fetchJson,log,allowExtra}){this.gameDir=gameDir;this.allowExtra=allowExtra||null;this.fetchJson=fetchJson;this.log=log||(()=>{});this.manifest=null;this.manifestAt=0;this.watch={tools:[],modules:[]};this.timer=null;}
 async status(){const hwid=await machineId();const s=await this.fetchJson('/api/pac/status',{hwid,macs:macs(),source:'desktop-'+process.platform}).catch(e=>({error:String(e)}));if(s&&s.watch)this.watch=s.watch;return {...s,hwid};}
 async report(layer,findings,stage){const hwid=await machineId();
  return this.fetchJson('/api/pac/report',{layer,findings,hwid,stage,source:'desktop-'+process.platform}).catch(e=>({action:'ok',error:String(e)}));}
 async _manifest(){
  if(this.manifest&&Date.now()-this.manifestAt<600000)return this.manifest;
  const m=await this.fetchJson('/pac-manifest.json');if(!m||!m.files)throw Error('no PAC manifest');this.manifest=m;this.manifestAt=Date.now();return m;
 }
 // Files layer. onProgress(done,total) while hashing (first run hashes everything once, then only changed files).
 async scanFiles(onProgress){
  const root=this.gameDir();const m=await this._manifest();const files=m.files;const findings=[];
  const cacheFile=path.join(root,CACHE);let cache={};try{cache=JSON.parse(fs.readFileSync(cacheFile,'utf8'));}catch{}
  const list=Object.keys(files).filter(rel=>!LOCAL.has(rel));let done=0,last=0;const next={};
  for(const rel of list){
   const file=path.join(root,...rel.split('/'));let st;try{st=await fsp.stat(file);}catch{done++;continue;}// not installed: the install gate handles it
   const c=cache[rel];let sha=c&&c.size===st.size&&c.mtime===st.mtimeMs?c.sha:null;
   if(!sha){try{sha=await sha256(file);}catch{done++;continue;}}
   next[rel]={size:st.size,mtime:st.mtimeMs,sha};
   if(sha!==files[rel].sha256&&!(ALT[rel]||[]).some(a=>files[a]&&files[a].sha256===sha))findings.push({kind:'modified',path:rel,size:st.size,sha256:sha});
   done++;if(onProgress&&Date.now()-last>250){last=Date.now();onProgress(done,list.length);}
  }
  try{fs.writeFileSync(cacheFile,JSON.stringify(next));}catch{}
  // extra files in the game folders
  for(const dir of SCAN_DIRS){let names=[];try{names=await fsp.readdir(path.join(root,...dir.split('/')),{withFileTypes:true});}catch{continue;}
   for(const d of names){if(!d.isFile())continue;const rel=dir+'/'+d.name;const ext=path.extname(d.name).toLowerCase();
    if(files[rel]||LOCAL.has(rel)||!(CODE_EXT.has(ext)||CONTENT_EXT.has(ext)))continue;
    const file=path.join(root,...rel.split('/'));let st,sha=null;try{st=await fsp.stat(file);sha=await sha256(file);}catch{}
    if(sha&&this.allowExtra&&this.allowExtra(rel,sha))continue;
    findings.push({kind:CODE_EXT.has(ext)?'extra-code':'extra',path:rel,size:st?st.size:null,sha256:sha});}}
  onProgress&&onProgress(list.length,list.length);
  return findings;
 }
 // Process layer: running programs and the game's modules against the watch list.
 async scanProcess(){
  const findings=[];const tools=(this.watch.tools||[]).map(s=>s.toLowerCase());const mods=new Set((this.watch.modules||[]).map(s=>s.toLowerCase()));
  if(process.platform!=='win32')return findings;
  // Only program (image) names are read, never window titles (security audit 5 Nov 2026: titles of browser tabs and
  // documents are private and were never used for a ban).
  if(tools.length){const out=await run('tasklist',['/FO','CSV','/NH']);
   for(const line of out.split(/\r?\n/)){const cols=line.match(/"([^"]*)"/g);if(!cols)continue;const name=cols[0].slice(1,-1);
    const img=name.toLowerCase().replace(/\.exe$/,'').replace(/[^a-z0-9]/g,'');const hit=tools.find(t=>{const n=t.replace(/[^a-z0-9]/g,'');return n&&img.includes(n);});
    if(hit)findings.push({kind:'tool',path:name,detail:name.slice(0,200)});}}
  if(mods.size){const out=await run('tasklist',['/M','/FI','IMAGENAME eq ArmyOps.exe','/FO','CSV','/NH']);
   for(const name of (out.match(/[\w.\- ]+\.dll/gi)||[]))if(mods.has(name.trim().toLowerCase()))findings.push({kind:'module',path:name.trim()});}
  return findings;
 }
 // While the game runs: every 10 s, report matches; onBan(result) when the server bans.
 // PAC heartbeat (1.0): while the game is on a server the app tells PAC every 60 s that this computer still runs it
 // through the launcher; our servers kick a player whose heartbeat stops (launcher closed) or who got banned meanwhile.
 async heartbeat(){const hwid=await machineId();return this.fetchJson('/api/pac/heartbeat',{hwid,macs:macs(),source:'desktop-'+process.platform}).catch(e=>({error:String(e)}));}
 watchGame(onBan){
  this.stopWatch();let busy=false,tick=0;
  const beat=async()=>{const r=await this.heartbeat();if(r&&r.banned){this.stopWatch();onBan&&onBan({action:'ban',code:r.code||'PAC',reason:r.reason});}};beat();
  this.timer=setInterval(async()=>{if(++tick%6===0)beat();if(busy)return;busy=true;
   try{const f=await this.scanProcess();if(f.length){this.log('PAC process findings',JSON.stringify(f.map(x=>x.path)));const r=await this.report('process',f,'game');
    if(r&&r.action==='ban'){this.stopWatch();onBan&&onBan(r);}}}catch(e){this.log('PAC scan',String(e));}finally{busy=false;}},10000);
 }
 stopWatch(){clearInterval(this.timer);this.timer=null;}
}
module.exports={Pac,machineId,macs};
