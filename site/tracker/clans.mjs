// Clans in the launcher (clans.py on the server): clan profile page (#/clan/<tag>), Create clan, invitations and join
// requests (account menu "Clan"), invite a player from his Personnel Jacket, and the leader's / officers' tools.
// Text comes from strings.json (keys cl*); launcher.js passes its helpers in initClans(). Styles: clans.css.
// aao285.gg/tracker uses the same file read-only (readOnly:true, data from /api/stats/clan/<tag>, playUrl(tag) links the
// Join button to the launcher), so the clan profile looks the same on both sites.
// Strings clans.mjs uses besides the cl* keys (the website sync copies them into tracker-data.json).
export const CLAN_KEYS=['noSuchClan','statsUnavailable','clan_profile','registered','clanPos','members','avg_honor','online_now','time_played','total_kills',
 'total_deaths','kdLabel','total_score','sumOf','clan_average','membersN','map_stats','member','honor','kills','deaths','score','joined','time','status',
 'map_2','noMapsYet','online','offline','onlineInGameC','share','noClanYet','open_clan',
 'back','jkTabOverview','jkTabMaps','activity','jkRecent','sotDate','server_and_map','kdPair','jkMatchDetails','noMatchesYet','jkTimePlayed','jkRounds','copied'];
export function initClans(x){
 const {el,i18nEl,t,api,flagImg,countryName,insignia,playerLink,panel,emptyEl,btnEl,nf,kdEl,kdTier,fmtKD,hours,dateStr,dateTime,go,copyText,dialog,field,toast,showPage,mapThumbEl,canStaff}=x;
 const me=()=>x.me?.()||null;const $=s=>document.querySelector(s);
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('clans.css?v=20261112',import.meta.url).href;document.head.appendChild(l);}
 let mine=null,seenInvites=null;
 const RANKS={leader:0,officer:1,member:2};
 const roleTag=r=>{const s=i18nEl('span','tag cl-role cl-'+r,'clRole_'+r);return s;};
 const tagText=c=>'['+c.tag+']';

 // Own clan state: GET /api/clans/me (clan, invites received, requests sent, pending for officers).
 async function refresh(){if(!me()){mine=null;paintMenu();return null;}
  try{mine=await api('clans/me');}catch{mine=null;}
  const n=mine?.invites?.length||0;
  if(seenInvites!==null&&n>seenInvites)toast(t('clNewInvite',{c:'['+mine.invites[0].tag+'] '+mine.invites[0].name}));
  seenInvites=n;paintMenu();return mine;}
 // Account menu entry "Clan" (with the number of invitations) and a dot on the account button.
 function paintMenu(){const menu=$('#userMenu');if(!menu)return;let b=$('#clanMenuItem');
  // launcher.html has the entry (with its icon) in the account menu; older pages get one before Sign out.
  if(!b){b=el('button','menu-item');b.type='button';b.id='clanMenuItem';b.setAttribute('role','menuitem');menu.insertBefore(b,$('#logout'));}
  b.onclick=()=>{menu.classList.add('hidden');openCenter();};
  const n=mine?.invites?.length||0,ic=b.querySelector('.mi-ico');b.replaceChildren(...(ic?[ic]:[]),el('span','',mine?.clan?t('clMyClan')+' '+tagText(mine.clan):t('clClan')));
  if(n)b.appendChild(el('span','cl-count',String(n)));
  const ub=$('#userButton');if(ub){let d=ub.querySelector('.cl-dot');if(n&&!d){d=el('span','cl-dot');ub.appendChild(d);}if(d){d.classList.toggle('hidden',!n);d.title=t('clInvitesN',{n});}}}

 // Clan center: own clan, invitations (accept / decline), sent requests (cancel), create or browse.
 function openCenter(){const body=[];const m=mine||{invites:[],requests:[]};
  if(m.clan){const row=el('div','cl-line');const a=el('a','plink',tagText(m.clan)+' '+m.clan.name);a.href='#/clan/'+encodeURIComponent(m.clan.tag);a.onclick=()=>$('#chatDialog').close();
   row.append(a,roleTag(m.clan.role));body.push(field(t('clYourClan'),row));}
  else body.push(el('p','hint',t('clNoClanLead')));
  const inv=el('div','cl-list');
  if(!m.invites.length)inv.appendChild(el('p','hint',t('clNoInvites')));
  for(const i of m.invites){const r=el('div','cl-item');const w=el('div','cl-item-t');const a=el('a','plink',tagText(i)+' '+i.name);a.href='#/clan/'+encodeURIComponent(i.tag);a.onclick=()=>$('#chatDialog').close();
   w.append(a,el('span','hint',t('clInvitedBy',{n:i.by||'?',d:dateStr(i.at)})+' · '+t('clMembersN',{n:i.members})));
   const ok=el('button','btn btn-primary btn-small',t('clAccept'));ok.type='button';ok.disabled=!!m.clan;ok.title=m.clan?t('clLeaveFirst'):'';
   ok.onclick=()=>act('accept',{tag:i.tag},t('clJoined',{c:tagText(i)}),()=>{$('#chatDialog').close();go('#/clan/'+encodeURIComponent(i.tag));});
   const no=el('button','btn btn-ghost btn-small',t('clDecline'));no.type='button';no.onclick=()=>act('decline',{tag:i.tag},t('clDeclined'),openCenter);
   r.append(w,ok,no);inv.appendChild(r);}
  body.push(field(t('clInvitations'),inv));
  if(m.requests.length){const rq=el('div','cl-list');for(const q of m.requests){const r=el('div','cl-item');const w=el('div','cl-item-t');const a=el('a','plink',tagText(q)+' '+q.name);a.href='#/clan/'+encodeURIComponent(q.tag);a.onclick=()=>$('#chatDialog').close();
    w.append(a,el('span','hint',t('clAskedOn',{d:dateStr(q.at)})));const c=el('button','btn btn-ghost btn-small',t('clCancelRequest'));c.type='button';c.onclick=()=>act('cancel',{tag:q.tag},t('clRequestCancelled'),openCenter);r.append(w,c);rq.appendChild(r);}
   body.push(field(t('clYourRequests'),rq));}
  const acts=el('div','cl-center-acts');
  if(!m.clan){const c=el('button','btn btn-primary btn-small',t('clCreate'));c.type='button';c.onclick=createDialog;acts.appendChild(c);}
  const br=el('button','btn btn-outline btn-small',t('clBrowse'));br.type='button';br.onclick=()=>{$('#chatDialog').close();x.openClansTab();};acts.appendChild(br);body.push(acts);
  dialog({title:t('clClans'),sub:t('clCenterSub'),body,cancel:t('close')});}

 async function act(action,body,okMsg,then){try{const r=await api('clans/'+action,body);if(okMsg)toast(okMsg);await refresh();await x.refreshMe?.();if(then)then(r);return r;}catch(err){toast(err.message);throw err;}}

 // Create clan: tag 2-6, name 3-32, optional description, open or by request (the server checks again).
 function createDialog(){const tag=el('input','input s');tag.name='tag';tag.maxLength=6;tag.required=true;tag.autocomplete='off';tag.placeholder='=PL=';
  const name=el('input','input s');name.name='name';name.maxLength=32;name.required=true;name.autocomplete='off';name.placeholder=t('clNamePh');
  const desc=el('textarea','input');desc.name='description';desc.maxLength=500;desc.rows=3;desc.placeholder=t('clDescPh');
  const open=joinPick(false);
  const prev=el('div','cl-preview');const paint=()=>{prev.replaceChildren(el('span','cl-chip mono','['+(tag.value.trim()||'TAG')+']'),el('span','',name.value.trim()||t('clNamePh')));};tag.oninput=name.oninput=paint;paint();
  dialog({title:t('clCreate'),sub:t('clCreateSub'),body:[prev,field(t('clTag'),tag),el('p','hint cl-rule',t('clTagRule')),field(t('clName'),name),el('p','hint cl-rule',t('clNameRule')),field(t('clDescription'),desc),field(t('clJoining'),open)],
   confirm:t('clCreate'),onSubmit:async()=>{const r=await api('clans/create',{tag:tag.value.trim(),name:name.value,description:desc.value,open:open.value==='open'});
    toast(t('clCreated',{c:'['+r.tag+'] '+r.name}));await refresh();await x.refreshMe?.();go('#/clan/'+encodeURIComponent(r.tag));}});}
 const joinPick=isOpen=>{const p=x.segPick('open',[['request',t('clByRequest')],['open',t('clOpenJoin')]],isOpen?'open':'request');p.classList.add('cp-seg2');return p;};   // two equal halves

 function inviteDialog(prefill=''){const inp=el('input','input s');inp.name='player';inp.maxLength=19;inp.value=prefill;inp.autocomplete='off';inp.placeholder=t('clPlayerName');
  dialog({title:t('clInviteTitle',{c:tagText(mine.clan)}),sub:t('clInviteSub'),body:[field(t('clPlayerName'),inp)],confirm:t('clInvite'),
   onSubmit:async()=>{const r=await api('clans/invite',{player:inp.value.trim()});toast(r.joined?t('clJoinedNow',{n:inp.value.trim()}):t('clInviteSent',{n:inp.value.trim()}));await refresh();if(location.hash.startsWith('#/clan/'))x.renderRoute();}});}

 // Personnel Jacket: the clan line (tag + name, or "No clan yet") and the clan buttons.
 function jacketMeta(p,own,meta){
  if(p.clan){const a=el('a','plink cl-jlink');a.href='#/clan/'+encodeURIComponent(p.clan.tag);a.append(el('span','cl-chip mono',tagText(p.clan)),el('span','',p.clan.name));
   if(p.clan.role&&p.clan.role!=='member')a.appendChild(roleTag(p.clan.role));meta.appendChild(a);}
  else meta.appendChild(el('span','hint cl-none no-clan',t('noClanYet')));}
 // iconBtn (tracker-ui.mjs) gives the buttons the same icon style as Edit profile (owner, 7 Nov 2026)
 function jacketActions(p,own,acts,iconBtn){
  if(!me())return;
  const mk=(icon,label,fn)=>{if(iconBtn)return iconBtn('btn-outline',icon,label,fn);const b=el('button','btn btn-outline',label);b.type='button';b.onclick=fn;return b;};
  if(own&&!p.clan){acts.appendChild(mk('group',t('clCreate'),createDialog));
   const n=mine?.invites?.length||0;acts.appendChild(mk('mail',n?t('clInvitesN',{n}):t('clInvitations'),openCenter));}
  if(!own&&!p.clan&&mine?.clan&&RANKS[mine.clan.role]<=1){const b=mk('friend',t('clInviteTo',{c:tagText(mine.clan)}),null);
   b.onclick=async()=>{b.disabled=true;try{const r=await api('clans/invite',{player:p.name});toast(r.joined?t('clJoinedNow',{n:p.name}):t('clInviteSent',{n:p.name}));b.textContent=t('clInvited');await refresh();}catch(err){b.disabled=false;toast(err.message);}};acts.appendChild(b);}}

 // Clan profile page. Look (owner, 12 Nov 2026 "dopracuj profil klanowy"): the personnel jacket's (tracker-ui.css jk-*):
 // hero strip with Back, id card with the tag emblem + flag, position and joining tags, the action buttons in its
 // corner, a facts strip (average honor, members, online, hours in the last 7 days) and tabs Overview / Members / Maps /
 // Activity. Round 2 (owner's voice note, same day): the clan's own avatar and banner (Clan settings, sizes written
 // there), recent matches with kills / deaths / K/D, no clan Discord (one Discord for everyone), Share as an icon. Optional helpers: x.paintAvatar(box,user), x.back(), x.hrefMatch(id), x.hrefMap(map), x.locale().
 let req=0,clanTab='overview',clanKey='';
 const SVGNS='http://www.w3.org/2000/svg';
 const ico=(inner,cls)=>{const s=document.createElementNS(SVGNS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');if(cls)s.setAttribute('class',cls);s.innerHTML=inner;return s;};
 const LINE=' fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
 const IC={back:'<path d="M15 5l-7 7 7 7"'+LINE,
  trophy:'<path fill="currentColor" d="M7 3h10v2h3v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.6 13 5 5 0 0 1 4 8V5h3zm-1 4v1a3 3 0 0 0 1.4 2.5A8 8 0 0 1 7 8V7zm11 0v1a8 8 0 0 1-.4 2.5A3 3 0 0 0 18 8V7z"/>',
  share:'<path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"'+LINE,
  match:'<circle cx="12" cy="12" r="6.5"'+LINE+'<path d="M12 2.5v4.5M12 17v4.5M2.5 12H7M17 12h4.5"'+LINE,
  create:'<path d="M6 21V4M6 5h11l-2.5 4L17 13H6"'+LINE,
  join:'<path d="M12 5v14M5 12h14"'+LINE,
  leave:'<path d="M5 12h14"'+LINE,
  kick:'<path d="M6 6l12 12M18 6L6 18"'+LINE,
  promote:'<path d="M5 14l7-7 7 7M5 20l7-7 7 7"'+LINE,
  demote:'<path d="M5 6l7 7 7-7"'+LINE,
  transfer:'<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"'+LINE,
  invite:'<path d="M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7"'+LINE,
  rename:'<path d="M4 20l1-4.5L15.5 5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5"'+LINE};
 IC.tag=IC.rename;
 const hm=sec=>{const m=Math.round((sec||0)/60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';};
 const kdColor=v=>v==null?'':v<1?'var(--aac-error-text)':v<1.7?'#e8903f':'var(--aac-online)';
 async function renderClan(tag){const r=++req;showPage('clan');const box=x.box?x.box():$('#clan');let c;
  const key=String(tag).toUpperCase();if(key!==clanKey){clanKey=key;clanTab='overview';}   // another clan opens on its Overview
  try{c=await api(x.readOnly?'stats/clan/'+encodeURIComponent(tag):'clans/'+encodeURIComponent(tag));}catch(err){if(r!==req)return;box.classList.remove('jk-page','cp-page');box.replaceChildren(i18nEl('p','eyebrow','clEyebrow'),panel('','',emptyEl(err.status===404?'noSuchClan':'statsUnavailable')));return;}
  if(r!==req)return;if(!x.readOnly&&me()&&!mine)await refresh();
  box.classList.add('jk-page','cp-page');box.replaceChildren(...clanView(c,{viewer:c.viewer,live:!x.readOnly}));return c;}
 function clanView(c,{viewer,live}){
  const v=viewer||null,role=v?.role||null,officer=role==='leader'||role==='officer',leader=role==='leader';
  const members=c.members||[],n=members.length,tot=c.totals||{},maps=c.maps||[],matches=c.matches||[];
  const played=!!(tot.rounds||tot.kills||tot.deaths||tot.score);
  const emblem=cl=>{const e=el('span','cp-emblem mono cp-l'+Math.max(2,Math.min(6,cl.tag.length)));if(cl.logo){const i=el('img');i.src=cl.logo;i.alt=tagText(cl);e.classList.add('pic');e.appendChild(i);}else e.textContent=cl.tag;return e;};
  const avatar=m=>{const w=el('span','cp-av'),a=el('span','avatar');if(x.paintAvatar)x.paintAvatar(a,{username:m.name,avatar:m.avatar});else a.textContent=String(m.name||'?').slice(0,1).toUpperCase();
   w.append(a,el('span','st-dot'+(m.inGame?' game':m.online?' on':'')));return w;};
  const card=(cls,title,right,...kids)=>{const s=el('section','jk-card '+(cls||''));const hd=el('div','jk-chead');hd.appendChild(title instanceof Node?title:i18nEl('h2','',title));if(right)hd.appendChild(right);s.append(hd,...kids);return s;};
  // --- hero + id card ---
  // the clan's own banner (Clan settings, 1200 x 300) under a dark wash like a player's; else the olive strip with the tag
  const hero=el('div','jk-hero cp-hero');
  if(c.banner){hero.classList.add('own');hero.style.backgroundImage='linear-gradient(180deg,rgba(11,12,14,.08) 30%,rgba(11,12,14,.82)),url("'+c.banner+'")';}else hero.appendChild(el('span','cp-wm mono',c.tag));
  {const bk=el('button','jk-back');bk.type='button';bk.append(ico(IC.back),i18nEl('span','','back'));
   bk.onclick=()=>{if(x.back)x.back();else if(history.length>1)history.back();else location.href='/tracker/';};hero.appendChild(bk);}
  const idc=el('section','jk-idcard'),idrow=el('div','jk-idrow');
  const logo=el('div','jk-avatar cp-logo');logo.appendChild(emblem(c));
  if(c.country){const f=flagImg(c.country,countryName(c.country));f.classList.add('jk-flag');f.title=countryName(c.country);logo.appendChild(f);}
  const who=el('div','jk-who'),nm=el('div','jk-name');nm.append(el('span','cp-tag mono',c.tag),el('h1','jk-nm cp-nm',c.name));   // the tag stands out by the name (owner, 12 Nov): with an avatar the emblem no longer shows it
  if(c.position){const tb=el('span','jk-tag jk-pos'+(c.position<=3?' jk-pos'+c.position:''));if(c.position<=3)tb.appendChild(ico(IC.trophy,'cp-i14'));tb.appendChild(el('span','',t('clanPos',{n:nf(c.position)})));nm.appendChild(tb);}
  const sub=el('div','jk-sub');
  sub.appendChild(el('span','jk-tag '+(c.open?'jk-tag-gold':'jk-tag-dim'),t(c.open?'clOpenJoin':'clByRequest')));
  if(c.leader){const s=el('span','cp-leader');s.append(t('clLeader')+': ',playerLink(c.leader));sub.appendChild(s);}
  sub.appendChild(el('span','',t('registered',{d:dateStr(c.created)})));
  who.append(nm,sub);
  // Buttons in the card's corner: the main action (Join / Invite) and Share; the rest (Clan settings, Leave,
  // Disband, staff tools) sits behind one "more" button so the name keeps its room. A single such action stays a button.
  const acts=el('div','jk-actions'),more=[];
  if(live){
   if(!me()){const b=el('button','btn btn-primary btn-small',t('clSignInToJoin'));b.type='button';b.onclick=()=>x.openAuth();acts.appendChild(b);}
   else if(!role){
    if(v?.invited){const b=el('button','btn btn-primary btn-small',t('clAcceptInvite'));b.type='button';b.disabled=v.inClan;b.title=v.inClan?t('clLeaveFirst'):'';b.onclick=()=>act('accept',{tag:c.tag},t('clJoined',{c:tagText(c)}),()=>x.renderRoute());acts.appendChild(b);}
    else if(v?.requested){const b=el('button','btn btn-outline',t('clCancelRequest'));b.type='button';b.onclick=()=>act('cancel',{tag:c.tag},t('clRequestCancelled'),()=>x.renderRoute());acts.appendChild(el('span','hint cp-note',t('clRequestSent')));acts.appendChild(b);}
    else if(!v?.inClan){const b=el('button','btn btn-primary btn-small',t(c.open?'clJoin':'clRequestJoin'));b.type='button';
     b.onclick=()=>act('request',{tag:c.tag},null,res=>{toast(res.joined?t('clJoined',{c:tagText(c)}):t('clRequestSent'));x.renderRoute();});acts.appendChild(b);}
    else acts.appendChild(el('span','hint cp-note',t('clInOtherClan')));}
   else{
    if(officer){const b=el('button','btn btn-primary btn-small',t('clInvite'));b.type='button';b.onclick=()=>inviteDialog();acts.appendChild(b);}
    if(leader)more.push(['clSettings',()=>settingsDialog(c)]);
    more.push([leader&&n<=1?'clDisband':'clLeave',()=>leader?(n<=1?disbandDialog(c):toast(t('clTransferFirst'))):leaveDialog(c),true]);
    if(leader&&n>1)more.push(['clDisband',()=>disbandDialog(c),true]);}
   if(me()&&canStaff?.('clan.manage'))more.push(['clStaffTools',()=>staffDialog(c)]);}
  else if(x.playUrl){const a=el('a','btn btn-primary btn-small',t(c.open?'clJoin':'clRequestJoin'));a.href=x.playUrl(c.tag);acts.appendChild(a);}
  {const url=live?location.origin+location.pathname+'#/clan/'+encodeURIComponent(c.tag):location.origin+'/tracker/clan/'+encodeURIComponent(c.tag);
   // Share: an icon next to the main button (owner); the link is copied, the icon turns into a green tick for 2 s
   const share=el('button','btn btn-outline icon-btn icon-only cp-sharebtn');share.type='button';const lab=i18nEl('span','','share');share.append(ico(IC.share),lab);share.title=t('share');share.setAttribute('aria-label',t('share'));
   share.onclick=async()=>{try{await navigator.clipboard.writeText(url);}catch{return;}share.classList.add('on');share.replaceChildren(ico(IC.check),lab);share.title=t('copied');if(live)toast(t('copied'));
    setTimeout(()=>{share.classList.remove('on');share.replaceChildren(ico(IC.share),lab);share.title=t('share');},2000);};acts.appendChild(share);}
  if(more.length===1){const [k,fn,danger]=more[0];const b=el('button','btn btn-outline'+(danger?' cl-leave':''),t(k));b.type='button';b.onclick=fn;acts.appendChild(b);}
  else if(more.length){const w=el('span','cl-mm cp-more'),b=el('button','btn btn-outline cl-mm-btn','⋯');b.type='button';b.title=t('clManage');b.setAttribute('aria-label',t('clManage'));b.setAttribute('aria-haspopup','menu');
   const pop=el('div','cl-mm-pop glass hidden');pop.setAttribute('role','menu');
   for(const [k,fn,danger] of more){const i=el('button','menu-item'+(danger?' danger':''),t(k));i.type='button';i.setAttribute('role','menuitem');i.onclick=()=>{pop.classList.add('hidden');fn();};pop.appendChild(i);}
   b.onclick=e=>{e.stopPropagation();document.querySelectorAll('.cl-mm-pop').forEach(p=>p!==pop&&p.classList.add('hidden'));pop.classList.toggle('hidden');};
   document.addEventListener('click',()=>pop.classList.add('hidden'));w.append(b,pop);acts.appendChild(w);}
  const right=el('div','jk-rankbox');right.appendChild(acts);idrow.append(logo,who,right);
  // facts strip: what the old four tiles said, in one line under the name
  const strip=el('div','cp-strip');
  const fact=(key,...kids)=>{const d=el('div','cp-fact'),b=el('div','cp-fact-v');b.append(...kids);d.append(i18nEl('span','label',key),b);return d;};
  strip.append(fact('avg_honor',el('span','cp-big mono cp-honor',String(c.avgHonor??0))),fact('members',el('span','cp-big mono',nf(n))),
   fact('online_now',el('span','st-dot'+(c.online?' on':'')),el('span','cp-big mono'+(c.online?' cp-on':''),nf(c.online||0)),el('span','cp-of mono','/ '+nf(n))),
   fact('clWeek',el('span','cp-big mono',nf(tot.activity||0,1)+' h')));
  const tabBar=el('nav','jk-tabs');tabBar.setAttribute('role','tablist');
  idc.appendChild(idrow);if(c.description)idc.appendChild(el('p','cp-desc',c.description));idc.append(strip,tabBar);
  const body=el('div','jk-body');const views={};
  const show=k=>{if(!views[k])k='overview';clanTab=k;for(const b of tabBar.children)b.setAttribute('aria-selected',String(b.dataset.tab===k));body.replaceChildren(...views[k]());};
  const linkTab=(key,tab)=>{const a=i18nEl('button','jk-link',key);a.type='button';a.onclick=()=>show(tab);return a;};
  // --- pending requests / invitations (leader and officers), on top of Overview and Members ---
  const pending=()=>{if(!(live&&officer&&mine?.pending&&(mine.pending.requests.length||mine.pending.invites.length)))return [];const pb=el('div','cl-pending');
   for(const q of mine.pending.requests){const r=el('div','cl-item');const w=el('div','cl-item-t');w.append(playerLink(q.name),el('span','hint',t('clAskedOn',{d:dateStr(q.at)})));
    const ok=el('button','btn btn-primary btn-small',t('clApprove'));ok.type='button';ok.onclick=()=>act('approve',{player:q.name},t('clJoinedNow',{n:q.name}),()=>x.renderRoute());
    const no=el('button','btn btn-ghost btn-small',t('clReject'));no.type='button';no.onclick=()=>act('reject',{player:q.name},null,()=>x.renderRoute());r.append(w,ok,no);pb.appendChild(r);}
   for(const q of mine.pending.invites){const r=el('div','cl-item');const w=el('div','cl-item-t');w.append(playerLink(q.name),el('span','hint',t('clInvitedOn',{d:dateStr(q.at)})));
    const no=el('button','btn btn-ghost btn-small',t('clRevoke'));no.type='button';no.onclick=()=>act('revoke',{player:q.name},null,()=>x.renderRoute());r.append(w,no);pb.appendChild(r);}
   return [card('cp-pending','clPending',el('span','cl-count',String(mine.pending.requests.length+mine.pending.invites.length)),pb)];};
  // --- shared: the members' latest tracked rounds; a row with a stored match (mid) opens the match page ---
  const matchTable=list=>{const tb=el('table','jk-tbl');const hr=el('tr');for(const [k,cl] of [['sotDate',''],['server_and_map',''],['member',''],['kills','r'],['deaths','r'],['kdLabel','r'],['score','r']])hr.appendChild(i18nEl('th','label '+cl,k));tb.appendChild(hr);
   for(const m of list){const tr=el('tr');const d=new Date(m.at*1000);const dc=el('td');dc.append(el('b','',d.toLocaleDateString(x.locale?.(),{day:'numeric',month:'short'})),el('div','jk-mapn',d.toLocaleTimeString(x.locale?.(),{hour:'2-digit',minute:'2-digit'})));
    const sc=el('td'),mc=el('div','jk-mapcell'),w=el('div');let srv=el('div','jk-srv',m.server||m.map);
    if(m.mid&&x.hrefMatch){const a=el('a','jk-mlink');a.href=x.hrefMatch(m.mid);a.title=t('jkMatchDetails');a.appendChild(srv);srv=a;tr.classList.add('jk-open');tr.title=t('jkMatchDetails');tr.onclick=e=>{if(!e.target.closest('a,button'))a.click();};}
    w.append(srv,el('div','jk-mapn',m.map));mc.append(mapThumbEl(m.map),w);sc.appendChild(mc);
    const pc=el('td');pc.appendChild(playerLink(m.player));
    const mk=m.kills||0,md=m.deaths||0,kc=el('td','r');kc.appendChild(kdEl(md?Math.round(100*mk/md)/100:mk,'r'));   // K/D of that round (kills when nobody got him)
    tr.append(dc,sc,pc,el('td','r mono cp-k',nf(mk)),el('td','r mono cp-d',nf(md)),kc,el('td','r mono cp-sc',nf(m.score||0)));tb.appendChild(tr);}
   const wrap=el('div','cp-scroll');wrap.appendChild(tb);return wrap;};
  // --- OVERVIEW: totals, top members, top maps, recent matches ---
  views.overview=()=>{
   const tile=(val,key,color)=>{const d=el('div','jk-tile'),vv=el('div','jk-v mono',val);if(color)vv.style.color=color;d.append(vv,i18nEl('div','jk-k',key));return d;};
   const tiles=el('div','jk-tiles');tiles.append(tile(nf(tot.kills||0),'kills','var(--aac-online)'),tile(nf(tot.deaths||0),'deaths','var(--aac-error-text)'),
    tile(played?fmtKD(tot.kd):'-','kdLabel',played?kdColor(tot.kd):''),tile(nf(tot.score||0),'score','var(--aac-gold-text)'),tile(hm(tot.seconds),'jkTimePlayed'));
   const top=[...members].sort((a,b)=>b.score-a.score||b.kills-a.kills||b.honor-a.honor).slice(0,5);
   const tl=el('div','cp-list');top.forEach((m,i)=>{const r=el('div','cp-top');const wn=el('div','cp-who'),ln=el('div','cp-who-n');if(m.country)ln.appendChild(flagImg(m.country,countryName(m.country)));ln.append(insignia(m.rank,20),playerLink(m.name));
    const sl=el('div','cp-who-s');sl.append(roleTag(m.role||'member'),el('span','',t('honor')+' '+m.honor));wn.append(ln,sl);
    const rr=el('div','cp-top-r');rr.append(el('span','mono cp-sc',nf(m.score)),kdEl(m.kd));r.append(el('span','jk-place p'+Math.min(4,i+1),'#'+(i+1)),avatar(m),wn,rr);tl.appendChild(r);});
   const topCard=card('','clTopMembers',n>top.length?linkTab('clAllMembers','members'):null,tl);
   const ml=el('div','cp-list');for(const m of maps.slice(0,3)){const r=el('div','cp-topmap');const w=el('div','cp-who');w.append(el('span','jk-mname',m.map),el('span','cp-who-s',hm(m.seconds)+' · '+nf(m.rounds||0)+' '+t('jkRounds').toLowerCase()));
    const rr=el('div','cp-top-r');rr.append(el('span','mono cp-sc',nf(m.score)),kdEl(m.kd));r.append(mapThumbEl(m.map),w,rr);ml.appendChild(r);}
   const mapsCard=card('','clTopMaps',maps.length>3?linkTab('jkTabMaps','maps'):null,maps.length?ml:emptyEl('noMapsYet'));
   const recent=card('','jkRecent',matches.length?linkTab('clActivity','activity'):null,matches.length?matchTable(matches.slice(0,8)):emptyEl('noMatchesYet'));
   const left=el('div','jk-col');left.append(topCard,mapsCard);const rightC=el('div','jk-col');rightC.appendChild(recent);
   const grid=el('div','jk-grid');grid.append(left,rightC);return [...pending(),tiles,grid];};
  // --- MEMBERS: one row per member, sortable; the bar under the score is the member's share of the clan's score ---
  let sortK=null,sortD=-1;
  views.members=()=>{const manage=live&&officer;const list=el('div','cp-mlist');
   const hd=el('div','cp-mrow cp-mhd'+(manage?' cp-manage':''));
   for(const [k,cl,f] of [['member','',null],['honor','r','honor'],['score','r','score'],['kills','r','kills'],['deaths','r','deaths'],['kdLabel','r','kd'],['time','r','seconds'],['joined','','joined'],['status','',null]]){
    if(!f){hd.appendChild(i18nEl('span','label '+cl,k));continue;}
    const b=i18nEl('button','label cp-sort '+cl+(sortK===f?' on':''),k);b.type='button';if(sortK===f)b.appendChild(el('i','',sortD<0?' ▾':' ▴'));
    b.onclick=()=>{if(sortK===f)sortD=-sortD;else{sortK=f;sortD=f==='joined'?1:-1;}show('members');};hd.appendChild(b);}
   if(manage)hd.appendChild(el('span'));
   const rows=sortK?[...members].sort((a,b)=>sortD*((a[sortK]??0)-(b[sortK]??0))||a.name.localeCompare(b.name)):members;
   list.append(hd,...rows.map(m=>{const row=el('div','cp-mrow'+(manage?' cp-manage':''));
    const who=el('div','cp-mwho'),wn=el('div','cp-who'),ln=el('div','cp-who-n');if(m.country)ln.appendChild(flagImg(m.country,countryName(m.country)));ln.append(insignia(m.rank,20),playerLink(m.name));
    const sl=el('div','cp-who-s');sl.appendChild(roleTag(m.role||'member'));wn.append(ln,sl);who.append(avatar(m),wn);
    const share=tot.score>0?Math.round(100*m.score/tot.score):0;const sc=el('div','cp-score');sc.title=t('clShare',{p:share});const bar=el('span','cp-share'),fill=el('i');fill.style.width=share+'%';bar.appendChild(fill);sc.append(el('span','mono cp-sc',nf(m.score)),bar);
    const st=el('span','cp-st'+(m.online?' on':''),m.inGame?t('onlineInGameC'):m.online?t('online'):m.lastTracked?t('clLastPlayed',{d:dateStr(m.lastTracked)}):t('offline'));
    row.append(who,el('span','mono r cp-honor',String(m.honor)),sc,el('span','mono r cp-k',nf(m.kills)),el('span','mono r cp-d',nf(m.deaths)),kdEl(m.kd,'r'),el('span','mono r',hm(m.seconds)),el('span','cp-date',dateStr(m.joined)),st);
    if(manage)row.appendChild(memberMenu(c,m,role));return row;}));
   return [...pending(),card('',el('h2','',t('membersN',{n})),null,list)];};
  // --- MAPS: the members' numbers summed per map ---
  views.maps=()=>{if(!maps.length)return [card('','map_stats',null,emptyEl('noMapsYet'))];const list=el('div','cp-mlist');
   const hd=el('div','cp-maprow cp-mhd');hd.appendChild(el('span'));for(const [k,cl] of [['map_2',''],['score','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['jkRounds','r'],['time','r']])hd.appendChild(i18nEl('span','label '+cl,k));
   list.append(hd,...maps.map(m=>{const row=el('div','cp-maprow');let name=el('span','jk-mname',m.map);if(x.hrefMap){const a=el('a','jk-mname cp-maplink',m.map);a.href=x.hrefMap(m.map);name=a;}
    row.append(mapThumbEl(m.map),name,el('span','mono r cp-sc',nf(m.score)),el('span','mono r cp-k',nf(m.kills)),el('span','mono r cp-d',nf(m.deaths)),kdEl(m.kd,'r'),el('span','mono r',nf(m.rounds||0)),el('span','mono r',hm(m.seconds)));return row;}));
   return [card('','map_stats',null,list)];};
  // --- ACTIVITY: the clan's own events and the members' latest rounds, newest first ---
  views.activity=()=>{const items=[...matches.map(m=>({at:m.at,kind:'match',mid:m.mid,text:t('clEvMatch',{n:m.player,m:m.map,k:nf(m.kills||0),s:nf(m.score||0)})})),...(c.events||[]).map(e=>({at:e.at,kind:e.kind,text:evText(e)}))].sort((a,b)=>b.at-a.at).slice(0,25);
   if(!items.length)return [card('','clActivity',null,emptyEl('clNoActivity'))];const list=el('div','cp-list');
   for(const i of items){const link=i.mid&&x.hrefMatch;const row=el(link?'a':'div','cp-ev');if(link){row.href=x.hrefMatch(i.mid);row.title=t('jkMatchDetails');}
    const ib=el('span','cp-evi '+i.kind);ib.appendChild(ico(IC[i.kind]||IC.join));row.append(ib,el('span','cp-evx',i.text),el('span','cp-evt mono',dateTime(i.at)));list.appendChild(row);}
   return [card('','clActivity',null,list)];};
  for(const [k,key,num] of [['overview','jkTabOverview'],['members','members',String(n)],['maps','jkTabMaps',String(maps.length)],['activity','activity']]){const b=el('button','jk-tab');b.type='button';b.setAttribute('role','tab');b.dataset.tab=k;b.appendChild(i18nEl('span','',key));if(num)b.appendChild(el('small','mono',num));b.onclick=()=>show(k);tabBar.appendChild(b);}
  show(clanTab);return [hero,idc,body];}
 const evText=e=>t('clEv_'+e.kind,{n:e.who||'?',p:e.target||'?'});
 // Row menu for the leader / officers: promote, demote, make leader, remove.
 function memberMenu(c,m,role){const w=el('span','cl-mm');const mine_=me()&&m.name===me().username;
  if(mine_||(role==='officer'&&m.role!=='member'))return w;
  const b=el('button','btn btn-ghost btn-small cl-mm-btn','⋯');b.type='button';b.setAttribute('aria-label',t('clManage')+' '+m.name);const pop=el('div','cl-mm-pop glass hidden');
  const item=(k,fn,danger)=>{const i=el('button','menu-item'+(danger?' danger':''),t(k));i.type='button';i.onclick=()=>{pop.classList.add('hidden');fn();};pop.appendChild(i);};
  if(role==='leader'){if(m.role==='member')item('clPromote',()=>act('role',{player:m.name,role:'officer'},t('clPromoted',{n:m.name}),()=>x.renderRoute()));
   else item('clDemote',()=>act('role',{player:m.name,role:'member'},t('clDemoted',{n:m.name}),()=>x.renderRoute()));
   item('clMakeLeader',()=>dialog({title:t('clMakeLeader'),sub:t('clTransferSub',{n:m.name}),confirm:t('clMakeLeader'),danger:true,onSubmit:async()=>{await act('transfer',{player:m.name},t('clTransferred',{n:m.name}));x.renderRoute();}}));}
  item('clKick',()=>dialog({title:t('clKickTitle',{n:m.name}),sub:t('clKickSub'),confirm:t('clKick'),danger:true,onSubmit:async()=>{await act('kick',{player:m.name},t('clKicked',{n:m.name}));x.renderRoute();}}),true);
  b.onclick=e=>{e.stopPropagation();document.querySelectorAll('.cl-mm-pop').forEach(p=>p!==pop&&p.classList.add('hidden'));pop.classList.toggle('hidden');};
  document.addEventListener('click',()=>pop.classList.add('hidden'));w.append(b,pop);return w;}
 function leaveDialog(c){dialog({title:t('clLeaveTitle',{c:tagText(c)}),sub:t('clLeaveSub'),confirm:t('clLeave'),danger:true,onSubmit:async()=>{await act('leave',{},t('clLeft'));x.renderRoute();}});}
 function disbandDialog(c){const inp=el('input','input s');inp.autocomplete='off';inp.placeholder=c.tag;
  dialog({title:t('clDisbandTitle',{c:tagText(c)}),sub:t('clDisbandSub'),body:[field(t('clTypeTag',{c:c.tag}),inp)],confirm:t('clDisband'),danger:true,
   onSubmit:async()=>{await act('disband',{confirm:inp.value.trim()},t('clDisbanded'));go('#/tracker');}});}
 // Clan settings (leader): description, joining, and the clan's own avatar and banner with the sizes written out (owner,
 // 12 Nov 2026). A picked file is cut from the middle (avatar 512 x 512, banner 1200 x 300), sent as JPEG at once and
 // the page behind the window is redrawn; Remove takes it off again. No Discord field: one Discord for everyone.
 async function cutImage(file,w,h,limit){const img=await createImageBitmap(file);const cv=document.createElement('canvas');cv.width=w;cv.height=h;const s=Math.min(img.width/w,img.height/h),sw=w*s,sh=h*s;
  cv.getContext('2d').drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,0,0,w,h);let out='';for(const q of [.86,.76,.66,.5]){out=cv.toDataURL('image/jpeg',q);if(out.length<=limit*4/3)break;}return out;}
 // Pictures block (owner, 12 Nov: "wyrownaj te clan settings"): one preview drawn like the profile's head (banner with the
 // avatar over its lower left corner), under it two equal columns: label, Change / Remove, the recommended size.
 function mediaBlock(c){const box=el('div','cp-media'),stage=el('div','cp-media-stage'),ban=el('span','cp-media-ban'),av=el('span','cp-media-av mono'),cols=el('div','cp-media-cols'),rms={};stage.append(ban,av);
  const paint=()=>{ban.style.backgroundImage=c.banner?'url("'+c.banner+'")':'';av.style.backgroundImage=c.logo?'url("'+c.logo+'")':'';av.textContent=c.logo?'':c.tag;for(const k in rms)rms[k].disabled=!c[k];};
  for(const [kind,w,h,limit,labelKey,hintKey] of [['logo',512,512,200*1024,'clLogo','clLogoHint'],['banner',1200,300,400*1024,'clBanner','clBannerHint']]){
   const col=el('div','cp-imgcol'),btns=el('div','cp-imgbtns'),pick=el('input');pick.type='file';pick.accept='image/png,image/jpeg,image/webp';pick.hidden=true;
   const ch=el('button','btn btn-outline',t('clImgChange')),rm=el('button','btn btn-outline cp-rm',t('clImgRemove'));ch.type=rm.type='button';rms[kind]=rm;
   const send=async v=>{ch.disabled=true;try{await api('clans/'+kind,{[kind]:v});c[kind]=v;paint();toast(t('saved'));x.renderRoute();}catch(err){toast(err.message);}ch.disabled=false;};
   ch.onclick=()=>pick.click();rm.onclick=()=>send(null);
   pick.onchange=async()=>{const f=pick.files[0];pick.value='';if(!f)return;let v;try{v=await cutImage(f,w,h,limit);}catch{return toast(t('clImgBad'));}send(v);};
   btns.append(ch,rm,pick);col.append(el('span','label',t(labelKey)),btns,el('p','hint cp-imghint',t(hintKey)));cols.appendChild(col);}
  paint();box.append(stage,cols);return box;}
 function settingsDialog(c){const desc=el('textarea','input');desc.maxLength=500;desc.rows=4;desc.value=c.description||'';desc.placeholder=t('clDescPh');const open=joinPick(c.open);
  // Clan tag (owner, 12 Nov): the leader sets it here, shown as it will look; the server allows one change per 24 hours
  const tg=el('input','input s mono cp-taginp');tg.maxLength=6;tg.value=c.tag;tg.autocomplete='off';tg.spellcheck=false;const chip=el('span','cp-tag mono',c.tag),trow=el('div','cp-tagrow');trow.append(chip,tg);
  tg.oninput=()=>{chip.textContent=tg.value.trim()||c.tag;};
  dialog({title:t('clSettings'),sub:tagText(c)+' '+c.name,body:[mediaBlock(c),field(t('clTag'),trow),el('p','hint cl-rule',t('clTagRule')+' '+t('clTagOnce')),field(t('clDescription'),desc),field(t('clJoining'),open)],confirm:t('save'),
   onSubmit:async()=>{await api('clans/settings',{description:desc.value,open:open.value==='open'});const nt=tg.value.trim();
    if(nt&&nt!==c.tag){const r=await api('clans/retag',{newTag:nt});toast(t('saved'));await refresh();await x.refreshMe?.();return go('#/clan/'+encodeURIComponent(r.tag));}
    toast(t('saved'));x.renderRoute();}});}
 function staffDialog(c){const name=el('input','input s');name.value=c.name;name.maxLength=32;const tg=el('input','input s');tg.value=c.tag;tg.maxLength=6;
  const reason=el('input','input s');reason.maxLength=300;reason.placeholder=t('reasonDetails');const what=x.segPick('what',[['rename',t('clRename')],['images',t('clRemoveImages')],['disband',t('clDisband')]],'rename');
  dialog({title:t('clStaffTools'),sub:tagText(c)+' '+c.name,body:[field(t('clAction'),what),field(t('clName'),name),field(t('clTag'),tg),field(t('reportReason'),reason)],confirm:t('clApply'),danger:true,
   onSubmit:async()=>{if(what.value==='images'){await api('clans/staff/images',{tag:c.tag,reason:reason.value});toast(t('saved'));x.renderRoute();return;}
    if(what.value==='disband'){await api('clans/staff/disband',{tag:c.tag,reason:reason.value});toast(t('clDisbanded'));await refresh();go('#/tracker');return;}
    const r=await api('clans/staff/rename',{tag:c.tag,name:name.value,newTag:tg.value.trim(),reason:reason.value});toast(t('saved'));await refresh();go('#/clan/'+encodeURIComponent(r.tag));}});}

 return {refresh,paintMenu,renderClan,clanView,jacketMeta,jacketActions,openCenter,createDialog,inviteDialog,get mine(){return mine;}};
}
