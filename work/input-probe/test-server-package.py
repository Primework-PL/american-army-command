"""Server package: the builder follows the imports of aa-server.mjs, the manifest keeps only what a server reads (no
logs, build files or .txt), symlinks reach only manifest files, a second run changes nothing, a changed module makes
a new zip; get-game-files.py downloads from a manifest over HTTP (resume, checksum), --check finds a damaged file,
--from copies; self-service server keys: create (max 3), list, revoke, revoked keys do not authorize."""
import os as _os,tempfile as _tf,sys as _sys
# Windows without the symlink right (developer mode / admin): the symlink farm cannot be built here; the VDS (Linux) runs it
_d=_tf.mkdtemp()
try:_os.symlink(_os.path.join(_d,'a'),_os.path.join(_d,'b'))
except OSError:print('SKIP server package: no symlink rights on this Windows (runs on Linux)');_sys.exit(0)
import http.server,json,os,shutil,subprocess,sys,tempfile,threading,time,zipfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import server_package as SP
from server_classes import ServerClasses

d=tempfile.mkdtemp();repo=os.path.join(d,'repo');os.makedirs(repo);game=os.path.join(d,'game');dl=os.path.join(d,'dl')
# a tiny fake repo: entry + two modules (one imported through the other) + an unrelated module + package files
open(os.path.join(repo,'aa-server.mjs'),'w').write("import {a} from './mod-a.mjs';\nimport x from './d3d-fixture.mjs';\n")
open(os.path.join(repo,'mod-a.mjs'),'w').write("import {b} from './mod-b.mjs';export const a=1;\n")
open(os.path.join(repo,'mod-b.mjs'),'w').write("export const b=2;\n")
open(os.path.join(repo,'d3d-fixture.mjs'),'w').write("export default 1;\n")
open(os.path.join(repo,'unrelated.mjs'),'w').write("export const z=1;\n")
os.makedirs(os.path.join(repo,'server-package'));open(os.path.join(repo,'server-package','README.md'),'w').write('# readme\n');open(os.path.join(repo,'server-package','start.sh'),'w').write('#!/bin/sh\n')
assert sorted(p.name for p in SP.code_files(repo))==['aa-server.mjs','d3d-fixture.mjs','mod-a.mjs','mod-b.mjs']
# a tiny fake game root with junk around the real files
def put(rel,data=b'x'):
    p=os.path.join(game,*rel.split('/'));os.makedirs(os.path.dirname(p),exist_ok=True);open(p,'wb').write(data if isinstance(data,bytes) else data.encode())
