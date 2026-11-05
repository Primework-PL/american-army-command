// aao285-ucc.exe: a minimal UCC for America's Army 2.8.5 (the game ships Editor.dll but no UCC.exe).
// Runs a commandlet of the original engine, e.g. "make" (Editor.MakeCommandlet: compiles the EditPackages that have no
// .u file yet) with the game's own Core.dll / Editor.dll / script compiler.
//
//   aao285-ucc.exe make [-ini=ArmyOps.ini]        (run in the game's System folder)
//   aao285-ucc.exe Editor.MakeCommandlet ...      (any commandlet class)
//
// The host objects appInit needs are made here, with the slot layout of Core.dll's vtables and of ArmyOps.exe's own
// objects (checked from the binaries): FMalloc (7 slots), FOutputDevice (Serialize, Flush), FOutputDeviceError
// (+ HandleError), FFeedbackContext (12 slots: Serialize, Flush, YesNof, BeginSlowTask(2), EndSlowTask, StatusUpdatef,
// SetContext(1), MapCheck_* x5). The config cache (FConfigCacheIni) is the game's own: ArmyOps.exe is mapped as an
// image (not started) and its FConfigCacheIni factory (RVA 0xC280, the address the browser runtime also passes) used.
// Built on the MAC with llvm-mingw (i686) and run under Wine; also runs on Windows.
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <wchar.h>
#include <string.h>

#define TC __attribute__((thiscall))
typedef wchar_t TCHAR_;
static HMODULE core;
static void* sym(const char* n){void* p=(void*)GetProcAddress(core,n);if(!p){fprintf(stderr,"aao285-ucc: Core.dll has no %s\n",n);ExitProcess(9);}return p;}
static int errors=0;

// ---- FMalloc --------------------------------------------------------------------------------------------------------
static void* TC m_malloc(void* s,DWORD n,const TCHAR_* tag){(void)s;(void)tag;void* p=malloc(n?n:1);if(!p){fprintf(stderr,"out of memory (%lu)\n",(unsigned long)n);ExitProcess(8);}return p;}
static void* TC m_realloc(void* s,void* p,DWORD n,const TCHAR_* tag){(void)s;(void)tag;if(!n){free(p);return NULL;}return realloc(p,n);}
static void TC m_free(void* s,void* p){(void)s;free(p);}
static void TC m_void(void* s){(void)s;}
static void* malloc_vt[8]={m_malloc,m_realloc,m_free,m_void,m_void,m_void,m_void,m_void};
static struct{void** vt;}Malloc={malloc_vt};

// ---- output: log, error, console --------------------------------------------------------------------------------------
// EName values used by the engine for log events (UnNames.h): Log=0x2e1? -> printed with the name from FName table is
// overkill; the engine passes the event as an FName index, so only its text is printed.
static FILE* logf_;
static void out(const TCHAR_* v){
 // console as UTF-8 (pipe-friendly under Wine), log file too
 char buf[8192];int n=WideCharToMultiByte(CP_UTF8,0,v,-1,buf,sizeof buf,NULL,NULL);if(n<=0)return;
 fputs(buf,stdout);fputc('\n',stdout);fflush(stdout);if(logf_){fputs(buf,logf_);fputc('\n',logf_);fflush(logf_);}}
static int is_err(const TCHAR_* v){return wcsstr(v,L"Error")||wcsstr(v,L"error,")||wcsstr(v,L": Error");}
static void TC o_serialize(void* s,const TCHAR_* v,int ev){(void)s;(void)ev;out(v);}
static void TC o_flush(void* s){(void)s;fflush(stdout);}
static void* log_vt[2]={o_serialize,o_flush};
static struct{void** vt;int pad[8];}Log={log_vt,{0}};

static void TC e_serialize(void* s,const TCHAR_* v,int ev){(void)s;(void)ev;fputs("Critical: ",stdout);out(v);fflush(stdout);ExitProcess(3);}
static void TC e_handle(void* s){(void)s;}
static void* err_vt[3]={e_serialize,o_flush,e_handle};
static struct{void** vt;int pad[8];}Error={err_vt,{0}};

