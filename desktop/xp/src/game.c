/* Starting the original America's Army 2.8.5 client (System\ArmyOps.exe) from the XP launcher.
   Same as desktop/native/aao285-run.cs + desktop/src/native-game.js, in 32-bit C for XP:
   - the 2.8.5 client asks americasarmy.com for authorization (gone): the launcher starts ArmyOps.exe as a debuggee and
     writes the engine's LAN values (Core.dll G_AGPResetFlagsMask=0x88, G_AGPFlags|=0x80, G_AGPFlags4|=0x80) when
     Core.dll maps and again when the video driver loads, then detaches. No game file is changed.
   - the ini files: the player's own from the account (or the ones on disk), [Core.System] Paths always from
     Default.ini, the launcher's display settings, the account name; checked by /api/settings/check (banned values
     come back set to their defaults) before the start and after the game.
   - ArmyOps.log: joined / back at the game's own menu (Disconnect, kick, lost connection) -> the game is closed and
     the player is back in the launcher. */
#include <windows.h>
#include <psapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "app.h"

static volatile LONG g_running;static game_start g_cur;static HANDLE g_proc;static DWORD g_pid;
char *g_account_ini[2];/* the account's ArmyOps.ini / User.ini (UTF-8) from /api/me, or NULL; set by main.c */
static const char *INI[2]={"ArmyOps.ini","User.ini"};static const WCHAR *INIW[2]={L"ArmyOps.ini",L"User.ini"};static const WCHAR *DEFW[2]={L"Default.ini",L"DefUser.ini"};
int game_running(void){return g_running;}

/* ---- latin1 <-> UTF-8 (the game's ini files are 8-bit; the account keeps them as JSON strings) ---- */
static char *latin1_to_utf8(const char *s){size_t n=strlen(s);char *o=malloc(n*2+1),*q=o;
 for(;*s;s++){unsigned char c=(unsigned char)*s;if(c<0x80)*q++=c;else{*q++=(char)(0xC0|c>>6);*q++=(char)(0x80|(c&63));}}*q=0;return o;}
static char *utf8_to_latin1(const char *s){char *o=malloc(strlen(s)+1),*q=o;
 while(*s){unsigned char c=(unsigned char)*s;if(c<0x80){*q++=c;s++;}
  else if((c&0xE0)==0xC0&&s[1]){unsigned v=((c&31)<<6)|(s[1]&63);*q++=v<256?(char)v:'?';s+=2;}
  else{*q++='?';s++;while((*s&0xC0)==0x80)s++;}}*q=0;return o;}

/* ---- ini editing: key=value inside [section] only; adds the key or the section ---- */
static char *ini_set(char *text,const char *section,const char *key,const char *value){
 char head[160];char *p=text,*start=NULL,*end,*k;size_t kl=strlen(key);sb b={0};snprintf(head,sizeof head,"[%s]",section);
 while(p&&*p){char *eol=strchr(p,'\n');size_t ll=eol?(size_t)(eol-p):strlen(p);while(ll&&(p[ll-1]=='\r'||p[ll-1]==' '))ll--;
  if(ll==strlen(head)&&!strncmp(p,head,ll)){start=eol?eol+1:p+strlen(p);break;}p=eol?eol+1:NULL;}
 if(!start){sb_add(&b,text);while(b.len&&(b.s[b.len-1]=='\n'||b.s[b.len-1]=='\r'||b.s[b.len-1]==' '))b.s[--b.len]=0;
  sb_fmt(&b,"\r\n\r\n%s\r\n%s=%s\r\n",head,key,value);free(text);return b.s;}
 for(end=start;*end;){if(*end=='[')break;{char *e=strchr(end,'\n');end=e?e+1:end+strlen(end);}}
 for(k=start;k<end;){char *e=strchr(k,'\n');char *nx=e&&e<end?e+1:end;
  if(!_strnicmp(k,key,kl)){char *q=k+kl;while(*q==' '||*q=='\t')q++;
   if(*q=='='){char t=*k;*k=0;sb_add(&b,text);*k=t;sb_fmt(&b,"%s=%s\r\n",key,value);sb_add(&b,nx);free(text);return b.s;}}
  k=nx;}
 {char t=*start;*start=0;sb_add(&b,text);*start=t;sb_fmt(&b,"%s=%s\r\n",key,value);sb_add(&b,start);}
 free(text);return b.s;}

