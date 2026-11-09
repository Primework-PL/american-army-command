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
#include <ctype.h>
#include <wctype.h>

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
     if(!wcscmp(k,L"StructProperty")){wchar_t w2[200];swprintf(w2,200,L"   (meta +40=%lx +44=%lx +48=%lx +4c=%lx +50=%lx)",*(DWORD*)((char*)f+0x40),*(DWORD*)((char*)f+0x44),*(DWORD*)((char*)f+0x48),*(DWORD*)((char*)f+0x4c),*(DWORD*)((char*)f+0x50));wcscat(line,w2);}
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

// mips <Package> <Texture>: raw layout of a texture's Mips array (in-game avatars spike, 9 Nov 2026): USize/VSize/Format,
// the TArray at 0xc4 and the first bytes of its elements, to find FMipmap's stride, sizes and the pixel data pointer.
static void mips(const wchar_t* pkg,const wchar_t* tname){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");void* P=load(NULL,pkg,0);if(!P){out(L"mips: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");wchar_t line[600];
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o||outermost(o)!=P||_wcsicmp(oname(o),tname))continue;
  BYTE* b=(BYTE*)o;swprintf(line,600,L"%ls %ls at %p: Format %d USize %d VSize %d UBits %d VBits %d flags98 %08lx",oname(ocls(o)),oname(o),o,
   b[0x54],*(int*)(b+0x5c),*(int*)(b+0x60),b[0x57],b[0x58],(unsigned long)*(DWORD*)(b+0x98));out(line);
  struct{BYTE* d;int n,m;}*M=(void*)(b+0xc4);swprintf(line,600,L"  Mips TArray: data %p num %d max %d",M->d,M->n,M->m);out(line);
  if(!M->d||M->n<=0)continue;
  for(int r=0;r<0x60*(M->n<3?M->n:3);r+=16){wchar_t* p=line;p+=swprintf(p,80,L"  +%03x:",r);for(int k=0;k<16;k+=4)p+=swprintf(p,40,L" %08lx",(unsigned long)*(DWORD*)(M->d+r+k));out(line);}}}

// ---- dis <Package> <Class> <Function> [State]: UnrealScript bytecode of a function, as text (port of the browser
// tool uscript/dis.js). Natives are named from the exec* exports of the loaded game DLLs.
static const char* MODS[]={"Core.dll","Engine.dll","Fire.dll","IpDrv.dll","Editor.dll","AGP.dll","AGP_Gameplay.dll","AGP_Inventory.dll","AGP_Characters.dll","AGP_Interface.dll","AGP_UI.dll","AGP_Effects.dll","AGP_Game.dll","AGP_AI.dll","AGP_Vehicles.dll","AGP_Armory.dll","AGP_Script.dll","AGP_Objects.dll","AGP_Security.dll","AGP_Utils.dll","Gameplay.dll","XInterface.dll","DBAuth.dll","UTelnet.dll","FSTS.dll",0};
static void native_name(DWORD a,char* outp,int n){
 for(int m=0;MODS[m];m++){HMODULE h=GetModuleHandleA(MODS[m]);if(!h)continue;BYTE* b=(BYTE*)h;IMAGE_NT_HEADERS* nt=(IMAGE_NT_HEADERS*)(b+((IMAGE_DOS_HEADER*)b)->e_lfanew);
  IMAGE_DATA_DIRECTORY d=nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_EXPORT];if(!d.VirtualAddress)continue;
  IMAGE_EXPORT_DIRECTORY* ed=(IMAGE_EXPORT_DIRECTORY*)(b+d.VirtualAddress);DWORD* fn=(DWORD*)(b+ed->AddressOfFunctions);DWORD* nm=(DWORD*)(b+ed->AddressOfNames);WORD* ord=(WORD*)(b+ed->AddressOfNameOrdinals);
  for(DWORD i=0;i<ed->NumberOfNames;i++){if((DWORD)(UINT_PTR)(b+fn[ord[i]])!=a)continue;const char* s=(const char*)(b+nm[i]);
   if(!strncmp(s,"?exec",5)){const char* at=strchr(s+5,'@');const char* c2=at?strchr(at+1,'@'):0;if(at&&c2){snprintf(outp,n,"%.*s.%.*s",(int)(c2-at-1),at+1,(int)(at-s-5),s+5);return;}}}}
 snprintf(outp,n,"native_%08lx",(unsigned long)a);}
