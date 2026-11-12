// aao285.gg/tracker: the public Tracker and personnel jackets. The page is drawn by tracker-ui.mjs, the same code the
// launcher uses (copied by work/input-probe/sync-site-tracker.mjs), with live data from play.aao285.gg/api/stats.
// Addresses: /tracker/ (list), /tracker/<name> (jacket; nginx serves this page for it), /tracker/?p=<name> and the old
// /tracker/#player/<name> work too. The jacket here is the launcher's guest view (no launcher menu, Share only).
import {createTrackerUI} from './tracker-ui.mjs?v=202611081610';
import {initClans} from './clans.mjs?v=202611121950';
const PLAY='https://play.aao285.gg';
const API=(()=>{const q=new URLSearchParams(location.search).get('api');try{if(q)sessionStorage.setItem('tkApi',q);return q||sessionStorage.getItem('tkApi')||PLAY+'/api/';}catch{return q||PLAY+'/api/';}})();   // ?api= for local tests only
const DATA=await (await fetch('/tracker/tracker-data.json?v=202611121950')).json();
const $=s=>document.querySelector(s);

// Website texts (top bar, footer) here; Tracker texts come from the launcher's strings (tracker-data.json).
const PAGE={
 pl:{playOnline:'Graj online',home:'Strona główna',footNote:"Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. America's Army jest znakiem towarowym armii USA."},
 /*I18N-MORE*/
 de:{"playOnline":"Online spielen","home":"Startseite","footNote":"Fanprojekt, nichtkommerziell, nicht mit der U.S. Army verbunden oder von ihr unterstützt. America's Army ist eine Marke der U.S. Army."},
 nl:{"playOnline":"Online spelen","home":"Home","footNote":"Fanproject, niet-commercieel, niet gelieerd aan of goedgekeurd door het U.S. Army. America's Army is een handelsmerk van het U.S. Army."},
 cs:{"playOnline":"Hrát online","home":"Domů","footNote":"Fanouškovský projekt, nekomerční, bez vazby na U.S. Army a bez její podpory. America's Army je ochranná známka U.S. Army."},
 hr:{"playOnline":"Igraj online","home":"Početna","footNote":"Projekt obožavatelja, nekomercijalan, nije povezan s U.S. Army niti ga ona podržava. America's Army zaštitni je znak U.S. Army."},
 es:{"playOnline":"Jugar online","home":"Inicio","footNote":"Proyecto de fans sin ánimo de lucro, no afiliado ni respaldado por el U.S. Army. America's Army es una marca registrada del U.S. Army."},
 fr:{"playOnline":"Jouer en ligne","home":"Accueil","footNote":"Projet de fans, non commercial, ni affilié à l'U.S. Army ni approuvé par elle. America's Army est une marque de l'U.S. Army."},
 /*I18N-END*/
};
const pageNodes=[...document.querySelectorAll('header [data-i18n],footer [data-i18n]')];const PAGE_EN=Object.fromEntries(pageNodes.map(n=>[n.dataset.i18n,n.textContent]));
let lang='en';
const t=(k,vars)=>{const e=DATA.strings[k];let v=e?(e[lang]??e.en):k;if(vars)for(const [a,b] of Object.entries(vars))v=v.replace('{'+a+'}',b);return v;};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const L=window.AAO_LANG,loc=()=>L.locale(lang);
const nf=(v,d=0)=>new Intl.NumberFormat(loc(),{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
async function api(path){const r=await fetch(API+path,{credentials:'omit'});const data=await r.json().catch(()=>({error:'HTTP '+r.status}));
 if(!r.ok)throw Object.assign(new Error(data.error||'HTTP '+r.status),{status:r.status});return data;}
const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(c.toUpperCase());}catch{return c.toUpperCase();}};
const flagImg=(c,alt='')=>{const i=el('img','flag');i.src='/assets/flags/'+c+'.svg';i.alt=alt;return i;};
// No picture of his own: the default soldier avatar (owner, 4 Nov), as in the launcher.
function paintAvatar(box,user){box.textContent='';const i=document.createElement('img');i.alt='';
 i.src=user?.avatar?(user.avatar.startsWith('/')?PLAY+user.avatar:user.avatar):'/assets/img/default-avatar.jpg';box.appendChild(i);}