/* [Core.System] Paths= lines always from Default.ini: an ini from elsewhere can't make the game load packages from
   outside the game folder. */
static char *section_body(const char *text,const char *section,const char **s0,const char **s1){
 char head[96];const char *p=text;snprintf(head,sizeof head,"[%s]",section);
 while(p&&*p){const char *eol=strchr(p,'\n');size_t ll=eol?(size_t)(eol-p):strlen(p);while(ll&&(p[ll-1]=='\r'||p[ll-1]==' '))ll--;
  if(ll==strlen(head)&&!_strnicmp(p,head,ll)){const char *st=eol?eol+1:p+strlen(p),*e=st;
   while(*e){if(*e=='[')break;{const char *x=strchr(e,'\n');e=x?x+1:e+strlen(e);}}*s0=st;*s1=e;return (char*)st;}
  p=eol?eol+1:NULL;}
 return NULL;}
static char *fix_paths(char *ini,const char *def){
 const char *d0,*d1,*a0,*a1;sb paths={0},b={0};const char *l;
 if(!def||!section_body(def,"Core.System",&d0,&d1))return ini;
 sb_add(&paths,"");
 for(l=d0;l<d1;){const char *e=strchr(l,'\n');const char *nx=e&&e<d1?e+1:d1;if(!_strnicmp(l,"Paths",5)){const char *q=l+5;while(*q==' ')q++;if(*q=='='){char t[600];size_t n=nx-l;if(n>=sizeof t)n=sizeof t-1;memcpy(t,l,n);t[n]=0;{char *c=t+strlen(t);while(c>t&&(c[-1]=='\n'||c[-1]=='\r'))*--c=0;}sb_fmt(&paths,"%s\r\n",t);}}l=nx;}
 if(!paths.len){free(paths.s);return ini;}
 if(!section_body(ini,"Core.System",&a0,&a1)){sb_add(&b,ini);sb_fmt(&b,"\r\n\r\n[Core.System]\r\n%s",paths.s);free(paths.s);free(ini);return b.s;}
 {char t=*(char*)a0;*(char*)a0=0;sb_add(&b,ini);*(char*)a0=t;}
 sb_add(&b,paths.s);
 for(l=a0;l<a1;){const char *e=strchr(l,'\n');const char *nx=e&&e<a1?e+1:a1;const char *q=l+5;while(*q==' ')q++;
  if(!(!_strnicmp(l,"Paths",5)&&*q=='=')){char t[2048];size_t n=nx-l;if(n>=sizeof t)n=sizeof t-1;memcpy(t,l,n);t[n]=0;sb_add(&b,t);}l=nx;}
 sb_add(&b,a1);free(paths.s);free(ini);return b.s;}

static void sys_path(WCHAR *out,const WCHAR *file){_snwprintf(out,MAX_PATH,L"%s\\System\\%s",g_cur.dir,file);out[MAX_PATH-1]=0;}
static char *read_sys(const WCHAR *f){WCHAR p[MAX_PATH];sys_path(p,f);return read_file(p,NULL);}