// FFeedbackContext: the object's fields after the vtable are ErrorCount, WarningCount (+ more, zeroed); the commandlet
// reads them for the "n error(s), n warning(s)" line.
typedef struct{void** vt;int ErrorCount,WarningCount,pad[16];}Feedback;
static void TC w_serialize(Feedback* s,const TCHAR_* v,int ev){(void)ev;if(is_err(v))errors++;out(v);(void)s;}
static int __cdecl w_yesno(void* s,const TCHAR_* fmt,...){(void)s;(void)fmt;return 1;}
static void TC w_begin(void* s,const TCHAR_* t,int a){(void)s;(void)t;(void)a;}
static void TC w_end(void* s){(void)s;}
static int __cdecl w_status(void* s,int a,int b,const TCHAR_* fmt,...){(void)s;(void)a;(void)b;(void)fmt;return 1;}
static void TC w_context(void* s,void* c){(void)s;(void)c;}
static void TC w_mapadd(void* s,int a,void* b,const TCHAR_* c){(void)s;(void)a;(void)b;(void)c;}
static void* warn_vt[12]={w_serialize,o_flush,w_yesno,w_begin,w_end,w_status,w_context,m_void,m_void,m_void,m_void,w_mapadd};
static Feedback Warn={warn_vt,0,0,{0}};

// Wine maps an .exe loaded as a library without binding its imports: bind them here (by name / ordinal).
static int bind_imports(HMODULE m){
 BYTE* b=(BYTE*)m;IMAGE_NT_HEADERS* nt=(IMAGE_NT_HEADERS*)(b+((IMAGE_DOS_HEADER*)b)->e_lfanew);
 IMAGE_DATA_DIRECTORY d=nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT];int n=0,miss=0;
 for(IMAGE_IMPORT_DESCRIPTOR* id=(IMAGE_IMPORT_DESCRIPTOR*)(b+d.VirtualAddress);d.VirtualAddress&&id->Name;id++){
  const char* dll=(const char*)(b+id->Name);HMODULE h=LoadLibraryA(dll);
  IMAGE_THUNK_DATA32* names=(IMAGE_THUNK_DATA32*)(b+(id->OriginalFirstThunk?id->OriginalFirstThunk:id->FirstThunk));
  IMAGE_THUNK_DATA32* iat=(IMAGE_THUNK_DATA32*)(b+id->FirstThunk);
  for(;names->u1.AddressOfData;names++,iat++){
   FARPROC f=NULL;if(h)f=IMAGE_SNAP_BY_ORDINAL32(names->u1.Ordinal)?GetProcAddress(h,(LPCSTR)(UINT_PTR)IMAGE_ORDINAL32(names->u1.Ordinal))
    :GetProcAddress(h,(const char*)((IMAGE_IMPORT_BY_NAME*)(b+names->u1.AddressOfData))->Name);
   DWORD old;VirtualProtect(&iat->u1.Function,4,PAGE_READWRITE,&old);iat->u1.Function=(DWORD)(UINT_PTR)f;VirtualProtect(&iat->u1.Function,4,old,&old);
   if(f)n++;else miss++;}}
 fprintf(stdout,"aao285-ucc: ArmyOps.exe imports bound: %d (%d missing)\n",n,miss);return n;}


// ---- shipped packages have their script text stripped (an empty TextBuffer per class): the compiler would parse them
// again ("Parsing Object ... Missing 'Class' definition"). The EditPackages that already have a .u are loaded first and
// their classes flagged parsed + compiled, so only the new packages (no .u yet) are parsed and compiled.
// Object layout as used by the browser runtime: Name +0x24, Class +0x28; FNameEntry text at +12.
typedef void* (__cdecl *LoadPkg_t)(void* outer,const TCHAR_* file,DWORD flags);
static const wchar_t* oname(void* o){if(!o||IsBadReadPtr(o,0x2c))return L"";int i=*(int*)((char*)o+0x24);
 struct{void** d;int n,m;}*names=sym("?Names@FName@@0V?$TArray@PAUFNameEntry@@@@A");if(i<0||i>=names->n||!names->d[i])return L"";return (const wchar_t*)((char*)names->d[i]+12);}
