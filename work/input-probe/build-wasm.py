from pathlib import Path
import subprocess,hashlib,json,re,time
root=Path.cwd();out=Path(__file__).parent;clang=root/'work/wasi-sdk-34.0-arm64-macos/bin/clang';obj=out/'objects';obj.mkdir(exist_ok=True)
sources=[root/'work/constructor-probe/functions.c']+[out/x/'functions.c' for x in ['core-extra','reader','names','paths','launch','engine-extra','window','windrv','d3d9drv']+[m['name'].lower() for m in json.loads((out/'game-modules.json').read_text())]]+[out/'functions.c',out/'setjmp3-native.c',out/'harness.c']
setjmp_source=out/'setjmp3-native.c'
setjmp_builder=out/'build-setjmp3.py'
if not setjmp_source.exists() or setjmp_source.stat().st_mtime<setjmp_builder.stat().st_mtime:
 subprocess.run([str(root/'work/aa-tools/bin/python'),str(setjmp_builder)],check=True)
from verify_dispatch import verify_dispatch
from dispatch_lookup import build_lookup
lookup_counts=build_lookup(out)
verify_dispatch(out,sources)
from compile_chunks import write_chunks
engine_source=out/'engine-extra/functions.c'
chunks,addresses=write_chunks(engine_source)
expected={int(x,16) for x in json.loads((out/'engine-extra/metadata.json').read_text())['functions']}
assert addresses==expected, 'Engine compile partition coverage mismatch'
paths_source=out/'paths/functions.c'
paths_chunks,paths_addresses=write_chunks(paths_source)
paths_expected={int(x,16) for x in json.loads((out/'paths/metadata.json').read_text())['functions']}
assert paths_addresses==paths_expected, 'Core paths compile partition coverage mismatch'
partitions={engine_source:chunks,paths_source:paths_chunks}
sources=[part for src in sources for part in partitions.get(src,[src])]
from build_continuations import prepare_continuations
sources,continuation_counts=prepare_continuations(sources,out)
objects=[]
compiled=[]
started=time.monotonic()
jobs=[]
for i,src in enumerate(sources):
 flags=[]
 dest=obj/(hashlib.sha256((str(src)+(repr(flags) if flags else '')).encode()).hexdigest()[:12]+'.o');objects.append(str(dest))
 deps=[src,root/'work/nfsu2-web/runtime/cpu.h']
 if src.name=='harness.c':deps+=list(out.rglob('*.inc'))
 for include in re.findall(r'^#include "([^"]+)"',src.read_text(),re.M):
  header=src.parent/include
  if header.exists():deps.append(header)
 if not dest.exists() or max(p.stat().st_mtime for p in deps)>dest.stat().st_mtime:
  compiled.append(str(src.relative_to(root)))
  print("Compiling",str(src.relative_to(root)),flush=True)
  jobs.append((src,dest,flags))
# Independent translation units compile in parallel; a failed unit still fails the build with its own clang output.
from concurrent.futures import ThreadPoolExecutor
import os
def compile_unit(job):
 src,dest,flags=job;partial=dest.with_suffix('.o.part')
 subprocess.run([str(clang),*flags,'-O2','-fno-delete-null-pointer-checks','-I'+str(root/'work/nfsu2-web/runtime'),'-c',str(src),'-o',str(partial)],check=True)
 os.replace(partial,dest)
with ThreadPoolExecutor(max_workers=max(1,min(8,(os.cpu_count() or 2)-1))) as pool:
 for _ in pool.map(compile_unit,jobs):pass
subprocess.run([str(clang),'-nostartfiles',*objects,'-Wl,--no-entry','-Wl,--export-memory','-Wl,--initial-memory=603979776','-o',str(out/'startup.wasm')],check=True)

(out/'last-build.json').write_text(json.dumps({'compiled':compiled,'engineChunks':len(chunks),'engineFunctions':len(addresses),'pathsChunks':len(paths_chunks),'pathsFunctions':len(paths_addresses),'continuations':continuation_counts,'elapsedSeconds':time.monotonic()-started},indent=2)+'\n')
print('Compiled',len(compiled),'sources; Engine chunks',len(chunks),'functions',len(addresses),flush=True)