/* /api/settings/check: {violations, fixed}; the fixed files replace ours. Returns the number of violations. */
static int check_files(char *files[2],const char *stage){
 sb b={0};int st,i,nv=0;char err[200];json *j,*fx;
 sb_add(&b,"{\"stage\":");sb_esc(&b,stage);sb_add(&b,",\"source\":\"xp\",\"files\":{");
 for(i=0;i<2;i++){char *u=latin1_to_utf8(files[i]);if(i)sb_add(&b,",");sb_esc(&b,INI[i]);sb_add(&b,":");sb_esc(&b,u);free(u);}
 sb_add(&b,"}}");j=api("/api/settings/check",b.s,&st,err,sizeof err);free(b.s);
 if(!j||st!=200){log_line("settings check (%s): %s",stage,err);json_free(j);return 0;}
 {json *v=json_get(j,"violations");nv=v?v->n:0;}
 fx=json_get(j,"fixed");
 if(nv&&fx)for(i=0;i<2;i++){const char *s=json_str(json_get(fx,INI[i]),NULL);if(s){free(files[i]);files[i]=utf8_to_latin1(s);}}
 if(nv)log_line("settings check (%s): %d banned values set back to their defaults",stage,nv);
 json_free(j);return nv;}

static int prepare_ini(void){
 char *files[2];char *def=read_sys(L"Default.ini");int i;char w[16],h[16];const char *W="WinDrv.WindowsClient",*H="AGP.HumanController";
 for(i=0;i<2;i++){files[i]=NULL;
  if(g_account_ini[i]&&*g_account_ini[i])files[i]=utf8_to_latin1(g_account_ini[i]);
  if(!files[i])files[i]=read_sys(INIW[i]);if(!files[i])files[i]=read_sys(DEFW[i]);if(!files[i])files[i]=_strdup("");}
 files[0]=fix_paths(files[0],def);free(def);(void)W;(void)w;(void)h;
 /* the launcher settings for the Windows engine (main.c native_settings, as launcher.js nativeSettings) */
 for(i=0;i<g_cur.nset;i++){ini_set_t *s=&g_cur.set[i];if(s->file==0||s->file==1)files[s->file]=ini_set(files[s->file],s->section,s->key,s->value);}
 files[1]=ini_set(files[1],H,"sSavedUserName",g_cur.name);files[1]=ini_set(files[1],H,"sSavedUserPassword","");
 files[1]=ini_set(files[1],H,"bDontRememberUsernameAndPassword","False");files[1]=ini_set(files[1],H,"bAutoLoad","False");
 check_files(files,"start");
 for(i=0;i<2;i++){WCHAR p[MAX_PATH];sys_path(p,INIW[i]);if(write_file(p,files[i],strlen(files[i]))){log_line("cannot write %s",INI[i]);free(files[0]);free(files[1]);return -1;}}
 free(files[0]);free(files[1]);return 0;}

/* After the game: the files as the game left them, checked, and kept for the account (browser and other PCs). */
static void collect_ini(void){
 char *files[2];int i,changed=0;
 for(i=0;i<2;i++){files[i]=read_sys(INIW[i]);if(!files[i])files[i]=_strdup("");}
 /* server join without the original menu (main.c quiet_join): the player's own menu and music level go back before the
    files reach the account; the music level is the first MusicVolume the launcher set (the account's) */
 {const char *mv=NULL;int k;for(k=0;k<g_cur.nset;k++)if(!strcmp(g_cur.set[k].key,"MusicVolume")){mv=g_cur.set[k].value;break;}
  if(strstr(files[0],"MainMenuClass=AGP_Interface.AAServerLoading"))files[0]=ini_set(files[0],"Engine.GameEngine","MainMenuClass","AGP_Interface.AAMainMenu");
  if(mv)files[0]=ini_set(files[0],"ALAudio.ALAudioSubsystem","MusicVolume",mv);
  {WCHAR p[MAX_PATH];sys_path(p,INIW[0]);write_file(p,files[0],strlen(files[0]));}}
 if(check_files(files,"exit"))for(i=0;i<2;i++){WCHAR p[MAX_PATH];sys_path(p,INIW[i]);write_file(p,files[i],strlen(files[i]));}
 {sb b={0};int st;char err[160];json *j;sb_add(&b,"{\"ini\":{");
  for(i=0;i<2;i++){char *u=latin1_to_utf8(files[i]);if(!g_account_ini[i]||strcmp(u,g_account_ini[i]))changed=1;if(i)sb_add(&b,",");sb_esc(&b,INI[i]);sb_add(&b,":");sb_esc(&b,u);
   free(g_account_ini[i]);g_account_ini[i]=u;}
  sb_add(&b,"}}");
  if(changed&&files[0][0]){j=api("/api/settings",b.s,&st,err,sizeof err);if(st!=200)log_line("ini not saved to the account: %s",err);json_free(j);}
  free(b.s);}
 free(files[0]);free(files[1]);}

