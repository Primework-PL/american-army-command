import subprocess,re,json
from pathlib import Path
ex=json.load(open('work/engine-init-probe/core-exports.json'))
for _ in range(5):
 r=subprocess.run(['node','work/engine-init-probe/test.mjs'],capture_output=True,text=True)
 Path('work/engine-init-probe/latest-error.txt').write_text(r.stderr)
 m=re.search(r'Error: Engine init boundary: UNTRANSLATED_GUEST_FUNCTION at (0x[0-9a-f]+)',r.stderr)
 if not m:print(r.stderr[:700]);break
 addr=int(m[1],16);names=[k for k,v in ex.items() if v==addr and not k.startswith('#')];print(m[1],names,flush=True)
 if not 0x1000000<=addr<0x1075000 or not names:break
 p=Path('work/engine-init-probe/paths/build.py');s=p.read_text();s=s.replace('pending=[','pending=['+hex(addr)+',');p.write_text(s)
 subprocess.run(['work/aa-tools/bin/python',str(p)],check=True)
 subprocess.run(['python3','work/engine-init-probe/build-wasm.py'],check=True)
