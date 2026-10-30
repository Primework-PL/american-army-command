// Run a guest thread to completion on an isolated stack and TEB. This is a
// serial scheduling policy, not parallel execution or support for blocking waits.
static uint32_t run_guest_thread(CPU*c,uint32_t target,uint32_t parameter,uint32_t stack_top,uint32_t teb){
 if(!target||!stack_top||!teb||(stack_top&15u)||(teb&15u))__builtin_trap();
 CPU saved=*c;
 memset(c,0,sizeof(*c));c->esp=stack_top;c->fs_base=teb;c->fcw=0x37f;
 MR32(teb)=0xffffffffu;
 PUSH32(parameter);PUSH32(0x7aead001u);
 dispatch_indirect(c,target);
 uint32_t result=c->eax;
 if(c->esp!=stack_top||c->eip!=0x7aead001u||MR32(teb)!=0xffffffffu||c->top!=0)__builtin_trap();
 *c=saved;return result;
}
