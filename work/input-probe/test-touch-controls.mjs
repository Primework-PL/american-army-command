// Touch controls (launcher/touch-controls.mjs): every button presses a key the browser input layer knows and that
// 2.8.5's default User.ini binds to the action it is drawn for; presets stay on screen; saved layouts are cleaned;
// every text exists in every UI language.
import fs from 'fs';import assert from 'assert';import path from 'path';import {fileURLToPath} from 'url';
import {KEYS} from './live-input.mjs';
import {CONTROLS,GRENADES,RADIO,PRESETS,TOUCH_TEXT_KEYS,normalizeLayout,ICONS} from './launcher/touch-controls.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
// 2.8.5 System/User.ini [Engine.Input] (default bindings) for the keys the controls press.
const USER_INI={KeyW:'MoveForward',KeyS:'MoveBackward',KeyA:'StrafeLeft',KeyD:'StrafeRight',AltLeft:'Sprint',Space:'Jump',KeyC:'Crouching',KeyX:'Crawling',
 KeyQ:'LeanLeft',KeyE:'LeanRight',KeyR:'Reload',KeyF:'Action',Digit1:'SwapHands',Digit8:'Pistol',Digit2:'GrenadeFrag',Digit3:'GrenadeSmoke',Digit4:'GrenadeFlash',
 Backslash:'AltFire',F1:'ScoreToggle',F3:'SelectTeam',F4:'ToggleSAISize',Escape:'ShowMenu',KeyH:'Hooah',KeyZ:'EnemySpotted',KeyU:'ReportIn',KeyM:'CallMedic'};
const WANT={fire:'m0',fireL:'m0',ads:'m2',crouch:'Crouching',prone:'Crawling',jump:'Jump',reload:'Reload',use:'Action',weapon:'SwapHands',pistol:'Pistol',
 leanL:'LeanLeft',leanR:'LeanRight',firemode:'AltFire',score:'ScoreToggle',map:'ToggleSAISize',team:'SelectTeam',menu:'ShowMenu'};
for(const c of CONTROLS){if(c.kind)continue;const a=c.act;
 if('mouse' in a){assert.equal('m'+a.mouse,WANT[c.id],c.id);continue;}// browser buttons: 0 left = Fire, 2 right = Zoom (1 would be middle = AltFire)
 assert(KEYS[a.key],c.id+': '+a.key+' unknown to live-input');assert.equal(USER_INI[a.key],WANT[c.id],c.id);assert(ICONS[c.icon],c.id+' icon');}
assert.deepEqual(GRENADES.map(g=>USER_INI[g[1]]),['GrenadeFrag','GrenadeFlash','GrenadeSmoke']);
for(const [,a] of RADIO)assert(a.exec?/^p:CommoSendMessage \d+$/.test(a.exec):KEYS[a.key]&&USER_INI[a.key],JSON.stringify(a));
assert(KEYS.AltLeft&&['KeyW','KeyS','KeyA','KeyD'].every(k=>KEYS[k]));
// Presets: every control placed inside the HUD box; a saved layout is cleaned (bad values back to the preset).
for(const [name,p] of Object.entries(PRESETS))for(const c of CONTROLS){const v=p[c.id];assert(v&&v.x>0&&v.x<1&&v.y>0&&v.y<1,name+' '+c.id);}
const n=normalizeLayout({preset:'claw',c:{fire:{x:2,y:.5,s:9,o:.5,h:'no'},junk:{x:.1}},opts:{look:99,gyro:'on',haptics:false}});
assert.equal(n.preset,'claw');assert.equal(n.c.fire.x,1);assert.equal(n.c.fire.s,1.8);assert.equal(n.c.fire.h,false);assert(!n.c.junk);
assert.equal(n.opts.look,3);assert.equal(n.opts.gyro,'off');assert.equal(n.opts.haptics,false);
assert.equal(normalizeLayout(null).preset,'three');assert.equal(normalizeLayout(null).c.fireL.h,false);assert.equal(normalizeLayout({preset:'two'}).c.fireL.h,true);
// Texts: EN/PL in launcher.js EXTRA or strings.json, the rest in launcher/i18n/<code>.json.
const js=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');const a=js.indexOf('const EXTRA={')+12,b=js.indexOf('\nlet lang=',a);
const EXTRA=Function('return '+js.slice(a,b).trim().replace(/;$/,''))();const S=JSON.parse(fs.readFileSync(path.join(here,'launcher','strings.json'),'utf8'));
const extraKeys=['tcSaved','tcTouchH','tcEditLayout','tcTouchRowHint','tcEditBtn','tcGraphicsH','tcPreset','tcPresetHint','tcBattery','tcBalanced','tcQuality','tcRenderScale','tcRenderScaleHint','tcLanguageH','tcLanguage','tcLanguageHint','tcLookHint','tcAimHint','tcGyroHint','tcGyroSensHint'];
for(const k of [...TOUCH_TEXT_KEYS,...extraKeys]){const v=EXTRA[k]||S[k];assert(v&&v.en&&v.pl,'EN/PL text '+k);
 for(const l of ['de','nl','cs','hr','es','fr']){const pack=JSON.parse(fs.readFileSync(path.join(here,'launcher','i18n',l+'.json'),'utf8'));assert(pack[k],l+' '+k);if(v.en.includes('Hooah'))assert(pack[k].includes('Hooah'),l+' Hooah '+k);}}
console.log('PASS touch controls: '+CONTROLS.length+' controls on 2.8.5 default bindings, grenades 2/4/3, '+RADIO.length+' radio calls, 3 presets on screen, layout cleaning, texts in 8 languages');