typedef struct{const BYTE* b;int i,len;}Dis;
static void* findfield(void* cls,const wchar_t* name){for(void* c=cls;c;c=ofield(c,0x38)){int g=0;for(void* f=ofield(c,0x4c);f&&g<5000;f=ofield(f,0x3c),g++)if(!_wcsicmp(oname(f),name))return f;}return NULL;}
static const wchar_t* fnm(int id){struct{void** d;int n,m;}*names=sym("?Names@FName@@0V?$TArray@PAUFNameEntry@@@@A");if(id<0||id>=names->n||!names->d[id])return L"?";return (const wchar_t*)((char*)names->d[id]+12);}
static void ex(Dis* d,wchar_t* o,int n);
static char gmask[100000];static int gmaskOn=0;
static DWORD u32d(Dis* d){if(gmaskOn&&d->i+4<=d->len)memset(gmask+d->i,'?',4);DWORD v=d->b[d->i]|d->b[d->i+1]<<8|d->b[d->i+2]<<16|(DWORD)d->b[d->i+3]<<24;d->i+=4;return v;}
static int u16d(Dis* d){int v=d->b[d->i]|d->b[d->i+1]<<8;d->i+=2;return v;}
static void parms(Dis* d,wchar_t* o,int n){wchar_t t[2000];int g=0;wcscat(o,L"(");while(d->i<d->len&&d->b[d->i]!=0x16&&g++<40){t[0]=0;ex(d,t,2000);if(g>1)wcsncat(o,L", ",n-wcslen(o)-1);wcsncat(o,t,n-wcslen(o)-1);}d->i++;wcsncat(o,L")",n-wcslen(o)-1);}
#define CAT(...) do{wchar_t _t[2400];swprintf(_t,2400,__VA_ARGS__);wcsncat(o,_t,n-wcslen(o)-1);}while(0)
static void sub(Dis* d,wchar_t* o,int n){wchar_t t[2400];t[0]=0;ex(d,t,2400);wcsncat(o,t,n-wcslen(o)-1);}
static void ex(Dis* d,wchar_t* o,int n){
 if(d->i>=d->len){CAT(L"<eof>");return;}int at=d->i;int t=d->b[d->i++];
 struct{void** d;int n,m;}*G0=sym("?GNatives@@3PAP8UObject@@AEXAAUFFrame@@QAX@ZA");(void)G0;
 if(t>=0x60){int num=t>=0x70?t:(((t-0x60)<<8)|d->b[d->i++]);DWORD* gn=(DWORD*)sym("?GNatives@@3PAP8UObject@@AEXAAUFFrame@@QAX@ZA");char nn[200];native_name(gn[num],nn,200);CAT(L"%hs",nn);parms(d,o,n);return;}
 switch(t){
  case 0:case 1:case 2:case 0x2a:CAT(L"%ls%ls",t==2?L"default.":L"",oname((void*)(UINT_PTR)u32d(d)));return;
  case 0x34:sub(d,o,n);return;
  case 4:d->i++;CAT(L"switch(");sub(d,o,n);CAT(L")");return;
  case 5:case 0x11:{sub(d,o,n);u16d(d);d->i++;CAT(L".");sub(d,o,n);return;}
  case 6:CAT(L"goto 0x%x",u16d(d));return;
  case 7:CAT(L"GotoLabel ");sub(d,o,n);return;
  case 8:case 0x45:{int id=u32d(d);CAT(L"%ls%ls",t==0x45?L"global.":L"",fnm(id));parms(d,o,n);return;}
  case 0x39:{void* p=(void*)(UINT_PTR)u32d(d);int id=u32d(d);CAT(L"delegate %ls:%ls",oname(p),fnm(id));parms(d,o,n);return;}
  case 9:CAT(L"%d",(int)u32d(d));return;
  case 0xa:{int off=u16d(d);CAT(L"if !(");sub(d,o,n);CAT(L") goto 0x%x",off);return;}
  case 0xc:{void* f=(void*)(UINT_PTR)u32d(d);CAT(L"%ls",oname(f));parms(d,o,n);return;}
  case 0xd:sub(d,o,n);return;
  case 0xe:case 0x18:case 0x1f:sub(d,o,n);CAT(L" = ");sub(d,o,n);return;
  case 0xf:CAT(L"stop");return;
  case 0x10:CAT(L"new(");sub(d,o,n);CAT(L",");sub(d,o,n);CAT(L",");sub(d,o,n);CAT(L") ");sub(d,o,n);return;
  case 0x12:{void* c=(void*)(UINT_PTR)u32d(d);CAT(L"class<%ls>(",oname(c));sub(d,o,n);CAT(L")");return;}
  case 0x31:{void* c=(void*)(UINT_PTR)u32d(d);CAT(L"%ls(",oname(c));sub(d,o,n);CAT(L")");return;}
  case 0x13:u16d(d);sub(d,o,n);return;
  case 0x2e:CAT(L"IteratorNext");return;case 0x35:CAT(L"IteratorPop");return;
  case 0x14:CAT(L"self");return;case 0x15:CAT(L"return ");sub(d,o,n);return;case 0x16:CAT(L")");return;case 0x1c:return;case 0x22:CAT(L"END");return;
  case 0x19:case 0x21:{wchar_t ix[800];ix[0]=0;ex(d,ix,800);sub(d,o,n);CAT(L"[%ls]",ix);return;}
  case 0x1a:u16d(d);CAT(L"assert(");sub(d,o,n);CAT(L")");return;
  case 0x1b:case 0x33:CAT(L"%d",d->b[d->i++]);return;
  case 0x1d:CAT(L"delegate %ls",fnm(u32d(d)));return;
  case 0x1e:CAT(L"0");return;case 0x27:CAT(L"1");return;case 0x20:CAT(L"false");return;case 0x23:CAT(L"true");return;case 0x29:CAT(L"None");return;
  case 0x25:{float f;memcpy(&f,d->b+d->i,4);d->i+=4;CAT(L"%g",(double)f);return;}
  case 0x26:{int off=u16d(d);if(off==0xffff)CAT(L"default:");else{CAT(L"case ");sub(d,o,n);CAT(L": (next 0x%x)",off);}return;}
  case 0x28:{CAT(L"\"");while(d->b[d->i]&&d->i<d->len){CAT(L"%c",d->b[d->i]);d->i++;}d->i++;CAT(L"\"");return;}
  case 0x36:{CAT(L"\"");while((d->b[d->i]|d->b[d->i+1])&&d->i<d->len){CAT(L"%lc",(wchar_t)(d->b[d->i]|d->b[d->i+1]<<8));d->i+=2;}d->i+=2;CAT(L"\"");return;}
  case 0x2c:d->i+=13;return;
  case 0x2d:case 0x30:u32d(d);sub(d,o,n);CAT(t==0x2d?L" == ":L" != ");sub(d,o,n);return;
  case 0x2f:case 0x43:sub(d,o,n);CAT(t==0x2f?L".Remove(":L".Insert(");sub(d,o,n);CAT(L",");sub(d,o,n);CAT(L")");return;
  case 0x42:sub(d,o,n);CAT(L".Length");return;
  case 0x32:sub(d,o,n);u16d(d);CAT(L" foreach");return;
  case 0x37:{void* m=(void*)(UINT_PTR)u32d(d);sub(d,o,n);CAT(L".%ls",oname(m));return;}
  case 0x40:{void* x=(void*)(UINT_PTR)u32d(d);CAT(L"obj:%ls'%ls'",oname(ocls(x)),oname(x));return;}
  case 0x41:CAT(L"'%ls'",fnm(u32d(d)));return;
  case 0x44:{int k=d->b[d->i++];CAT(L"cast%d(",k);sub(d,o,n);CAT(L")");return;}
  case 0x46:case 0x47:d->i+=12;CAT(L"<vec>");return;
  default:CAT(L"<tok 0x%x @%x>",t,at);d->i=d->len;return;}}
