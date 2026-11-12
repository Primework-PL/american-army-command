// Sound system of the original game (owner, 12 Nov 2026): the player picks in Settings > Audio
//   classic  the game's own OpenAL library (Creative's DirectSound3D wrapper, 2003): the sound card does the 3D work
//            on Windows XP; on Vista and later Windows gives it plain software DirectSound
//   new      OpenAL Soft: positions, HRTF for headphones, reverb and occlusion (EAX) computed by the library itself,
//            the same on every sound card
// ALAudio.dll loads System\DefOpenAL32.dll by that fixed name and nothing else (the load is unconditional in its
// code; "System Driver" / UseDefaultDriver does not pick another library), so the switch is that one file: before the
// game starts the launcher copies the chosen library over it. Both libraries are game files from the server
// (files.json, pac-manifest.json), so PAC accepts exactly these two and nothing a player brings himself
// (game-files.js ALT, pac.js). OpenAL Soft reads System\alsoft.ini (the program's folder), written here on every start.
const fs=require('fs');const path=require('path');const crypto=require('crypto');

const ACTIVE='System/DefOpenAL32.dll';
const LIBS={classic:'System/SoundClassic/DefOpenAL32.dll',new:'System/SoundNew/soft_oal.dll'};
// installed file -> the other server files it may be a copy of
const ALT={[ACTIVE]:[LIBS.new,LIBS.classic]};
const CONF='System/alsoft.ini';
const full=(dir,rel)=>path.join(dir,...rel.split('/'));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const same=(a,b)=>{try{return fs.statSync(a).size===fs.statSync(b).size&&sha(a)===sha(b);}catch{return false;}};

// OpenAL Soft settings the launcher fixes for everyone; out: 'headphones' (HRTF) or 'speakers'.
function conf(out){
 const phones=out!=='speakers';
 return ['; written by the AAO285 launcher before every start (Settings > Audio > Sound system); changes here are lost',
  '[general]','channels = stereo','stereo-mode = '+(phones?'headphones':'speakers'),'stereo-encoding = '+(phones?'hrtf':'basic'),
  'sources = 256','','[eax]','enable = true','','[wasapi]','spatial-api = false',''].join('\r\n');
}
// Which modes this install can run: 'new' needs both libraries on disk (older game files have neither).
function modes(dir){try{return fs.existsSync(full(dir,LIBS.new))&&fs.existsSync(full(dir,LIBS.classic))?['classic','new']:['classic'];}catch{return ['classic'];}}
// Makes System\DefOpenAL32.dll the chosen library. Returns {mode (the one really in place), changed, env}.
function apply(dir,want,out,log=()=>{}){
 const can=modes(dir);const mode=want==='new'&&can.includes('new')?'new':'classic';const active=full(dir,ACTIVE);let changed=false;
 // without the server's copies (old game files) nothing is touched: the file on disk is the original
 if(can.includes('new')){const src=full(dir,LIBS[mode]);
  if(!same(src,active)){const tmp=active+'.aao285';fs.copyFileSync(src,tmp);fs.renameSync(tmp,active);changed=true;log('sound system:',mode,'library in place');}}
 const cf=full(dir,CONF);
 if(mode==='new'){const text=conf(out);let cur='';try{cur=fs.readFileSync(cf,'utf8');}catch{}if(cur!==text)fs.writeFileSync(cf,text);}
 else{try{fs.unlinkSync(cf);}catch{}}
 // ALSOFT_CONF wins over a player's own %AppData%\alsoft.ini
 return {mode,changed,env:mode==='new'?{ALSOFT_CONF:cf}:{}};
}
module.exports={ACTIVE,LIBS,ALT,CONF,conf,modes,apply};