/* ---- PE export RVA from a DLL file on disk ---- */
static DWORD rd32(const unsigned char *f,size_t o){return f[o]|f[o+1]<<8|f[o+2]<<16|(DWORD)f[o+3]<<24;}
static long rva_off(const unsigned char *f,size_t len,DWORD rva){
 DWORD pe=rd32(f,0x3C);int nsec,i;size_t sec;if(pe+24>len)return -1;nsec=f[pe+6]|f[pe+7]<<8;sec=pe+24+(f[pe+20]|f[pe+21]<<8);
 for(i=0;i<nsec;i++){size_t s=sec+i*40;DWORD va,sz,raw,vs,rs;if(s+40>len)return -1;va=rd32(f,s+12);vs=rd32(f,s+8);rs=rd32(f,s+16);raw=rd32(f,s+20);sz=vs>rs?vs:rs;
  if(rva>=va&&rva<va+sz)return (long)(rva-va+raw);}
 return -1;}
static DWORD export_rva(const unsigned char *f,size_t len,const char *name){
 DWORD pe=rd32(f,0x3C),n,i;long ed,fn,nm,od;if(pe+24+100>len)return 0;
 ed=rva_off(f,len,rd32(f,pe+24+96));if(ed<0)return 0;n=rd32(f,ed+24);
 fn=rva_off(f,len,rd32(f,ed+28));nm=rva_off(f,len,rd32(f,ed+32));od=rva_off(f,len,rd32(f,ed+36));if(fn<0||nm<0||od<0)return 0;
 for(i=0;i<n;i++){long p=rva_off(f,len,rd32(f,nm+i*4));if(p<0)continue;
  if(!strcmp((const char*)f+p,name)){int o=f[od+i*2]|f[od+i*2+1]<<8;return rd32(f,fn+o*4);}}
 return 0;}

static DWORD r32(HANDLE h,DWORD a){DWORD v=0;SIZE_T n;ReadProcessMemory(h,(LPCVOID)(ULONG_PTR)a,&v,4,&n);return v;}
static BOOL w32(HANDLE h,DWORD a,DWORD v){SIZE_T n;return WriteProcessMemory(h,(LPVOID)(ULONG_PTR)a,&v,4,&n);}
/* Fast grenade draw (owner, 4 Nov, as in 2.5): Engine.dll UInput::ExecInputCommands holds back altswapshoulder /
   crawling / crouching / Grenade* / Binoculars / FixJam (and jump) for 0.2 s after each ("You are still busy
   initiating the last action"). The 0.2 is one double in Engine.dll .rdata (RVA 0x3bb738, used once); it becomes 0
   in the game's memory when Engine.dll loads, only when it holds the expected 0.2. Same as aao285-run.cs. */
static void fast_actions(HANDLE h,DWORD engine){double v=0,z=0;SIZE_T n;DWORD old,tmp;LPVOID a=(LPVOID)(ULONG_PTR)(engine+0x3bb738);
 if(!ReadProcessMemory(h,a,&v,8,&n)||v!=0.2){log_line("action delay not patched: unexpected value");return;}
 if(!VirtualProtectEx(h,a,8,PAGE_READWRITE,&old)){log_line("action delay: protect failed %lu",GetLastError());return;}
 if(WriteProcessMemory(h,a,&z,8,&n))log_line("action delay 0.2 s -> 0 (fast grenade draw)");else log_line("action delay write failed %lu",GetLastError());
 VirtualProtectEx(h,a,8,old,&tmp);}

