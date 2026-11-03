// Before packaging: copies the per-map preload lists (work/input-probe/preload/*.json, which files a map reads while
// loading) into desktop/preload/ for the "Game files" screen, and writes build-info.json (git commit, date).
// Both outputs are generated (git-ignored). In dev mode the app reads the lists from work/input-probe/preload directly.
const fs=require('fs');const path=require('path');const {execFileSync}=require('child_process');
const SRC=path.resolve(__dirname,'../../work/input-probe/preload');const DST=path.resolve(__dirname,'../preload');
fs.rmSync(DST,{recursive:true,force:true});fs.mkdirSync(DST,{recursive:true});
let n=0;for(const f of fs.readdirSync(SRC))if(f.endsWith('.json')){fs.copyFileSync(path.join(SRC,f),path.join(DST,f));n++;}
let build='unknown';try{build=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:__dirname}).toString().trim();}catch{}
fs.writeFileSync(path.resolve(__dirname,'../build-info.json'),JSON.stringify({build,date:new Date().toISOString().slice(0,10)})+'\n');
console.log(`preload lists: ${n}, build ${build}`);
