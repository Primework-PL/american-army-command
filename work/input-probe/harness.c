#include "cpu.h"
static CPU state;
__attribute__((import_module("host"),import_name("dispatch"))) void host_dispatch(uint32_t);
__attribute__((import_module("host"),import_name("entry"))) void host_entry(uint32_t);
void record_entry(uint32_t a){host_entry(a);}
void sub_01073ee4(CPU*);
#include "decls.inc"
#include "core-extra/decls.inc"
#include "reader/decls.inc"
#include "names/decls.inc"
#include "paths/decls.inc"
#include "launch/decls.inc"
#include "engine-extra/decls.inc"
#include "window/decls.inc"
#include "windrv/decls.inc"
#include "d3d9drv/decls.inc"
#include "game-modules-decls.inc"
#include "../constructor-probe/decls.inc"
/* Resolve the original target before calling it, so routing frames do not
 * remain on the host stack throughout recursive guest object traversal. */
#include "dispatch-lookup.inc"
static GuestFunction lookup_guest(uint32_t target){
 if(target>=0x01000000u && target<0x01400000u)return lookup_core(target);
 if(target>=0x03000000u && target<0x04000000u)return lookup_engine(target);
 if(target>=0x10000000u && target<0x13000000u)return lookup_platform(target);
 if(target>=0x13000000u && target<0x14000000u)return lookup_editor(target);
 return 0;
}
static int guest_dispatch(CPU*c,uint32_t target){GuestFunction f=lookup_guest(target);if(!f)return 0;f(c);return 1;}
void dispatch_indirect(CPU*c,uint32_t target){GuestFunction f=lookup_guest(target);if(f)f(c);else host_dispatch(target);}
#include "continuation-lookup.inc"
static uint32_t continuation_entry_sp,continuation_host_boundary;
// Active catch funclets form a stack: a throw from inside a funclet may target an outer frame (abandoning inner catches)
// or a deeper frame reached from the funclet (nested catch); CATCH_RETURN always completes the innermost one.
#define CATCH_DEPTH 16
static uint32_t catch_frames[CATCH_DEPTH],catch_stacks[CATCH_DEPTH],catch_target_states[CATCH_DEPTH];static uint32_t catch_depth;
#define catch_frame (catch_depth?catch_frames[catch_depth-1]:0u)
#define catch_stack (catch_depth?catch_stacks[catch_depth-1]:0u)
#define catch_target_state (catch_depth?catch_target_states[catch_depth-1]:0u)
#define CATCH_RETURN 0xeecc0001u
void run_continuation(CPU*c,uint32_t target){
 uint32_t previous_entry_sp=continuation_entry_sp,previous_boundary=continuation_host_boundary;
 continuation_entry_sp=c->esp;continuation_host_boundary=0;
 uint32_t return_address=MR32(c->esp),entry_sp=c->esp;
 c->eip=target;
 for(;;){
  if(c->eip==CATCH_RETURN){
   if(!catch_frame||c->esp!=catch_stack||c->ebp!=catch_frame+12u||MR32(c->fs_base)!=catch_frame||!lookup_continuation(c->eax))__builtin_trap();
   MR32(catch_frame+8u)=catch_target_state;catch_depth--;c->eip=c->eax;
  }
  GuestFunction step=lookup_continuation(c->eip);
  if(step)step(c);else {GuestFunction f=lookup_guest(c->eip);if(f)f(c);else{continuation_host_boundary=1;host_dispatch(c->eip);continuation_host_boundary=0;}}
  if(c->eip==return_address && c->esp>=entry_sp+4u){continuation_entry_sp=previous_entry_sp;continuation_host_boundary=previous_boundary;return;}
 }
}
void dispatch_tail(CPU*c){host_dispatch(c->eip);}
#include "window-callback.h"
#define EX(n) __attribute__((export_name(n)))
EX("window_proc") uint32_t window_proc(uint32_t target,uint32_t hwnd,uint32_t message,uint32_t wparam,uint32_t lparam){return call_window_proc(&state,target,hwnd,message,wparam,lparam);}
EX("setup") void setup(uint32_t base,uint32_t reason){
 memset(&state,0,sizeof state);state.esp=0x1600000;state.fs_base=0x1500000;state.fcw=0x37f;
 state.ebp=0x11223344;state.ebx=0x55667788;state.esi=0x12345678;state.edi=0x87654321;
 MR32(state.fs_base)=0xffffffff;MR32(state.esp)=0xdeadbeef;MR32(state.esp+4)=base;MR32(state.esp+8)=reason;MR32(state.esp+12)=0;
}
EX("run") uint32_t run(uint32_t address){dispatch_indirect(&state,address);return state.eax;}
EX("arg") uint32_t arg(uint32_t n){return MR32(state.esp+4+n*4);}
EX("ret") void ret(uint32_t value){state.eax=value;state.eip=MR32(state.esp);state.esp+=4;}
EX("balanced") uint32_t balanced(void){return state.esp==0x1600010&&state.eip==0xdeadbeef&&MR32(state.fs_base)==0xffffffff&&state.ebp==0x11223344&&state.ebx==0x55667788&&state.esi==0x12345678&&state.edi==0x87654321;}

