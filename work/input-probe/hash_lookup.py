"""Data-driven guest address lookup tables.

A switch with tens of thousands of cases compiles to one WebAssembly br_table whose merge node has as many phi inputs;
Chrome's V8 aborts on that ("V8 process OOM (Too many phi inputs)") while Node happens to survive. An open-addressing
hash table keeps the lookup O(1) without any giant control-flow merge.
"""
def emit_hash_lookup(name,entries,function_type='GuestFunction'):
    entries=dict(entries)
    size=1
    while size<2*max(1,len(entries)):size*=2
    shift=32-size.bit_length()+1
    keys=[0]*size;values=[None]*size
    for address,function in sorted(entries.items()):
        i=((address*2654435761)&0xffffffff)>>shift
        while values[i] is not None:i=(i+1)&(size-1)
        keys[i]=address;values[i]=function
    lines=[f'static const uint32_t {name}_keys[{size}]={{'+','.join(f'0x{k:x}u' for k in keys)+'};',
           f'static {function_type} const {name}_values[{size}]={{'+','.join(v or '0' for v in values)+'};',
           f'static __attribute__((noinline)) {function_type} {name}(uint32_t target){{',
           f' uint32_t i=(target*2654435761u)>>{shift};',
           f' for(;;){{ {function_type} f={name}_values[i]; if(!f)return 0; if({name}_keys[i]==target)return f; i=(i+1u)&{size-1}u; }}',
           '}']
    return '\n'.join(lines)+'\n'
