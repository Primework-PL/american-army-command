// Refresh rate + frame limit of the original game (launcher.js nativeHz / nativeFps / rememberIniOriginal, owner 14 Nov
// 2026): monitor Hz by default, FPS = Hz, keep the ini, the player's own values from before, the 2.8.5 defaults.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));const src=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');
const a=src.indexOf('const monitorHz='),b=src.indexOf('\nfunction resolutionOpts(');assert.ok(a>0&&b>a,'helpers found');
const store={};const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);}};
const make=hz=>new Function('window','DISPLAY_MODES','localStorage','t',src.slice(a,b)+'\n;return {monitorHz,nativeHz,nativeFps,rememberIniOriginal,iniOriginal,refreshOpts,fpsOpts};')(
 {aao285Desktop:{displayHz:hz}},{current:'2560x1440@'+hz,modes:[{hz:60},{hz:120},{hz:hz}]},localStorage,(k,v)=>k+(v?JSON.stringify(v):''));
const H=make(144);
const INI='[D3D9Drv.D3D9RenderDevice]\r\nDesiredRefreshRate=75\r\nOverrideDesktopRefreshRate=True\r\n\r\n[Engine.LevelInfo]\r\nMaxClientFrameRate=+90.0\r\n';
// auto: monitor Hz forced, FPS = Hz
assert.deepEqual(H.nativeHz({refreshRate:'auto'}),{hz:'144',override:true});
assert.equal(H.nativeFps({nativeFps:'auto'},H.nativeHz({refreshRate:'auto'})),'144');
// a lower refresh rate: FPS follows it
assert.equal(H.nativeFps({nativeFps:'auto'},H.nativeHz({refreshRate:'120'})),'120');
// own pick, keep ini, game defaults
assert.equal(H.nativeFps({nativeFps:'240'},null),'240');
assert.equal(H.nativeHz({refreshRate:'ini'}),null);assert.equal(H.nativeFps({nativeFps:'ini'},null),null);
assert.deepEqual(H.nativeHz({refreshRate:'game'}),{hz:'60',override:false});assert.equal(H.nativeFps({nativeFps:'game'},null),'90');
// "mine before the launcher": remembered once from the player's ArmyOps.ini, never overwritten later
assert.equal(H.nativeHz({refreshRate:'orig'}),null);
H.rememberIniOriginal(INI);assert.deepEqual({...H.iniOriginal(),at:0},{hz:'75',override:true,fps:'90',at:0});
H.rememberIniOriginal(INI.replace('75','144'));assert.equal(H.iniOriginal().hz,'75');
assert.deepEqual(H.nativeHz({refreshRate:'orig'}),{hz:'75',override:true});assert.equal(H.nativeFps({nativeFps:'orig'},null),'90');
// the lists offer them
assert.deepEqual(H.refreshOpts().slice(0,4).map(x=>x[0]),['auto','ini','orig','game']);assert.ok(H.refreshOpts().some(x=>x[0]==='144'));
assert.deepEqual(H.fpsOpts().slice(0,4).map(x=>x[0]),['auto','ini','orig','game']);assert.ok(H.fpsOpts().some(x=>x[0]==='240'));
// no monitor info (old app): auto writes nothing rather than guessing
const N=make(0);assert.equal(N.nativeHz({refreshRate:'auto'}),null);
console.log('PASS native Hz / FPS: monitor Hz forced, FPS = Hz, keep ini, own values from before, game defaults (60 Hz, 90 FPS)');
// the Hz must exist at the full-screen size (Windows mode list): 144 is not offered at 1280x720 -> highest below it
{const W=new Function('window','DISPLAY_MODES','localStorage','t',src.slice(a,b)+'\n;return {nativeHz};')(
 {aao285Desktop:{displayHz:144}},{current:'2560x1440@144',modes:[{w:2560,h:1440,hz:144},{w:2560,h:1440,hz:60},{w:1280,h:720,hz:60},{w:1280,h:720,hz:120}]},localStorage,k=>k);
 assert.deepEqual(W.nativeHz({refreshRate:'auto'}),{hz:'144',override:true});
 assert.deepEqual(W.nativeHz({refreshRate:'auto',resolution:'1280x720'}),{hz:'120',override:true});
 assert.deepEqual(W.nativeHz({refreshRate:'144',resolution:'1280x720'}),{hz:'120',override:true});}
console.log('PASS native Hz fits the full-screen size');
// 360 at most (owner): FPS list ends at 360, the written cap is 361 at most
assert.equal(H.fpsOpts().at(-1)[0],'360');assert.ok(!src.includes("Math.min(251,"));assert.ok(src.includes("Math.min(361,Number(fps)+1)"));
console.log('PASS native FPS up to 360');