EX("invoke") int invoke(uint32_t target){
 CPU*c=&state;uint32_t sp=c->esp,ip=c->eip,bp=c->ebp,bx=c->ebx,si=c->esi,di=c->edi,seh=MR32(c->fs_base);
 PUSH32(0xcafebabe);if(!guest_dispatch(c,target)){c->esp=sp;return 0;}
 if(c->esp!=sp||c->eip!=0xcafebabe||c->ebp!=bp||c->ebx!=bx||c->esi!=si||c->edi!=di||MR32(c->fs_base)!=seh)__builtin_trap();
 c->eip=ip;return 1;
}
EX("ret_std") void ret_std(uint32_t value,uint32_t bytes){ret(value);state.esp+=bytes;}
EX("ci_pow") void ci_pow(void){CPU*c=&state;double value=pow(ST(1),ST(0));FPOP();FPOP();FPUSH(value);POP32(c->eip);}
EX("double_arg") double double_arg(uint32_t offset){return MRF64(state.esp+4+offset);}
/* x87 intrinsic imports (_CI*): operands on the FPU stack, result replaces them in ST(0). */
EX("ci_math") void ci_math(uint32_t op){CPU*c=&state;double a=ST(0),b=ST(1),v;
 switch(op){
  case 0:v=fmod(b,a);FPOP();FPOP();break;case 14:v=atan2(b,a);FPOP();FPOP();break;
  case 1:v=asin(a);FPOP();break;case 2:v=acos(a);FPOP();break;case 3:v=exp(a);FPOP();break;case 4:v=sinh(a);FPOP();break;case 5:v=cosh(a);FPOP();break;case 6:v=tanh(a);FPOP();break;
  case 7:v=sqrt(a);FPOP();break;case 8:v=log(a);FPOP();break;case 9:v=log10(a);FPOP();break;case 10:v=sin(a);FPOP();break;case 11:v=cos(a);FPOP();break;case 12:v=tan(a);FPOP();break;case 13:v=atan(a);FPOP();break;
  default:__builtin_trap();}
 FPUSH(v);POP32(c->eip);}
