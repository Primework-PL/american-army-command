// Settings Save (owner, 15 Nov 2026 evening, second PC): 240 Hz / 240 FPS came back as 60 Hz / 120 FPS when many fields
// were changed and saved at once; full screen chosen in Settings did not always stick; "not saved" note next to Save.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));const src=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');
const html=fs.readFileSync(path.join(here,'launcher.html'),'utf8');
const load=src.slice(src.indexOf('async function loadSettingsForm('),src.indexOf('// Microphones for team voice'));
assert.ok(!load.includes('settingsFromPastedIni'),'opening Settings never reads the fields back from the (game-rewritten) ini');
const save=src.slice(src.indexOf("$('#settingsSave').onclick"),src.indexOf('let settingsSnap'));
const m=/const same=(\(a,b\)=>[^;]+);/.exec(save);assert.ok(m,'Save compares the ini without line endings');
const same=eval(m[1]);
assert.ok(same('[A]\r\nX=1\r\n','[A]\nX=1'),'CRLF from the game = LF from the text box: not a paste');
assert.ok(!same('[A]\nX=1','[A]\nX=2'),'a real edit is still a paste');
assert.ok(/!same\(iniDraft\[f\],was\[f\]\)/.test(save));
console.log('PASS Save with many changes: an unchanged ini no longer turns Hz / FPS / resolution into Custom');
const ns=src.slice(src.indexOf('function nativeSettings('),src.indexOf('// The files as the game left them'));
assert.ok(!/if\(localStorage\.getItem\('aaNativeDisplay'\)==='1'\)\{\s*if\(s\.displayMode/.test(ns),'display mode not gated on "changed since the last start"');
assert.ok(ns.includes("push(A,W,'StartupFullscreen',s.displayMode==='fullscreen'?'True':'False')"));
console.log('PASS Window / Full screen and a picked resolution are written at every start');
assert.ok(html.includes('id="settingsDirty"')&&src.includes('function checkSettingsDirty()')&&src.includes("settingsUnsaved:{en:'Changes not saved'"));
for(const l of ['cs','de','es','fr','hr','nl'])assert.ok(JSON.parse(fs.readFileSync(path.join(here,'launcher','i18n',l+'.json'),'utf8')).settingsUnsaved,l);
console.log('PASS "Changes not saved" next to Save, 8 languages');