static void disasm(const wchar_t* pkg,const wchar_t* cls,const wchar_t* fname,const wchar_t* state){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");void* P=load(NULL,pkg,0);if(!P){out(L"dis: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");void* C=NULL;
 for(int i=0;i<objs->n&&!C;i++){void* o=objs->d[i];if(o&&!wcscmp(oname(ocls(o)),L"Class")&&!_wcsicmp(oname(o),cls))C=o;}
 if(!C){out(L"dis: class not found");return;}
 void* f=NULL;if(state){void* s=findfield(C,state);if(s){int g=0;for(void* k=ofield(s,0x4c);k&&g<2000;k=ofield(k,0x3c),g++)if(!_wcsicmp(oname(k),fname)){f=k;break;}}}else f=findfield(C,fname);
 if(!f){out(L"dis: function not found");return;}
 wchar_t line[8192];swprintf(line,8192,L"%ls.%ls%ls%ls (owner %ls)",cls,state?state:L"",state?L".":L"",fname,oname(ofield(f,0x1c)));out(line);
 Dis d={*(BYTE**)((char*)f+0x58),0,*(int*)((char*)f+0x5c)};int g=0;
 while(d.i<d.len&&g++<4000){int at=d.i;line[0]=0;wchar_t body[8000];body[0]=0;ex(&d,body,8000);swprintf(line,8192,L"%04x: %ls",at,body);out(line);}}

