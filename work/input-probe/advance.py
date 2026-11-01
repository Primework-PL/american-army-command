import subprocess,re,json
from pathlib import Path
root=Path('work/input-probe')
import sys;sys.path.insert(0,str(root));from importlib import import_module;siblings=import_module('vtable-siblings').siblings
game_units={m['name'].lower():json.loads((root/m['name'].lower()/'metadata.json').read_text()) for m in json.loads((root/'game-modules.json').read_text())}
ex={**json.loads((root/'core-exports.json').read_text()),**json.loads((root/'engine-exports.json').read_text())}
for _ in range(10):
 r=subprocess.run(['node',str(root/'test.mjs')],capture_output=True,text=True)
 (root/'latest-error.txt').write_text(r.stderr)
 missing_file=re.search(r'Error: (?:Engine init|Engine tick|Engine creation|Window bootstrap) boundary: File content not loaded: ([A-Za-z0-9_./ -]+?) (?:baseReturns|selectedClass|ticksCompleted)=',r.stderr)
 if missing_file:
  name=missing_file[1]
  print('Stage original requested asset:',name,flush=True)
  subprocess.run(['python3',str(root/'stage-requested-file.py'),'/Users/pracaai/Desktop/AA285/AA285_non_installer',name],check=True)
  continue
 m=re.search(r'Error: (?:Engine init|Engine tick|Engine creation|Window bootstrap) boundary: .*?UNTRANSLATED_GUEST_FUNCTION at (0x[0-9a-f]+)',r.stderr)
 if not m:
  # A C++ exception whose catch landing is not a translated continuation entry: seed the landing address like a function.
  c=re.search(r'ORIGINAL_CPP_EXCEPTION: \{"exceptionBoundary":\d+,"exceptionPlan":\{[^}]*"catchAddress":(\d+)',r.stderr)
  if c:
   addr=int(c[1]);print('catch landing',hex(addr),flush=True)
   m=type('M',(),{'__getitem__':lambda self,i:hex(addr)})()
 if not m:
  print('Node exit code',r.returncode,flush=True)
  print(r.stderr[-2400:]);break
 addr=int(m[1],16);names=[k for k,v in ex.items() if v==addr and not k.startswith('#')];print(m[1],names,flush=True)
 if any(m['base']<=addr<m['base']+m['size'] for m in game_units.values()):unit=next(k for k,m in game_units.items() if m['base']<=addr<m['base']+m['size'])
 elif 0x1001000<=addr<0x1075000:unit='paths'
 elif 0x10001000<=addr<0x100bb000:unit='d3d9drv'
 elif 0x10901000<=addr<0x10920000:unit='launch'
 elif 0x11200000<=addr<0x11206000:unit='agp_gameplay'
 elif 0x10700000<=addr<0x107d0000:unit='agp'
 elif 0x3001000<=addr<0x3370000:unit='engine-extra'
 elif 0x11001000<=addr<0x1102d000:unit='window'
 elif 0x11101000<=addr<0x11126000:unit='windrv'
 else:break
 # Seed the whole virtual-function table around the boundary: indirect calls are invisible to static discovery.
 extra=siblings(unit,addr) if unit in ['window','windrv','d3d9drv','paths','engine-extra'] else []
 print('vtable siblings',len(extra),flush=True)
 def seed(addresses):
  if unit in ['window','windrv','d3d9drv'] or unit in game_units:
   p=root/unit/'seeds.json';seeds=json.loads(p.read_text()) if p.exists() else [];assert addr not in seeds;seeds.extend(a for a in addresses if a not in seeds);p.write_text(json.dumps(seeds));return p,root/('build-game-modules.py' if unit in game_units else 'build-renderer.py' if unit=='d3d9drv' else 'build-platform.py')
  p=root/unit/'build.py';p.write_text(p.read_text().replace('pending=[','pending=['+','.join(hex(a) for a in addresses)+',',1));return p,p
 seed_target=root/unit/('build.py' if unit in ['paths','engine-extra'] else 'seeds.json');previous=seed_target.read_text() if seed_target.exists() else None
 seed_file,builder=seed([addr]+extra)
 try:subprocess.run(['work/aa-tools/bin/python',str(builder)],check=True)
 except subprocess.CalledProcessError:
  if not extra:raise
  print('sibling seeding failed; retrying with the boundary address only',flush=True)
  if previous is None:seed_file.unlink()
  else:seed_file.write_text(previous)
  seed([addr]);subprocess.run(['work/aa-tools/bin/python',str(builder)],check=True)
 subprocess.run(['python3',str(root/'build-wasm.py')],check=True)
