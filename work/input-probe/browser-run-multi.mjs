// Runs browser-run-play.mjs for several maps in turn (AAC_MAPS, '|'-separated, e.g. 'BRM_range|Urban_Assault?dedicated')
// and prints the result line of the first map that stops on an untranslated function (else the last result), so one
// translation loop (browser-advance.py) can advance training, the dedicated server and the client together.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const out=process.argv[2]||'.';let maps=(process.env.AAC_MAPS||'BRM_range').split('|').filter(Boolean);
// Rotate the starting map on every run so each target advances even while another one keeps stopping.
const turnFile=out+'/.multi-turn';let turn=0;try{turn=Number(fs.readFileSync(turnFile,'utf8'))||0;}catch{}
try{fs.writeFileSync(turnFile,String(turn+1));}catch{}
maps=maps.slice(turn%maps.length).concat(maps.slice(0,turn%maps.length));
let last='{}';
for(const map of maps){
 // 'join' = Node dedicated server + browser player (run-dedicated-join.mjs); anything else is a map for browser-run-play.
 // 'leave' = play Urban Assault, leave with disconnect and land in the original AA2 menu (LAN tab).
 if(map==='leave'){const r2=spawnSync('node',[new URL('./browser-run-play.mjs',import.meta.url).pathname,out,'Urban_Assault',process.env.AAC_WAIT||'420'],{encoding:'utf8',env:{...process.env,AAC_AUDIO:'0',AAC_ACTIONS:'wait:5;exec:disconnect;wait:25;shot:leave'},maxBuffer:64<<20});
  const l=(r2.stdout||'').trim().split('\n').pop()||'{}';last=l;try{const res=JSON.parse(l);res.map=map;last=JSON.stringify(res);if(/UNTRANSLATED_GUEST_FUNCTION/.test(res.status||''))break;}catch{}continue;}
 const r=map==='join'?spawnSync('node',[new URL('./run-dedicated-join.mjs',import.meta.url).pathname,out],{encoding:'utf8',env:process.env,maxBuffer:64<<20})
  :spawnSync('node',[new URL('./browser-run-play.mjs',import.meta.url).pathname,out,map,process.env.AAC_WAIT||'420'],{encoding:'utf8',env:process.env,maxBuffer:64<<20});
 const line=(r.stdout||'').trim().split('\n').pop()||'{}';last=line;
 try{const res=JSON.parse(line);res.map=map;last=JSON.stringify(res);if(/UNTRANSLATED_GUEST_FUNCTION/.test(res.status||''))break;}catch{}
}
console.log(last);
