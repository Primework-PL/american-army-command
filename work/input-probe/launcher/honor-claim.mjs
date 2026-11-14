// Honor claim (honor_claims.py on the server, owner 14 Nov 2026): a player whose AATracker.net history did not sync sends
// their AATracker nickname and a screenshot from the game; the staff check it and link the stats. Shown in the account
// menu (click the avatar) only for accounts that are not linked yet (Milo, zibi ... never see it) or that have a claim.
// Uses the bug window's styles (bugs.css). Text: strings.json keys hc* (EN/PL) and launcher/i18n/<code>.json.
const SHOT_MAX=680*1024;const IMAGE_TYPES=['image/png','image/jpeg','image/webp'];
export function initHonorClaim(x){
 const {el,t,api,toast,dateTime,open,closeAll}=x;const me=()=>x.me?.()||null;const $=s=>document.querySelector(s);
 let state=null,shot=null,sending=false,inShow=false;
 const btn=(cls,label,fn)=>{const b=el('button','btn '+cls,label);b.type='button';if(fn)b.onclick=fn;return b;};
 const show=()=>{if(x.gameRunning?.()){$('#honorClaimOverlay').classList.remove('hidden');document.body.classList.add('dimmed');return;}inShow=true;try{open('honorClaim');}finally{inShow=false;}};
 async function shrink(blob){const img=await createImageBitmap(blob);const s=Math.min(1,1600/img.width,1200/img.height);
  const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  for(const q of [.86,.78,.68,.56,.45]){const u=c.toDataURL('image/jpeg',q);if(u.length*3/4<SHOT_MAX)return u;}return null;}
 function paintShot(){const box=$('#hcShotBox');if(!box)return;box.replaceChildren();
  if(shot){const i=el('img');i.src=shot;i.alt=t('hcShot');box.append(i,btn('btn-outline btn-xs bug-shot-rm',t('removePicture'),()=>{shot=null;paintShot();}));box.classList.add('has');}
  else{box.classList.remove('has');box.append(el('div','bug-shot-empty',t('hcShotHint')));}}
 function pick(){const f=el('input');f.type='file';f.accept=IMAGE_TYPES.join(',');f.onchange=async()=>{const file=f.files[0];if(!file)return;
  if(!IMAGE_TYPES.includes(file.type))return fail(t('bugShotBad'));try{const u=await shrink(file);if(!u)throw 0;shot=u;paintShot();}catch{fail(t('bugShotBad'));}};f.click();}
 async function capture(){try{const b=await x.snapshot?.();if(!b)throw 0;const u=await shrink(b);if(!u)throw 0;shot=u;paintShot();}catch{fail(t('bugShotFailed'));}}
 function fail(m){const e=$('#hcError');if(!e)return toast(m);e.textContent=m;e.classList.remove('hidden');}
 const statusTag=s=>el('span','bug-st st-'+(s==='linked'?'fixed':s==='rejected'?'wont_fix':'new'),t('hcSt_'+s));
 function claimList(){const box=el('div','hc-list');for(const c of state?.claims||[]){const r=el('div','hc-row');
   const top=el('div','hc-top');top.append(el('b','',c.aatName),statusTag(c.status),el('span','hint',dateTime(c.at)));r.append(top);
   if(c.status==='linked'&&c.result)r.append(el('p','hint',t('hcLinkedRes',{k:String(c.result.kills??'-'),h:String(c.result.honor??'-')})));
   if(c.note)r.append(el('p','bug-text',c.note));box.append(r);}return box;}
 async function render(){const sec=$('#honorClaim');if(!sec)return;
  const h=el('div','modal-head');const w=el('div');w.append(el('h2','',t('hcTitle')),el('p','sub',t('hcSub')));const c=btn('btn-outline',t('close'));c.dataset.close='';h.append(w,c);
  sec.replaceChildren(h);sec.classList.add('bug-window-v2');
  try{state=await api('honor-claims/mine');}catch(e){sec.append(el('p','field-error',e.message));return;}
  const body=el('div','hc-body');
  if(state.linked){body.append(el('p','bug-done-t',t('hcLinked',{n:state.linked})));}
  else if(state.reason==='pending'){body.append(el('p','bug-done-t',t('hcPending')));}
  else if(!state.eligible){body.append(el('p','hint',t('hcWait')));}
  else{
   const form=el('form','bug-form');form.noValidate=true;
   const fld=(label,ctl,id,hint)=>{const f=el('div','field');const l=el('label','label',label);l.htmlFor=id;ctl.id=id;f.append(l,ctl);if(hint)f.append(el('p','hint',hint));return f;};
   const nick=el('input','input');nick.maxLength=120;nick.autocomplete='off';nick.placeholder=t('hcNickPh');
   const note=el('textarea','input');note.rows=3;note.maxLength=1000;note.placeholder=t('hcNotePh');
   const sh=el('div','field');sh.append(el('span','label',t('hcShot')));const box=el('div','bug-shot');box.id='hcShotBox';
   const acts=el('div','bug-shot-acts');acts.append(btn('btn-outline btn-xs',t('bugShotUpload'),pick));if(x.canSnapshot?.())acts.append(btn('btn-outline btn-xs',t('bugShotCapture'),capture));
   const sw=el('div','bug-shot-wrap');sw.append(box,acts);sh.append(sw,el('p','hint',t('hcShotWhat')));
   const err=el('p','field-error hidden');err.id='hcError';err.setAttribute('role','alert');
   const send=el('button','btn btn-primary',t('hcSend'));send.type='submit';const foot=el('div','bug-foot');foot.append(err,send);
   form.append(fld(t('hcNick'),nick,'hcNick',t('hcNickHint')),sh,fld(t('hcNote'),note,'hcNote'),foot);body.append(form);
   form.onsubmit=async e=>{e.preventDefault();if(sending)return;err.classList.add('hidden');
    if(nick.value.trim().length<2){nick.focus();return fail(t('hcNeedNick'));}if(!shot)return fail(t('hcNeedShot'));
    sending=true;send.disabled=true;
    try{await api('honor-claims',{aatName:nick.value.trim(),note:note.value.trim(),screenshot:shot});shot=null;toast(t('hcSent'));await render();refresh();}
    catch(e2){fail(e2.message);}finally{sending=false;send.disabled=false;}};
   setTimeout(()=>{paintShot();nick.focus();},0);}
  // or ask zibi directly (owner): a private message in AAO285.gg
  const dm=el('div','hc-dm');dm.append(el('span','hint',t('hcDm')),btn('btn-outline btn-xs',t('hcDmBtn'),()=>{closeAll();x.dm?.('zibi');}));body.append(dm);
  if(state.claims?.length)body.append(el('h3','label',t('hcMine')),claimList());
  sec.append(body);}
 function paint(){const item=$('#honorClaimItem');if(!item)return;const s=state;const showIt=!!me()&&!!s&&(!s.linked||(s.claims||[]).length>0);
  item.classList.toggle('hidden',!showIt);item.hidden=!showIt;}
 async function refresh(){if(!me()){state=null;return paint();}try{state=await api('honor-claims/mine');}catch{state=null;}paint();}
 return {refresh,paint,openClaim:async()=>{show();await render();},onOpen(id){if(inShow)return;if(id==='honorClaim')render();}};
}
