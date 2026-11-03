// Bug reports in the launcher (bugs.py on the server, docs/BUG-REPORTS.md): the Report a bug window (Help, the menu on the
// left, the top bar and the game bar), "My bug reports" for the reporter and the staff's Bug reports inbox (Staff tools in
// the account menu, and the staff card). Built after GitHub issue forms (category, title, what happened, steps), Sentry
// user feedback (screenshot and context attached for you) and in-game reporters (last frame, build, server/map, log):
// the player sees every diagnostic value before sending and can leave them out.
// Text: strings.json keys bug*, m* (EN/PL) and launcher/i18n/<code>.json. Styles: bugs.css.
export const BUG_CATEGORIES=['crash','graphics','sound','controls','network','website','account','other'];
export const BUG_STATUSES=['new','confirmed','in_progress','fixed','wont_fix','duplicate'];
const ICON={
 crash:'<path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18v.5"/>',
 graphics:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="m3 15 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/>',
 sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
 controls:'<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 13.5h.01"/>',
 network:'<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
 website:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/>',
 account:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
 other:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>',
 camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
 upload:'<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
 bug:'<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 11v9M9.5 5.5 11 8M14.5 5.5 13 8M3 13h4M17 13h4M4.5 19l2.8-1.8M19.5 19l-2.8-1.8M4.5 7.5l3 2.5M19.5 7.5l-3 2.5"/>',
};
export const bugIcon=(k,cls='bug-ico')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]||''}</svg>`;
const SHOT_MAX=680*1024;// what the server takes is 700 KB; JPEG quality steps down until the picture fits
const IMAGE_TYPES=['image/png','image/jpeg','image/webp'];

export function initBugs(x){
 const {el,t,api,toast,dateTime,ago,go,closeAll,userCard,canStaff}=x;
 const me=()=>x.me?.()||null;const $=s=>document.querySelector(s);
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('bugs.css',import.meta.url).href;document.head.appendChild(l);}
 const ico=(k,cls)=>{const s=document.createElement('span');s.className='bug-ico-wrap';s.innerHTML=bugIcon(k,cls);return s.firstChild;};
 const statusTag=s=>el('span','bug-st st-'+s,t('bugSt_'+s));
 const catTag=c=>{const s=el('span','bug-cat');s.append(ico(c),el('span','',t('bugCat_'+c)));return s;};
 const btn=(cls,label,fn,icon)=>{const b=el('button','btn '+cls);b.type='button';if(icon)b.append(ico(icon));b.append(el('span','',label));if(fn)b.onclick=fn;return b;};
 const head=(title,sub,closer=true)=>{const h=el('div','modal-head');const w=el('div');const h2=el('h2','',title);w.append(h2);if(sub)w.append(el('p','sub',sub));h.append(w);
  if(closer){const c=el('button','btn btn-outline',t('close'));c.type='button';c.dataset.close='';h.append(c);}return [h,h2];};
 let inShow=false;// show() goes through the launcher's open(), which calls onOpen() again: ignore that call
 const show=id=>{if(x.gameRunning?.()){$('#'+id+'Overlay').classList.remove('hidden');document.body.classList.add('dimmed');return;}inShow=true;try{x.open(id);}finally{inShow=false;}};
 const textLines=s=>{const p=el('p','bug-text');p.textContent=s;return p;};

 // ---- Report a bug -------------------------------------------------------------------------------------------------
 let shot=null,shotUrl='',diag=null,sending=false;
 async function shrink(blob){
  const img=await createImageBitmap(blob);const scale=Math.min(1,1600/img.width,1200/img.height);
  const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  for(const q of [.86,.78,.68,.56,.45]){const u=c.toDataURL('image/jpeg',q);if(u.length*3/4<SHOT_MAX)return u;}
  return null;}
 function setShot(dataUrl){shot=dataUrl;paintShot();}
 function paintShot(){const box=$('#bugShotBox');if(!box)return;box.replaceChildren();
  if(shot){const i=el('img');i.src=shot;i.alt=t('bugShotAlt');box.append(i);const rm=btn('btn-outline btn-xs bug-shot-rm',t('removePicture'),()=>setShot(null));box.append(rm);box.classList.add('has');}
  else{box.classList.remove('has');const e=el('div','bug-shot-empty');e.append(ico('graphics'),el('span','',t(x.gameRunning?.()?'bugShotHint':'bugShotNoGame')));box.append(e);}
  const cap=$('#bugShotCap');if(cap)cap.disabled=!x.canSnapshot?.();}
 async function capture(){const cap=$('#bugShotCap');cap.disabled=true;try{const b=await x.snapshot();if(!b)throw 0;const u=await shrink(b);if(!u)throw 0;setShot(u);}
  catch{fail(t('bugShotFailed'));}finally{cap.disabled=!x.canSnapshot?.();}}
 function pickFile(){const f=el('input');f.type='file';f.accept=IMAGE_TYPES.join(',');f.onchange=async()=>{const file=f.files[0];if(!file)return;
  if(!IMAGE_TYPES.includes(file.type))return fail(t('bugShotBad'));try{const u=await shrink(file);if(!u)throw 0;setShot(u);}catch{fail(t('bugShotBad'));}};f.click();}
 function fail(msg){const e=$('#bugError');if(!e)return toast(msg);e.textContent=msg;e.classList.remove('hidden');}
 function diagRows(d){const dl=el('dl','bug-diag');for(const [k,v] of Object.entries(d||{})){if(k==='log'||v===''||v==null)continue;
   dl.append(el('dt','',k),el('dd','',typeof v==='object'?Object.entries(v).map(([a,b])=>a+' '+b).join(', '):String(v)));}
  const out=[dl];if(d?.log?.length){const det=el('details','bug-log');det.append(el('summary','',t('bugLog')+' ('+d.log.length+')'));const pre=el('pre','',d.log.join('\n'));det.append(pre);out.push(det);}
  return out;}
 async function openReport(opts={}){
  shot=null;if(opts.shotBlob)shrink(opts.shotBlob).then(u=>{if(u)setShot(u);}).catch(()=>{});const sec=$('#bugReport');const signed=!!me();
  const [h]=head(t('bugReport'),t('bugSub'));sec.replaceChildren(h);
  const form=el('form','bug-form');form.noValidate=true;
  const left=el('div','bug-col'),right=el('div','bug-col bug-side');
  // Category: tiles with icons (one click, like Discord's report flow), then the GitHub-style fields.
  const cats=el('fieldset','bug-cats');cats.append(el('legend','label',t('bugCategory')));
  for(const c of BUG_CATEGORIES){const l=el('label','bug-cat-pick');const r=el('input');r.type='radio';r.name='category';r.value=c;if(opts.category===c)r.checked=true;l.append(r,ico(c),el('span','',t('bugCat_'+c)));cats.append(l);}
  const fld=(label,ctl,id)=>{const w=el('div','field');const lb=el('label','label',label);lb.htmlFor=id;ctl.id=id;w.append(lb,ctl);return w;};
  const title=el('input','input');title.name='title';title.maxLength=120;title.placeholder=t('bugFTitlePh');title.autocomplete='off';
  const desc=el('textarea','input');desc.name='description';desc.rows=3;desc.maxLength=4000;desc.placeholder=t('bugFDescPh');
  const steps=el('textarea','input');steps.name='steps';steps.rows=2;steps.maxLength=2000;steps.placeholder=t('bugFStepsPh');
  desc.rows=6;steps.rows=3;const dWrap=fld(t('bugFDesc'),desc,'bugFDesc');dWrap.classList.add('grow');
  left.append(fld(t('bugFTitle'),title,'bugFTitle'),dWrap,fld(t('bugFSteps'),steps,'bugFSteps'));
  // Screenshot: the game's last frame (when it runs) or an uploaded picture; diagnostics with a preview and an opt-out.
  const sh=el('div','field');sh.append(el('span','label',t('bugShot')));const box=el('div','bug-shot');box.id='bugShotBox';
  const acts=el('div','bug-shot-acts');const cap=btn('btn-outline btn-xs',t('bugShotCapture'),capture,'camera');cap.id='bugShotCap';acts.append(cap,btn('btn-outline btn-xs',t('bugShotUpload'),pickFile,'upload'));
  const shWrap=el('div','bug-shot-wrap');shWrap.append(box,acts);sh.append(shWrap);sh.classList.add('grow');
  const dg=el('div','field bug-diag-box');const ck=el('label','bug-check');const cb=el('input');cb.type='checkbox';cb.name='diag';cb.checked=true;ck.append(cb,el('span','',t('bugDiag')));
  const det=el('details','bug-diag-prev');det.append(el('summary','',t('bugDiagShow')));const prev=el('div','bug-diag-body');det.append(prev);
  dg.append(ck,el('p','hint',t('bugDiagHint')),det);cb.onchange=()=>det.classList.toggle('off',!cb.checked);
  right.append(sh,dg);
  let emField=null;if(!signed){const em=el('input','input');em.type='email';em.name='email';em.maxLength=254;em.autocomplete='email';em.placeholder=t('bugEmail');em.setAttribute('aria-label',t('bugEmail'));emField=el('div','bug-foot-email');emField.append(em);}
  const foot=el('div','bug-foot');const err=el('p','field-error hidden');err.id='bugError';err.setAttribute('role','alert');
  const send=el('button','btn btn-primary',t('sendReport'));send.type='submit';const note=el('p','hint bug-foot-note',signed?'':t('bugGuestNote'));if(emField)foot.append(emField);foot.append(err,note,send);
  // Layout: category tiles across the whole window, then text fields | screenshot + diagnostics, then one footer bar.
  const grid=el('div','bug-grid');grid.append(left,right);form.append(cats,grid,foot);sec.append(form);sec.classList.add('bug-window-v2');
  paintShot();show('bugReport');title.focus();
  x.diagnostics().then(d=>{diag=d;prev.replaceChildren(...diagRows(d));}).catch(()=>{diag=null;});
  form.onsubmit=async e=>{e.preventDefault();if(sending)return;err.classList.add('hidden');
   const f=form.elements,cat=form.querySelector('input[name=category]:checked')?.value;
   if(!cat)return fail(t('bugNeedCat'));if(f.title.value.trim().length<6){f.title.focus();return fail(t('bugNeedTitle'));}
   if(f.description.value.trim().length<10){f.description.focus();return fail(t('bugNeedDesc'));}
   sending=true;send.disabled=true;send.textContent=t('bugSending');
   try{const r=await api('bugs',{category:cat,title:f.title.value.trim(),description:f.description.value.trim(),steps:f.steps.value.trim(),
     diagnostics:cb.checked?diag:null,screenshot:shot,email:f.email?.value.trim()||undefined});
    shot=null;sent(r.id);}
   catch(e2){fail(e2.status===429?t('reportTooMany'):e2.message);}
   finally{sending=false;send.disabled=false;send.textContent=t('sendReport');}};}
 function sent(id){const sec=$('#bugReport');const [h]=head(t('bugReport'),null);const box=el('div','bug-done');box.append(ico('bug','bug-ico big'));
  box.append(el('p','bug-done-t',t(me()?'bugSent':'bugSentGuest',{n:'#'+id})));const row=el('div','bug-done-acts');
  if(me())row.append(btn('btn-secondary',t('mMyReports'),()=>openMine(id)));row.append(btn('btn-outline',t('close'),()=>closeAll()));box.append(row);sec.replaceChildren(h,box);refresh();}

 // ---- My bug reports (reporter) ------------------------------------------------------------------------------------
 let mine=[],unseen=0,seenToast=null;
 async function openMine(focusId){const sec=$('#myBugs');const [h]=head(t('mMyReports'),t('bugMineSub'));
  const top=el('div','bug-mine-top');top.append(btn('btn-secondary btn-xs',t('bugReport'),()=>openReport(),'bug'));
  const list=el('div','bug-mine');sec.replaceChildren(h,top,list);show('myBugs');list.append(el('p','hint',t('loading')));
  try{mine=(await api('bugs/mine')).reports;}catch(e){list.replaceChildren(el('p','field-error',e.message));return;}
  if(unseen)api('bugs/seen',{}).then(()=>{unseen=0;paint();}).catch(()=>{});
  list.replaceChildren();if(!mine.length)return list.append(el('p','hint bug-empty',t('bugMineEmpty')));
  for(const b of mine){const d=el('details','bug-mine-row'+(b.unseen?' unseen':''));if(b.id===focusId||(mine.length===1))d.open=true;
   const s=el('summary');s.append(el('span','mono bug-id','#'+b.id),el('span','bug-mine-t',b.title),catTag(b.category),statusTag(b.status));d.append(s);
   const body=el('div','bug-mine-body');body.append(el('p','hint',t('bugReported',{t:dateTime(b.at)})+(b.updated>b.at?' · '+t('bugUpdated',{t:ago(b.updated)}):'')));
   if(b.status==='duplicate'&&b.duplicateOf)body.append(el('p','hint',t('bugDupOf',{n:'#'+b.duplicateOf})));
   body.append(textLines(b.description));body.append(thread(b.comments,false));
   if(!['fixed','wont_fix','duplicate'].includes(b.status))body.append(replyForm(b,false,async()=>openMine(b.id)));
   d.append(body);list.append(d);}}
 function thread(comments,staffView){const w=el('div','bug-thread');w.append(el('span','label',t('bugComments')));
  if(!comments.length)w.append(el('p','hint',t('bugNoComments')));
  for(const c of comments){const r=el('div','bug-c'+(c.staff?' team':'')+(c.public?'':' internal'));const h=el('div','bug-c-h');
   h.append(el('strong','',c.staff&&!staffView?t('bugTeam'):c.by));if(c.staff&&!c.public)h.append(el('span','bug-int',t('bugIntTag')));else if(c.staff&&staffView)h.append(el('span','bug-pub',t('bugPubTag')));
   h.append(el('span','hint',dateTime(c.at)));r.append(h,textLines(c.text));w.append(r);}
  return w;}
 function replyForm(b,staffView,after){const f=el('form','bug-reply');f.noValidate=true;const tx=el('textarea','input');tx.rows=2;tx.maxLength=2000;tx.placeholder=t(staffView?'bugCommentPh':'bugReplyPh');
  const row=el('div','bug-reply-acts');let pub=null;
  if(staffView){const l=el('label','bug-check');pub=el('input');pub.type='checkbox';l.append(pub,el('span','',t('bugPublic')));row.append(l);}
  const go2=el('button','btn btn-outline btn-xs',t(staffView?'bugCommentBtn':'bugReply'));go2.type='submit';row.append(go2);const err=el('p','field-error hidden');
  f.append(tx,row,err);f.onsubmit=async e=>{e.preventDefault();if(!tx.value.trim())return;go2.disabled=true;err.classList.add('hidden');
   try{await api('bugs/'+b.id+'/comment',{text:tx.value.trim(),public:!!pub?.checked});await after();}catch(x2){err.textContent=x2.message;err.classList.remove('hidden');}finally{go2.disabled=false;}};
  return f;}

 // ---- Staff inbox --------------------------------------------------------------------------------------------------
 const filt={status:'open',category:'',assignee:'',q:'',reporter:''};let inbox=null,current=null;
 async function openInbox(opts={}){if(!canStaff('bug.view'))return;Object.assign(filt,{reporter:''},opts.filter||{});const sec=$('#bugInbox');
  const [h]=head(t('mBugInbox'),t('bugInboxSub'));
  const bar=el('div','bug-filters');
  const seg=el('div','seg bug-seg');seg.setAttribute('role','tablist');
  for(const s of ['open',...BUG_STATUSES,'all']){const b=el('button','',t('bugSt_'+s));b.type='button';b.dataset.s=s;b.setAttribute('aria-pressed',String(filt.status===s));
   const n=el('span','bug-n');b.append(n);b.onclick=()=>{filt.status=s;seg.querySelectorAll('button').forEach(x2=>x2.setAttribute('aria-pressed',String(x2===b)));load();};seg.append(b);}
  const sel=(opts2,val,fn)=>{const s=document.createElement('select');s.className='input s';for(const [v,l] of opts2){const o=el('option','',l);o.value=v;o.selected=v===val;s.append(o);}s.onchange=()=>fn(s.value);return s;};
  const cat=sel([['',t('bugFilterCat')],...BUG_CATEGORIES.map(c=>[c,t('bugCat_'+c)])],filt.category,v=>{filt.category=v;load();});
  const asg=sel([['',t('bugFilterAnyone')],['me',t('bugFilterMe')],['none',t('bugFilterNone')]],filt.assignee,v=>{filt.assignee=v;load();});asg.id='bugAsg';
  const q=el('input','input s');q.type='search';q.placeholder=t('bugSearch');q.value=filt.q;let qt=0;q.oninput=()=>{clearTimeout(qt);qt=setTimeout(()=>{filt.q=q.value.trim();load();},300);};
  bar.append(seg,el('div','bug-filter-row'));bar.lastChild.append(cat,asg,q);
  const who=el('p','hint bug-reporter-filter hidden');who.id='bugRepFilter';
  const pane=el('div','bug-panes');const list=el('div','bug-list');list.id='bugList';const det=el('div','bug-detail');det.id='bugDetail';pane.append(list,det);
  sec.replaceChildren(h,bar,who,pane);show('bugInbox');det.replaceChildren(el('p','hint bug-pick',t('bugPick')));await load();
  if(opts.id)openDetail(opts.id);}
 async function load(){const list=$('#bugList');if(!list)return;const p=new URLSearchParams();for(const [k,v] of Object.entries(filt))if(v)p.set(k,v);
  try{inbox=await api('bugs?'+p);}catch(e){list.replaceChildren(el('p','field-error',e.message));return;}
  for(const b of $('#bugInbox').querySelectorAll('.bug-seg button')){const n=inbox.counts[b.dataset.s];b.querySelector('.bug-n').textContent=n?String(n):'';}
  const asg=$('#bugAsg');if(asg&&asg.options.length===3)for(const n of inbox.staff){const o=el('option','',n);o.value=n;asg.append(o);}
  const rf=$('#bugRepFilter');rf.classList.toggle('hidden',!filt.reporter);if(filt.reporter){rf.replaceChildren(el('span','',t('bugFromN',{n:filt.reporter})+' '));const a=el('a','',t('bugClearFilter'));a.href='#';a.onclick=e=>{e.preventDefault();filt.reporter='';load();};rf.append(a);}
  list.replaceChildren();if(!inbox.rows.length)return list.append(el('p','hint bug-empty',t('bugNoRows')));
  for(const r of inbox.rows){const b=el('button','bug-row'+(current===r.id?' on':''));b.type='button';b.dataset.id=r.id;
   const l1=el('div','bug-row-1');l1.append(el('span','mono bug-id','#'+r.id),el('span','bug-row-t',r.title),statusTag(r.status));
   const l2=el('div','bug-row-2');l2.append(catTag(r.category),el('span','',r.guest?t('bugGuest'):r.reporter||'?'),el('span','',ago(r.at)));
   if(r.assignee)l2.append(el('span','bug-asg','→ '+r.assignee));if(r.hasScreenshot)l2.append(ico('graphics','bug-ico xs'));if(r.comments)l2.append(el('span','',t('bugCommentsN',{n:r.comments})));
   b.append(l1,l2);b.onclick=()=>openDetail(r.id);list.append(b);}}
 async function openDetail(id){current=id;$$('.bug-row').forEach(r=>r.classList.toggle('on',Number(r.dataset.id)===id));const det=$('#bugDetail');
  let b;try{b=await api('bugs/'+id);}catch(e){det.replaceChildren(el('p','field-error',e.message));return;}
  const top=el('div','bug-d-top');top.append(el('span','mono bug-id','#'+b.id),catTag(b.category),statusTag(b.status));
  const h3=el('h3','bug-d-title',b.title);
  const meta=el('div','bug-d-meta');meta.append(el('span','label',t('bugReporter')));
  if(b.reporter){const a=el('a','plink',b.reporter);a.href='#/player/'+encodeURIComponent(b.reporter);meta.append(a);
   if(canStaff('user.card')){const c=btn('btn-outline btn-xs',t('userCard'),()=>userCard(b.reporter));meta.append(c);}
   const more=btn('btn-outline btn-xs',t('bugFromThis'),()=>{filt.reporter=b.reporter;filt.status='all';$$('.bug-seg button').forEach(x2=>x2.setAttribute('aria-pressed',String(x2.dataset.s==='all')));load();});meta.append(more);}
  else meta.append(el('span','',t(b.hasEmail?'bugGuestEmail':'bugGuest')));
  meta.append(el('span','hint',t('bugReported',{t:dateTime(b.at)})));
  // Triage: status, assignee, duplicate-of, one Save.
  const tri=el('form','bug-triage');tri.noValidate=true;
  const st=document.createElement('select');st.className='input s';for(const s of BUG_STATUSES){const o=el('option','',t('bugSt_'+s));o.value=s;o.selected=s===b.status;st.append(o);}
  const as=document.createElement('select');as.className='input s';for(const [v,l] of [['',t('bugNobody')],...inbox.staff.map(n=>[n,n])]){const o=el('option','',l);o.value=v;o.selected=v===(b.assignee||'');as.append(o);}
  const dup=el('input','input s mono');dup.type='number';dup.min='1';dup.placeholder='#';dup.value=b.duplicateOf||'';
  const lab=(k,c)=>{const w=el('label','dlg-field');w.append(el('span','label',t(k)),c);return w;};const dupW=lab('bugDupNum',dup);dupW.classList.toggle('hidden',b.status!=='duplicate');
  st.onchange=()=>dupW.classList.toggle('hidden',st.value!=='duplicate');
  const save=el('button','btn btn-primary btn-xs',t('save'));save.type='submit';const terr=el('p','field-error hidden');
  if(!canStaff('bug.manage')){st.disabled=as.disabled=dup.disabled=save.disabled=true;}
  const mineBtn=btn('btn-outline btn-xs',t('bugTakeIt'),()=>{as.value=me().username;tri.requestSubmit();});
  tri.append(lab('bugStatus',st),lab('bugAssignee',as),dupW,el('div','bug-tri-acts'),terr);tri.lastChild.previousSibling.append(save);if(b.assignee!==me()?.username)tri.lastChild.previousSibling.append(mineBtn);
  tri.onsubmit=async e=>{e.preventDefault();save.disabled=true;terr.classList.add('hidden');
   try{await api('bugs/'+b.id+'/update',{status:st.value,assignee:as.value,duplicateOf:st.value==='duplicate'?Number(dup.value):undefined});toast(t('saved'));await load();await openDetail(b.id);refresh();}
   catch(x2){terr.textContent=x2.message;terr.classList.remove('hidden');}finally{save.disabled=false;}};
  const body=el('div','bug-d-body');
  body.append(el('span','label',t('bugFDesc')),textLines(b.description));if(b.steps)body.append(el('span','label',t('bugSteps')),textLines(b.steps));
  if(b.hasScreenshot){const a=el('a','bug-d-shot');a.href='/api/bugs/'+b.id+'/screenshot';a.target='_blank';a.rel='noopener';const i=el('img');i.alt=t('bugShotAlt');i.loading='lazy';i.src='/api/bugs/'+b.id+'/screenshot';a.append(i);body.append(el('span','label',t('bugShot')),a);}
  const dg=el('details','bug-d-diag');dg.append(el('summary','label',t('bugDiagH')));if(b.diagnostics)dg.append(...diagRows(b.diagnostics));else dg.append(el('p','hint',t('bugNoDiag')));body.append(dg);
  if(b.history.length){const hs=el('details','bug-d-hist');hs.append(el('summary','label',t('bugHistory')+' ('+b.history.length+')'));
   for(const x2 of b.history){const parts=[];if(x2.status)parts.push(t('bugSt_'+x2.status[0])+' → '+t('bugSt_'+x2.status[1]));if('assignee' in x2)parts.push(t('bugAssignee')+': '+(x2.assignee[1]||t('bugNobody')));if(x2.duplicateOf)parts.push(t('bugDupOf',{n:'#'+x2.duplicateOf}));
    hs.append(el('p','hint',dateTime(x2.at)+' · '+x2.by+': '+parts.join(', ')));}body.append(hs);}
  body.append(thread(b.comments,true));if(canStaff('bug.manage'))body.append(replyForm(b,true,async()=>{await openDetail(b.id);load();}));
  $('#bugDetail').replaceChildren(top,h3,meta,tri,body);$('#bugDetail').scrollTop=0;}
 const $$=s=>[...document.querySelectorAll(s)];

 // ---- Menu badges and news for the reporter -----------------------------------------------------------------------
 function paint(){const m=me();const mi=$('#myBugsItem'),si=$('#staffBugsItem'),grp=$('#staffMenuGroup');
  const badge=(b,n)=>{if(!b)return;let s=b.querySelector('.mi-count');if(!s){s=el('span','mi-count');b.append(s);}s.textContent=n>99?'99+':String(n);s.classList.toggle('hidden',!n);};
  badge(mi,unseen);const staffNew=m?.bugs?.new||0;badge(si,staffNew);
  if(grp)grp.classList.toggle('hidden',!canStaff('bug.view'));
  const ub=$('#userButton');if(ub){let d=ub.querySelector('.bug-dot');if(unseen&&!d){d=el('span','bug-dot');ub.appendChild(d);}if(d){d.classList.toggle('hidden',!unseen);d.title=t('mMyReports');}}}
 async function refresh(fetchMe=true){const m=me();if(!m){unseen=0;paint();return;}
  if(fetchMe)try{const d=await api('me');m.bugs=d.bugs;}catch{}
  const n=m.bugs?.unseen||0;if(seenToast!==null&&n>seenToast)toast(t('bugNews'));seenToast=n;unseen=n;paint();}
 // News between page loads: /api/me is read again every 2 minutes while the launcher is open (not during a game).
 setInterval(()=>{if(me()&&!x.gameRunning?.()&&!document.hidden)refresh();},120000);
 return {openReport,openMine,openInbox,refresh,paint,
  reporterReports:name=>openInbox({filter:{reporter:name,status:'all'}}),
  onOpen(id){if(inShow)return;if(id==='bugReport')openReport();if(id==='myBugs')openMine();if(id==='bugInbox')openInbox();}};
}
