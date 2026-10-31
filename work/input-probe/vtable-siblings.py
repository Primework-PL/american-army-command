# Given a translation unit and a code address, find every virtual-function table in the original image
# that contains the address and print the untranslated sibling entries as a JSON list.
# Indirect calls through vtables are invisible to static call discovery, so seeding whole tables
# lets one build cover a class instead of one method per run.
import sys,json,struct
from pathlib import Path
root=Path('work/input-probe')
IMAGES={'engine-extra':'core.bin','paths':'core.bin','window':'image.bin','windrv':'image.bin','d3d9drv':'image.bin'}
def siblings(unit,addr,limit=256):
 meta=json.loads((root/unit/'metadata.json').read_text());base=meta['base'];data=(root/unit/IMAGES[unit]).read_bytes()
 # Minimal PE section walk (no pefile dependency): executable sections are the only valid pointer targets.
 e_lfanew=struct.unpack_from('<I',data,0x3c)[0];assert data[e_lfanew:e_lfanew+4]==b'PE\0\0'
 count,optional_size=struct.unpack_from('<H',data,e_lfanew+6)[0],struct.unpack_from('<H',data,e_lfanew+20)[0];table=e_lfanew+24+optional_size;text=[]
 for i in range(count):
  virtual_size,virtual_address=struct.unpack_from('<II',data,table+40*i+8);characteristics=struct.unpack_from('<I',data,table+40*i+36)[0]
  if characteristics&0x20000000:text.append((base+virtual_address,base+virtual_address+virtual_size))
 in_text=lambda v:any(lo<=v<hi for lo,hi in text)
 done={int(f,16) for f in meta['functions']}
 needle=struct.pack('<I',addr);found=set();pos=data.find(needle)
 while pos!=-1:
  if pos%4==0:
   lo=pos
   while lo-4>=0 and in_text(struct.unpack_from('<I',data,lo-4)[0]):lo-=4
   hi=pos+4
   while hi+4<=len(data) and in_text(struct.unpack_from('<I',data,hi)[0]):hi+=4
   entries=[struct.unpack_from('<I',data,i)[0] for i in range(lo,hi,4)]
   # Switch jump tables are also runs of code pointers, but their targets sit inside one function (a few KB apart);
   # function-pointer tables (vtables, handler arrays) span much more of the image.
   if 2<=len(entries)<=limit and max(entries)-min(entries)>0x2000:found.update(entries)
  pos=data.find(needle,pos+1)
 return sorted(v for v in found if v!=addr and v not in done)
if __name__=='__main__':
 print(json.dumps(siblings(sys.argv[1],int(sys.argv[2],16))))
