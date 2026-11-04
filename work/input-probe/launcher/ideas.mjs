// Suggest a change (suggestions.py on the server; owner, 4 Nov 2026): a tab fixed to the launcher's right edge for signed-in
// players opens a window with a short form (what it is about, a title, the idea) and the board of everyone's ideas, which
// players vote for (Top / New / My ideas), as on Canny or Steam suggestion boards. Staff answer, set a status and hide
// spam right on the board; the admin console has the same list (Suggestions).
// Also here: Account approvals for admins on play (Staff tools > Account approvals): who signed up and waits, approve or
// reject with a reason (the player gets the mail), the same queue as Players > Approvals in the console.
// Text: strings.json keys idea*, rv* (EN/PL) and launcher/i18n/<code>.json. Styles: ideas.css.
export const IDEA_CATEGORIES=['launcher','game','maps','matchmaking','website','community','other'];
export const IDEA_STATUSES=['new','under_review','planned','in_progress','done','declined'];
const SVG=p=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const BULB=SVG('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>');
const UP=SVG('<path d="m6 14 6-6 6 6"/>');

export function initIdeas(x){
 const {el,t,api,toast,ago,dateTime,open,closeAll,canStaff,flagImg,countryName,playerLink}=x;
 const me=()=>x.me?.()||null;const $=s=>document.querySelector(s);
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('ideas.css',import.meta.url).href;document.head.appendChild(l);}
 const btn=(cls,label,fn)=>{const b=el('button','btn '+cls,label);b.type='button';if(fn)b.onclick=fn;return b;};
 const st=s=>el('span','idea-st ist-'+s,t('ideaSt_'+s));
 let inShow=false;const show=id=>{inShow=true;try{open(id);}finally{inShow=false;}};

 // ---- The tab on the right edge ------------------------------------------------------------------------------------
 const tab=el('button','idea-edge hidden');tab.type='button';tab.id='ideaEdge';
 tab.innerHTML=BULB;const tl=el('span','idea-edge-t');tab.append(tl,el('span','idea-edge-dot hidden'));
 tab.onclick=()=>me()?show('ideas'):open('auth');document.body.appendChild(tab);

 // ---- The window ---------------------------------------------------------------------------------------------------
 const ov=el('div','overlay hidden');ov.id='ideasOverlay';
 const win=el('section','window w880 modal idea-window');win.id='ideas';win.setAttribute('role','dialog');win.setAttribute('aria-modal','true');
 ov.append(win);document.body.appendChild(ov);
 let sort='top',mine=false,cat='',board=null,formOpen=false;

 function form(){
  const f=el('form','idea-form');f.noValidate=true;
  const cats=el('div','idea-cats');cats.setAttribute('role','radiogroup');cats.setAttribute('aria-label',t('ideaAbout'));
  for(const c of IDEA_CATEGORIES){const b=el('button','idea-chip',t('ideaCat_'+c));b.type='button';b.dataset.c=c;b.setAttribute('role','radio');b.setAttribute('aria-checked','false');
   b.onclick=()=>{for(const o of cats.children)o.setAttribute('aria-checked',String(o===b));};cats.append(b);}
  const ti=el('input','input');ti.maxLength=100;ti.placeholder=t('ideaTitlePh');ti.setAttribute('aria-label',t('ideaTitle'));
  const tx=el('textarea','input');tx.rows=4;tx.maxLength=2000;tx.placeholder=t('ideaTextPh');tx.setAttribute('aria-label',t('ideaText'));
  const err=el('p','idea-err hidden');const send=btn('btn-primary',t('ideaSend'));send.type='submit';
  const cancel=btn('btn-outline',t('cancel'),()=>{formOpen=false;render();});
  f.append(el('label','label',t('ideaAbout')),cats,el('label','label',t('ideaTitle')),ti,el('label','label',t('ideaText')),tx,err,el('div','idea-actions'));
  f.lastChild.append(cancel,send);
  f.onsubmit=async e=>{e.preventDefault();err.classList.add('hidden');
   const c=[...cats.children].find(o=>o.getAttribute('aria-checked')==='true')?.dataset.c;
   const fail=m=>{err.textContent=m;err.classList.remove('hidden');};
   if(!c)return fail(t('ideaNeedCat'));if(ti.value.trim().length<6)return fail(t('ideaNeedTitle'));if(tx.value.trim().length<10)return fail(t('ideaNeedText'));
   send.disabled=true;try{await api('ideas',{category:c,title:ti.value,text:tx.value});toast(t('ideaThanks'));formOpen=false;sort='new';mine=false;await load();}
   catch(x){fail(x.message);}finally{send.disabled=false;}};
  setTimeout(()=>ti.focus(),0);return f;}

 function card(s){
  const c=el('article','idea-card'+(s.hidden?' is-hidden':''));
  const v=el('button','idea-vote'+(s.voted?' on':''));v.type='button';v.innerHTML=UP;v.append(el('b','',String(s.votes)));
  v.setAttribute('aria-pressed',String(s.voted));v.title=s.voted?t('ideaUnvote'):t('ideaVote');
  const closed=s.status==='done'||s.status==='declined';v.disabled=closed||!me();
  v.onclick=async()=>{v.disabled=true;try{const r=await api('ideas/'+s.id+'/vote',{on:!s.voted});Object.assign(s,r);c.replaceWith(card(s));}catch(e){toast(e.message);v.disabled=false;}};
  const body=el('div','idea-body');const top=el('div','idea-top');
  top.append(el('strong','idea-title',s.title),st(s.status),el('span','idea-cat',t('ideaCat_'+s.category)));
  if(s.hidden)top.append(el('span','idea-cat warn',t('ideaHidden')));
  const meta=el('div','idea-meta');meta.append(playerLink?playerLink(s.author):el('span','',s.author),el('span','',' · '),el('span','',ago(s.at)));
  body.append(top,el('p','idea-text',s.text),meta);
  if(s.answer){const a=el('div','idea-answer');a.append(el('span','idea-answer-by',t('ideaAnswerBy',{n:s.answerBy||'AAO285'})),el('p','',s.answer));body.append(a);}
  if(board?.staff){
   const ed=el('div','idea-staff');const sel=el('select','input input-s');for(const o of IDEA_STATUSES){const op=el('option','',t('ideaSt_'+o));op.value=o;op.selected=o===s.status;sel.append(op);}
   const ans=el('textarea','input input-s');ans.rows=2;ans.maxLength=1000;ans.placeholder=t('ideaAnswerPh');ans.value=s.answer||'';
   const save=btn('btn-primary btn-small',t('save'),async()=>{save.disabled=true;try{const r=await api('ideas/'+s.id+'/update',{status:sel.value,answer:ans.value});Object.assign(s,r);toast(t('ideaSaved'));c.replaceWith(card(s));}catch(e){toast(e.message);save.disabled=false;}});
   const hide=btn('btn-outline btn-small',s.hidden?t('ideaShow'):t('ideaHide'),async()=>{try{const r=await api('ideas/'+s.id+'/update',{hidden:!s.hidden});Object.assign(s,r);c.replaceWith(card(s));}catch(e){toast(e.message);}});
   ed.append(el('span','idea-staff-l',t('mStaffTools')),sel,ans,el('div','idea-actions'));ed.lastChild.append(hide,save);body.append(ed);}
  c.append(v,body);return c;}

 function render(){
  const h=el('div','modal-head');const w=el('div');w.append(el('h2','',t('ideaTitleWin')),el('p','sub',t('ideaSub')));
  const cl=btn('btn-outline',t('close'));cl.dataset.close='';h.append(w,cl);
  const bar=el('div','idea-bar');const seg=el('div','idea-seg');seg.setAttribute('role','tablist');
  for(const [k,l] of [['top',t('ideaTop')],['new',t('ideaNew')],['mine',t('ideaMine')]]){const b=el('button','',l);b.type='button';b.setAttribute('role','tab');
   const on=k==='mine'?mine:(!mine&&sort===k);b.setAttribute('aria-selected',String(on));
   b.onclick=()=>{if(k==='mine')mine=true;else{mine=false;sort=k;}load();};seg.append(b);}
  const cs=el('select','input input-s idea-catpick');cs.setAttribute('aria-label',t('ideaAbout'));
  for(const c of ['',...IDEA_CATEGORIES]){const o=el('option','',c?t('ideaCat_'+c):t('ideaAll'));o.value=c;o.selected=c===cat;cs.append(o);}cs.onchange=()=>{cat=cs.value;load();};
  const add=btn('btn-primary idea-add',t('ideaAdd'),()=>{formOpen=true;render();});
  bar.append(seg,cs,add);
  const list=el('div','idea-list');
  if(!board)list.append(el('p','hint',t('loading')));
  else if(!board.items.length)list.append(el('div','idea-empty',mine?t('ideaNoneMine'):t('ideaNone')));
  else for(const s of board.items)list.append(card(s));
  win.replaceChildren(h,...(formOpen?[form()]:[bar]),list);}

 async function load(){render();try{board=await api('ideas?'+new URLSearchParams({sort,category:cat,...(mine?{mine:'1'}:{})}));}catch(e){board={items:[],counts:{}};toast(e.message);}
  render();if(mine&&me()?.ideas?.unseen){try{await api('ideas/seen',{});me().ideas.unseen=0;paint();}catch{}}}

 // ---- Account approvals (admins) -----------------------------------------------------------------------------------
 const rov=el('div','overlay hidden');rov.id='approvalsOverlay';
 const rwin=el('section','window w720 modal idea-window');rwin.id='approvals';rwin.setAttribute('role','dialog');rwin.setAttribute('aria-modal','true');
 rov.append(rwin);document.body.appendChild(rov);
 async function loadApprovals(){
  const h=el('div','modal-head');const w=el('div');w.append(el('h2','',t('rvTitle')),el('p','sub',t('rvSub')));const cl=btn('btn-outline',t('close'));cl.dataset.close='';h.append(w,cl);
  const list=el('div','idea-list');list.append(el('p','hint',t('loading')));rwin.replaceChildren(h,list);
  let d;try{d=await api('staff/review');}catch(e){list.replaceChildren(el('p','idea-err',e.message));return;}
  if(me())me().reviewWaiting=d.rows.length;paint();
  if(!d.enabled)list.before(el('p','hint',t('rvOff')));
  if(!d.rows.length){list.replaceChildren(el('div','idea-empty',t('rvNone')));return;}
  list.replaceChildren(...d.rows.map(r=>{const c=el('article','rv-card');const who=el('div','rv-who');
   who.append(playerLink?playerLink(r.username):el('strong','',r.username));
   if(r.country){const s=el('span','with-flag');s.append(flagImg(r.country),countryName(r.country));who.append(s);}
   const meta=el('div','idea-meta');meta.append(el('span','',t('rvSignedUp',{t:ago(r.created)})),el('span','',' · '),el('span',r.emailVerified?'ok':'warn',r.emailVerified?t('rvEmailOk'):t('rvEmailNo')));
   const reason=el('input','input input-s hidden');reason.maxLength=300;reason.placeholder=t('rvReasonPh');
   const act=el('div','idea-actions');
   const done=(txt)=>{c.replaceChildren(el('span','hint',txt));setTimeout(()=>c.remove(),2500);};
   const send=async(status)=>{for(const b of act.querySelectorAll('button'))b.disabled=true;
    try{const res=await api('staff/review',{player:r.username,status,reason:reason.value});if(me())me().reviewWaiting=res.waiting;paint();done(status==='approved'?t('rvApproved',{n:r.username}):t('rvRejectedDone',{n:r.username}));}
    catch(e){toast(e.message);for(const b of act.querySelectorAll('button'))b.disabled=false;}};
   const no=btn('btn-outline btn-small',t('rvReject'),()=>{if(reason.classList.contains('hidden')){reason.classList.remove('hidden');reason.focus();return;}send('rejected');});
   act.append(no,btn('btn-primary btn-small',t('rvApprove'),()=>send('approved')));
   c.append(who,meta,reason,act);return c;}));}

 // ---- Menu items, badges, the tab ----------------------------------------------------------------------------------
 const menuItem=(id,label,openId)=>{const grp=$('#staffMenuGroup');if(!grp||$('#'+id))return $('#'+id);
  const b=el('button','menu-item');b.type='button';b.id=id;b.setAttribute('role','menuitem');b.dataset.open=openId;b.innerHTML=SVG(openId==='approvals'?'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7M15 17l2 2 4-4"/>':'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>').replace('<svg','<svg class="mi-ico"');
  b.append(el('span','',label));grp.append(b);return b;};
 function paint(){const m=me();tl.textContent=t('ideaEdge');tab.title=t('ideaEdgeTip');tab.setAttribute('aria-label',t('ideaEdgeTip'));
  tab.classList.toggle('hidden',!m||!!x.gameRunning?.());
  const unseen=m?.ideas?.unseen||0;tab.querySelector('.idea-edge-dot').classList.toggle('hidden',!unseen);
  const badge=(b,n)=>{if(!b)return;let s=b.querySelector('.mi-count');if(!s){s=el('span','mi-count');b.append(s);}s.textContent=n>99?'99+':String(n);s.classList.toggle('hidden',!n);};
  if(m&&canStaff('idea.manage')){const b=menuItem('staffIdeasItem',t('ideaTitleWin'),'ideas');if(b)b.querySelector('span:not(.mi-count)').textContent=t('ideaTitleWin');badge(b,m.ideas?.new||0);}
  if(m&&canStaff('account.review')){const b=menuItem('staffApprovalsItem',t('rvTitle'),'approvals');if(b)b.querySelector('span:not(.mi-count)').textContent=t('rvTitle');badge(b,m.reviewWaiting||0);}
  for(const [id,p] of [['staffIdeasItem','idea.manage'],['staffApprovalsItem','account.review']]){const b=$('#'+id);if(b)b.classList.toggle('hidden',!m||!canStaff(p));}
  if(m&&(canStaff('idea.manage')||canStaff('account.review')))$('#staffMenuGroup')?.classList.remove('hidden');}
 setInterval(()=>{const g=!!x.gameRunning?.();if(g!==tab._g){tab._g=g;paint();}},1500);
 return {paint,
  onOpen(id){if(id==='ideas'){formOpen=false;board=null;load();}if(id==='approvals')loadApprovals();},
  openIdeas:()=>show('ideas')};
}
