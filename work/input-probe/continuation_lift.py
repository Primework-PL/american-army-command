"""Turn lifted guest calls into explicit continuations; never emulate success."""
import re

def transform_function(code):
    signature=re.search(r'void sub_([0-9a-f]+)\(CPU \*restrict c\) \{',code)
    if not signature:raise ValueError('Unsupported function signature')
    entry=int(signature[1],16);resumes=[]
    def direct(m):
        address=int(m[1],16);resumes.append(address)
        return f'PUSH32(0x{address:x}u); c->eip=0x{m[2]}u; return; RESUME_{address:x}:;'
    code=re.sub(r'PUSH32\(0x([0-9a-f]+)u\); sub_([0-9a-f]+)\(c\);',direct,code)
    def indirect(m):
        address=int(m[1],16);resumes.append(address)
        return f'PUSH32(0x{address:x}u); c->eip=(_ct); return; RESUME_{address:x}:;'
    code=re.sub(r'PUSH32\(0x([0-9a-f]+)u\); DISPATCH_CALL\(c, _ct\);',indirect,code)
    # Tail transfers have no new guest return address.
    code=re.sub(r'sub_([0-9a-f]+)\(c\);\s*return;',r'c->eip=0x\1u; return;',code)
    if re.search(r'\bsub_[0-9a-f]+\(c\)|DISPATCH_CALL\(',code):raise ValueError('Unconverted guest call')
    if len(set(resumes))!=len(resumes):raise ValueError('Duplicate continuation address')
    switch='switch(c->eip){'+f'case 0x{entry:x}u:break;'+''.join(f'case 0x{a:x}u:goto RESUME_{a:x};' for a in resumes)+'default:__builtin_trap();}'
    code=code.replace(signature[0],f'void step_{entry:08x}(CPU *restrict c) {{\n{switch}',1)
    return code,[entry,*resumes]
