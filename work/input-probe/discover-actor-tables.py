"""Discover Engine pointer-table runs containing the original AActor GetAPawn slot.

Only relocated data words pointing into executable sections are candidates.
This is source-code discovery, not proof that a table/target executes in Bridge.
"""
from pathlib import Path
import json,struct
import pefile
root=Path.cwd();unit=root/'work/input-probe/engine-extra'
pe=pefile.PE(str(unit/'core-relocated.dll'));base=pe.OPTIONAL_HEADER.ImageBase
assert base==0x03000000
image=pe.get_memory_mapped_image();slots={}
anchor=next(e.address+base for e in pe.DIRECTORY_ENTRY_EXPORT.symbols if e.name==b'?GetAPawn@AActor@@UAEPAVAPawn@@XZ')
for block in pe.DIRECTORY_ENTRY_BASERELOC:
    for relocation in block.entries:
        if relocation.type!=3:continue
        source=pe.get_section_by_rva(relocation.rva)
        if not source or source.Characteristics&0x20000000:continue
        target=struct.unpack_from('<I',image,relocation.rva)[0]
        destination=pe.get_section_by_rva(target-base) if target>=base else None
        if destination and destination.Characteristics&0x20000000:slots[relocation.rva]=target
runs=[]
for address in sorted(slots):
    if address-4 in slots:continue
    targets=[];position=address
    while position in slots:targets.append(slots[position]);position+=4
    if len(targets)>=3 and anchor in targets:runs.append({'rva':address,'targets':targets})
seeds=sorted({a for run in runs for a in run['targets']})
assert seeds and anchor in seeds
assert all(0x3001000<=a<0x3370000 for a in seeds)
(unit/'actor-vtable-seeds.json').write_text(json.dumps(seeds,indent=2))
(root/'outputs/aa285-actor-table-discovery.json').write_text(json.dumps({'scope':'Original relocated pointer-table discovery, not runtime verification','anchor':anchor,'base':base,'tableRuns':runs,'uniqueTargets':len(seeds)},indent=2))
print('Actor table discovery:',len(runs),'runs,',len(seeds),'targets')