// findstr <text> [Package...]: functions whose bytecode contains the text (ASCII or UTF-16 string constant)
static void findstr(const wchar_t* text,int n,wchar_t** pk){LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");
 for(int i=0;i<n;i++)load(NULL,pk[i],0);
 char a[256];int al=WideCharToMultiByte(CP_ACP,0,text,-1,a,256,NULL,NULL)-1;int wl=(int)wcslen(text);
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");wchar_t line[600];int hits=0;
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o)continue;const wchar_t* cn=oname(ocls(o));if(wcscmp(cn,L"Function")&&wcscmp(cn,L"State"))continue;
  BYTE* b=*(BYTE**)((char*)o+0x58);int len=*(int*)((char*)o+0x5c);if(!b||len<=0||len>200000||IsBadReadPtr(b,len))continue;
  for(int k=0;k+al<=len;k++){int ok=1;for(int j=0;j<al&&ok;j++)if(tolower(b[k+j])!=tolower((BYTE)a[j]))ok=0;
   int okw=k+wl*2<=len;for(int j=0;j<wl&&okw;j++)if(towlower(b[k+2*j]|b[k+2*j+1]<<8)!=towlower(text[j]))okw=0;
   if(ok||okw){void* own=ofield(o,0x1c);swprintf(line,600,L"%ls.%ls.%ls @%x",oname(ofield(own,0x1c)),oname(own),oname(o),k);out(line);hits++;break;}}}
 swprintf(line,600,L"findstr: %d functions",hits);out(line);}

// sig <Package> <Class> <Function>: the script bytes as hex and a mask ('x' fixed, '?' 4-byte operand: object, name or
// int, which differ between processes), for native memory search patches
static void sig(const wchar_t* pkg,const wchar_t* cls,const wchar_t* fname){gmaskOn=1;memset(gmask,'x',sizeof gmask);
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");load(NULL,pkg,0);
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");void* C=NULL;
 for(int i=0;i<objs->n&&!C;i++){void* o=objs->d[i];if(o&&!wcscmp(oname(ocls(o)),L"Class")&&!_wcsicmp(oname(o),cls)&&!_wcsicmp(oname(outermost(o)),pkg))C=o;}
 if(!C){out(L"sig: class not found");return;}void* f=NULL;int g=0;for(void* k=ofield(C,0x4c);k&&g<5000;k=ofield(k,0x3c),g++)if(!_wcsicmp(oname(k),fname)&&!wcscmp(oname(ocls(k)),L"Function")){f=k;break;}
 if(!f){out(L"sig: function not found");return;}
 Dis d={*(BYTE**)((char*)f+0x58),0,*(int*)((char*)f+0x5c)};wchar_t body[8000];while(d.i<d.len){body[0]=0;ex(&d,body,8000);}
 static wchar_t hex[300000];hex[0]=0;for(int i=0;i<d.len;i++){wchar_t t[4];swprintf(t,4,L"%02x",d.b[i]);wcscat(hex,t);}
 wchar_t line[200];swprintf(line,200,L"SIGLEN %d",d.len);out(line);
 fputs("SIGHEX ",stdout);fputws(hex,stdout);fputs("\nSIGMASK ",stdout);fwrite(gmask,1,d.len,stdout);fputs("\n",stdout);fflush(stdout);}

// fninfo <Package> <Class> <Function>: the UFunction object's raw fields after the script (FunctionFlags, iNative,
// RepOffset, parms, Func) and, for every dword that points into a loaded module, "module+RVA" - to find the native
// implementation of a script-declared native function (e.g. Actor.IsReplicationComplete) without a DLL export
static void fninfo(const wchar_t* pkg,const wchar_t* cls,const wchar_t* fname){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");if(!load(NULL,pkg,0)){out(L"fninfo: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");void* C=NULL;
 for(int i=0;i<objs->n&&!C;i++){void* o=objs->d[i];if(o&&!wcscmp(oname(ocls(o)),L"Class")&&!_wcsicmp(oname(o),cls))C=o;}
 if(!C){out(L"fninfo: class not found");return;}
 void* f=findfield(C,fname);if(!f){out(L"fninfo: function not found");return;}
 wchar_t line[600];swprintf(line,600,L"%ls.%ls (owner %ls, class %ls) at %p",cls,fname,oname(ofield(f,0x1c)),oname(ocls(f)),f);out(line);
 for(int off=0x00;off<0xa0;off+=4){DWORD v=*(DWORD*)((char*)f+off);HMODULE m=NULL;wchar_t mod[300]=L"";
  if(v>0x10000&&GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS|GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,(LPCWSTR)(ULONG_PTR)v,&m)&&m){wchar_t path[300];GetModuleFileNameW(m,path,300);const wchar_t* b=wcsrchr(path,L'\\');swprintf(mod,300,L"  -> %ls+0x%x",b?b+1:path,(unsigned)(v-(DWORD)(ULONG_PTR)m));}
  swprintf(line,600,L"+0x%02x: %08x%ls",off,(unsigned)v,mod);out(line);}}