put('startup.wasm',b'\0asm'*100);put('engine-exports.json','{}');put('Default.ini','[x]');put('game-modules.json',json.dumps([{'name':'AGP'},{'name':'IpDrv'}]))
put('latest-engine-logs-tick.json','{}');put('startup.wasm.prev',b'old');put('last-build.json','{}');put('some-error.txt','junk');put('build.py','print()');put('pre-chunks.wasm',b'x')
put('agp/metadata.json','{}');put('agp/image.bin',b'\1'*50);put('agp/compile-01.c','int x;');put('ipdrv/exports.json','{}');put('engine-extra/metadata.json','{}');put('engine-extra/build.py','x')
put('raw-files/System/Engine.u',b'u'*30);put('raw-files/Maps/Bridge.aao',b'map'*40);put('raw-files/.DS_Store',b'x');put('notes.log','log')
files=SP.game_files(game)
assert set(files)=={'Default.ini','engine-exports.json','game-modules.json','startup.wasm','agp/image.bin','agp/metadata.json','engine-extra/metadata.json','ipdrv/exports.json','raw-files/Maps/Bridge.aao','raw-files/System/Engine.u'},files
acts=SP.build(dl,game,repo,base_url='http://127.0.0.1:0/server',log=lambda m:None);assert len(acts)==3
S=os.path.join(dl,'server');info=json.load(open(os.path.join(S,'server.json')));man=json.load(open(os.path.join(S,'game-manifest.json')))
assert info['modules']==['aa-server.mjs','d3d-fixture.mjs','mod-a.mjs','mod-b.mjs'] and man['count']==10 and man['bytes']==sum(f['size'] for f in man['files'])
z=zipfile.ZipFile(os.path.join(S,info['zipName']));names=z.namelist()
assert 'aao285-server/engine/mod-b.mjs' in names and 'aao285-server/README.md' in names and 'aao285-server/VERSION' in names and 'aao285-server/engine/unrelated.mjs' not in names
assert os.path.islink(os.path.join(S,'game','raw-files','Maps','Bridge.aao')) and not os.path.lexists(os.path.join(S,'game','some-error.txt'))
assert SP.build(dl,game,repo,base_url='http://127.0.0.1:0/server',log=lambda m:None)==[],'second run: nothing'
# a changed module -> a new zip, the old one removed; a new game file -> a new manifest
time.sleep(1.1);open(os.path.join(repo,'mod-b.mjs'),'w').write("export const b=3;\n");put('raw-files/Maps/Pipeline.aao',b'p'*20)
acts=SP.build(dl,game,repo,base_url='http://127.0.0.1:0/server',log=lambda m:None,now=time.time()+86400);info2=json.load(open(os.path.join(S,'server.json')))
assert info2['zipName']!=info['zipName'] and not os.path.exists(os.path.join(S,info['zipName'])) and json.load(open(os.path.join(S,'game-manifest.json')))['count']==11
# ---- the installer over HTTP ----
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def translate_path(self,path):
        import urllib.parse;p=urllib.parse.unquote(path.split('?')[0]);return os.path.join(dl,*[x for x in p.split('/') if x and x!='..'])
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet);port=srv.server_address[1];threading.Thread(target=srv.serve_forever,daemon=True).start()
man=json.load(open(os.path.join(S,'game-manifest.json')));man['base']=f'http://127.0.0.1:{port}/server/game/';mp=os.path.join(d,'manifest.json');json.dump(man,open(mp,'w'))
inst=os.path.join(os.path.dirname(os.path.abspath(__file__)),'server-package','get-game-files.py');dest=os.path.join(d,'installed')
r=subprocess.run([sys.executable,inst,'--manifest',mp,'--dir',dest,'--jobs','3'],capture_output=True,text=True);assert r.returncode==0,r.stdout+r.stderr
assert open(os.path.join(dest,'raw-files','Maps','Bridge.aao'),'rb').read()==b'map'*40 and os.path.exists(os.path.join(dest,'agp','image.bin'))
r=subprocess.run([sys.executable,inst,'--manifest',mp,'--dir',dest,'--check'],capture_output=True,text=True);assert r.returncode==0 and 'checked: 11 ok' in r.stdout,r.stdout
open(os.path.join(dest,'agp','image.bin'),'wb').write(b'\2'*50)   # same size, wrong content
r=subprocess.run([sys.executable,inst,'--manifest',mp,'--dir',dest,'--check'],capture_output=True,text=True);assert r.returncode==1 and 'wrong checksum: agp/image.bin' in r.stdout
os.remove(os.path.join(dest,'agp','image.bin'));open(os.path.join(dest,'raw-files','Maps','Pipeline.aao.part'),'wb').write(b'p'*5)  # a half file resumes
os.remove(os.path.join(dest,'raw-files','Maps','Pipeline.aao'))
r=subprocess.run([sys.executable,inst,'--manifest',mp,'--dir',dest],capture_output=True,text=True);assert r.returncode==0 and '2 files to get' in r.stdout,r.stdout
assert open(os.path.join(dest,'raw-files','Maps','Pipeline.aao'),'rb').read()==b'p'*20
dest2=os.path.join(d,'copied');r=subprocess.run([sys.executable,inst,'--manifest',mp,'--dir',dest2,'--from',game],capture_output=True,text=True);assert r.returncode==0,r.stdout+r.stderr
assert os.path.exists(os.path.join(dest2,'startup.wasm'))
srv.shutdown()
# ---- self-service keys ----
C=ServerClasses('official',os.path.join(d,'reg.json'))
k1,e1=C.create('acc1','Sarge','[TAG] Clan #1');assert k1.startswith('aao285-') and e1['name']=='[TAG] Clan #1' and not e1['revoked']
assert C.operator_of(k1)['account']=='acc1' and C.classify({},k1)['class']=='authorized'
try:C.create('acc1','Sarge','ab');raise SystemExit('short name')
except ValueError:pass
C.create('acc1','Sarge','Second');C.create('acc1','Sarge','Third')
try:C.create('acc1','Sarge','Fourth');raise SystemExit('4th key')
except ValueError as e:assert 'At most' in str(e)
assert len(C.mine('acc1'))==3 and C.mine('acc2')==[]
try:C.revoke('acc2',e1['id']);raise SystemExit('revoked someone else\'s key')
except ValueError:pass
assert C.revoke('acc1',e1['id']) and next(k for k in C.mine('acc1') if k['id']==e1['id'])['revoked'] and C.operator_of(k1) is None and C.classify({},k1)['class']=='unauthorized'
k4,_=C.create('acc1','Sarge','Fourth after revoke');assert C.operator_of(k4)
shutil.rmtree(d,ignore_errors=True)
print('PASS server package: imports followed, manifest rules, symlink farm, idempotent, new zip on change; installer download/resume/check/--from; self-service keys create/list/revoke')