// Map pictures: the launcher's level shots and aliases (same choice as mapThumbKey in launcher.js).
const THUMBS=new Set(DATA.maps.thumbs),ALIAS=DATA.maps.aliases,slug=m=>m.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function mapKey(name){if(!name)return null;const pick=k=>THUMBS.has(k)?k:ALIAS[k]&&THUMBS.has(ALIAS[k])?ALIAS[k]:null;
 const base=slug(String(name).replace(/^\s*(\[[^\]]+\]|SMU GH|ESL)\s*/i,''));return pick(slug(name))||pick(base)||(THUMBS.has(base.replace(/-se$/,''))?base.replace(/-se$/,''):null);}
function mapThumbEl(name){const th=el('span','thumb');th.setAttribute('aria-hidden','true');const k=mapKey(name);
 if(k){const i=el('img');i.src='/assets/maps/'+k+'.jpg';i.alt='';th.appendChild(i);}
 else{const w=String(name||'?').replace(/[^A-Za-z0-9 ]+/g,' ').trim().split(/\s+/).filter(x=>x&&x!=='SF');th.appendChild(el('span','ph',(w.length>1?w[0][0]+w[1][0]:(w[0]||'?').slice(0,2)).toUpperCase()));}
 return th;}
function fillCountries(sel,value){const list=DATA.flags.filter(c=>c.length===2).map(c=>[c,countryName(c)]).filter(([c,n])=>n&&n.toLowerCase()!==c).sort((a,b)=>a[1].localeCompare(b[1],lang));
 sel.replaceChildren(Object.assign(el('option','',''),{value:''}),...list.map(([c,n])=>Object.assign(el('option','',n),{value:c})));sel.value=value||'';}
const playerHref=name=>'/tracker/'+encodeURIComponent(name);
const ui=createTrackerUI({t,el,nf,api,lang:()=>lang,asset:p=>'/assets/'+p,flagImg,countryName,paintAvatar,mapThumbEl,fillCountries,
 hrefPlayer:playerHref,hrefMap:map=>'/tracker/?map='+encodeURIComponent(map),hrefClan:tag=>'/tracker/clan/'+encodeURIComponent(tag),hrefMatch:id=>'/tracker/match/'+encodeURIComponent(id),shareUrl:name=>location.origin+playerHref(name),
 reportHref:name=>PLAY+'/#/report/'+encodeURIComponent(name)});   // Report on the website: the launcher's report dialog (sign-in first)

