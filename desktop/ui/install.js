const $=s=>document.querySelector(s);let state=null;const chosen=new Set(['full']);
const fmt=b=>b==null?'?':b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(0)+' MB':(b/1e3).toFixed(0)+' kB';
const time=s=>s==null||!isFinite(s)?'':s<60?Math.ceil(s)+' s left':s<3600?Math.ceil(s/60)+' min left':(s/3600).toFixed(1)+' h left';
// Play gate: once the player is signed in, every game file must be installed before the launcher lets them play.
// Then only "All game files" can be chosen (a single map's set is not enough).
const required=()=>!!(state&&state.signedIn&&state.hooked);
function renderPacks(){
 const box=$('#packs');box.textContent='';
 if(!state.manifest){box.innerHTML='<p class="err" style="padding:8px">The file list could not be loaded from the server. Check the connection and reopen this window.</p>';return;}
 if(required()){chosen.clear();chosen.add('full');}
 for(const p of state.packs){
  // "All game files" is done when every file the server serves is installed (files it answers 404 for count in
  // p.total but are skipped), which is state.ready.
  const full=p.id==='full';const dis=(!full&&chosen.has('full'))||(full&&required());const done=(p.total>0&&p.installed>=p.total)||(full&&!!state.ready);
  const row=document.createElement('label');row.className='pack'+(full?' full':'')+(chosen.has(p.id)?' sel':'')+(dis&&!full?' disabled':'');
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=chosen.has(p.id)||dis;cb.disabled=dis;
  cb.onchange=()=>{cb.checked?chosen.add(p.id):chosen.delete(p.id);if(full&&cb.checked)[...chosen].forEach(x=>x!=='full'&&chosen.delete(x));renderPacks();renderButtons();};
  const n=document.createElement('span');n.className='n';n.textContent=p.name+(full&&required()?' · required':'');
  const s=document.createElement('span');s.className='s'+(done?' ok':'');s.textContent=done?'Installed · '+fmt(p.total):(p.installed?fmt(p.installed)+' of ':'')+fmt(p.total)+' · '+p.files+' files';
  row.append(cb,n,s);box.append(row);}
}
function need(){if(!state||!state.packs)return 0;if(chosen.has('full')&&state.needFiles!=null)return state.needFiles;let n=0;for(const p of state.packs)if(chosen.has(p.id))n=Math.max(n,p.total-p.installed);return n;}
function renderRequired(){
 const box=$('#required');box.classList.toggle('hidden',!required());if(!required())return;
 box.classList.toggle('done',!!state.ready);
 $('#reqTitle').textContent=state.ready?'Ready to play':'Required to play';
 $('#reqText').textContent=state.ready?'Every game file is installed. Servers and training are unlocked.'
  :'Signed in. Install all game files ('+fmt(state.need)+' to go) to unlock servers and training. You can keep using the launcher while it downloads.';
}
function renderButtons(){
 const run=state.state==='running',paused=state.state==='paused';
 // A download paused (or stopped by quitting) in an earlier run: Install carries on where it stopped, so say Resume.
 const partial=!run&&!paused&&state.files>0&&!state.ready&&required();
 $('#go').textContent=run?'Pause':paused||partial?'Resume':'Install';
 $('#go').disabled=!state.manifest||(!run&&!paused&&(chosen.size===0||need()===0));
 for(const id of ['#choose','#verify','#remove'])$(id).disabled=run;
 const play=required()&&state.ready;$('#play').textContent=play?'Play':'Back to launcher';$('#play').classList.toggle('primary',play);
 $('#go').classList.toggle('hidden',play&&!run&&!paused);
}
function render(s){
 state={...state,...s};$('#dir').textContent=state.dir;$('#dir').title=state.dir;
 $('#space').textContent=state.free!=null?fmt(state.free)+' free on this disk':'';
 $('#installed').textContent=state.files?fmt(state.bytes)+' installed ('+state.files+' files)':'Nothing installed yet';
 const p=state.progress;const run=state.state==='running',paused=state.state==='paused';
 if(p&&p.total){const f=Math.min(1,p.done/p.total);$('#pbar').style.width=(f*100).toFixed(1)+'%';$('#pct').textContent=Math.floor(f*100)+'%';
  $('#ptitle').textContent=run?'Downloading':paused?'Paused':f>=1?'Installed':'Stopped';
  $('#cur').textContent=run?(p.current||'')+'':fmt(p.done)+' of '+fmt(p.total);
  $('#speed').textContent=run?fmt(p.done)+' / '+fmt(p.total)+' · '+fmt(p.speed)+'/s '+(time(p.eta)?'· '+time(p.eta):''):'';}
 else{const all=!!state.ready;$('#ptitle').textContent=all?'All game files are installed':'Ready';const have=state.total?Math.min(1,state.bytes/Math.max(1,state.bytes+(state.need||0))):0;
  $('#pbar').style.width=(all?100:have*100)+'%';$('#pct').textContent=state.total?Math.floor(all?100:have*100)+'%':'';$('#cur').textContent='';
  $('#speed').textContent=state.total?fmt(state.bytes)+' installed'+(state.need?' · '+fmt(state.need)+' to go':''):'';}
 $('#error').textContent=state.error||'';
 renderRequired();renderButtons();renderMac();
}
async function refresh(){const s=await aao.invoke('files:state');state={...state,...s};renderPacks();render(s);}
let lastRefresh=0;
aao.on('files:progress',s=>{render(s);if(s.state!=='running'&&Date.now()-lastRefresh>800){lastRefresh=Date.now();refresh();}});
aao.on('files:verify',({i,n})=>{$('#ptitle').textContent='Checking files';$('#cur').textContent=i+' of '+n;$('#pbar').style.width=(i/n*100)+'%';});
$('#go').onclick=async()=>{if(state.state==='running')await aao.invoke('files:pause');else if(state.state==='paused')await aao.invoke('files:resume');else await aao.invoke('files:install',[...chosen]);};
$('#choose').onclick=async()=>{await aao.invoke('files:choose-dir');refresh();};
$('#open').onclick=()=>aao.invoke('files:open-dir');
$('#verify').onclick=async()=>{const r=await aao.invoke('files:verify');await refresh();$('#ptitle').textContent='Checked '+r.checked+' files, '+r.changed+' changed or damaged'+(r.changed?' (they download again with Install)':'');};
$('#remove').onclick=async()=>{if(await aao.invoke('files:remove'))refresh();};
$('#play').onclick=()=>aao.invoke('files:play');
// Apple silicon: the Mac runtime (Wine + Vulkan driver + DXVK, ~140 MB) that runs the original ArmyOps.exe; it installs
// with the game files (Install / Resume) and can be checked again (Repair).
function renderMac(){
 const m=state&&state.macRuntime;$('#macrt').classList.toggle('hidden',!m);if(!m)return;
 const p=m.progress,busy=['downloading','verifying','extracting'].includes(m.state);let text,f=m.installed?1:0;
 if(m.state==='downloading'&&p){f=p.total?p.done/p.total:0;text='Downloading '+fmt(p.done)+' of '+fmt(p.total)+(p.speed?' · '+fmt(p.speed)+'/s':'')+(time(p.eta)?' · '+time(p.eta):'');}
 else if(m.state==='verifying')text=p&&p.check?'Checking files '+p.done+' of '+p.total:'Checking the download (SHA-256)…';
 else if(m.state==='extracting')text='Unpacking…';
 else if(m.state==='paused')text='Paused'+(p&&p.total?' at '+fmt(p.done)+' of '+fmt(p.total):'')+'. Resume continues where it stopped.';
 else if(m.state==='error')text=m.error;
 else if(m.installed)text='Installed · version '+m.version+(m.update?' · update '+m.wanted.version+' available (installs with Install)':'')+(m.engine==='builtin'?' · built-in engine selected in Settings':'');
 else text=m.engine==='builtin'?'Not installed: the built-in engine is selected. Install downloads it anyway.':'Not installed yet'+(m.wanted&&m.wanted.size?' ('+fmt(m.wanted.size)+')':'')+'. Installs with the game files; until then the built-in engine plays.';
 if(m.rosetta===false)text+=' · Rosetta 2 is missing.';
 $('#mrText').textContent=text;$('#mrText').classList.toggle('err',m.state==='error');
 $('#mrBar').style.width=(f*100).toFixed(1)+'%';$('#mrPct').textContent=busy&&m.state==='downloading'?Math.floor(f*100)+'%':m.installed?'✓':'';
 $('#mrRepair').textContent=m.installed?'Repair':m.state==='paused'?'Resume':'Install';$('#mrRepair').disabled=busy;
 $('#mrRosetta').classList.toggle('hidden',m.rosetta!==false);
}
$('#mrRepair').onclick=()=>aao.invoke(state.macRuntime&&state.macRuntime.installed?'files:mac-repair':'files:mac-install');
$('#mrRosetta').onclick=async()=>{await aao.invoke('files:mac-rosetta');refresh();};
refresh();
