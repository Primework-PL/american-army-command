// The CS2-style scoreboard over the original game (owner, 5 Nov 2026: "cs2 style scoreboard ma działać wszędzie").
// The desktop launcher (desktop/src/score-overlay.js) loads /scoreboard-overlay.html?native=<host>:<port> in a
// transparent always-on-top window over ArmyOps.exe; F1 shows and hides it, Esc hides it. This page runs the very same
// scoreboard.mjs as the browser game, with the same data: the server is found by its native address in /api/servers
// (nativeAddress, e.g. play.aao285.gg:1716), the player is the account signed in to the launcher (same cookies).
// The bridge (desktop/src/preload-overlay.js): window.aaoOverlay = {onOpen(cb), onClose(cb), close()}; ?view=1: view only.
import {initScoreboard} from './scoreboard.mjs';
import {levelBadge} from './matchmaking.mjs';

const bridge=window.aaoOverlay||null;
const q=new URLSearchParams(location.search);const native=String(q.get('native')||'').toLowerCase();
const STRINGS=await (await fetch(new URL('strings.json',import.meta.url))).json();
// Languages as launcher.js (LANGS / aaLang); EN and PL in strings.json, the others in i18n/<code>.json.
const LANGS={en:'en-US','en-GB':'en-GB',pl:'pl-PL',de:'de-DE',nl:'nl-NL',cs:'cs-CZ',hr:'hr-HR',es:'es-ES',fr:'fr-FR'};
const lang=LANGS[localStorage.getItem('aaLang')]?localStorage.getItem('aaLang'):'en';
let PACK={};if(!['en','en-GB','pl'].includes(lang)){try{PACK=await (await fetch(new URL('i18n/'+lang+'.json',import.meta.url))).json();}catch{}}
document.documentElement.lang=lang;
const t=(k,vars)=>{const e=STRINGS[k];let v=PACK[k]??(e?(e[lang]??e.en):k);if(vars)for(const [a,b] of Object.entries(vars))v=String(v).split('{'+a+'}').join(b);return v;};
const nf=(v,d=0)=>new Intl.NumberFormat(LANGS[lang]||'en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const flagImg=(c,alt='')=>{const i=el('img','flag');i.src='launcher/assets/flags/'+c+'.svg';i.alt=alt;return i;};
const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(c.toUpperCase());}catch{return c.toUpperCase();}};
const insignia=(r,size=24)=>{const i=el('img','insignia');i.src='launcher/assets/ranks/'+r.icon+'.svg';i.alt=r.name;i.title=r.name;i.width=i.height=size;return i;};
async function api(path){const r=await fetch('/api/'+path,{credentials:'same-origin'});if(!r.ok)throw new Error(String(r.status));return r.json();}

let me=null;try{me=await api('me');}catch{}
// The relay address of the server the original game joined (scoreboard.mjs looks the server up by it).
let address=q.get('address')||null;// ?address=<relay address>: checks without a native game
// nativeAddress / native ("host:port", match servers) or host:publicPort, as launcher.js playNative builds it.
const nativeOf=x=>[x.nativeAddress,x.native,x.publicPort?location.hostname+':'+x.publicPort:''].map(v=>String(v||'').toLowerCase());
async function findServer(){try{const d=await api('servers');const s=(d.servers||[]).find(x=>nativeOf(x).includes(native));if(s)address=s.address;}catch{}}
if(native)await findServer();

const sb=initScoreboard({el,t,api,nf,flagImg,countryName,insignia,levelBadge,me:()=>me,inGame:()=>true,address:()=>address,
 stage:()=>document.getElementById('stage'),openSettings:null,focusGame:()=>bridge?.close()});
// View-only over a full-screen game (a click would take the focus and the game would minimise): no buttons.
if(q.get('view')==='1')document.body.classList.add('sb-view-only');
bridge?.onOpen(async()=>{if(!address&&native)await findServer();try{me=await api('me');}catch{}sb.open();});
bridge?.onClose(()=>{if(sb.isOpen())sb.close();});
// Opened without the launcher (a plain browser tab): show it at once, for checks.
if(!bridge)sb.open();
