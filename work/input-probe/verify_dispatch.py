"""Verify dispatch coverage and non-overlapping address routing before linking."""
import re
from pathlib import Path

def case_targets(path, stack=()):
 path=Path(path).resolve()
 if path in stack:raise ValueError('Recursive dispatch include: '+str(path))
 text=path.read_text();targets=[int(x,16) for x in re.findall(r'case 0x([0-9a-f]+)u:',text)]
 for include in re.findall(r'^\s*#include "([^"]+)"',text,re.M):targets.extend(case_targets(path.parent/include,(*stack,path)))
 return targets

def verify_dispatch(out,sources):
 text=(out/'dispatch-lookup.inc').read_text();harness=(out/'harness.c').read_text();ranges={'core':(0x01000000,0x01400000),'engine':(0x03000000,0x04000000),'platform':(0x10000000,0x13000000),'editor':(0x13000000,0x14000000)};all_targets=[]
 for group,(low,high) in ranges.items():
  # Hash-table layout (hash_lookup.py): parallel key/value arrays; empty slots hold key 0 and value 0.
  keys=re.search(r'static const uint32_t lookup_'+group+r'_keys\[\d+\]=\{([^}]*)\};',text)
  values=re.search(r'static GuestFunction const lookup_'+group+r'_values\[\d+\]=\{([^}]*)\};',text)
  assert keys and values,'Missing dispatch group '+group
  key_list=[int(x.strip().rstrip('u'),16) for x in keys[1].split(',')];value_list=[x.strip() for x in values[1].split(',')]
  assert len(key_list)==len(value_list),'Dispatch table shape: '+group
  pairs=[(f'{k:x}',v[4:]) for k,v in zip(key_list,value_list) if v!='0']
  assert all(v.startswith('sub_') for v in value_list if v!='0'),'Dispatch value naming: '+group
  assert all(int(a,16)==int(b,16) for a,b in pairs),'Wrong dispatch function: '+group
  targets=[int(a,16) for a,b in pairs]
  assert f'target>=0x{low:08x}u && target<0x{high:08x}u)return lookup_{group}(target)' in harness,'Missing address routing: '+group
  assert targets and all(low<=x<high for x in targets),'Wrong address range: '+group
  all_targets.extend(targets)
 assert len(set(all_targets))==len(all_targets),'Duplicate dispatch targets across groups'
 expected=[]
 for src in sources:
  if src.name=='functions.c':expected.extend(case_targets(src.parent/'dispatch.inc'))
 assert set(all_targets)==set(expected),'Dispatch does not cover linked translation units'
 print('Dispatch coverage verified:',len(all_targets),'targets')
