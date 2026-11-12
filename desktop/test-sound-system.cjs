// Sound system switch (desktop/src/sound-system.js): the chosen library becomes System/DefOpenAL32.dll, the file
// check and PAC accept exactly the two server copies, anything else is still "modified".
const assert=require('assert');const fs=require('fs');const os=require('os');const path=require('path');const crypto=require('crypto');
const sound=require('./src/sound-system');const {Pac}=require('./src/pac');const {GameFiles}=require('./src/game-files');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aao285-sound-'));const put=(rel,data)=>{const f=path.join(dir,...rel.split('/'));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
const get=rel=>fs.readFileSync(path.join(dir,...rel.split('/')));const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const CLASSIC=Buffer.from('classic wrapper'),NEW=Buffer.from('openal soft, a longer file');
(async()=>{
 // old game files: only the original library, no copies -> classic only, nothing touched
 put(sound.ACTIVE,CLASSIC);
 assert.deepStrictEqual(sound.modes(dir),['classic']);
 let r=sound.apply(dir,'new','headphones');assert.strictEqual(r.mode,'classic');assert.strictEqual(r.changed,false);assert.deepStrictEqual(r.env,{});assert.ok(get(sound.ACTIVE).equals(CLASSIC));
 // game files with both copies
 put(sound.LIBS.classic,CLASSIC);put(sound.LIBS.new,NEW);
 assert.deepStrictEqual(sound.modes(dir),['classic','new']);
 r=sound.apply(dir,'new','headphones');assert.strictEqual(r.mode,'new');assert.strictEqual(r.changed,true);assert.ok(get(sound.ACTIVE).equals(NEW));
 assert.ok(/stereo-encoding = hrtf/.test(get(sound.CONF).toString())&&/\[eax\]\r\nenable = true/.test(get(sound.CONF).toString()));
 assert.strictEqual(r.env.ALSOFT_CONF,path.join(dir,'System','alsoft.ini'));
 r=sound.apply(dir,'new','speakers');assert.strictEqual(r.changed,false);assert.ok(/stereo-mode = speakers/.test(get(sound.CONF).toString())&&/stereo-encoding = basic/.test(get(sound.CONF).toString()));
 // file check: the swapped file still counts as installed, a file of any other size does not
 const sizes={[sound.ACTIVE]:CLASSIC.length,[sound.LIBS.classic]:CLASSIC.length,[sound.LIBS.new]:NEW.length};
 const gf=new GameFiles({dir,origin:'https://example.invalid/',fetch:async()=>{throw Error('no network in this test');},preloadDir:dir});
 gf.sizes=sizes;gf.index.files[sound.ACTIVE]={size:CLASSIC.length,etag:'',at:1};
 assert.ok(gf.lookup(sound.ACTIVE,{unchecked:true}),'new library in place = installed');
 // PAC: either server copy passes, a foreign file is "modified"
 const manifest={files:Object.fromEntries(Object.keys(sizes).map(rel=>[rel,{sha256:sha(rel===sound.LIBS.new?NEW:CLASSIC)}]))};
 const pac=new Pac({gameDir:()=>dir,fetchJson:async()=>manifest});
 assert.deepStrictEqual((await pac.scanFiles()).filter(f=>f.kind==='modified'),[]);
 put(sound.ACTIVE,Buffer.from('some other dll'));
 assert.strictEqual(gf.lookup(sound.ACTIVE,{unchecked:true}),null,'a foreign file is not installed');
 assert.deepStrictEqual((await pac.scanFiles()).filter(f=>f.kind==='modified').map(f=>f.path),[sound.ACTIVE]);
 // back to classic: the original returns (also over a foreign file), alsoft.ini goes away
 r=sound.apply(dir,'classic');assert.strictEqual(r.mode,'classic');assert.ok(get(sound.ACTIVE).equals(CLASSIC));assert.ok(!fs.existsSync(path.join(dir,'System','alsoft.ini')));
 assert.deepStrictEqual((await pac.scanFiles()).filter(f=>f.kind==='modified'),[]);
 // an unknown mode is classic
 assert.strictEqual(sound.apply(dir,'whatever').mode,'classic');
 fs.rmSync(dir,{recursive:true,force:true});console.log('test-sound-system: PASS');
})().catch(e=>{console.error(e);process.exit(1);});
