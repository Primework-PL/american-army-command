from pathlib import Path
import subprocess,hashlib,json
root=Path.cwd();out=Path(__file__).parent;clang=root/'work/wasi-sdk-34.0-arm64-macos/bin/clang';obj=out/'objects';obj.mkdir(exist_ok=True)
sources=[root/'work/constructor-probe/functions.c']+[out/x/'functions.c' for x in ['core-extra','reader','names','paths','launch','engine-extra','window','windrv','d3d9drv']+[m['name'].lower() for m in json.loads((out/'game-modules.json').read_text())]]+[out/'functions.c',out/'harness.c']
from verify_dispatch import verify_dispatch
verify_dispatch(out,sources)
objects=[]
for i,src in enumerate(sources):
 dest=obj/(hashlib.sha256(str(src).encode()).hexdigest()[:12]+'.o');objects.append(str(dest))
 deps=[src]+list(out.rglob('*.inc')) if src.name=='harness.c' else [src]
 if not dest.exists() or max(p.stat().st_mtime for p in deps)>dest.stat().st_mtime:
  subprocess.run([str(clang),'-O2','-fno-delete-null-pointer-checks','-I'+str(root/'work/nfsu2-web/runtime'),'-c',str(src),'-o',str(dest)],check=True)
subprocess.run([str(clang),'-nostartfiles',*objects,'-Wl,--no-entry','-Wl,--export-memory','-Wl,--initial-memory=335544320','-o',str(out/'startup.wasm')],check=True)
