#!/bin/zsh
# For every map whose last sweep result failed, run the translate/rebuild/rerun loop (advance.py) with that map,
# then re-record the result. Sequential: builds share startup.wasm.
# Usage: ./sweep-advance.sh [loops-per-map] [ticks]
cd "$(dirname "$0")/../.." || exit 1
loops=${1:-2}; ticks=${2:-3}; out=outputs/map-sweep.json
for f in /Users/pracaai/Desktop/AA285/AA285_non_installer/Maps/*.aao; do
  map=$(basename "$f" .aao)
  state=$(python3 -c "import json;d=json.load(open('$out'));e=d.get('$map');print('missing' if e is None else ('ok' if e.get('exit')==0 else 'failed'))")
  [ "$state" = "ok" ] && continue
  echo "== $map ($state)"
  for i in $(seq 1 $loops); do
    AA_MAP=$map AA_TICKS=$ticks /usr/bin/python3 work/input-probe/advance.py > work/input-probe/advance-map-$map-$i.log 2>&1
    grep -o 'UNTRANSLATED_GUEST_FUNCTION at 0x[0-9a-f]*\|Node exit code [0-9]*\|^Error: .\{0,140\}' work/input-probe/advance-map-$map-$i.log | tail -1
    if grep -q "Node exit code 0" work/input-probe/advance-map-$map-$i.log; then break; fi
  done
  start=$(date +%s)
  AA_MAP=$map AA_TICKS=$ticks node work/input-probe/test.mjs > work/input-probe/sweep-$map.out 2> work/input-probe/sweep-$map.err; code=$?
  python3 - "$map" "$code" "$start" <<'PY'
import json,sys,re,time
map_name,code,start=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
err=open(f'work/input-probe/sweep-{map_name}.err',errors='replace').read()
entry={'exit':code,'seconds':int(time.time())-start,'advanced':True}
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
d=json.load(open('outputs/map-sweep.json'));d[map_name]=entry;json.dump(d,open('outputs/map-sweep.json','w'),indent=1,ensure_ascii=False)
print(map_name,json.dumps(entry,ensure_ascii=False)[:260],flush=True)
PY
done