// Clan profile: the launcher's clans.mjs read-only (same look as play), data from /api/stats/clan/<tag>; Join / Request
// open the clan in the launcher.
const cel=(tag,cls,key)=>{const e=el(tag,cls,t(key));e.dataset.i18n=key;return e;};
const kdTier=v=>v==null?'kd-none':v<1?'kd-low':v<1.7?'kd-mid':v<2?'kd-good':'kd-top';
const fmtKD=v=>v==null?'-':nf(v,2);
const dfmt=(ts,o)=>ts?new Date(ts*1000).toLocaleString(loc(),o):'-';
const clans=initClans({readOnly:true,box:()=>$('#tkClan'),showPage:()=>{},el,i18nEl:cel,t,api,flagImg,countryName,nf,kdTier,fmtKD,mapThumbEl,
 insignia:(r,size=24)=>{const i=el('img','insignia');i.src='/assets/ranks/'+r.icon+'.svg';i.alt=r.name;i.title=r.name;i.width=i.height=size;return i;},
 playerLink:name=>{const a=el('a','plink',name);a.href=playerHref(name);return a;},
 panel:(cls,title,...kids)=>{const s=el('section','panel '+(cls||''));if(title){const h=el('div','panel-head');h.appendChild(el('h2','',title));s.appendChild(h);}s.append(...kids);return s;},
 emptyEl:key=>el('p','empty-state',t(key)),btnEl:(cls,key,fn)=>{const b=cel('button','btn '+cls,key);b.type='button';if(fn)b.onclick=fn;return b;},
 kdEl:(v,extra='')=>el('span','kd-chip '+kdTier(v)+(extra?' '+extra:''),fmtKD(v)),hours:sec=>nf(Math.round((sec||0)/3600))+' h',
 dateStr:ts=>dfmt(ts,{day:'numeric',month:'short',year:'numeric'}),dateTime:ts=>dfmt(ts,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}),
 paintAvatar,hrefMatch:id=>'/tracker/match/'+encodeURIComponent(id),hrefMap:map=>'/tracker/?map='+encodeURIComponent(map),locale:()=>loc(),   // clan profile in the jacket's look (12 Nov 2026)
 playUrl:tag=>PLAY+'/#/clan/'+encodeURIComponent(tag)});
const wantedClan=()=>{const m=/^\/tracker\/clan\/(.+?)\/?$/.exec(location.pathname);if(m)return decodeURIComponent(m[1]);return new URLSearchParams(location.search).get('clan');};
const wantedMatch=()=>{const m=/^\/tracker\/match\/(.+?)\/?$/.exec(location.pathname);return m?decodeURIComponent(m[1]):null;};   // one finished round (tracker-ui renderMatch)

// Routing: /tracker/<name>, ?p=<name>, #player/<name> -> jacket; anything else -> list. Links inside move with pushState.
function wanted(){if(wantedClan()||wantedMatch())return null;const m=/^\/tracker\/(.+?)\/?$/.exec(location.pathname);if(m&&m[1]!=='index.html')return decodeURIComponent(m[1]);
 const q=new URLSearchParams(location.search).get('p');if(q)return q;const h=/^#player\/(.+)$/.exec(location.hash);return h?decodeURIComponent(h[1]):null;}
const baseTitle=document.title;
async function route(){const name=wanted(),clan=wantedClan(),match=wantedMatch();const list=$('#tkList'),jacket=$('#tkJacket'),cbox=$('#tkClan');
 list.classList.toggle('hidden',!!(name||clan||match));jacket.classList.toggle('hidden',!(name||match));cbox.classList.toggle('hidden',!clan);
 if(match){document.title=t('jkMatch')+' · AAO285';const m=await ui.renderMatch(jacket,match);if(m)document.title=m.map+' · '+m.server+' · '+t('jkMatch')+' · AAO285';return;}
 if(clan){const c=await clans.renderClan(clan);document.title=(c?'['+c.tag+'] '+c.name:clan)+' · '+t('clan_profile')+' · AAO285';return;}
 if(name){document.title=name+' · '+t('personnelJacket')+' · AAO285';await ui.renderJacket(jacket,name);}
 else{document.title=baseTitle;const mp=new URLSearchParams(location.search).get('map');if(mp)ui.setMap(mp);await ui.renderTracker(list);}}
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="/tracker/"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;
 e.preventDefault();history.pushState(null,'',a.getAttribute('href'));scrollTo(0,0);route();});
addEventListener('popstate',route);

// Language picker (lang.js, same as the rest of the website)
const showLang=L.picker($('.lang-current'),$('.lang-menu'),l=>setLang(l));
function setLang(l){lang=L.ok(l)?l:'en';
 for(const n of pageNodes)n.textContent=PAGE[lang]?.[n.dataset.i18n]||PAGE_EN[n.dataset.i18n];
 showLang(lang);
 const list=$('#tkList');list.replaceChildren();delete list.dataset.built;route();}
setLang(L.initial());
