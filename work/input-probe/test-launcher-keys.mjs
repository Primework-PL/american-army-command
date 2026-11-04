// The game screen's key handlers really send key down / up to the game (4 Nov: a "// comment" placed before the send on
// the same line made every key press disappear in the browser for an hour; mouse kept working).
import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('./launcher/launcher.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function bindScreen(c){'),src.indexOf('bindScreen(screen);'));
assert.ok(body.length>100,'bindScreen found');
const code=body.split(/\r?\n/).map(l=>{let out='',q=null;for(let i=0;i<l.length;i++){const ch=l[i];if(q){out+=ch;if(ch==='\\'){out+=l[++i]||'';}else if(ch===q)q=null;continue;}
 if(ch==="'"||ch==='"'||ch==='`'){q=ch;out+=ch;continue;}if(ch==='/'&&l[i+1]==='/')break;out+=ch;}return out;}).join('\n');
assert.match(code,/addEventListener\('keydown'[\s\S]*?send\(\{kind:'key',code:ev\.code,down:true/,'keydown sends key down (not inside a comment)');
assert.match(code,/addEventListener\('keyup'[\s\S]*?send\(\{kind:'key',code:ev\.code,down:false/,'keyup sends key up (not inside a comment)');
console.log('PASS launcher keys: key down and key up reach the game');
