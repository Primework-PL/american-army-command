// A qsort comparator is cdecl: two pointers, signed int result, caller cleanup.
static uint32_t compare_nested(CPU*c,uint32_t target,uint32_t left,uint32_t right){
 CPU saved=*c;uint32_t seh=MR32(c->fs_base);
 if(!target||c->esp<0x1520000)__builtin_trap();
 uint32_t sp=c->esp-0x10000;c->esp=sp;
 PUSH32(right);PUSH32(left);PUSH32(0xc0a9a2e0);
 dispatch_indirect(c,target);uint32_t result=c->eax;
 if(c->esp!=sp-8||c->eip!=0xc0a9a2e0||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 *c=saved;return result;
}
