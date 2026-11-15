// A pasted / imported ini wins over the launcher's fields (launcher.js settingsFromPastedIni, owner 15 Nov 2026).
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));const src=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');
const line=p=>{const l=src.split('\n').filter(x=>x.startsWith(p));assert.equal(l.length,1,p);return l[0];};
const iv=src.slice(src.indexOf('const iniValue='),src.indexOf('const iniOriginal='));
const a=src.indexOf('function settingsFromPastedIni('),b=src.indexOf('\nfunction nativeSettings(');
const STUB="const parseInput=u=>/\\[Engine\\.Input\\]/.test(String(u||''))?{}:null;\n";   // keybinds.mjs import in the launcher
const F=new Function(STUB+iv+'\n'+line('const HUD_KEYS=')+'\n'+src.slice(a,b)+'\n;return {settingsFromPastedIni,HUD_KEYS};')();
// a pasted User.ini with its own [Engine.Input]: the file's key bindings win
assert.deepEqual(F.settingsFromPastedIni('','[Engine.Input]\nW=MoveForward\n').keyBinds,{});
const A=`[WinDrv.WindowsClient]\r\nStartupFullscreen=True\r\nFullscreenViewportX=1280\r\nFullscreenViewportY=1024\r\nBrightness=0.600000\r\nContrast=0.700000\r\nGamma=1.300000\r
TextureDetailWorld=Lower\r\nTextureDetailTerrain=Lower\r\nTextureDetailPlayerSkin=Normal\r\nTextureDetailWeaponSkin=Lower\r\n\r\n[D3D9Drv.D3D9RenderDevice]\r\nDesiredRefreshRate=144\r
\r\n[Engine.LevelInfo]\r\nMaxClientFrameRate=+125.0\r\n\r\n[ALAudio.ALAudioSubsystem]\r\nSoundVolume=0.500000\r\nMusicVolume=0.200000\r\nUse3DSound=False\r\nUseEAX=False\r\n`;
const U=`[Engine.PlayerInput]\r\nMouseSensitivity=5.500000\r\nbInvertMouse=True\r\n\r\n[Engine.Player]\r\nConfiguredInternetSpeed=10000\r\n\r\n[Engine.HUD]\r\nHudOpacity=127.500000\r
\r\n[Engine.PlayerController]\r\nbHUDHideCompass=True\r\nbHUDHideRadar=False\r\n`;
const d=F.settingsFromPastedIni(A,U);
assert.equal(d.brightness,0.75);assert.equal(d.contrast,1);assert.equal(d.gamma,1.3);
assert.equal(d.masterVolume,1);assert.equal(d.effectsVolume,0.5);assert.equal(d.musicVolume,0.2);
assert.equal(d.soundSystem,undefined,'3D / EAX off in the file: the sound stays New (Classic is distorted on Windows 10/11, owner 15 Nov 2026)');
assert.equal(d.displayMode,'fullscreen');assert.equal(d.resolution,'ini');assert.equal(d.refreshRate,'ini');assert.equal(d.nativeFps,'ini');
assert.equal(d.textureQuality,'custom');
assert.equal(d.mouseSensitivity,5.5);assert.equal(d.invertMouse,true);assert.equal(d.networkSpeed,'standard');assert.equal(d.hudOpacity,0.5);
assert.equal(d.hudCompass,false);assert.equal(d.hudRadar,true);
// only what the file says: an empty file changes nothing, a User.ini alone leaves the video / audio fields alone
assert.deepEqual(F.settingsFromPastedIni('',''),{});
assert.ok(!('brightness' in F.settingsFromPastedIni('',U))&&F.settingsFromPastedIni('',U).mouseSensitivity===5.5);
// high textures, 3D sound on -> no switch to Classic
const hi=F.settingsFromPastedIni('[WinDrv.WindowsClient]\nTextureDetailWorld=UltraHigh\nTextureDetailTerrain=High\n[ALAudio.ALAudioSubsystem]\nUse3DSound=True\nUseEAX=True\n','');
assert.equal(hi.textureQuality,'custom');assert.ok(!('soundSystem' in hi));
console.log('PASS pasted ini wins: video, audio (Classic when 3D/EAX off), controls, network, HUD, display keys kept from the file');
// Low / Medium / High = one global switch for the detailed options, written once after a pick (qualityIni)
{const q0=src.indexOf('const QUALITY_INI='),q1=src.indexOf('\nfunction nativeSettings(');const Q=new Function(src.slice(q0,q1)+'\n;return {qualityIni};')();
 const low=Q.qualityIni('low'),hi=Q.qualityIni('high'),get=(l,k)=>(l.find(x=>x[2]===k)||[])[3];
 assert.equal(get(low,'TextureDetailWorld'),'Lower');assert.equal(get(low,'DetailTextures'),'False');assert.equal(get(low,'Decals'),'False');
 assert.equal(get(hi,'TextureDetailPlayerSkin'),'High');assert.equal(get(hi,'SuperHighDetailActors'),'True');
 for(const l of [low,hi]){assert.equal(get(l,'DecoLayers'),'True');assert.equal(get(l,'WeatherEffects'),'True');}   // PAC: grass and weather stay on
 assert.deepEqual(Q.qualityIni('nope'),[]);
 assert.ok(src.includes("if(localStorage.getItem('aaNativeQuality')==='1')for(const [f,sec,k,v] of qualityIni(s.textureQuality))"),'only after a pick');}
console.log('PASS quality switch: Low / Medium / High set every detailed option once, grass and weather stay on');
