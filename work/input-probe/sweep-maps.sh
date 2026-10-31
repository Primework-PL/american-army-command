#!/bin/zsh
# Load every original map through the full startup path (Entry, then the map) and record the outcome per map.
# Usage: ./sweep-maps.sh [ticks]   (run from the experiment root; results in outputs/map-sweep.json)
cd "$(dirname "$0")/../.." || exit 1
ticks=${1:-3}; out=outputs/map-sweep.json; [ -f $out ] || echo '{}' > $out
for f in /Users/pracaai/Desktop/AA285/AA285_non_installer/Maps/*.aao; do
  map=$(basename "$f" .aao)
  if python3 -c "import json,sys;sys.exit(0 if '$map' in json.load(open('$out')) else 1)"; then continue; fi
  start=$(date +%s)
  AA_MAP=$map AA_TICKS=$ticks node work/input-probe/test.mjs > work/input-probe/sweep-$map.out 2> work/input-probe/sweep-$map.err; code=$?
  python3 - "$map" "$code" "$start" <<'PY'
import json,sys,re,time
map_name,code,start=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
err=open(f'work/input-probe/sweep-{map_name}.err',errors='replace').read()
entry={'exit':code,'seconds':int(time.time())-start}
m=re.search(r'MAINLOOP (\{)',err)
if m:
    s=m.start(1);depth=0
    for i in range(s,len(err)):
        if err[i]=='{':depth+=1
        elif err[i]=='}':
            depth-=1
            if depth==0:
                r=json.loads(err[s:i+1]);entry['ticks']=r['mainLoop']['ticksCompleted'];entry['tickCpuMs']=r['mainLoop'].get('tickCpuMs');entry['draws']=r['deviceSummary'].get('geometryDraws');entry['presents']=r['deviceSummary']['byMethod'].get('Present');break
b=re.search(r'Error: ([^\n]{0,220})',err)
if b:entry['boundary']=b.group(1)
try:
    logs=json.load(open('work/input-probe/latest-engine-logs.json'));entry['lastLogs']=logs['engineLogs']['tail'][-4:]
except Exception:pass
d=json.load(open('outputs/map-sweep.json'));d[map_name]=entry;json.dump(d,open('outputs/map-sweep.json','w'),indent=1,ensure_ascii=False)
print(map_name,json.dumps(entry,ensure_ascii=False)[:300],flush=True)
PY
done
