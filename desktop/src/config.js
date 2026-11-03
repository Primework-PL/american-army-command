// Settings and command-line options for the desktop launcher.
// Settings live in <userData>/settings.json; command-line flags win over them for the current run only.
const {app}=require('electron');const fs=require('fs');const path=require('path');

const PRODUCTION_URL='https://play.aao285.gg/';
const UPDATE_FEED='https://aao285.gg/downloads/latest.json';
const DEFAULT_SIZE={width:1280,height:800};const MIN_SIZE={width:1024,height:640};

function flag(name){
 const pre='--'+name+'=';const hit=process.argv.find(a=>a.startsWith(pre));if(hit)return hit.slice(pre.length);
 return process.argv.includes('--'+name)?true:undefined;
}
const settingsFile=()=>path.join(app.getPath('userData'),'settings.json');
let cache=null;
function load(){
 if(cache)return cache;
 try{cache=JSON.parse(fs.readFileSync(settingsFile(),'utf8'));}catch{cache={};}
 if(typeof cache!=='object'||!cache)cache={};return cache;
}
function save(patch){
 Object.assign(load(),patch);
 try{fs.mkdirSync(path.dirname(settingsFile()),{recursive:true});const tmp=settingsFile()+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(cache,null,1));fs.renameSync(tmp,settingsFile());}catch(e){console.error('settings save',e);}
}
// The page the window opens: --url=... > AAO285_URL > settings.url > production.
function startUrl(){
 const v=flag('url')||process.env.AAO285_URL||load().url||PRODUCTION_URL;
 try{const u=new URL(v);if(u.protocol!=='https:'&&u.protocol!=='http:')throw 0;return u.href;}catch{return PRODUCTION_URL;}
}
function installDir(){return load().installDir||path.join(app.getPath('userData'),'game-files');}
module.exports={PRODUCTION_URL,UPDATE_FEED,DEFAULT_SIZE,MIN_SIZE,flag,load,save,startUrl,installDir};
