import re
from continuation_lift import transform_function

def continuation_fingerprint(body,address):
    instruction=re.search(r'/\* '+f'{address:08x}'+r'  .*',body)
    if not instruction:raise ValueError('Missing original instruction at '+hex(address))
    position=instruction.start();seen=set();parts=[]
    while position not in seen:
        seen.add(position);fragment=body[position:]
        boundary=re.search(r'\nL_[0-9a-f]+:',fragment)
        if boundary:fragment=fragment[:boundary.start()]
        end_return=re.search(r'POP32\(c->eip\);(?: c->esp \+= [^;]+;)? return;',fragment)
        if end_return:
            parts.append(fragment[:end_return.end()].strip());break
        jump=re.search(r'goto L_([0-9a-f]+);\s*$',fragment)
        if not jump:
            parts.append(fragment.strip());break
        # Follow only an unconditional final transfer; conditional branches
        # remain in the fingerprint and must still match exactly.
        parts.append(fragment[:jump.start()].strip())
        label=re.search(r'^L_'+jump[1]+r':; /\* --- block --- \*/\n',body,re.M)
        if not label:raise ValueError('Missing shared block '+jump[1])
        position=label.end()
    return '\n'.join(line.strip() for x in parts for line in x.splitlines() if line.strip())

def prepare_continuations(sources,out):
    selected={'constructor-probe','core-extra','reader','names','paths'}
    result=[];routes={};fingerprints={};declarations=set();converted=0
    for source in sources:
        if source.parent.name not in selected:result.append(source);continue
        text=source.read_text();matches=list(re.finditer(r'^void sub_([0-9a-f]{8})\(CPU \*restrict c\) \{',text,re.M))
        assert matches,source
        prefix=text[:matches[0].start()]
        prefix=prefix.replace('#define DISPATCH_TAIL(c,t) {dispatch_indirect(c,t);return;}','#define DISPATCH_TAIL(c,t) {(c)->eip=(t);return;}')
        prefix+='\nvoid run_continuation(CPU*,uint32_t);\n'
        bodies=[]
        for i,m in enumerate(matches):
            body=text[m.start():matches[i+1].start() if i+1<len(matches) else len(text)]
            code,addresses=transform_function(body);entry=int(m[1],16);name=f'step_{entry:08x}'
            for address in addresses:
                if not re.search(r'/\* [0-9a-f]{8}  ',body):
                    assert addresses==[entry], 'Empty function has continuations'
                    fingerprint='EMPTY:'+hex(entry)
                    code=f'void {name}(CPU *restrict c){{__builtin_trap();}}'
                else:fingerprint=continuation_fingerprint(body,address)
                if address in routes and routes[address]!=name:
                    if fingerprints[address]!=fingerprint:raise ValueError('Nonidentical shared continuation '+hex(address))
                else:
                    routes[address]=name;fingerprints[address]=fingerprint
            declarations.add(name);converted+=1
            bodies.append(code+f'\nvoid sub_{entry:08x}(CPU *restrict c){{run_continuation(c,0x{entry:x}u);}}\n')
        target=source.with_name(source.stem+'-continuations.c');content=prefix+'\n'.join(bodies)
        if not target.exists() or target.read_text()!=content:target.write_text(content)
        result.append(target)
    content='\n'.join(f'void {name}(CPU*);' for name in sorted(declarations))
    content+='\nstatic GuestFunction lookup_continuation(uint32_t target){switch(target){\n'
    content+='\n'.join(f'case 0x{a:x}u:return {name};' for a,name in sorted(routes.items()))+'\ndefault:return 0;}}\n'
    target=out/'continuation-lookup.inc'
    if not target.exists() or target.read_text()!=content:target.write_text(content)
    return result,{'functions':converted,'routes':len(routes)}
