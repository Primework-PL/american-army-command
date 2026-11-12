// aaolog.mjs + aaolog-node.mjs: the shared log format (docs/LOGGING-PLAN.md): masking cases shared with aaolog.py,
// line format, level filter, bound fields, file sink under a log directory, and that logging never throws.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createLogger,mask,scrub,record,encode,validId,newId,MAX_LINE} from './aaolog.mjs';
import {fileSink,serverLogger} from './aaolog-node.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const vectors=JSON.parse(fs.readFileSync(path.join(here,'aaolog-vectors.json'),'utf8'));
for(const c of vectors.mask)assert.deepEqual(mask(c.in),c.out,JSON.stringify(c.in));

// bounds: long strings, many items, bytes, odd values
let s=mask('x'.repeat(5000));assert.ok(s.length<2100&&s.endsWith('...(+3000)'));
let m=mask(Array.from({length:250},(_,i)=>i));assert.equal(m.length,101);assert.equal(m[100],'...+150');
m=mask(Object.fromEntries(Array.from({length:150},(_,i)=>['k'+i,i])));assert.equal(Object.keys(m).length,101);assert.equal(m['...'],'+50');
assert.equal(mask(new Uint8Array(3)),'<3 bytes>');assert.equal(mask(NaN),'NaN');assert.equal(mask(10n),'10');
assert.deepEqual(mask({a:undefined,f(){},n:null}),{n:null});
assert.deepEqual(mask(new Map([['token','t'],['x',1]])),{token:'***',x:1});
assert.equal(scrub('reset link https://play.aao285.gg/reset?token=abc123&x=1'),'reset link https://play.aao285.gg/reset?token=***&x=1');
assert.equal(scrub('a@b.io then c@d.io'),'a***@b.io then c***@d.io');  // global regexes keep no state between calls
assert.equal(scrub('a@b.io then c@d.io'),'a***@b.io then c***@d.io');

// IDs
assert.ok(validId('k3J9-abc_DEF12'));for(const bad of ['short','bad id with spaces','x'.repeat(65),null,'a\nb12345678'])assert.ok(!validId(bad));
const id=newId();assert.ok(validId(id)&&id.length===22&&id!==newId());

// line format (same field order and timestamp form as aaolog.py)
let r=record('WARN','auth.login_failed','Wrong password for zibi@aao285.gg',{password:'x',ip:'203.0.113.7'},{service:'backend',session_id:'sess-12345678',request_id:'req-12345678',account_id:'zibi',now:1794484800123});
assert.deepEqual(Object.keys(r),['timestamp','level','platform','service','session_id','request_id','account_id','event','message','data']);
assert.equal(r.timestamp,'2026-11-12T12:00:00.123Z');assert.equal(r.platform,'server');
assert.equal(r.message,'Wrong password for z***@aao285.gg');assert.deepEqual(r.data,{password:'***',ip:'203.0.113.7'});
let line=encode(r);assert.ok(line.endsWith('\n')&&!line.slice(0,-1).includes('\n'));assert.deepEqual(JSON.parse(line),r);
r=record('INFO','server.start','up',null,{service:'game-pl1'});assert.ok(!('data' in r)&&!('session_id' in r)&&!('client_version' in r));
assert.equal(record('LOUD','x').level,'INFO');
const big=encode(record('INFO','x','m',{rows:Array.from({length:60},()=>'y'.repeat(1900))}));assert.ok(big.length<MAX_LINE&&JSON.parse(big).data.truncated===true);

// logger: level filter, bound fields, context, child stream, exception
const got=[];const L=createLogger({service:'game-pl1',version:'1.2.3',write:(l,rec,stream)=>got.push([stream,JSON.parse(l)])});
assert.equal(L.debug('quiet','no'),null);assert.equal(got.length,0);
L.bind({session_id:'sess-12345678'}).info('player.join','zibi joined',{name:'zibi'});
L.to('security').warn('admin.command','kick',{admin:'zibi'},{account_id:'zibi'});
L.bind({session_id:null}).exception('server.crash','',new TypeError('bad mail a@b.io'));
assert.deepEqual(got.map(([st,x])=>[st,x.event]),[['app','player.join'],['security','admin.command'],['app','server.crash']]);
assert.equal(got[0][1].session_id,'sess-12345678');assert.equal(got[0][1].client_version,'1.2.3');assert.equal(got[1][1].session_id,'sess-12345678');assert.equal(got[1][1].account_id,'zibi');
assert.ok(!('session_id' in got[2][1]));assert.equal(got[2][1].level,'ERROR');assert.equal(got[2][1].message,'bad mail a***@b.io');
assert.equal(got[2][1].data.error.type,'TypeError');assert.ok(got[2][1].data.error.stack.includes('test-aaolog.mjs'));assert.ok(!JSON.stringify(got[2][1]).includes('a@b.io'));
L.setLevel('DEBUG');assert.ok(L.debug('now','yes'));

// never throws
const quiet=console.error;let complaint='';console.error=x=>{complaint=x;};
try{assert.equal(createLogger({service:'s',write(){throw new Error('disk full');}}).info('x','y'),null);}finally{console.error=quiet;}
assert.ok(complaint.includes('aaolog: INFO x'));

// file sink: <dir>/<service>/<stream>.log, batched; a file moved away by logrotate is simply created again
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aaolog-'));
const sink=fileSink(dir,'game pl1/../x',{interval:5});const F=createLogger({service:'game-pl1',write:sink});
F.info('server.start','up');F.info('map.change','Urban_Assault');F.to('security').warn('admin.command','kick');
const app=path.join(dir,'game_pl1_.._x','app.log');assert.ok(!fs.existsSync(app));  // not written inside the tick
sink.flush();
assert.deepEqual(fs.readFileSync(app,'utf8').trim().split('\n').map(x=>JSON.parse(x).event),['server.start','map.change']);
assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'game_pl1_.._x','security.log'),'utf8')).event,'admin.command');
fs.renameSync(app,app+'.1');F.info('after.rotate','new file');sink.flush();
assert.deepEqual(fs.readFileSync(app,'utf8').trim().split('\n').map(x=>JSON.parse(x).event),['after.rotate']);
const errors=[];const write=process.stderr.write;process.stderr.write=x=>{errors.push(String(x));return true;};
try{F.error('server.crash','boom');}finally{process.stderr.write=write;}
assert.equal(JSON.parse(errors[0]).event,'server.crash');  // errors stay visible in the journal and are flushed at once
assert.ok(fs.readFileSync(app,'utf8').includes('server.crash'));
const S=serverLogger('discord bot',{directory:dir});S.info('bot.start','up');S.flush();
assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'discord_bot','app.log'),'utf8')).service,'discord_bot');
// no log directory: stdout by default; a game server (stdout:false) stays quiet except for a FATAL on stderr
{const out=[],err=[];const w1=process.stdout.write,w2=process.stderr.write;process.stdout.write=x=>{out.push(String(x));return true;};process.stderr.write=x=>{err.push(String(x));return true;};
 try{serverLogger('a',{directory:''}).info('x','y');const q=serverLogger('b',{directory:'',stdout:false});q.info('x','y');q.error('e','y');q.fatal('f','y');}finally{process.stdout.write=w1;process.stderr.write=w2;}
 assert.equal(out.length,1);assert.equal(JSON.parse(out[0]).service,'a');assert.equal(err.length,1);assert.equal(JSON.parse(err[0]).event,'f');}
fs.rmSync(dir,{recursive:true,force:true});
console.log('test-aaolog.mjs: PASS');
