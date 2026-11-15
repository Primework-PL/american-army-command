// A pasted old ArmyOps.ini (owner, 15 Nov 2026): [URL] Name becomes the account's name ("bad username" on the first
// join), and its refresh rate is moved to one the monitor has at the size the game starts in (Full HD vanished).
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));const src=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j);};
const code=[cut('const iniValue=','const iniOriginal='),cut('function hzForSize(','\nfunction nativeHz('),cut('function nativeHz(','\nfunction nativeFps(')].join('\n');
const make=modes=>new Function('DISPLAY_MODES','resolveRes','monitorHz','iniOriginal','GAME_DEFAULTS',code+'\n;return {nativeHz};')(
 {current:'1920x1080@144',modes},v=>v,()=>144,()=>null,{hz:'60',fps:'90'});
const modes=[{w:1920,h:1080,hz:60},{w:1920,h:1080,hz:144},{w:1280,h:1024,hz:60},{w:1280,h:1024,hz:75}];
const {nativeHz}=make(modes);
const old='[WinDrv.WindowsClient]\nFullscreenViewportX=1280\nFullscreenViewportY=1024\n[D3D9Drv.D3D9RenderDevice]\nDesiredRefreshRate=75\n';
// keep my ini at its own size: 75 Hz exists at 1280x1024 -> nothing written
assert.equal(nativeHz({refreshRate:'ini',resolution:'ini',ini:{'ArmyOps.ini':old}}),null);
// keep my ini, Full HD picked in the launcher: no 75 Hz at 1920x1080 -> 60 (the nearest below)
assert.deepEqual(nativeHz({refreshRate:'ini',resolution:'1920x1080',ini:{'ArmyOps.ini':old}}),{hz:'60',override:true});
// 144 at Full HD is there -> kept
assert.equal(nativeHz({refreshRate:'ini',resolution:'1920x1080',ini:{'ArmyOps.ini':old.replace('=75','=144')}}),null);
// no ini rate, or no mode list (browser): nothing
assert.equal(nativeHz({refreshRate:'ini',resolution:'1920x1080',ini:{}}),null);
assert.equal(make([]).nativeHz({refreshRate:'ini',resolution:'1920x1080',ini:{'ArmyOps.ini':old}}),null);
console.log('PASS keep-my-ini refresh rate: kept where the monitor has it, moved down when the start size has no such rate');
// [URL] Name: the account's name, in the base file and as a set row
const ns=cut('function nativeSettings(','\n// ');
assert.ok(/base\[A\]=setSectionKey\(base\[A\],'URL','Name',nick\)/.test(ns)&&/push\(A,'URL','Name',nick\)/.test(ns)&&/return \{base,set,flags\};/.test(ns));
const sk=new Function(cut('function setSectionKey(','\n')+src.slice(src.indexOf('function setSectionKey(')).split('\n').slice(1,3).join('\n')+'\n;return setSectionKey;')();
assert.equal(sk('[URL]\nProtocol=unreal\nName=OldNick\nMap=Entry\n','URL','Name','NewNick'),'[URL]\nProtocol=unreal\nName=NewNick\nMap=Entry\n');
console.log('PASS pasted ArmyOps.ini: [URL] Name follows the account (no "bad username" on the first join)');
// in-game Video tab: Full HD always offered
const H=fs.readFileSync(path.join(here,'game-ui','AAO285UI','Classes','AAOVoiceHud.uc'),'latin1');
assert.ok(H.includes('WideModes(5)="1920x1080"')&&H.includes('if (M != "1920x1080")')&&H.includes('Box.AddItem(M);')&&H.includes(' AddVideoModes();'));
console.log('PASS game Video tab: 1920x1080 always in the list, other wide modes when the card has them');