static void* ocls(void* o){return *(void**)((char*)o+0x28);}
static int preload_and_detach(void){
 FILE* f=_wfopen(L"ArmyOps.ini",L"rb");if(!f)return 0;static char buf[1<<20];size_t n=fread(buf,1,sizeof buf-1,f);fclose(f);buf[n]=0;
 char* sec=strstr(buf,"[Editor.EditorEngine]");if(!sec)return 0;char* end=strstr(sec+1,"\n[");if(end)*end=0;
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");int pk=0;
 for(char* l=strstr(sec,"\nEditPackages=");l;l=strstr(l+1,"\nEditPackages=")){
  char name[128];int k=0;for(char* c=l+14;*c&&*c!='\r'&&*c!='\n'&&k<120;c++)name[k++]=*c;name[k]=0;
  wchar_t w[160];swprintf(w,160,L"%hs.u",name);if(GetFileAttributesW(w)==INVALID_FILE_ATTRIBUTES)continue;// new package: compiled by make
  swprintf(w,160,L"%hs",name);if(load(NULL,w,0))pk++;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");
 void* tb=NULL;for(int i=0;i<objs->n&&!tb;i++){void* o=objs->d[i];if(o&&!wcscmp(oname(o),L"TextBuffer")&&!wcscmp(oname(ocls(o)),L"Class"))tb=o;}
 (void)tb;int marked=0;
 // UClass::ClassFlags at +0x4A8 (Editor.dll's compiler tests 0x10 CLASS_Parsed and 0x02 CLASS_Compiled there): every
 // class already loaded is from a shipped package, so it counts as parsed and compiled.
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o||wcscmp(oname(ocls(o)),L"Class"))continue;*(DWORD*)((char*)o+0x4a8)|=0x12;marked++;}
 wchar_t line[160];swprintf(line,160,L"aao285-ucc: %d packages preloaded, %d shipped classes marked parsed+compiled",pk,marked);out(line);return marked;}

// Editor.dll's parse pass clears CLASS_Parsed of every class it visits in "make all" mode (and dword [esi+0x4a8], ~0x10
// at 0x10287753, image base 0x10200000: RVA 0x87753): kept set for the shipped classes, so they are not parsed from their empty text.
// MakeScripts also marks every class "Uncompiled" whose first dependency's ScriptTextCRC is missing / differs (all the
// stripped shipped classes) and clears its Parsed|Compiled flags (and dword [eax+0x4a8], ~0x12 at 0x10287c7a, RVA
// 0x87C7A). New classes start with no flags, so they are still parsed and compiled.
static int nop7(HMODULE m,DWORD rva,const unsigned char* want){unsigned char* a=(unsigned char*)m+rva;if(memcmp(a,want,7))return 0;
 DWORD old;VirtualProtect(a,7,PAGE_EXECUTE_READWRITE,&old);memset(a,0x90,7);VirtualProtect(a,7,old,&old);return 1;}
static void keep_parsed_flags(void){HMODULE ed=GetModuleHandleW(L"Editor.dll");if(!ed){out(L"aao285-ucc: Editor.dll not loaded");return;}
 static const unsigned char parse[7]={0x83,0xa6,0xa8,0x04,0x00,0x00,0xef},uncompiled[7]={0x83,0xa0,0xa8,0x04,0x00,0x00,0xed};
 int n=nop7(ed,0x87753,parse)+nop7(ed,0x87c7a,uncompiled);
 out(n==2?L"aao285-ucc: Editor.dll keeps the shipped classes parsed + compiled":L"aao285-ucc: Editor.dll build differs, flags NOT patched");}