/* _ftol: truncate ST(0) to a 64-bit integer in EDX:EAX; out-of-range and NaN give the x87 indefinite value. */
EX("ftol") void ftol(void){CPU*c=&state;double v=ST(0);FPOP();long long r=(v>=-9223372036854775808.0&&v<9223372036854775808.0)?(long long)v:(long long)0x8000000000000000ull;c->eax=(uint32_t)r;c->edx=(uint32_t)((unsigned long long)r>>32);POP32(c->eip);}
EX("method") uint32_t method(uint32_t target,uint32_t object,uint32_t count,uint32_t a,uint32_t b,uint32_t d,uint32_t f){
 if(count>4)__builtin_trap();setup(0x1000000,0);CPU*c=&state;uint32_t args[4]={a,b,d,f};
 uint32_t sp=c->esp,bp=c->ebp,bx=c->ebx,si=c->esi,di=c->edi;c->ecx=object;
 for(uint32_t n=count;n;n--)PUSH32(args[n-1]);PUSH32(0xfaceb00c);
 dispatch_indirect(c,target);
 if(c->esp!=sp||c->eip!=0xfaceb00c||c->ebp!=bp||c->ebx!=bx||c->esi!=si||c->edi!=di||MR32(c->fs_base)!=0xffffffff||c->top!=0)__builtin_trap();
 return c->eax;
}
EX("method_args") uint32_t method_args(uint32_t target,uint32_t object,uint32_t count,uint32_t argptr){
 if(count>16)__builtin_trap();setup(0x1000000,0);CPU*c=&state;
 uint32_t sp=c->esp,bp=c->ebp,bx=c->ebx,si=c->esi,di=c->edi;c->ecx=object;
 for(uint32_t n=count;n;n--)PUSH32(MR32(argptr+(n-1)*4));PUSH32(0xfaceb00c);
 dispatch_indirect(c,target);
 if(c->esp!=sp||c->eip!=0xfaceb00c||c->ebp!=bp||c->ebx!=bx||c->esi!=si||c->edi!=di||MR32(c->fs_base)!=0xffffffff||c->top!=0)__builtin_trap();
 return c->eax;
}
EX("cdecl_call") uint32_t cdecl_call(uint32_t target,uint32_t count,uint32_t argptr){
 if(count>16)__builtin_trap();setup(0x1000000,0);CPU*c=&state;uint32_t sp=c->esp,bp=c->ebp,bx=c->ebx,si=c->esi,di=c->edi;
 for(uint32_t n=count;n;n--)PUSH32(MR32(argptr+(n-1)*4));PUSH32(0xfaceb00c);dispatch_indirect(c,target);c->esp+=count*4;
 if(c->esp!=sp||c->eip!=0xfaceb00c||c->ebp!=bp||c->ebx!=bx||c->esi!=si||c->edi!=di||MR32(c->fs_base)!=0xffffffff||c->top!=0)__builtin_trap();return c->eax;
}
__attribute__((import_module("host"),import_name("ticks"))) double host_ticks(void);
uint64_t rdtsc_shim(void){return (uint64_t)host_ticks();}
void cpuid_shim(CPU*c){host_dispatch(0xee000bae);}

EX("cpu_ecx") uint32_t cpu_ecx(void){return state.ecx;}

EX("ret_double") void ret_double(double value){CPU*c=&state;FPUSH(value);ret(0);}

EX("cpu_eax") uint32_t cpu_eax(void){return state.eax;}
EX("cpuid_result") void cpuid_result(uint32_t a,uint32_t b,uint32_t d,uint32_t f){state.eax=a;state.ebx=b;state.ecx=d;state.edx=f;}

EX("ci_sqrt") void ci_sqrt(void){CPU*c=&state;ST(0)=sqrt(ST(0));POP32(c->eip);}

