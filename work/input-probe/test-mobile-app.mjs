// Phones: launcher/mobile-app.mjs (version compare, app / iOS / Android detection), the play web app manifest, Digital
// Asset Links and the Android project (desktop/android/) agree on package, host and icons.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {newerVersion,detectPlatform} from './launcher/mobile-app.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'..','..');

assert(newerVersion('1.0.1','1.0.0'));assert(newerVersion('1.10.0','1.9.9'));assert(newerVersion('2','1.9'));
assert(!newerVersion('1.0.0','1.0.0'));assert(!newerVersion('1.0','1.0.0'));assert(!newerVersion('0.9.9','1.0.0'));assert(!newerVersion(undefined,'1.0.0'));

const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
const run=(ua,{search='',referrer='',standalone=false,touch=0,mm=()=>false,ss=store()}={})=>
 detectPlatform({userAgent:ua,standalone,maxTouchPoints:touch},{search},{referrer},mm,ss);
const ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0 Mobile/15E148 Safari/604.1';
const IPAD='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
{const ss=store();const a=run(ANDROID,{search:'?app=android&av=1.0.0',ss});assert(a.inApp&&a.android&&a.appVersion==='1.0.0');
 // Later pages of the same app tab keep the flag (sessionStorage), without the query.
 const b=run(ANDROID,{ss});assert(b.inApp&&b.appVersion==='1.0.0');}
{const a=run(ANDROID,{referrer:'android-app://gg.aao285.play/'});assert(a.inApp&&a.appVersion==='');}
{const a=run(ANDROID);assert(!a.inApp&&a.android&&!a.ios);}
{const a=run(IPHONE);assert(a.ios&&a.iosSafari&&!a.standalone&&!a.android);}
{const a=run(IPHONE,{standalone:true});assert(a.iosSafari&&a.standalone);}
{const a=run(IPHONE_CHROME);assert(a.ios&&!a.iosSafari);}
{const a=run(IPAD,{touch:5});assert(a.ios&&a.iosSafari);assert(!run(IPAD).ios,'a desktop Mac is not iOS');}
{const a=run(ANDROID,{mm:q=>q==='(display-mode: fullscreen)'});assert(a.standalone);}

// Web app manifest (Add to Home Screen, Android install) linked from the launcher; icons exist.
const html=fs.readFileSync(path.join(here,'launcher.html'),'utf8');
assert(html.includes('<link rel="manifest" href="/launcher/manifest.webmanifest">'));
for(const m of ['apple-mobile-web-app-capable','apple-mobile-web-app-status-bar-style','apple-touch-icon'])assert(html.includes(m),m);
for(const id of ['dlAndroid','dlIphone','dlIphoneSteps'])assert(html.includes(`id="${id}"`),id);
const man=JSON.parse(fs.readFileSync(path.join(here,'launcher','manifest.webmanifest'),'utf8'));
assert.equal(man.display,'fullscreen');assert.equal(man.orientation,'landscape');assert.equal(man.scope,'/');assert(man.start_url.startsWith('/'));
for(const p of ['any','maskable'])for(const s of ['192x192','512x512'])assert(man.icons.some(i=>i.purpose===p&&i.sizes===s),p+' '+s);
for(const i of man.icons)assert(fs.existsSync(path.join(here,i.src.replace(/^\//,''))),i.src);

// Digital Asset Links <-> Android app.
const links=JSON.parse(fs.readFileSync(path.join(here,'well-known','assetlinks.json'),'utf8'));
const t=links[0].target;assert.equal(t.namespace,'android_app');assert.equal(t.package_name,'gg.aao285.play');
assert.match(t.sha256_cert_fingerprints[0],/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
const gradle=fs.readFileSync(path.join(repo,'desktop','android','app','build.gradle'),'utf8');
assert.match(gradle,/applicationId 'gg\.aao285\.play'/);assert.match(gradle,/def host = 'play\.aao285\.gg'/);assert.match(gradle,/\?app=android&av=/);
const strings=fs.readFileSync(path.join(repo,'desktop','android','app','src','main','res','values','strings.xml'),'utf8');
assert(strings.includes('\\"site\\": \\"https://play.aao285.gg\\"'),'asset_statements site');
const serve=fs.readFileSync(path.join(here,'serve-isolated.py'),'utf8');assert(serve.includes("'/.well-known/assetlinks.json'"));
const nginx=fs.readFileSync(path.join(here,'deploy','nginx','aac-play.conf'),'utf8');assert(nginx.includes('location = /.well-known/assetlinks.json'));
console.log('PASS mobile app: version compare, app/iOS/Android detection, manifest and icons, asset links match the Android app');
