// Account avatars on the in-game player cards, browser side (owner, 9 Nov 2026: "jak ktos kliknie na czyjs profil to
// musi mu sie jego avatar pokazac"; docs/AVATARS-IN-GAME.md). Used by gpu-init-worker.mjs every frame.
//
// The card (AAO285UI.AAOAvatars) writes WantId = PlayerID + 1. Here: the PlayerReplicationInfo with that id gives the
// name, /api/avatar/<name> the picture (302 to the default = no own avatar: the soldier stays), cut to a centred square
// of 64x64, written into AAOAvatars.Slot (session.setTexturePixels), then ReadyId = WantId and the card shows it.
// Pictures are kept per name for 5 minutes (the API's own cache time). A ReadyId whose PlayerID now belongs to someone
// else (map change, reconnect) is cleared, so a card never shows a wrong face.
export const AVATAR_SIZE=64;

// picture bytes -> BGRA (FColor order) AVATAR_SIZE x AVATAR_SIZE, centred square crop, opaque
export async function decodeAvatar(blob){const bmp=await createImageBitmap(blob);const s=Math.min(bmp.width,bmp.height),n=AVATAR_SIZE;
 const cv=new OffscreenCanvas(n,n),g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,n,n);bmp.close?.();
 return toBGRA(g.getImageData(0,0,n,n).data);}
export function toBGRA(rgba){const out=new Uint8Array(rgba.length);for(let i=0;i<rgba.length;i+=4){out[i]=rgba[i+2];out[i+1]=rgba[i+1];out[i+2]=rgba[i];out[i+3]=255;}return out;}

export function createAvatarWatch({base,log=()=>{},fetchImpl=(...a)=>fetch(...a),decode=decodeAvatar,now=()=>performance.now(),period=250,keepMs=300000}){
 const cache=new Map(),ready=new Map();let next=0,fails=0,off=false;
 const fail=msg=>{if(++fails>=5&&!off){off=true;log('[avatars] off: '+msg);}};
 async function load(key){const e={at:now(),bgra:null,pending:true};cache.set(key,e);
  try{const r=await fetchImpl(new URL('api/avatar/'+encodeURIComponent(key),base),{redirect:'manual'});
   if(r.status===200&&/^image\//.test(r.headers.get('Content-Type')||''))e.bgra=await decode(await r.blob());}
  catch{}
  e.pending=false;e.at=now();if(cache.size>64)cache.delete(cache.keys().next().value);}
 const live=o=>!/\.Default__/.test(o.path);
 function watch(session){const t=now();if(off||!session.liveObjects||!session.setTexturePixels||!session.writeProperty||t<next)return;next=t+period;
  try{const slots=(session.liveObjects('AAOAvatars',['WantId','ReadyId','Slot','WantName'])||[]).filter(live);if(!slots.length)return;
   const names=new Map();for(const o of session.liveObjects('PlayerReplicationInfo',['PlayerName','PlayerID'])||[]){if(/^Entry\./i.test(o.path)||!live(o))continue;names.set((o.values.PlayerID|0)+1,String(o.values.PlayerName||''));}
   for(const o of slots){const want=o.values.WantId|0,have=o.values.ReadyId|0;
    // a negative id = an account asked by name (the Tracker tab's jacket, AAOAvatars.ShowName): no PlayerID behind it
    if(have>0&&names.get(have)!==ready.get(o.address)){session.writeProperty(o.address,'ReadyId',0);ready.delete(o.address);continue;}
    if(!want||want===have)continue;const name=want<0?String(o.values.WantName||'').slice(0,40):names.get(want);if(!name)continue;const key=name.toLowerCase();
    let e=cache.get(key);if(e&&!e.pending&&t-e.at>keepMs){cache.delete(key);e=null;}
    if(!e){load(key);continue;}if(e.pending||!e.bgra)continue;
    const r=session.setTexturePixels(o.values.Slot,e.bgra);if(!r||!r.ok){fail(r?.error||'no result');continue;}
    session.writeProperty(o.address,'ReadyId',want);ready.set(o.address,name);}}
  catch(err){fail(String(err&&err.message||err));}}
 watch.state=()=>({cache:[...cache.keys()],ready:[...ready.values()],fails,off});
 return watch;}
