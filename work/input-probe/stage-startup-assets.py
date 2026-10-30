"""Stage local LipSinc controllers and the package manifest and Entry map; never distribute assets."""
import argparse, hashlib, json, shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('game_root', type=Path)
p.add_argument('--runtime', type=Path, default=Path(__file__).resolve().parent)
a=p.parse_args(); source=a.game_root.resolve(); runtime=a.runtime.resolve()
files=sorted((source/'System/LipSincData/Controllers').glob('*.lad'))
if not files: raise SystemExit('No original LipSinc controllers found')
package_manifest=source/'System/Packages.md5'
if not package_manifest.is_file(): raise SystemExit('Original System/Packages.md5 missing')
files.append(package_manifest)
entry_map=source/'Maps/Entry.aao'
if not entry_map.is_file(): raise SystemExit('Original Maps/Entry.aao missing')
files.append(entry_map)
manifest=runtime/'raw-files.json'; names=json.loads(manifest.read_text()); staged=[]
for src in files:
 name=src.relative_to(source).as_posix(); data=src.read_bytes(); digest=hashlib.sha256(data).hexdigest(); dst=runtime/'raw-files'/name
 if dst.exists() and dst.read_bytes()!=data: raise SystemExit('Existing staged file differs: '+name)
 dst.parent.mkdir(parents=True,exist_ok=True); shutil.copyfile(src,dst)
 assert hashlib.sha256(dst.read_bytes()).hexdigest()==digest
 if name not in names: names.append(name)
 staged.append({'path':name,'bytes':len(data),'sha256':digest})
manifest.write_text(json.dumps(names,indent=2)+'\n')
print(json.dumps({'files':staged,'count':len(staged),'bytes':sum(x['bytes'] for x in staged),'scope':'Local staging only; no parser or animation result implied'},indent=2))