// ---- dump <Package> [Class]: classes of a loaded package (name, parent) or one class's members, for writing new
// UnrealScript against the shipped (source-stripped) packages. Layout as used by the browser runtime / disassembler:
// UObject Outer +0x1c, Name +0x24, Class +0x28; UField SuperField +0x38, Next +0x3c; UStruct Children +0x4c,
// Script TArray +0x58; UProperty Offset +0x58.
static void* ofield(void* o,int off){return *(void**)((char*)o+off);}
static void* outermost(void* o){for(int k=0;o&&ofield(o,0x1c)&&k<8;k++)o=ofield(o,0x1c);return o;}
static void dump(const wchar_t* pkg,const wchar_t* cls){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");void* P=load(NULL,pkg,0);if(!P){out(L"dump: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");wchar_t line[1024];
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o||wcscmp(oname(ocls(o)),L"Class")||outermost(o)!=P)continue;
  if(!cls){void* sup=ofield(o,0x38);swprintf(line,1024,L"class %ls extends %ls  flags=%08lx",oname(o),sup?oname(sup):L"-",*(DWORD*)((char*)o+0x4a8));out(line);continue;}
  if(_wcsicmp(oname(o),cls))continue;
  for(void* c=o;c;c=ofield(c,0x38)){swprintf(line,1024,L"== %ls",oname(c));out(line);
   int guard=0;for(void* f=ofield(c,0x4c);f&&guard<4000;f=ofield(f,0x3c),guard++){const wchar_t* k=oname(ocls(f));
    if(!wcscmp(k,L"Function")){
     wchar_t ps[700]=L"";int g2=0;for(void* a=ofield(f,0x4c);a&&g2<40;a=ofield(a,0x3c),g2++){wchar_t one[96];swprintf(one,96,L"%ls %ls, ",oname(ocls(a)),oname(a));wcsncat(ps,one,690-wcslen(ps));}
     swprintf(line,1024,L"  function %ls(%ls) script=%d bytes",oname(f),ps,*(int*)((char*)f+0x5c));out(line);}
    else if(wcsstr(k,L"Property")){void* sub=ofield(f,0x6c);(void)sub;
     int off=*(int*)((char*)f+0x58),dim=*(int*)((char*)f+0x44);char* def=(char*)ofield(o,0x4f8);
     swprintf(line,1024,L"  var %ls %ls[%d]  @0x%x",k,oname(f),dim,off);
     // defaults of the dumped class (Defaults data at UClass+0x4F8, as the browser runtime reads them)
     if(def&&!IsBadReadPtr(def+off,4))for(int e=0;e<dim&&e<12;e++){wchar_t v[300]=L"";
      if(!wcscmp(k,L"StrProperty")){wchar_t* w=*(wchar_t**)(def+off+e*12);if(w&&!IsBadReadPtr(w,2))swprintf(v,300,L" \"%.200ls\"",w);}
      else if(!wcscmp(k,L"IntProperty"))swprintf(v,300,L" %d",*(int*)(def+off+e*4));
      else if(!wcscmp(k,L"FloatProperty"))swprintf(v,300,L" %g",(double)*(float*)(def+off+e*4));
      else if(!wcscmp(k,L"ByteProperty"))swprintf(v,300,L" %d",*(unsigned char*)(def+off+e));
      else if(!wcscmp(k,L"ObjectProperty")||!wcscmp(k,L"ClassProperty")){void* r=*(void**)(def+off+e*4);if(r)swprintf(v,300,L" %ls'%ls'",oname(ocls(r)),oname(r));}
      if(*v&&wcslen(line)<900)wcscat(line,v);}
     out(line);}
    else{swprintf(line,1024,L"  %ls %ls",k,oname(f));out(line);}}
   if(c!=o&&!_wcsicmp(oname(c),L"Object"))break;}
  }}

// objs <Package> <ClassName>: objects of that class in a package (e.g. Engine Texture)
static void list_objs(const wchar_t* pkg,const wchar_t* cname){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");void* P=load(NULL,pkg,0);if(!P){out(L"objs: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");wchar_t line[400];
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o||outermost(o)!=P||(cname&&_wcsicmp(oname(ocls(o)),cname)))continue;
  void* g=ofield(o,0x1c);swprintf(line,400,L"%ls %ls.%ls%ls%ls",oname(ocls(o)),pkg,g&&g!=P?oname(g):L"",g&&g!=P?L".":L"",oname(o));out(line);}}

typedef void (__cdecl *appInit_t)(const TCHAR_*,const TCHAR_*,void*,void*,void*,void*,void*,void*(__cdecl*)(void),int);
typedef void* (__cdecl *LoadClass_t)(void* base,void* outer,const TCHAR_* name,const TCHAR_* file,DWORD flags,void* sandbox);
typedef void* (__cdecl *Construct_t)(void* cls,void* outer,int fname,DWORD flags,void* tmpl,void* err,void* root);
typedef void* (__cdecl *Void_t)(void);
typedef int (TC *Main_t)(void* self,const TCHAR_* parms);
typedef void (TC *Ctor_t)(void* self);