/* No "busy" refusals (owner, 4-5 Nov): AGP.HumanController.Grenade / CanSwapHands / CanSwapAltShoulder answer a key
   with ClientMessage("<text>") and return; each block [08 <name:4> 28 "<text>" 00 16 15 1c|20] becomes AA's EX_Nothing
   (0x1c, a no-op statement) in the loaded bytecode. Same texts as test-core.mjs BUSY_TEXTS. AGP.u loads after the detach: a thread searches the
   game's private read/write memory every 2 s (up to 2 min). Same as aao285-run.cs GrenadeRule. */
/* Grenade refusals only (6 Nov 2026, as desktop/native/aao285-run.cs): the memory search is not limited to the grenade
   functions, so removing the weapon-change refusals left the weapon "readying" for ever after a spawn. */
static const char *const BUSY_TEXTS[]={"You haven't finished throwing the last grenade.","Your weapon is busy and you cannot select a grenade yet.","You are busy reloading and cannot select a grenade yet."};
static int grenade_rule(HANDLE h){const int tl=80;
 MEMORY_BASIC_INFORMATION m;unsigned char *buf=malloc(1<<20);ULONG_PTR a=0x10000;int patched=0;if(!buf)return 0;
 while(VirtualQueryEx(h,(LPCVOID)a,&m,sizeof m)==sizeof m){ULONG_PTR b=(ULONG_PTR)m.BaseAddress,size=m.RegionSize;if(!size)break;
  if(m.State==MEM_COMMIT&&m.Type==MEM_PRIVATE&&(m.Protect==PAGE_READWRITE||m.Protect==PAGE_EXECUTE_READWRITE)){ULONG_PTR o;
   for(o=0;o<size;o+=(1<<20)-(tl+16)){SIZE_T len=size-o<(1<<20)?size-o:(1<<20),got=0;int i;if(len<=(SIZE_T)(tl+16)||!ReadProcessMemory(h,(LPCVOID)(b+o),buf,len,&got))break;
    for(i=6;i+4<(int)got;i++){int e=-1,k;if(buf[i]!='Y'||buf[i-1]!=0x28||buf[i-6]!=0x08)continue;
     for(k=0;k<(int)(sizeof BUSY_TEXTS/sizeof *BUSY_TEXTS);k++){int l=(int)strlen(BUSY_TEXTS[k]);if(i+l+4<=(int)got&&!memcmp(buf+i,BUSY_TEXTS[k],l)){e=i+l;break;}}
     if(e<0||buf[e]!=0||buf[e+1]!=0x16||buf[e+2]!=0x15||(buf[e+3]!=0x1c&&buf[e+3]!=0x20))continue;{unsigned char f[96];SIZE_T w;memset(f,0x1c,sizeof f);
      if(e+4-(i-6)<=(int)sizeof f&&WriteProcessMemory(h,(LPVOID)(b+o+i-6),f,e+4-(i-6),&w))patched++;}}
    if(len<(1<<20))break;}}
  if(b+size<=a)break;a=b+size;}
 free(buf);return patched;}
static DWORD WINAPI grenade_thread(LPVOID p){HANDLE h=(HANDLE)p;int i,n;
 for(i=0;i<60;i++){Sleep(2000);if(WaitForSingleObject(h,0)==WAIT_OBJECT_0)return 0;n=grenade_rule(h);
  if(n>0){log_line("busy refusals removed (%d script blocks patched)",n);return 0;}}
 log_line("busy refusals not found in 2 min");return 0;}
/* "You are still busy initiating the last action": Engine.dll UInput::ExecInputCommands refuses while Level.TimeSeconds
   is below a float global (RVA 0x53f38c, next allowed time). With the delay at 0 that only happens after a map change
   (old map's time > new map's); kept at 0 every 100 ms while the game runs. Same as aao285-run.cs. */
