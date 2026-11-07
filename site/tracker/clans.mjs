// Clans in the launcher (clans.py on the server): clan profile page (#/clan/<tag>), Create clan, invitations and join
// requests (account menu "Clan"), invite a player from his Personnel Jacket, and the leader's / officers' tools.
// Text comes from strings.json (keys cl*); launcher.js passes its helpers in initClans(). Styles: clans.css.
// aao285.gg/tracker uses the same file read-only (readOnly:true, data from /api/stats/clan/<tag>, playUrl(tag) links the
// Join button to the launcher), so the clan profile looks the same on both sites.
// Strings clans.mjs uses besides the cl* keys (the website sync copies them into tracker-data.json).
export const CLAN_KEYS=['noSuchClan','statsUnavailable','clan_profile','registered','clanPos','members','avg_honor','online_now','time_played','total_kills',
 'total_deaths','kdLabel','total_score','sumOf','clan_average','membersN','map_stats','member','honor','kills','deaths','score','joined','time','status',
 'map_2','noMapsYet','online','offline','onlineInGameC','share','noClanYet','open_clan'];
export function initClans(x){
 const {el,i18nEl,t,api,flagImg,countryName,insignia,playerLink,panel,emptyEl,btnEl,nf,kdEl,kdTier,fmtKD,hours,dateStr,dateTime,go,copyText,dialog,field,toast,showPage,mapThumbEl,canStaff}=x;
 const me=()=>x.me?.()||null;const $=s=>document.querySelector(s);
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('clans.css',import.meta.url).href;document.head.appendChild(l);}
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
 const joinPick=isOpen=>x.segPick('open',[['request',t('clByRequest')],['open',t('clOpenJoin')]],isOpen?'open':'request');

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

 // Clan profile page
 let req=0;
 async function renderClan(tag){const r=++req;showPage('clan');const box=x.box?x.box():$('#clan');let c;
  try{c=await api(x.readOnly?'stats/clan/'+encodeURIComponent(tag):'clans/'+encodeURIComponent(tag));}catch(err){if(r!==req)return;box.replaceChildren(i18nEl('p','eyebrow','clEyebrow'),panel('','',emptyEl(err.status===404?'noSuchClan':'statsUnavailable')));return;}
  if(r!==req)return;if(!x.readOnly&&me()&&!mine)await refresh();
  box.replaceChildren(...clanView(c,{viewer:c.viewer,live:!x.readOnly}));return c;}
 function clanView(c,{viewer,live}){
  const v=viewer||null,role=v?.role||null,officer=role==='leader'||role==='officer',leader=role==='leader';
  // Banner + identity
  const head=el('section','panel clan-head cl-head');const banner=el('div','cl-banner');banner.append(el('span','cl-banner-tag mono',tagText(c)));
  const badge=el('span','clan-badge cl-badge mono',tagText(c));const info=el('div','clan-info');const meta=el('div','jacket-meta');
  if(c.country){const s=el('span','with-flag');s.append(flagImg(c.country),countryName(c.country));meta.appendChild(s);}
  if(c.leader){const s=el('span','cl-leader');s.append(t('clLeader')+': ',playerLink(c.leader));meta.appendChild(s);}
  meta.append(el('span','',t('registered',{d:dateStr(c.created)})));if(c.position)meta.appendChild(el('span','',t('clanPos',{n:c.position})));
  meta.appendChild(el('span','tag '+(c.open?'tag-official':'cl-closed'),t(c.open?'clOpenJoin':'clByRequest')));
  const desc=c.description?el('p','cl-desc',c.description):null;
  const acts=el('div','jacket-actions');
  if(live){
   if(!me()){const b=el('button','btn btn-outline',t('clSignInToJoin'));b.type='button';b.onclick=()=>x.openAuth();acts.appendChild(b);}
   else if(!role){
    if(v?.invited){const b=el('button','btn btn-primary btn-small',t('clAcceptInvite'));b.type='button';b.disabled=v.inClan;b.title=v.inClan?t('clLeaveFirst'):'';b.onclick=()=>act('accept',{tag:c.tag},t('clJoined',{c:tagText(c)}),()=>x.renderRoute());acts.appendChild(b);}
    else if(v?.requested){const b=el('button','btn btn-outline',t('clCancelRequest'));b.type='button';b.onclick=()=>act('cancel',{tag:c.tag},t('clRequestCancelled'),()=>x.renderRoute());acts.appendChild(el('span','hint',t('clRequestSent')));acts.appendChild(b);}
    else if(!v?.inClan){const b=el('button','btn btn-primary btn-small',t(c.open?'clJoin':'clRequestJoin'));b.type='button';
     b.onclick=()=>act('request',{tag:c.tag},null,res=>{toast(res.joined?t('clJoined',{c:tagText(c)}):t('clRequestSent'));x.renderRoute();});acts.appendChild(b);}
    else acts.appendChild(el('span','hint',t('clInOtherClan')));}
   else{
    if(officer){const b=el('button','btn btn-primary btn-small',t('clInvite'));b.type='button';b.onclick=()=>inviteDialog();acts.appendChild(b);}
    if(leader){const b=el('button','btn btn-outline',t('clSettings'));b.type='button';b.onclick=()=>settingsDialog(c);acts.appendChild(b);}
    const l=el('button','btn btn-outline cl-leave',t(leader&&c.members.length<=1?'clDisband':'clLeave'));l.type='button';l.onclick=()=>leader?(c.members.length<=1?disbandDialog(c):toast(t('clTransferFirst'))):leaveDialog(c);acts.appendChild(l);
    if(leader&&c.members.length>1){const d=el('button','btn btn-outline cl-leave',t('clDisband'));d.type='button';d.onclick=()=>disbandDialog(c);acts.appendChild(d);}}
   if(me()&&canStaff?.('clan.manage')){const s=el('button','btn btn-outline btn-staff',t('clStaffTools'));s.type='button';s.onclick=()=>staffDialog(c);acts.appendChild(s);}
   const share=btnEl('btn-outline','share',()=>copyText(share,location.origin+location.pathname+'#/clan/'+encodeURIComponent(c.tag)));acts.appendChild(share);}
  else if(x.playUrl){const a=el('a','btn btn-primary btn-small',t(c.open?'clJoin':'clRequestJoin'));a.href=x.playUrl(c.tag);acts.appendChild(a);}
  info.append(i18nEl('span','label','clan_profile'),el('h1','jacket-name',c.name),meta);if(desc)info.appendChild(desc);info.appendChild(acts);
  const figs=el('div','clan-figs');const fig=(l,val,cls)=>{const d=el('div','tile');d.append(el('span','label',t(l)),el('span','mono big '+(cls||''),val));return d;};
  figs.append(fig('members',String(c.members.length)),fig('avg_honor',String(c.avgHonor),'h'),fig('online_now',String(c.online),'k'),fig('time_played',hours(c.totals.seconds)));
  const idl=el('div','jacket-id');idl.append(badge,info);head.append(banner,idl,figs);
  // Totals
  const tot=el('div','stat-tiles');const n=c.members.length;
  const tile=(label,val,cls,sub)=>{const d=el('div','stat-tile');d.append(el('span','label',t(label)),el('span','big mono '+cls,val),el('span','hint',sub));return d;};
  tot.append(tile('total_kills',nf(c.totals.kills),'k',t('sumOf',{n})),tile('total_deaths',nf(c.totals.deaths),'d',t('sumOf',{n})),tile('kdLabel',fmtKD(c.totals.kd),'kdv '+kdTier(c.totals.kd),t('clan_average')),tile('total_score',nf(c.totals.score),'sc',c.position?t('clanPos',{n:c.position}):''));
  // Pending requests / invites (leader and officers)
  const out=[i18nEl('p','eyebrow','clEyebrow'),head,tot];
  if(live&&officer&&mine?.pending&&(mine.pending.requests.length||mine.pending.invites.length)){const pb=el('div','cl-pending');
   for(const q of mine.pending.requests){const r=el('div','cl-item');const w=el('div','cl-item-t');w.append(playerLink(q.name),el('span','hint',t('clAskedOn',{d:dateStr(q.at)})));
    const ok=el('button','btn btn-primary btn-small',t('clApprove'));ok.type='button';ok.onclick=()=>act('approve',{player:q.name},t('clJoinedNow',{n:q.name}),()=>x.renderRoute());
    const no=el('button','btn btn-ghost btn-small',t('clReject'));no.type='button';no.onclick=()=>act('reject',{player:q.name},null,()=>x.renderRoute());r.append(w,ok,no);pb.appendChild(r);}
   for(const q of mine.pending.invites){const r=el('div','cl-item');const w=el('div','cl-item-t');w.append(playerLink(q.name),el('span','hint',t('clInvitedOn',{d:dateStr(q.at)})));
    const no=el('button','btn btn-ghost btn-small',t('clRevoke'));no.type='button';no.onclick=()=>act('revoke',{player:q.name},null,()=>x.renderRoute());r.append(w,no);pb.appendChild(r);}
   out.push(panel('',t('clPending'),pb));}
  // Members / maps / recent activity
  const pan=el('section','panel'),tabs=el('div','seg seg-lg'),body=el('div','rk-table');let tab='members';
  const draw=()=>{tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===tab)));
   if(tab==='members'){const hd=el('div','rk-row cl-members rk-hd');for(const [k,cl] of [['member',''],['clRoleCol',''],['honor','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['score','r'],['joined',''],['time','r'],['status','']])hd.appendChild(el('span','label '+cl,t(k)));
    if(live&&officer)hd.appendChild(el('span'));
    body.replaceChildren(hd,...c.members.map(m=>{const row=el('div','rk-row cl-members'+(live&&officer?' cl-manage':'')),nm=el('span','pl');if(m.country)nm.appendChild(flagImg(m.country,countryName(m.country)));nm.append(insignia(m.rank,22),playerLink(m.name));
     row.append(nm,roleTag(m.role||'member'),el('span','mono r h',String(m.honor)),el('span','mono r k',nf(m.kills)),el('span','mono r d',nf(m.deaths)),kdEl(m.kd,'r'),el('span','mono r sc',nf(m.score)),el('span','hint',dateStr(m.joined)),el('span','mono r',hours(m.seconds)),el('span',m.online?'status-on':'hint',t(m.inGame?'onlineInGameC':m.online?'online':'offline')));
     if(live&&officer)row.appendChild(memberMenu(c,m,role));return row;}));}
   else if(tab==='maps'){if(!c.maps.length)return body.replaceChildren(emptyEl('noMapsYet'));const hd=el('div','rk-row rk-cmaps rk-hd');for(const [k,cl] of [['map_2',''],['kills','r'],['deaths','r'],['kdLabel','r'],['score','r'],['time','r']])hd.appendChild(el('span','label '+cl,t(k)));hd.prepend(el('span'));
    body.replaceChildren(hd,...c.maps.map(m=>{const row=el('div','rk-row rk-cmaps');row.append(mapThumbEl(m.map),el('span','pl',m.map),el('span','mono r k',nf(m.kills)),el('span','mono r d',nf(m.deaths)),kdEl(m.kd,'r'),el('span','mono r sc',nf(m.score)),el('span','mono r',hours(m.seconds)));return row;}));}
   else{const items=[...(c.matches||[]).map(m=>({at:m.at,text:t('clEvMatch',{n:m.player,m:m.map,k:nf(m.kills||0),s:nf(m.score||0)})})),...(c.events||[]).map(e=>({at:e.at,text:evText(e)}))].sort((a,b)=>b.at-a.at).slice(0,20);
    if(!items.length)return body.replaceChildren(emptyEl('clNoActivity'));
    body.replaceChildren(...items.map(i=>{const row=el('div','cl-ev');row.append(el('span','hint mono',dateTime(i.at)),el('span','',i.text));return row;}));}};
  for(const [k,l] of [['members',t('membersN',{n})],['maps',t('map_stats')],['activity',t('clActivity')]]){const b=el('button','btn',l);b.type='button';b.dataset.tab=k;b.setAttribute('role','tab');b.onclick=()=>{tab=k;draw();};tabs.appendChild(b);}
  pan.append(tabs,body);draw();out.push(pan);return out;}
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
 function settingsDialog(c){const desc=el('textarea','input');desc.maxLength=500;desc.rows=4;desc.value=c.description||'';desc.placeholder=t('clDescPh');
  const disc=el('input','input s');disc.value=c.discord||'';disc.placeholder='https://discord.gg/...';const open=joinPick(c.open);
  dialog({title:t('clSettings'),sub:tagText(c)+' '+c.name,body:[field(t('clDescription'),desc),field(t('clJoining'),open),field(t('clDiscord'),disc)],confirm:t('save'),
   onSubmit:async()=>{await api('clans/settings',{description:desc.value,open:open.value==='open',discord:disc.value.trim()});toast(t('saved'));x.renderRoute();}});}
 function staffDialog(c){const name=el('input','input s');name.value=c.name;name.maxLength=32;const tg=el('input','input s');tg.value=c.tag;tg.maxLength=6;
  const reason=el('input','input s');reason.maxLength=300;reason.placeholder=t('reasonDetails');const what=x.segPick('what',[['rename',t('clRename')],['disband',t('clDisband')]],'rename');
  dialog({title:t('clStaffTools'),sub:tagText(c)+' '+c.name,body:[field(t('clAction'),what),field(t('clName'),name),field(t('clTag'),tg),field(t('reportReason'),reason)],confirm:t('clApply'),danger:true,
   onSubmit:async()=>{if(what.value==='disband'){await api('clans/staff/disband',{tag:c.tag,reason:reason.value});toast(t('clDisbanded'));await refresh();go('#/tracker');return;}
    const r=await api('clans/staff/rename',{tag:c.tag,name:name.value,newTag:tg.value.trim(),reason:reason.value});toast(t('saved'));await refresh();go('#/clan/'+encodeURIComponent(r.tag));}});}

 return {refresh,paintMenu,renderClan,clanView,jacketMeta,jacketActions,openCenter,createDialog,inviteDialog,get mine(){return mine;}};
}