int wmain(int argc,wchar_t** argv){
 setvbuf(stdout,NULL,_IONBF,0);
 if(argc<2){fprintf(stderr,"usage: aao285-ucc.exe <commandlet|make> [parameters]   (in the game's System folder)\n");return 2;}
 logf_=_wfopen(L"aao285-ucc.log",L"w");
 core=LoadLibraryW(L"Core.dll");if(!core){fprintf(stderr,"aao285-ucc: Core.dll not found (run in the System folder): %lu\n",GetLastError());return 4;}
 // the game's FConfigCacheIni factory (ArmyOps.exe mapped as an image, its entry point never runs)
 HMODULE exe=LoadLibraryExW(L"ArmyOps.exe",NULL,0);if(!exe){fprintf(stderr,"aao285-ucc: ArmyOps.exe could not be mapped: %lu\n",GetLastError());return 5;}
 bind_imports(exe);
 void*(__cdecl*factory)(void)=(void*(__cdecl*)(void))((char*)exe+0xC280);
 // the factory's first bytes as checked on 5 Nov 2026 (push ...; call operator new): refuse another exe build
 {const unsigned char* f=(const unsigned char*)factory;fprintf(stdout,"aao285-ucc: ArmyOps.exe at %p, factory %p: %02x %02x %02x %02x\n",(void*)exe,(void*)f,f[0],f[1],f[2],f[3]);}

 // the command line the engine sees (appCmdLine): everything after the commandlet name
 wchar_t cmd[4096]=L"";for(int i=2;i<argc;i++){if(i>2)wcscat(cmd,L" ");wcsncat(cmd,argv[i],4000-wcslen(cmd));}
 // appInit drops the first word (the program name) for appCmdLine(), as for "ArmyOps.exe Bridge"
 wchar_t full[4200];swprintf(full,4200,L"aao285-ucc.exe %ls %ls",argv[1],cmd);
 const wchar_t* cls=argv[1];if(!_wcsicmp(cls,L"make"))cls=L"Editor.MakeCommandlet";

 void* fm=calloc(1,4096);((Ctor_t)sym("??0FFileManagerWindows@@QAE@XZ"))(fm);
 *(int*)sym("?GIsStarted@@3HA")=1;
 *(int*)sym("?GIsUCC@@3HA")=1;
 out(L"aao285-ucc: appInit");
 ((appInit_t)sym("?appInit@@YAXPBG0PAVFMalloc@@PAVFOutputDevice@@PAVFOutputDeviceError@@PAVFFeedbackContext@@PAVFFileManager@@P6APAVFConfigCache@@XZH@Z"))
  (L"ArmyOps",full,&Malloc,&Log,&Error,&Warn,fm,factory,1);
 // as UCC for an editor commandlet: no client, no server, the editor and script on, everything loaded at once
 *(int*)sym("?GIsClient@@3HA")=0;*(int*)sym("?GIsServer@@3HA")=0;*(int*)sym("?GIsEditor@@3HA")=1;
 *(int*)sym("?GIsScriptable@@3HA")=1;*(int*)sym("?GLazyLoad@@3HA")=0;
 if(!_wcsicmp(argv[1],L"objs")){list_objs(argc>2?argv[2]:L"Engine",argc>3?argv[3]:NULL);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"dump")){dump(argc>2?argv[2]:L"AGP_Interface",argc>3?argv[3]:NULL);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"make"))preload_and_detach();
 out(L"aao285-ucc: loading the commandlet");
 void* base=((Void_t)sym("?StaticClass@UCommandlet@@SAPAVUClass@@XZ"))();
 void* klass=((LoadClass_t)sym("?StaticLoadClass@UObject@@SAPAVUClass@@PAV2@PAV1@PBG2KPAVUPackageMap@@@Z"))(base,NULL,cls,NULL,0,NULL);
 if(!klass){fwprintf(stderr,L"aao285-ucc: commandlet class %ls not found\n",cls);return 6;}
 if(!_wcsicmp(argv[1],L"make"))keep_parsed_flags();
 void* outer=((Void_t)sym("?GetTransientPackage@UObject@@SAPAVUPackage@@XZ"))();
 void* obj=((Construct_t)sym("?StaticConstructObject@UObject@@SAPAV1@PAVUClass@@PAV1@VFName@@K1PAVFOutputDevice@@1@Z"))(klass,outer,0,0,NULL,&Error,NULL);
 if(!obj){fprintf(stderr,"aao285-ucc: commandlet not constructed\n");return 7;}
 // UCommandlet::Main is vtable slot 30 (Core.dll ??_7UCommandlet: ?Main@UCommandlet@@UAEHPBG@Z at index 30)
 Main_t mainf=(Main_t)((void**)*(void**)obj)[30];
 out(L"aao285-ucc: running");
 int r=mainf(obj,cmd);
 wchar_t line[200];swprintf(line,200,L"aao285-ucc: done, Main=%d, %d error(s), %d warning(s)",r,Warn.ErrorCount,Warn.WarningCount);out(line);
 int code=Warn.ErrorCount||errors?1:0;
 ((Void_t)sym("?appPreExit@@YAXXZ"))();
 fflush(stdout);if(logf_)fclose(logf_);
 ExitProcess(code);
}