// rep <Package> <Class>: every replicated property (CPF_Net) of the class chain with its replication condition, read
// from the class's own script at the property's RepOffset (UProperty +0x4c PropertyFlags, +0x54 RepOffset - checked
// on AGP_Weapon 7 Nov 2026 by the raw meta printed next to each line)
static void repinfo(const wchar_t* pkg,const wchar_t* cls){
 LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");if(!load(NULL,pkg,0)){out(L"rep: package not loaded");return;}
 struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");void* C=NULL;
 for(int i=0;i<objs->n&&!C;i++){void* o=objs->d[i];if(o&&!wcscmp(oname(ocls(o)),L"Class")&&!_wcsicmp(oname(o),cls))C=o;}
 if(!C){out(L"rep: class not found");return;}
 wchar_t line[9000];
 for(void* c=C;c;c=ofield(c,0x38)){swprintf(line,9000,L"== %ls (script %d bytes)",oname(c),*(int*)((char*)c+0x5c));out(line);
  const BYTE* script=*(BYTE**)((char*)c+0x58);int len=*(int*)((char*)c+0x5c);int guard=0;
  for(void* f=ofield(c,0x4c);f&&guard<4000;f=ofield(f,0x3c),guard++){const wchar_t* k=oname(ocls(f));if(!wcsstr(k,L"Property"))continue;
   DWORD flags=*(DWORD*)((char*)f+0x4c);unsigned rep=*(WORD*)((char*)f+0x54);if(!(flags&0x20))continue;
   wchar_t body[8000]=L"";if(script&&(int)rep<len){Dis d={script,(int)rep,len};ex(&d,body,8000);}
   swprintf(line,9000,L"  %ls %ls  flags=%08lx rep=0x%x  if (%ls)",k,oname(f),flags,rep,body);out(line);}}}

// grepdis <text> <Package...>: every function (and state function) whose disassembly contains the text
static void grepdis(const wchar_t* text,int n,wchar_t** pk){LoadPkg_t load=(LoadPkg_t)sym("?LoadPackage@UObject@@SAPAV1@PAV1@PBGK@Z");
 for(int i=0;i<n;i++)load(NULL,pk[i],0);struct{void** d;int n,m;}*objs=sym("?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A");static wchar_t body[20000];wchar_t line[20400];
 for(int i=0;i<objs->n;i++){void* o=objs->d[i];if(!o||wcscmp(oname(ocls(o)),L"Function"))continue;BYTE* b=*(BYTE**)((char*)o+0x58);int len=*(int*)((char*)o+0x5c);if(!b||len<=0||len>60000)continue;
  Dis d={b,0,len};int g=0;while(d.i<d.len&&g++<6000){int at=d.i;body[0]=0;ex(&d,body,20000);if(wcsstr(body,text)){void* own=ofield(o,0x1c);swprintf(line,20400,L"%ls.%ls.%ls %04x: %.300ls",oname(ofield(own,0x1c)),oname(own),oname(o),at,body);out(line);}}}}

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
 if(!_wcsicmp(argv[1],L"dis")&&argc>4){disasm(argv[2],argv[3],argv[4],argc>5?argv[5]:NULL);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"grepdis")&&argc>2){grepdis(argv[2],argc-3,argv+3);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"fninfo")&&argc>4){fninfo(argv[2],argv[3],argv[4]);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"rep")&&argc>3){repinfo(argv[2],argv[3]);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"sig")&&argc>4){sig(argv[2],argv[3],argv[4]);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"findstr")&&argc>2){findstr(argv[2],argc-3,argv+3);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
 if(!_wcsicmp(argv[1],L"mips")&&argc>3){mips(argv[2],argv[3]);((Void_t)sym("?appPreExit@@YAXXZ"))();fflush(stdout);ExitProcess(0);}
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
