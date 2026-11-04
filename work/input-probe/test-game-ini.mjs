// Tests for game-ini.mjs (node work/input-probe/test-game-ini.mjs); the same cases as settings_policy.compat_files.
import assert from 'node:assert/strict';
import {compatIni,viewportSizes} from './game-ini.mjs';
const ENG='[URL]\r\nMap=Entry.aao\r\n\r\n[Engine.Engine]\r\n;RenderDevice=D3DDrv.D3DRenderDevice\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\nViewportManager=SDLDrv.SDLClient\r\n\r\n[WinDrv.WindowsClient]\r\nFullscreenViewportX=3024\r\nFullscreenViewportY=big\r\nWindowedViewportX=1280.0\r\nStartupFullscreen=True\r\n\r\n[Editor.EditorEngine]\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\n';
const {text,changes}=compatIni(ENG);
assert.deepEqual(changes.map(c=>c.key),['RenderDevice','ViewportManager','FullscreenViewportY']);
assert.ok(text.includes('\r\nRenderDevice=D3D9Drv.D3D9RenderDevice\r\n')&&text.includes(';RenderDevice=D3DDrv.D3DRenderDevice'));// comment kept
assert.ok(text.includes('ViewportManager=WinDrv.WindowsClient')&&text.includes('FullscreenViewportX=3024')&&text.includes('FullscreenViewportY=768')&&text.includes('WindowedViewportX=1280\r'));
assert.ok(text.endsWith('[Editor.EditorEngine]\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\n'));// other sections untouched
assert.deepEqual(compatIni(text),{text,changes:[]});// idempotent
{const r=compatIni('[Engine.Engine]\nLanguage=int\n');assert.equal(r.changes.length,2);assert.equal(r.text,'[Engine.Engine]\nViewportManager=WinDrv.WindowsClient\nRenderDevice=D3D9Drv.D3D9RenderDevice\nLanguage=int\n');}
{const r=compatIni('[URL]\nMap=Entry.aao\n');assert.ok(r.text.endsWith('[Engine.Engine]\nRenderDevice=D3D9Drv.D3D9RenderDevice\nViewportManager=WinDrv.WindowsClient\n'));}
{const ok='[Engine.Engine]\nRenderDevice=D3D9Drv.D3D9RenderDevice\nViewportManager=WinDrv.WindowsClient\n';assert.deepEqual(compatIni(ok),{text:ok,changes:[]});}
{const r=compatIni('[engine.engine]\nRenderDevice = OpenGLDrv.OpenGLRenderDevice \nViewportManager=WinDrv.WindowsClient\n');assert.equal(r.text,'[engine.engine]\nRenderDevice = D3D9Drv.D3D9RenderDevice \nViewportManager=WinDrv.WindowsClient\n');}
assert.deepEqual(compatIni(undefined),{text:undefined,changes:[]});
assert.deepEqual(viewportSizes(text),{fullscreen:[3024,768],windowed:null,startupFullscreen:true});
assert.deepEqual(viewportSizes('[WinDrv.WindowsClient]\nWindowedViewportX=800\nWindowedViewportY=600\nStartupFullscreen=False\n'),{fullscreen:null,windowed:[800,600],startupFullscreen:false});
console.log('game ini: ok');
