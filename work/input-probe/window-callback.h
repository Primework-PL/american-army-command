// Nested x86 stdcall window procedure; shared guest memory, preserved caller CPU.
static uint32_t call_window_proc(CPU*c,uint32_t target,uint32_t hwnd,uint32_t message,uint32_t wparam,uint32_t lparam){
 CPU saved=*c;uint32_t seh=MR32(c->fs_base),sp=c->esp;
 PUSH32(lparam);PUSH32(wparam);PUSH32(message);PUSH32(hwnd);PUSH32(0xeecc0010u);
 dispatch_indirect(c,target);
 if(c->esp!=sp||c->eip!=0xeecc0010u||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 uint32_t result=c->eax;*c=saved;return result;
}
