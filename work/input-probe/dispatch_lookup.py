from pathlib import Path
import re

def build_lookup(root):
    groups={
        'core':['core-extra','reader','names','paths','../constructor-probe'],
        'engine':['.','engine-extra'],
        'platform':['launch','window','windrv','d3d9drv'],
        'editor':['editor'],
    }
    def read_cases(path):
        result=[]
        for line in path.read_text().splitlines():
            if not line.strip():continue
            include=re.fullmatch(r'#include "([^"]+)"',line)
            if include:result.extend(read_cases(path.parent/include[1]));continue
            m=re.fullmatch(r'case (0x[0-9a-f]+)u:(sub_[0-9a-f]+)\(c\);return 1;',line)
            if not m:raise ValueError('Unexpected dispatch entry: '+line)
            result.append((int(m[1],16),m[2]))
        return result
    output=['typedef void (*GuestFunction)(CPU*);']
    counts={}
    for name,units in groups.items():
        cases=[c for unit in units for c in read_cases(root/unit/'dispatch.inc')]
        if name=='platform':cases+=read_cases(root/'game-modules-dispatch.inc')
        assert len({a for a,_ in cases})==len(cases),name
        counts[name]=len(cases)
        output.append(f'static __attribute__((noinline)) GuestFunction lookup_{name}(uint32_t target){{switch(target){{')
        output.extend(f'case 0x{a:x}u:return {f};' for a,f in cases)
        output.append('default:return 0;}}')
    path=root/'dispatch-lookup.inc';content='\n'.join(output)+'\n'
    if not path.exists() or path.read_text()!=content:path.write_text(content)
    return counts
