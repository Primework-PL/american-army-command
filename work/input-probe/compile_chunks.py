"""Partition generated Engine code by stable address range; preserve each body."""
import re
from collections import defaultdict

def partition(source):
    # Lifter banners precede definitions; never attach the next banner to a
    # previous body or the first banner to every chunk's shared prefix.
    source=re.sub(r'^/\* ===== sub_[0-9a-f]{8} .*? ===== \*/\n','',source,flags=re.M)
    starts=list(re.finditer(r'^void sub_([0-9a-f]{8})\(CPU \*restrict c\) \{',source,re.M))
    if not starts:
        raise ValueError('No generated function definitions')
    prefix=re.sub(r'^void sub_[0-9a-f]{8}\(CPU\*\);\n','',source[:starts[0].start()],flags=re.M)
    groups=defaultdict(list)
    seen=set()
    for i,match in enumerate(starts):
        address=int(match[1],16)
        if address in seen:
            raise ValueError('Duplicate generated function')
        seen.add(address)
        end=starts[i+1].start() if i+1<len(starts) else len(source)
        groups[address>>16].append((address,source[match.start():end].rstrip()+'\n'))
    output={}
    for group,bodies in sorted(groups.items()):
        body='\n'.join(text for _,text in sorted(bodies))
        names=sorted(set(re.findall(r'\bsub_[0-9a-f]{8}\b',body)))
        declarations=''.join(f'void {name}(CPU*);\n' for name in names)
        output[group]=prefix+declarations+body
    return output,seen

def write_chunks(path):
    output,addresses=partition(path.read_text())
    paths=[]
    for group,source in output.items():
        target=path.with_name(f'compile-{group:04x}.c')
        if not target.exists() or target.read_text()!=source:
            target.write_text(source)
        paths.append(target)
    return paths,addresses
