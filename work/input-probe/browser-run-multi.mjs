// Runs browser-run-play.mjs for several maps in turn (AAC_MAPS, '|'-separated, e.g. 'BRM_range|Urban_Assault?dedicated')
// and prints the result line of the first map that stops on an untranslated function (else the last result), so one
// translation loop (browser-advance.py) can advance training, the dedicated server and the client together.
import {spawnSync} from 'node:child_process';
const out=process.argv[2]||'.';const maps=(process.env.AAC_MAPS||'BRM_range').split('|').filter(Boolean);
let last='{}';
for(const map of maps){
 const r=spawnSync('node',[new URL('./browser-run-play.mjs',import.meta.url).pathname,out,map,process.env.AAC_WAIT||'420'],{encoding:'utf8',env:process.env,maxBuffer:64<<20});
 const line=(r.stdout||'').trim().split('\n').pop()||'{}';last=line;
 try{const res=JSON.parse(line);res.map=map;last=JSON.stringify(res);if(/UNTRANSLATED_GUEST_FUNCTION/.test(res.status||''))break;}catch{}
}
console.log(last);
