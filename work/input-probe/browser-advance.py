"""Browser counterpart of advance.py for paths Node cannot reach (login/auth after the splash)."""
import subprocess,re,json,sys,time,os
from pathlib import Path
codex=Path('/Users/pracaai/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2');root=codex/'work/input-probe'
SP=Path(sys.argv[1]) if len(sys.argv)>1 else codex/'outputs';iters=int(sys.argv[2]) if len(sys.argv)>2 else 8
units={m['name'].lower():json.loads((root/m['name'].lower()/'metadata.json').read_text()) for m in json.loads((root/'game-modules.json').read_text())}
for i in range(iters):
 t=time.time();r=subprocess.run(['node',os.environ.get('BROWSER_RUNNER',str(root/'browser-run.mjs')),str(SP)],capture_output=True,text=True)
 line=(r.stdout.strip().splitlines() or ['{}'])[-1]
 try:res=json.loads(line)
 except Exception:print('runner output',r.stdout[-800:],r.stderr[-800:],flush=True);break
 print(f'[{i}] {time.time()-t:.0f}s',res['status'][:300],flush=True)
 m=re.search(r'UNTRANSLATED_GUEST_FUNCTION at (0x[0-9a-f]+)',res['status'])
 if not m:print('no untranslated boundary; last logs:',json.dumps(res['logs'][-15:]),flush=True);break
 addr=int(m[1],16);unit=next((k for k,u in units.items() if u['base']<=addr<u['base']+u['size']),None)
 fixed=[('paths',0x1001000,0x1075000),('d3d9drv',0x10001000,0x100bb000),('launch',0x10901000,0x10920000),('agp_gameplay',0x11200000,0x11206000),('agp',0x10700000,0x107d0000),('engine-extra',0x3001000,0x3370000),('window',0x11001000,0x1102d000),('windrv',0x11101000,0x11126000)]
 if not unit:unit=next((n for n,a,b in fixed if a<=addr<b),None)
 if not unit:print('address outside known units',hex(addr),flush=True);break
 if unit in ('paths','engine-extra'):
  p=root/unit/'build.py';text=p.read_text()
  if hex(addr)+',' in text:print('already seeded',hex(addr),unit,flush=True);break
  p.write_text(text.replace('pending=[','pending=['+hex(addr)+',',1));builder=p
 else:
  p=root/unit/'seeds.json';seeds=json.loads(p.read_text()) if p.exists() else []
  if addr in seeds:print('already seeded',hex(addr),unit,flush=True);break
  seeds.append(addr);p.write_text(json.dumps(seeds));builder=root/('build-game-modules.py' if unit in units else 'build-platform.py')
 print('seed',unit,hex(addr),flush=True)
 subprocess.run([str(codex/'work/aa-tools/bin/python'),str(builder)],cwd=codex,check=True,capture_output=True)
 subprocess.run(['python3',str(root/'build-wasm.py')],cwd=codex,check=True,capture_output=True)
 print(f'    rebuilt in {time.time()-t:.0f}s total',flush=True)
