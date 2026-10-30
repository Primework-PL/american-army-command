"""Stage one observed missing game file from a separately supplied local installation."""
import argparse,hashlib,json,shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('game_root',type=Path);p.add_argument('relative_path');p.add_argument('--runtime',type=Path,default=Path(__file__).resolve().parent);a=p.parse_args()
root=a.game_root.resolve();rel=Path(a.relative_path)
if rel.is_absolute() or '..' in rel.parts:raise SystemExit('Expected a relative path inside the game installation')
src=(root/rel).resolve()
if not src.is_relative_to(root) or not src.is_file():raise SystemExit('Original file missing or outside game root')
dst=a.runtime/'raw-files'/rel;data=src.read_bytes();digest=hashlib.sha256(data).hexdigest()
if dst.exists() and dst.read_bytes()!=data:raise SystemExit('Existing staged file differs')
dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);assert hashlib.sha256(dst.read_bytes()).hexdigest()==digest
p=a.runtime/'raw-files.json';names=json.loads(p.read_text());name=rel.as_posix()
if name not in names:names.append(name)
p.write_text(json.dumps(names,indent=2)+'\n');print(json.dumps({'file':name,'bytes':len(data),'sha256':digest}))
