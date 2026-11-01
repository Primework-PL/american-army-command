"""Browser counterpart of advance.py for paths Node cannot reach (login/auth after the splash)."""
import subprocess,re,json,sys,time,os
from pathlib import Path
codex=Path('/Users/pracaai/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2');root=codex/'work/input-probe'
SP=Path(sys.argv[1]) if len(sys.argv)>1 else codex/'outputs';iters=int(sys.argv[2]) if len(sys.argv)>2 else 8
# Whole vtables around a boundary are seeded at once (indirect calls are invisible to static discovery), as advance.py
# does; game modules keep their original image in <unit>/image.bin. A failed build falls back to the boundary alone.
sys.path.insert(0,str(root));from importlib import import_module;_vt=import_module('vtable-siblings')
def siblings(unit,addr):
 if unit not in _vt.IMAGES:_vt.IMAGES[unit]='image.bin'
 try:return _vt.siblings(unit,addr,limit=64)[:64]
 except Exception as error:print('siblings failed',unit,hex(addr),error,flush=True);return []
units={m['name'].lower():json.loads((root/m['name'].lower()/'metadata.json').read_text()) for m in json.loads((root/'game-modules.json').read_text())}
for i in range(iters):
 t=time.time();r=subprocess.run(['node',os.environ.get('BROWSER_RUNNER',str(root/'browser-run.mjs')),str(SP)],capture_output=True,text=True)
 line=(r.stdout.strip().splitlines() or ['{}'])[-1]
 try:res=json.loads(line)
 except Exception:print('runner output',r.stdout[-800:],r.stderr[-800:],flush=True);break
 print(f'[{i}] {time.time()-t:.0f}s',res['status'][:300],flush=True)
 m=re.search(r'UNTRANSLATED_GUEST_FUNCTION at (0x[0-9a-f]+)',res['status'])
 if not m:print('no untranslated boundary; last logs:',json.dumps(res['logs'][-15:]),flush=True);break
 addr=int(m[1],16)
 # MSVC function entries are 16-byte aligned; anything else is a mid-function target (switch case, continuation)
 # and must not be seeded as a function: stop for investigation instead.
 if addr%16:print('mid-function boundary, not seeding',hex(addr),flush=True);break
 unit=next((k for k,u in units.items() if u['base']<=addr<u['base']+u['size']),None)
 fixed=[('paths',0x1001000,0x1075000),('d3d9drv',0x10001000,0x100bb000),('launch',0x10901000,0x10920000),('agp_gameplay',0x11200000,0x11206000),('agp',0x10700000,0x107d0000),('engine-extra',0x3001000,0x3370000),('window',0x11001000,0x1102d000),('windrv',0x11101000,0x11126000)]
 if not unit:unit=next((n for n,a,b in fixed if a<=addr<b),None)
 if not unit:print('address outside known units',hex(addr),flush=True);break
 if unit in ('paths','engine-extra'):
  p=root/unit/'build.py';text=p.read_text()
  if hex(addr)+',' in text:print('already seeded',hex(addr),unit,flush=True);break
  extra=[a for a in siblings(unit,addr) if hex(a)+',' not in text]
  p.write_text(text.replace('pending=[','pending=['+','.join(hex(a) for a in [addr]+extra)+',',1));print('seed',unit,hex(addr),'vtable siblings',len(extra),flush=True)
  try:subprocess.run([str(codex/'work/aa-tools/bin/python'),str(p)],cwd=codex,check=True,capture_output=True);builder=None
  except subprocess.CalledProcessError:
   if not extra:raise
   print('sibling seeding failed; retrying with the boundary address only',flush=True)
   p.write_text(text.replace('pending=[','pending=['+hex(addr)+',',1));builder=p
 else:
  p=root/unit/'seeds.json';seeds=json.loads(p.read_text()) if p.exists() else []
  if addr in seeds:print('already seeded',hex(addr),unit,flush=True);break
  previous=p.read_text() if p.exists() else None;extra=[a for a in siblings(unit,addr) if a not in seeds]
  seeds.extend([addr]+extra);p.write_text(json.dumps(seeds));builder=root/('build-game-modules.py' if unit in units else 'build-renderer.py' if unit=='d3d9drv' else 'build-platform.py')  # the D3D9 renderer has its own builder
  print('seed',unit,hex(addr),'vtable siblings',len(extra),flush=True)
  try:subprocess.run([str(codex/'work/aa-tools/bin/python'),str(builder)],cwd=codex,check=True,capture_output=True);builder=None
  except subprocess.CalledProcessError:
   if not extra:raise
   print('sibling seeding failed; retrying with the boundary address only',flush=True)
   p.write_text(previous if previous is not None else '[]');seeds=json.loads(p.read_text());seeds.append(addr);p.write_text(json.dumps(seeds))
 if builder is not None:
  print('seed',unit,hex(addr),flush=True)
  subprocess.run([str(codex/'work/aa-tools/bin/python'),str(builder)],cwd=codex,check=True,capture_output=True)
 subprocess.run(['python3',str(root/'build-wasm.py')],cwd=codex,check=True,capture_output=True)
 print(f'    rebuilt in {time.time()-t:.0f}s total',flush=True)
