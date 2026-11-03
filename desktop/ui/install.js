const $=s=>document.querySelector(s);let state=null;const chosen=new Set(['full']);
const fmt=b=>b==null?'?':b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(0)+' MB':(b/1e3).toFixed(0)+' kB';
const time=s=>s==null||!isFinite(s)?'':s<60?Math.ceil(s)+' s left':s<3600?Math.ceil(s/60)+' min left':(s/3600).toFixed(1)+' h left';
function renderPacks(){
 const box=$('#packs');box.textContent='';
 if(!state.manifest){box.innerHTML='<p class="err" style="padding:8px">The file list could not be loaded from the server. Check the connection and reopen this window.</p>';return;}
 for(const p of state.packs){
  const full=p.id==='full';const dis=!full&&chosen.has('full');const done=p.total>0&&p.installed>=p.total;
  const row=document.createElement('label');row.className='pack'+(full?' full':'')+(chosen.has(p.id)?' sel':'')+(dis?' disabled':'');
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=chosen.has(p.id)||dis;cb.disabled=dis;
  cb.onchange=()=>{cb.checked?chosen.add(p.id):chosen.delete(p.id);if(full&&cb.checked)[...chosen].forEach(x=>x!=='full'&&chosen.delete(x));renderPacks();renderButtons();};
  const n=document.createElement('span');n.className='n';n.textContent=p.name;
  const s=document.createElement('span');s.className='s'+(done?' ok':'');s.textContent=done?'Installed · '+fmt(p.total):(p.installed?fmt(p.installed)+' of ':'')+fmt(p.total)+' · '+p.files+' files';
  row.append(cb,n,s);box.append(row);}
}
function need(){if(!state||!state.packs)return 0;let n=0;for(const p of state.packs)if(chosen.has(p.id))n=Math.max(n,p.total-p.installed);return n;}
function renderButtons(){
 const run=state.state==='running',paused=state.state==='paused';
 $('#go').textContent=run?'Pause':paused?'Resume':'Install';
 $('#go').disabled=!state.manifest||(!run&&!paused&&(chosen.size===0||need()===0));
 for(const id of ['#choose','#verify','#remove'])$(id).disabled=run;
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
 else{const all=state.total&&state.bytes>=state.total;$('#ptitle').textContent=all?'All game files are installed':'Ready';$('#pbar').style.width=(state.total?state.bytes/state.total*100:0)+'%';
  $('#pct').textContent=state.total?Math.floor(state.bytes/state.total*100)+'%':'';$('#cur').textContent='';$('#speed').textContent=state.total?fmt(state.bytes)+' of '+fmt(state.total):'';}
 $('#error').textContent=state.error||'';renderButtons();
}
async function refresh(){const s=await aao.invoke('files:state');state={...state,...s};renderPacks();render(s);}
let lastRefresh=0;
aao.on('files:progress',s=>{render(s);if(s.state!=='running'&&Date.now()-lastRefresh>800){lastRefresh=Date.now();refresh();}});
aao.on('files:verify',({i,n})=>{$('#ptitle').textContent='Checking files';$('#cur').textContent=i+' of '+n;$('#pbar').style.width=(i/n*100)+'%';});
$('#go').onclick=async()=>{if(state.state==='running')await aao.invoke('files:pause');else if(state.state==='paused')await aao.invoke('files:resume');else await aao.invoke('files:install',[...chosen]);};
$('#choose').onclick=async()=>{await aao.invoke('files:choose-dir');refresh();};
$('#open').onclick=()=>aao.invoke('files:open-dir');
$('#verify').onclick=async()=>{const r=await aao.invoke('files:verify');await refresh();$('#ptitle').textContent='Checked '+r.checked+' files, '+r.changed+' changed on the server'+(r.changed?' (they will download again)':'');};
$('#remove').onclick=async()=>{if(await aao.invoke('files:remove'))refresh();};
$('#play').onclick=()=>aao.invoke('files:play');
refresh();
