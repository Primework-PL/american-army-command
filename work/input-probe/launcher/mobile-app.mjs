// Phones: the Android app (a Trusted Web Activity, desktop/android/) and the iPhone home-screen web app.
// - Inside the Android app (start URL /?app=android&av=<version>, or referrer android-app://gg.aao285.play): no install
//   hint; the app's version is checked against https://aao285.gg/downloads/latest.json ("androidVersion", "android")
//   on start and every 30 minutes, and "Update available" opens the new APK (Android installs it over the old one,
//   same signing key). The flag lives in sessionStorage: Chrome shares localStorage between the app and the browser.
// - iOS Safari (not yet on the home screen): a one-time "Share, then Add to Home Screen" hint.
// - Android Chrome (not in the app): a one-time "Install the app" hint linking the APK, once it is uploaded.
// - Downloads card "On your phone": Android (APK) and iPhone (instructions) next to Windows / macOS / Linux.
// Texts are EXTRA / i18n keys (data-i18n, painted by applyLanguage). Styles: mobile-app.css.
const UPDATE_EVERY_MS=30*60*1000;
const APP_PACKAGE='gg.aao285.play';

// "1.2.10" > "1.2.9"; missing parts count as 0.
export function newerVersion(a,b){const pa=String(a||'').split('.').map(n=>parseInt(n,10)||0),pb=String(b||'').split('.').map(n=>parseInt(n,10)||0);
 for(let i=0;i<Math.max(pa.length,pb.length);i++){const d=(pa[i]||0)-(pb[i]||0);if(d)return d>0;}return false;}

export function detectPlatform(nav=navigator,loc=location,doc=document,mm=s=>matchMedia(s).matches,ss=sessionStorage){
 const ua=nav.userAgent||'';const q=new URLSearchParams(loc.search);
 if(q.get('app')==='android'||(doc.referrer||'').startsWith('android-app://'+APP_PACKAGE)){
  try{ss.setItem('aaApp','android');if(q.get('av'))ss.setItem('aaAppV',q.get('av'));}catch{}}
 let inApp=false,appVersion='';try{inApp=ss.getItem('aaApp')==='android';appVersion=ss.getItem('aaAppV')||'';}catch{}
 const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&(nav.maxTouchPoints||0)>1);
 const iosSafari=ios&&/Safari\//.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|YaBrowser|DuckDuckGo/.test(ua);
 const android=/Android/.test(ua);
 const standalone=nav.standalone===true||mm('(display-mode: standalone)')||mm('(display-mode: fullscreen)');
 return {inApp,appVersion,ios,iosSafari,android,standalone};}

export function initMobileApp({t,links,isPlaceholder}){
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('mobile-app.css',import.meta.url).href;document.head.appendChild(l);}
 const p=detectPlatform();
 document.body.classList.toggle('in-android-app',p.inApp);document.body.classList.toggle('standalone-app',p.standalone);
 const apkReady=!!links.androidApkReady&&!isPlaceholder(links.androidApk||'[X]');
 const seen=k=>{try{return localStorage.getItem(k)==='1';}catch{return true;}},markSeen=k=>{try{localStorage.setItem(k,'1');}catch{}};

 // Bottom banner: text, an optional action link and a close button. Hidden while the game is on screen (mobile-app.css).
 function banner(id,textKey,goKey,href,onClose){
  const b=document.createElement('div');b.className='app-hint';b.id=id;b.setAttribute('role','status');
  const ico=document.createElement('img');ico.src=new URL('assets/img/icon-192.png',import.meta.url).href;ico.alt='';ico.className='app-hint-ico';
  const tx=document.createElement('span');tx.className='app-hint-t';tx.dataset.i18n=textKey;tx.textContent=t(textKey);b.append(ico,tx);
  if(goKey){const a=document.createElement('a');a.className='btn btn-outline app-hint-go';a.dataset.i18n=goKey;a.textContent=t(goKey);a.href=href;a.target='_blank';a.rel='noopener';b.append(a);}
  const x=document.createElement('button');x.type='button';x.className='app-hint-x';x.dataset.i18nAria='installDismiss';x.setAttribute('aria-label',t('installDismiss'));x.textContent='×';
  x.onclick=()=>{b.remove();onClose?.();};b.append(x);document.body.append(b);return b;}

 if(p.iosSafari&&!p.standalone&&!seen('aaIosHint')){
  const b=banner('iosInstallHint','installIosHint',null,null,()=>markSeen('aaIosHint'));
  // One time only: after 25 s it goes away and does not come back.
  setTimeout(()=>{if(b.isConnected){b.remove();markSeen('aaIosHint');}},25000);}
 if(p.android&&!p.inApp&&!p.standalone&&apkReady&&!seen('aaAndroidHint'))
  banner('androidInstallHint','installAndroidHint','installAndroidGo',links.androidApk,()=>markSeen('aaAndroidHint'));

 // Update check inside the Android app.
 let lastCheck=0,shown=false;
 async function checkUpdate(){if(!p.inApp||!p.appVersion||shown||!links.appFeed)return;lastCheck=Date.now();
  try{const r=await fetch(links.appFeed,{cache:'no-store',mode:'cors',credentials:'omit'});if(!r.ok)return;const j=await r.json();
   if(j.android&&/^https:\/\//.test(j.android)&&newerVersion(j.androidVersion,p.appVersion)){shown=true;banner('appUpdate','appUpdateTitle','appUpdateGo',j.android,()=>{shown=false;});}
  }catch{/* offline or feed without CORS: try again later */}}
 if(p.inApp){checkUpdate();setInterval(checkUpdate,UPDATE_EVERY_MS);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastCheck>UPDATE_EVERY_MS)checkUpdate();});}

 // Downloads card.
 function paintDownloads(){const a=$('#dlAndroid');if(a){if(apkReady){a.href=links.androidApk;a.removeAttribute('aria-disabled');a.title='';}else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.title=t('comingSoon');}}
  $('#dlAndroidSoon')?.classList.toggle('hidden',apkReady);{const m=$('#dlMobileMeta');if(m)m.textContent=apkReady?links.androidApkMeta||'':'';}
  $$('#downloads .dl-mobile .dl-os').forEach(x=>x.classList.toggle('yours',(x.dataset.os==='android'&&p.android)||(x.dataset.os==='ios'&&p.ios)));
  // A phone is not "your computer": Android reports Linux, iPadOS reports Mac.
  if(p.android||p.ios)$$('#downloads .dl-hero .dl-os').forEach(x=>x.classList.remove('yours'));}
 $('#dlIphone')?.addEventListener('click',()=>{const s=$('#dlIphoneSteps');if(!s)return;const open=s.classList.toggle('hidden')===false;$('#dlIphone').setAttribute('aria-expanded',String(open));});
 paintDownloads();
 // launcher.js repaints the desktop buttons each time Downloads opens (renderLinks); the phone buttons follow.
 {const o=$('#downloadsOverlay');if(o)new MutationObserver(()=>{if(!o.classList.contains('hidden'))paintDownloads();}).observe(o,{attributes:true,attributeFilter:['class']});}
 return {platform:p,paintDownloads,checkUpdate};}
