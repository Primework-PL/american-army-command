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
FIXED=[('paths',0x1001000,0x1075000),('d3d9drv',0x10001000,0x100bb000),('launch',0x10901000,0x10920000),('agp_gameplay',0x11200000,0x11206000),('agp',0x10700000,0x107d0000),('engine-extra',0x3001000,0x3370000),('window',0x11001000,0x1102d000),('windrv',0x11101000,0x11126000)]
def unit_image(unit):
 """(bytes, base) of the mapped image the lifter reads for a unit, or None."""
 d=root/unit
 for name,base in (('core.bin',{'paths':0x1000000,'engine-extra':0x3000000}.get(unit)),('image.bin',None)):
  f=d/name
  if f.exists():
   if base is None:base=units[unit]['base'] if unit in units else {'d3d9drv':0x10000000}.get(unit)
   if base is not None:return f.read_bytes(),base
 return None
def function_entry(unit,addr):
 """Compactly linked DLLs (D3D9Drv) start functions anywhere: addr counts as an entry when a 4-byte pointer to it
 exists in the image (vtable, callback table) or the bytes right before it end a function (ret, ret n, int3/nop pad)."""
 import struct
 img=unit_image(unit) if unit else None
 if not img:return False
 data,base=img;o=addr-base
 if not 0<o<len(data):return False
 if data.find(struct.pack('<I',addr))!=-1:return True
 return data[o-1] in (0xc3,0xcc,0x90) or (o>=3 and data[o-3]==0xc2)
def jump_table_cases(unit,addr):
 """All entries of the jump table holding addr, if a 'jmp dword [r*4 + table]' in the image uses that table."""
 import struct
 img=unit_image(unit) if unit else None
 if not img:return None
 data,base=img;ok=lambda v:base<=v<base+len(data)
 pos=data.find(struct.pack('<I',addr))
 while pos!=-1:
  if True:
   start=pos
   while start>=4 and ok(struct.unpack_from('<I',data,start-4)[0]) and pos-start<4096:
    start-=4
   # the table starts at the first address some jmp [r*4+disp32] refers to, between start and pos
   for t in range(start,pos+4,4):
    disp=struct.pack('<I',base+t)
    for modrm in (0x85,0x8d,0x95,0x9d,0xad,0xb5,0xbd):
     if data.find(b'\xff\x24'+bytes([modrm])+disp)!=-1:
      entries=[];k=t
      while k+4<=len(data) and ok(struct.unpack_from('<I',data,k)[0]) and len(entries)<1024:entries.append(struct.unpack_from('<I',data,k)[0]);k+=4
      if addr in entries:return sorted(set(entries))
  pos=data.find(struct.pack('<I',addr),pos+1)
 return None
for i in range(iters):
 t=time.time();r=subprocess.run(['node',os.environ.get('BROWSER_RUNNER',str(root/'browser-run.mjs')),str(SP)],capture_output=True,text=True)
 line=(r.stdout.strip().splitlines() or ['{}'])[-1]
 try:res=json.loads(line)
 except Exception:print('runner output',r.stdout[-800:],r.stderr[-800:],flush=True);break
 res.setdefault('status','');res.setdefault('logs',[]);print(f'[{i}] {time.time()-t:.0f}s',res['status'][:300],flush=True)
 m=re.search(r'UNTRANSLATED_GUEST_FUNCTION at (0x[0-9a-f]+)',res['status'])
 if not m:print('no untranslated boundary; last logs:',json.dumps(res['logs'][-15:]),flush=True);break
 addr=int(m[1],16)
 # MSVC function entries are 16-byte aligned; anything else is a mid-function target (switch case, continuation)
 # and must not be seeded as a function: stop for investigation instead.
 # Exception: a case target of a switch jump table ('jmp dword [r*4 + table]') the lifter did not turn into a C switch
 # (e.g. x87 instructions between the bound check and the jump). Seeding every case of that table as an entry keeps the
 # original semantics: the dispatcher reaches each case as its own translated piece.
 cases=None
 if addr%16:
  unit0=next((k for k,u in units.items() if u['base']<=addr<u['base']+u['size']),None)
  cases=jump_table_cases(unit0 or next((n for n,a,b in FIXED if a<=addr<b),None),addr)
  if not cases and function_entry(unit0 or next((n for n,a,b in FIXED if a<=addr<b),None),addr):
   print('unaligned function entry (referenced or after ret/padding)',hex(addr),flush=True);cases=[addr]
  if not cases:print('mid-function boundary, not seeding',hex(addr),flush=True);break
  print('switch case target',hex(addr),'table entries',len(cases),flush=True)
 unit=next((k for k,u in units.items() if u['base']<=addr<u['base']+u['size']),None)

 if not unit:unit=next((n for n,a,b in FIXED if a<=addr<b),None)
 if not unit:print('address outside known units',hex(addr),flush=True);break
 if unit in ('paths','engine-extra'):
  p=root/unit/'build.py';text=p.read_text()
  if hex(addr)+',' in text:print('already seeded',hex(addr),unit,flush=True);break
  extra=[a for a in (cases if cases else siblings(unit,addr)) if a!=addr and hex(a)+',' not in text]
  p.write_text(text.replace('pending=[','pending=['+','.join(hex(a) for a in [addr]+extra)+',',1));print('seed',unit,hex(addr),'vtable siblings',len(extra),flush=True)
  try:subprocess.run([str(codex/'work/aa-tools/bin/python'),str(p)],cwd=codex,check=True,capture_output=True);builder=None
  except subprocess.CalledProcessError:
   if not extra:raise
   print('sibling seeding failed; retrying with the boundary address only',flush=True)
   p.write_text(text.replace('pending=[','pending=['+hex(addr)+',',1));builder=p
 else:
  p=root/unit/'seeds.json';seeds=json.loads(p.read_text()) if p.exists() else []
  if addr in seeds:print('already seeded',hex(addr),unit,flush=True);break
  previous=p.read_text() if p.exists() else None;extra=[a for a in (cases if cases else siblings(unit,addr)) if a!=addr and a not in seeds]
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