static DWORD g_engine;
static DWORD WINAPI busy_thread(LPVOID p){HANDLE h=(HANDLE)p;LPVOID a=(LPVOID)(ULONG_PTR)(g_engine+0x53f38c);float v,z=0;SIZE_T n;
 while(WaitForSingleObject(h,100)!=WAIT_OBJECT_0)if(ReadProcessMemory(h,a,&v,4,&n)&&v!=0)WriteProcessMemory(h,a,&z,4,&n);return 0;}

static BOOL CALLBACK close_wnd(HWND w,LPARAM pid){DWORD p;GetWindowThreadProcessId(w,&p);if(p==(DWORD)pid&&IsWindowVisible(w))PostMessageW(w,WM_CLOSE,0,0);return TRUE;}
static void close_game(void){DWORD t;if(!g_proc)return;EnumWindows(close_wnd,(LPARAM)g_pid);
 for(t=0;t<80;t++){if(WaitForSingleObject(g_proc,100)==WAIT_OBJECT_0)return;}TerminateProcess(g_proc,0);}

/* PAC heartbeat: every 60 s while the game is on a server; our servers kick a player whose beats stop (launcher
   closed) or who got banned meanwhile. Returns 1 when PAC says banned. */
static int pac_beat(void){sb b={0};int st,banned;char err[160];json *j;sb_add(&b,"{\"stage\":\"game\"");pac_identity(&b);sb_add(&b,"}");
 j=api("/api/pac/heartbeat",b.s,&st,err,sizeof err);free(b.s);banned=j&&json_true(json_get(j,"banned"));
 if(banned)log_line("PAC: banned while playing: %s",json_str(json_get(j,"reason"),""));json_free(j);return banned;}

/* ArmyOps.log as the game writes it */
static DWORD WINAPI watch_thread(LPVOID p){
 WCHAR logf[MAX_PATH];long long pos=0;sb buf={0};int joined=0,inmap=0,server=strchr(g_cur.url,':')!=NULL;DWORD t0=GetTickCount(),beat=0;(void)p;
 sys_path(logf,L"ArmyOps.log");sb_add(&buf,"");
 while(g_running&&g_proc&&WaitForSingleObject(g_proc,400)==WAIT_TIMEOUT){
  HANDLE h;LARGE_INTEGER sz;char *line,*nl;
  if(server&&(!beat||GetTickCount()-beat>60000)){beat=GetTickCount();if(pac_beat()){PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,7);close_game();break;}}
  if(server&&!joined&&!inmap&&GetTickCount()-t0>75000){/* only without the server map: once it is up the player is in the game (4 Nov ranked 1v1) */log_line("join timeout");PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,1);close_game();break;}
  h=CreateFileW(logf,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_WRITE|FILE_SHARE_DELETE,NULL,OPEN_EXISTING,0,NULL);if(h==INVALID_HANDLE_VALUE)continue;
  if(GetFileSizeEx(h,&sz)){if(sz.QuadPart<pos)pos=0;
   if(sz.QuadPart>pos){DWORD want=(DWORD)((sz.QuadPart-pos)>1<<20?1<<20:(sz.QuadPart-pos)),got;char *t=malloc(want+1);LARGE_INTEGER z;z.QuadPart=pos;SetFilePointerEx(h,z,NULL,FILE_BEGIN);
    if(ReadFile(h,t,want,&got,NULL)){t[got]=0;pos+=got;sb_add(&buf,t);}free(t);}}
  CloseHandle(h);
  for(line=buf.s;(nl=strchr(line,'\n'));line=nl+1){*nl=0;
   {const char *m="Log: Bringing Level ";if(!strncmp(line,m,strlen(m))){char lvl[64];int i=0;const char *q=line+strlen(m);while(q[i]&&q[i]!='.'&&i<63){lvl[i]=q[i];i++;}lvl[i]=0;
     if(_stricmp(lvl,"Entry")){inmap=1;joined=1;PostMessageW(g_cur.notify,WM_APP_GAME,2,0);}
     else if(inmap){log_line("back at the game menu");PostMessageW(g_cur.notify,WM_APP_GAME,0,2);close_game();}}}
   if(server&&!joined&&strstr(line,"has successfully joined the server")){joined=1;PostMessageW(g_cur.notify,WM_APP_GAME,2,0);}
   if(!strncmp(line,"Log: Browse: Entry.aao?",23)&&(strstr(line,"disconnect")||strstr(line,"failed")||strstr(line,"closed"))){
    log_line("game: %.200s",line);PostMessageW(g_cur.notify,WM_APP_GAME,joined||!server?0:(WPARAM)-1,3);close_game();}
  }
  {size_t rest=strlen(line);memmove(buf.s,line,rest+1);buf.len=rest;}}
 free(buf.s);return 0;}

