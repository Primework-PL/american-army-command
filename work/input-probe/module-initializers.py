"""Find the C++ static-initializer table (_initterm(__xc_a,__xc_z)) of a DLL: the pair of pushed immediates before a call to msvcr71!_initterm."""
import sys,struct,pefile
def initializer_range(path):
    p=pefile.PE(path);base=p.OPTIONAL_HEADER.ImageBase;data=bytearray(p.get_memory_mapped_image())
    iat=[base+i.address for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.name==b'_initterm']
    assert iat,'no _initterm import'
    text=[(s.VirtualAddress,s.VirtualAddress+s.Misc_VirtualSize) for s in p.sections if s.Characteristics&0x20000000]
    found=[]
    for lo,hi in text:
        for i in range(lo,hi-16):
            if data[i]==0x68 and data[i+5]==0x68 and data[i+10:i+12]==b'\xff\x15' and struct.unpack_from('<I',data,i+12)[0] in iat:
                end,start=struct.unpack_from('<I',data,i+1)[0],struct.unpack_from('<I',data,i+6)[0]
                found.append((start-base,end-base))
    # the C++ table (__xc_a..__xc_z) is the one whose entries are code pointers; the C table (__xi_a..__xi_z) is usually empty
    best=None
    for start,end in found:
        entries=[x for x in struct.unpack_from('<'+'I'*((end-start)//4),data,start) if x]
        if entries and all(any(lo<=x-base<hi for lo,hi in text) for x in entries):best=(start,end,len(entries))
    return found,best
if __name__=='__main__':
    for path in sys.argv[1:]:
        found,best=initializer_range(path);print(path.split('/')[-1],'pairs',[(hex(a),hex(b)) for a,b in found],'cpp table',best and (hex(best[0]),hex(best[1]),best[2]))
