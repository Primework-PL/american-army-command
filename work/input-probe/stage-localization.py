"""Stage original .int localization files using the guarded single-file staging tool."""
import argparse,json,subprocess,sys
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('game_root',type=Path)
p.add_argument('--runtime',type=Path,default=Path(__file__).resolve().parent)
a=p.parse_args();root=a.game_root.resolve()
files=sorted((root/'System').glob('*.int'))
if not {'Engine.int','Core.int'} <= {f.name for f in files}:
    raise SystemExit('Original Engine.int and Core.int are required')
records=[]
for file in files:
    result=subprocess.run([sys.executable,str(Path(__file__).with_name('stage-requested-file.py')),str(root),str(file.relative_to(root)),'--runtime',str(a.runtime)],check=True,capture_output=True,text=True)
    records.append(json.loads(result.stdout))
print(json.dumps({'files':records,'totalBytes':sum(x['bytes'] for x in records)},indent=2))