static DWORD WINAPI game_thread(LPVOID p){
 WCHAR exe[MAX_PATH],sys[MAX_PATH],cmd[1024],core[MAX_PATH],logf[MAX_PATH];WCHAR urlw[400];STARTUPINFOW si;PROCESS_INFORMATION pi;
 unsigned char *cf;size_t cl;DWORD rReset,rFlags,rFlags4,base=0,code=0;int writes=0,detached=0;DWORD t0;(void)p;
 _snwprintf(sys,MAX_PATH,L"%s\\System",g_cur.dir);sys_path(exe,L"ArmyOps.exe");sys_path(core,L"Core.dll");sys_path(logf,L"ArmyOps.log");
 if(prepare_ini()){PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,4);goto end;}
 cf=(unsigned char*)read_file(core,&cl);
 if(!cf){log_line("Core.dll not found");PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,5);goto end;}
 rReset=export_rva(cf,cl,"?G_AGPResetFlagsMask@@3KA");rFlags=export_rva(cf,cl,"?G_AGPFlags@@3KA");rFlags4=export_rva(cf,cl,"?G_AGPFlags4@@3KA");free(cf);
 if(!rReset||!rFlags||!rFlags4){log_line("Core.dll exports not found");PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,5);goto end;}
 DeleteFileW(logf);u2w(g_cur.url,urlw,400);
 _snwprintf(cmd,1024,L"\"%s\" %s",exe,urlw);cmd[1023]=0;
 memset(&si,0,sizeof si);si.cb=sizeof si;
 if(!CreateProcessW(exe,cmd,NULL,NULL,FALSE,DEBUG_ONLY_THIS_PROCESS,NULL,sys,&si,&pi)){log_line("start failed, error %lu",GetLastError());PostMessageW(g_cur.notify,WM_APP_GAME,(WPARAM)-1,6);goto end;}
 g_proc=pi.hProcess;g_pid=pi.dwProcessId;CloseHandle(pi.hThread);
 log_line("started ArmyOps.exe pid %lu: %s",pi.dwProcessId,g_cur.url);
 DebugSetProcessKillOnExit(FALSE);PostMessageW(g_cur.notify,WM_APP_GAME,1,0);
 t0=GetTickCount();
 while(!detached){DEBUG_EVENT e;DWORD status=DBG_CONTINUE;
  if(!WaitForDebugEvent(&e,1000)){if(GetTickCount()-t0>60000){log_line("no driver load within 60 s, detaching");DebugActiveProcessStop(pi.dwProcessId);break;}continue;}
  if(e.dwDebugEventCode==LOAD_DLL_DEBUG_EVENT||e.dwDebugEventCode==CREATE_PROCESS_DEBUG_EVENT){
   HANDLE f=e.dwDebugEventCode==LOAD_DLL_DEBUG_EVENT?e.u.LoadDll.hFile:e.u.CreateProcessInfo.hFile;
   DWORD b=(DWORD)(ULONG_PTR)(e.dwDebugEventCode==LOAD_DLL_DEBUG_EVENT?e.u.LoadDll.lpBaseOfDll:e.u.CreateProcessInfo.lpBaseOfImage);
   WCHAR nm[MAX_PATH]=L"";const WCHAR *bn;int drv;
   if(e.dwDebugEventCode==CREATE_PROCESS_DEBUG_EVENT&&e.u.CreateProcessInfo.hThread){/* not ours to close */}
   if(GetMappedFileNameW(pi.hProcess,(LPVOID)(ULONG_PTR)b,nm,MAX_PATH)==0)nm[0]=0;
   if(f)CloseHandle(f);
   bn=wcsrchr(nm,'\\');bn=bn?bn+1:nm;
   drv=!_wcsicmp(bn,L"d3d9drv.dll")||!_wcsicmp(bn,L"windrv.dll")||!_wcsicmp(bn,L"d3ddrv.dll");
   if(!_wcsicmp(bn,L"core.dll"))base=b;
   if(!_wcsicmp(bn,L"engine.dll")){fast_actions(pi.hProcess,b);g_engine=b;}
   if(base&&(!_wcsicmp(bn,L"core.dll")||drv)){
    if(w32(pi.hProcess,base+rReset,0x88)&&w32(pi.hProcess,base+rFlags,r32(pi.hProcess,base+rFlags)|0x80)&&w32(pi.hProcess,base+rFlags4,r32(pi.hProcess,base+rFlags4)|0x80)){
     writes++;log_line("LAN flags set at %ls load: reset=0x%lx flags=0x%lx flags4=0x%lx",bn,r32(pi.hProcess,base+rReset),r32(pi.hProcess,base+rFlags),r32(pi.hProcess,base+rFlags4));}
    else log_line("flag write failed at %ls, error %lu",bn,GetLastError());}
   if(drv&&writes>=2){ContinueDebugEvent(e.dwProcessId,e.dwThreadId,DBG_CONTINUE);DebugActiveProcessStop(pi.dwProcessId);detached=1;log_line("detached; the game runs on its own");break;}
  }else if(e.dwDebugEventCode==EXCEPTION_DEBUG_EVENT){
   DWORD x=e.u.Exception.ExceptionRecord.ExceptionCode;status=(x==0x80000003u||x==0x4000001Fu)?DBG_CONTINUE:DBG_EXCEPTION_NOT_HANDLED;
  }else if(e.dwDebugEventCode==EXIT_PROCESS_DEBUG_EVENT){log_line("game exited during start");ContinueDebugEvent(e.dwProcessId,e.dwThreadId,DBG_CONTINUE);break;}
  ContinueDebugEvent(e.dwProcessId,e.dwThreadId,status);}
 {HANDLE gt=CreateThread(NULL,0,grenade_thread,pi.hProcess,0,NULL);if(gt)CloseHandle(gt);}
 if(g_engine){HANDLE bt=CreateThread(NULL,0,busy_thread,pi.hProcess,0,NULL);if(bt)CloseHandle(bt);log_line("busy time kept at 0");}
 {HANDLE w=CreateThread(NULL,0,watch_thread,NULL,0,NULL);
  WaitForSingleObject(pi.hProcess,INFINITE);GetExitCodeProcess(pi.hProcess,&code);log_line("game exited, code %lu",code);
  WaitForSingleObject(w,3000);CloseHandle(w);}
 CloseHandle(pi.hProcess);g_proc=NULL;
 collect_ini();
 PostMessageW(g_cur.notify,WM_APP_GAME,0,0);
end:
 g_running=0;PostMessageW(g_cur.notify,WM_APP_DONE,0,0);return 0;}

int game_start_async(const game_start *g){
 if(InterlockedExchange(&g_running,1))return -1;g_cur=*g;
 CloseHandle(CreateThread(NULL,0,game_thread,NULL,0,NULL));return 0;}
