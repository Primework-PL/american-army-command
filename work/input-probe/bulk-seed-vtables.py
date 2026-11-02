"""Seed every untranslated function that a vtable points to, for all units at once (instead of one loop iteration each).
A vtable here is a run of at least 4 consecutive 16-byte-aligned pointers into a module's .text found in .rdata/.data.
Seeds go where each unit's build reads them: engine-extra/exports-seeds.json, paths/exports-seeds.json and
<game module>/seeds.json. Then build: engine-extra/build.py, paths/build.py, build-game-modules.py, build-wasm.py.
With --pushed also every 16-byte-aligned function address pushed as an argument ('push imm32': callbacks, UnrealScript
native registration). Units listed in SKIP (Editor) are left alone.
Run from anywhere with the aa-tools Python (needs pefile): <codex>/work/aa-tools/bin/python bulk-seed-vtables.py [--pushed]"""
import glob,json,os,struct,sys
PUSHED='--pushed' in sys.argv;SKIP={'editor'}
import pefile
ROOT='/Users/pracaai/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2/work/input-probe/'
done=set()
for m in glob.glob(ROOT+'*/metadata.json'):
    try:done|=set(int(x,16) for x in json.load(open(m))['functions'])
    except (ValueError,KeyError,json.JSONDecodeError):pass
targets=[('engine-extra',ROOT+'engine-extra/core-relocated.dll',0x3000000,ROOT+'engine-extra/exports-seeds.json'),
         ('paths',ROOT+'paths/core-relocated.dll',0x1000000,ROOT+'paths/exports-seeds.json')]
for m in json.load(open(ROOT+'game-modules.json')):
    u=m['name'].lower();d=ROOT+u
    if os.path.exists(d+'/relocated.dll'):targets.append((u,d+'/relocated.dll',json.load(open(d+'/metadata.json'))['base'],d+'/seeds.json'))
total=0
for unit,dll,base,seedfile in targets:
    if unit in SKIP:continue
    p=pefile.PE(dll,fast_load=True);data=p.get_memory_mapped_image()
    text=[s for s in p.sections if s.Name.startswith(b'.text')]
    if not text:continue
    t0=base+text[0].VirtualAddress;t1=t0+text[0].Misc_VirtualSize;found=set()
    for sec in p.sections:
        if not sec.Name.startswith((b'.rdata',b'.data')):continue
        run=[];o=sec.VirtualAddress;end=o+sec.Misc_VirtualSize
        while o+4<=end:
            v=struct.unpack_from('<I',data,o)[0]
            # any code pointer continues a vtable run (MSVC mixes small unaligned thunks in); seeds are entries that
            # start a function: 16-byte aligned, or right after padding / ret
            if t0<=v<t1:run.append(v)
            else:
                if len(run)>=4:found|={x for x in run if x%16==0 or data[x-base-1] in (0xcc,0x90,0xc3) or data[x-base-3]==0xc2}
                run=[]
            o+=4
    if PUSHED:
        o=text[0].VirtualAddress;end=o+text[0].Misc_VirtualSize;i=data.find(b'\x68',o)
        while 0<=i<end-5:
            v=struct.unpack_from('<I',data,i+1)[0]
            # a pushed constant is only taken as a function when the bytes before it end one (padding or ret)
            if t0<=v<t1 and v%16==0 and (data[v-base-1] in (0xcc,0x90,0xc3) or data[v-base-3]==0xc2):found.add(v)
            i=data.find(b'\x68',i+1)
    new=sorted(found-done)
    if not new:continue
    seeds=json.load(open(seedfile)) if os.path.exists(seedfile) else []
    add=[a for a in new if a not in seeds]
    if add:json.dump(seeds+add,open(seedfile,'w'));total+=len(add);print(unit,'added',len(add))
print('total added',total)
