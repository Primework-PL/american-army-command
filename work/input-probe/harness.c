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
/* Keep dispatch groups separate: a single growing switch triggered a native
 * V8 optimizing-compiler abort. No target or fallback behavior is changed. */
static __attribute__((noinline)) int dispatch_core(CPU*c,uint32_t target){switch(target){
#include "core-extra/dispatch.inc"
#include "reader/dispatch.inc"
#include "names/dispatch.inc"
#include "paths/dispatch.inc"
#include "../constructor-probe/dispatch.inc"
default:return 0;}}
static __attribute__((noinline)) int dispatch_engine(CPU*c,uint32_t target){switch(target){
#include "dispatch.inc"
#include "engine-extra/dispatch.inc"
default:return 0;}}
static __attribute__((noinline)) int dispatch_platform(CPU*c,uint32_t target){switch(target){
#include "launch/dispatch.inc"
#include "window/dispatch.inc"
#include "windrv/dispatch.inc"
#include "d3d9drv/dispatch.inc"
#include "game-modules-dispatch.inc"
default:return 0;}}
static __attribute__((noinline)) int dispatch_editor(CPU*c,uint32_t target){switch(target){
#include "editor/dispatch.inc"
default:return 0;}}
static int guest_dispatch(CPU*c,uint32_t target){
 if(target>=0x01000000u && target<0x01400000u)return dispatch_core(c,target);
 if(target>=0x03000000u && target<0x04000000u)return dispatch_engine(c,target);
 if(target>=0x10000000u && target<0x13000000u)return dispatch_platform(c,target);
 if(target>=0x13000000u && target<0x14000000u)return dispatch_editor(c,target);
 return 0;
}
void dispatch_indirect(CPU*c,uint32_t target){if(!guest_dispatch(c,target))host_dispatch(target);}
void dispatch_tail(CPU*c){host_dispatch(c->eip);}
#define EX(n) __attribute__((export_name(n)))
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

EX("attach_nested") uint32_t attach_nested(uint32_t target,uint32_t base){
 CPU saved=state;CPU*c=&state;uint32_t seh=MR32(c->fs_base);uint32_t sp=c->esp-0x10000;
 if(sp<0x1510000)__builtin_trap();c->esp=sp;
 PUSH32(0);PUSH32(1);PUSH32(base);PUSH32(0xd11a77ac);
 dispatch_indirect(c,target);uint32_t result=c->eax;
 if(c->esp!=sp||c->eip!=0xd11a77ac||c->ebp!=saved.ebp||c->ebx!=saved.ebx||c->esi!=saved.esi||c->edi!=saved.edi||c->top!=saved.top||MR32(c->fs_base)!=seh)__builtin_trap();
 state=saved;return result;
}

EX("cpu_esp") uint32_t cpu_esp(void){return state.esp;}

EX("cpu_edi") uint32_t cpu_edi(void){return state.edi;}

#include "nested-compare.h"
EX("compare_nested") uint32_t compare_callback(uint32_t target,uint32_t left,uint32_t right){return compare_nested(&state,target,left,right);}