// Nested stdcall from inside a host import: runs below the current guest stack and restores the interrupted CPU state.
// Nested cdecl call from inside a host import (caller pops the arguments). Runs 64 KB below the interrupted guest stack,
// which may be a worker-thread stack, and restores the interrupted CPU state afterwards.
EX("cdecl_nested") uint32_t cdecl_nested(uint32_t target,uint32_t count,uint32_t argptr){
 CPU saved=state;CPU*c=&state;uint32_t seh=MR32(c->fs_base);uint32_t sp=(c->esp-0x10000)&~15u;
 if(count>16||sp<0x10000)__builtin_trap();c->esp=sp;
 for(uint32_t n=count;n;n--)PUSH32(MR32(argptr+(n-1)*4));PUSH32(0x57dca12u);
 dispatch_indirect(c,target);uint32_t result=c->eax;c->esp+=count*4;
 if(c->esp!=sp||c->eip!=0x57dca12u||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 state=saved;return result;
}
EX("stdcall_nested") uint32_t stdcall_nested(uint32_t target,uint32_t count,uint32_t argptr){
 CPU saved=state;CPU*c=&state;uint32_t seh=MR32(c->fs_base);uint32_t sp=c->esp-0x10000;
 if(count>16||sp<0x1510000)__builtin_trap();c->esp=sp;
 for(uint32_t n=count;n;n--)PUSH32(MR32(argptr+(n-1)*4));PUSH32(0x57dca11u);
 dispatch_indirect(c,target);uint32_t result=c->eax;
 if(c->esp!=sp||c->eip!=0x57dca11u||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 state=saved;return result;
}
EX("attach_nested") uint32_t attach_nested(uint32_t target,uint32_t base){
 CPU saved=state;CPU*c=&state;uint32_t seh=MR32(c->fs_base);uint32_t sp=c->esp-0x10000;
 if(sp<0x1510000)__builtin_trap();c->esp=sp;
 PUSH32(0);PUSH32(1);PUSH32(base);PUSH32(0xd11a77ac);
 dispatch_indirect(c,target);uint32_t result=c->eax;
 if(c->esp!=sp||c->eip!=0xd11a77ac||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 state=saved;return result;
}

EX("cpu_esp") uint32_t cpu_esp(void){return state.esp;}
EX("cpu_fs_base") uint32_t cpu_fs_base(void){return state.fs_base;}
EX("cpu_seh") uint32_t cpu_seh(void){return MR32(state.fs_base);}
EX("exception_boundary") uint32_t exception_boundary(void){return continuation_host_boundary?continuation_entry_sp:0;}
EX("begin_pointer_catch") uint32_t begin_pointer_catch(uint32_t frame,uint32_t target,int32_t offset,uint32_t value,uint32_t active_state,uint32_t target_state){
 CPU*c=&state;
 // A throw from inside an active catch funclet (e.g. StaticLoadObject rethrowing with LOAD_Throw) abandons that catch and targets an outer frame.
 if(!continuation_host_boundary||catch_depth>=CATCH_DEPTH||MR32(c->fs_base)!=frame||frame<c->esp||frame+16u>continuation_entry_sp||!lookup_continuation(target))return 0;
 uint32_t bp=frame+12u,sp=MR32(frame-4u),slot=bp+offset;
 if(sp<c->esp||sp>=frame||offset>=0||slot<sp||slot+4u>frame||c->top!=0)return 0;
 while(catch_depth&&catch_frames[catch_depth-1]<frame)catch_depth--; /* outer target: inner catches are abandoned */
 catch_frames[catch_depth]=frame;catch_stacks[catch_depth]=sp;catch_target_states[catch_depth]=target_state;catch_depth++;
 MR32(slot)=value;MR32(frame+8u)=active_state;
 c->ebp=bp;c->esp=sp;MR32(c->esp-4u)=CATCH_RETURN;c->esp-=4u;c->eip=target;
 return 1;
}


// Which precondition of begin_pointer_catch would fail for this frame: a bitmask for diagnostics (0 = would transfer).
EX("pointer_catch_diagnose") uint32_t pointer_catch_diagnose(uint32_t frame,uint32_t target,int32_t offset){
 CPU*c=&state;uint32_t bits=0;
 if(!continuation_host_boundary)bits|=1;if(catch_depth>=CATCH_DEPTH)bits|=2;if(MR32(c->fs_base)!=frame)bits|=4;if(frame<c->esp)bits|=8;if(frame+16u>continuation_entry_sp)bits|=16;if(!lookup_continuation(target))bits|=32;
 uint32_t bp=frame+12u,sp=MR32(frame-4u),slot=bp+offset;
 if(sp<c->esp)bits|=64;if(sp>=frame)bits|=128;if(offset>=0)bits|=256;if(slot<sp)bits|=512;if(slot+4u>frame)bits|=1024;if(c->top!=0)bits|=2048;
 return bits;
}
EX("is_continuation") uint32_t is_continuation(uint32_t target){return lookup_continuation(target)!=0;}
EX("continuation_boundary") uint32_t continuation_boundary(void){return continuation_host_boundary;}
EX("cpu_esi") uint32_t cpu_esi(void){return state.esi;}
EX("cpu_ebx") uint32_t cpu_ebx(void){return state.ebx;}
EX("cpu_ebp") uint32_t cpu_ebp(void){return state.ebp;}
EX("cpu_edx") uint32_t cpu_edx(void){return state.edx;}
EX("cpu_eip") uint32_t cpu_eip(void){return state.eip;}
EX("cpu_edi") uint32_t cpu_edi(void){return state.edi;}

#include "nested-compare.h"
EX("compare_nested") uint32_t compare_callback(uint32_t target,uint32_t left,uint32_t right){return compare_nested(&state,target,left,right);}

void sub_7c3435cb(CPU*);
EX("crt_setjmp3") void crt_setjmp3(void){sub_7c3435cb(&state);}

#include "guest-thread.h"
EX("thread_run") uint32_t thread_run(uint32_t target,uint32_t parameter,uint32_t stack_top,uint32_t teb){return run_guest_thread(&state,target,parameter,stack_top,teb);}
