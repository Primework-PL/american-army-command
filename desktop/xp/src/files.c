/* Game files for the XP launcher: the same raw files the browser and the Windows app install
   (play.aao285.gg/files.json + files-extra.json: {"<path>": size}), downloaded from /raw-files/<path>.
   A file still downloading is <path>.part; its ETag sits in <path>.part.etag, so a later start goes on with
   Range + If-Range where it stopped (a changed file on the server starts again from 0).
   Index <dir>\aao285-xp-install.txt: "<size>\t<etag>\t<path>" per installed file. Repair asks the server for every
   file again (HEAD: size and ETag) and downloads what differs. */
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "app.h"

#define WORKERS 4
typedef struct{char *path;long long size;char etag[128];int have;}entry;
static entry *g_list;static int g_n;static CRITICAL_SECTION g_cs;static int g_cs_init;
install_state g_inst;
static WCHAR g_dir[MAX_PATH];static HWND g_notify;static int g_next,g_repair;static DWORD g_t0;static long long g_d0;

static void lock(void){if(!g_cs_init){InitializeCriticalSection(&g_cs);g_cs_init=1;}EnterCriticalSection(&g_cs);}
static void unlock(void){LeaveCriticalSection(&g_cs);}

/* The player's own ini files: installed once, then the game and the launcher write them; never downloaded again. */
static int local_config(const char *p){return !_stricmp(p,"System/User.ini")||!_stricmp(p,"System/ArmyOps.ini");}

static int safe_rel(const char *p){
 if(!*p||*p=='/'||*p=='\\'||strchr(p,':')||strstr(p,".."))return 0;
 for(;*p;p++)if((unsigned char)*p<0x20)return 0;return 1;}
static void full_path(const char *rel,WCHAR *out,const WCHAR *suffix){
 WCHAR w[MAX_PATH];WCHAR *q;u2w(rel,w,MAX_PATH);for(q=w;*q;q++)if(*q=='/')*q='\\';
 _snwprintf(out,MAX_PATH,L"%s\\%s%s",g_dir,w,suffix?suffix:L"");out[MAX_PATH-1]=0;}
static long long file_size(const WCHAR *p){WIN32_FILE_ATTRIBUTE_DATA a;if(!GetFileAttributesExW(p,GetFileExInfoStandard,&a))return -1;return ((long long)a.nFileSizeHigh<<32)|a.nFileSizeLow;}

static void free_list(void){int i;for(i=0;i<g_n;i++)free(g_list[i].path);free(g_list);g_list=NULL;g_n=0;}
static int add_manifest(const char *name,int required){
 char url[256];http_resp r;json *j,*c;snprintf(url,sizeof url,"%s/%s",g_origin,name);
 if(http_request("GET",url,NULL,NULL,0,&r,NULL,NULL,NULL)||r.status!=200){free(r.body);return required?-1:0;}
 j=json_parse(r.body);free(r.body);if(!j||j->type!=J_OBJ){json_free(j);return required?-1:0;}
 g_list=realloc(g_list,sizeof(entry)*(g_n+j->n+1));
 for(c=j->child;c;c=c->next){int i,dup=0;if(c->type!=J_NUM||!safe_rel(c->key))continue;
  for(i=0;i<g_n&&!required;i++)if(!strcmp(g_list[i].path,c->key)){g_list[i].size=(long long)c->num;dup=1;break;}
  if(dup)continue;g_list[g_n].path=_strdup(c->key);g_list[g_n].size=(long long)c->num;g_list[g_n].etag[0]=0;g_list[g_n].have=0;g_n++;}
 json_free(j);return 0;}
int files_manifest(void){lock();free_list();if(add_manifest("files.json",1)){unlock();return -1;}add_manifest("files-extra.json",0);unlock();
 log_line("files.json: %d files",g_n);return 0;}

/* index */
static void index_path(WCHAR *p){_snwprintf(p,MAX_PATH,L"%s\\aao285-xp-install.txt",g_dir);p[MAX_PATH-1]=0;}
static void read_index(void){
 WCHAR p[MAX_PATH];char *t,*line,*nx;int i;index_path(p);t=read_file(p,NULL);
 for(i=0;i<g_n;i++){g_list[i].have=0;g_list[i].etag[0]=0;}
 if(!t)return;
 for(line=t;line&&*line;line=nx){nx=strchr(line,'\n');if(nx)*nx++=0;
  char *a=strchr(line,'\t'),*b=a?strchr(a+1,'\t'):NULL;long long sz;if(!b)continue;*a=0;*b=0;sz=_atoi64(line);
  {char *e=b+1+strlen(b+1);while(e>b+1&&(e[-1]=='\r'))*--e=0;}
  for(i=0;i<g_n;i++)if(!strcmp(g_list[i].path,b+1)){WCHAR f[MAX_PATH];full_path(g_list[i].path,f,NULL);
   if((local_config(g_list[i].path)&&file_size(f)>=0)||(sz==g_list[i].size&&file_size(f)==sz)){g_list[i].have=1;snprintf(g_list[i].etag,sizeof g_list[i].etag,"%s",a+1);}break;}}
 free(t);}
static void save_index(void){
 sb b={0};WCHAR p[MAX_PATH];int i;sb_add(&b,"");
 for(i=0;i<g_n;i++)if(g_list[i].have)sb_fmt(&b,"%I64d\t%s\t%s\n",g_list[i].size,g_list[i].etag,g_list[i].path);
 index_path(p);mkdirs(g_dir);write_file(p,b.s,b.len);free(b.s);}

long long files_missing_bytes(const WCHAR *dir,int *count){
 long long need=0;int i,n=0;lock();wcsncpy(g_dir,dir,MAX_PATH-1);read_index();
 for(i=0;i<g_n;i++)if(!g_list[i].have){need+=g_list[i].size;n++;}
 unlock();if(count)*count=g_list?n:-1;return g_list?need:-1;}

/* one file */
typedef struct{HANDLE h;long long at;int restarted;}dl;
static int sink(void *ctx,const unsigned char *b,size_t n,http_resp *r){
 dl *d=ctx;DWORD put;
 if(r->status==200&&!d->restarted){/* the whole file came: start the .part again */
  LARGE_INTEGER z;z.QuadPart=0;SetFilePointerEx(d->h,z,NULL,FILE_BEGIN);SetEndOfFile(d->h);
  lock();g_inst.done-=d->at;unlock();d->at=0;d->restarted=1;}
 if(r->status!=200&&r->status!=206)return 0;/* error body: ignored */
 if(!WriteFile(d->h,b,(DWORD)n,&put,NULL)||put!=n)return 1;
 d->at+=n;lock();g_inst.done+=n;unlock();return g_inst.cancel?1:0;}
static void enc_path(const char *p,char *out,int on){/* URL-encode, keep / */
 static const char *hx="0123456789ABCDEF";int i=0;
 for(;*p&&i<on-4;p++){unsigned char c=(unsigned char)*p;
  if((c>='A'&&c<='Z')||(c>='a'&&c<='z')||(c>='0'&&c<='9')||strchr("-_.~/",c))out[i++]=c;else{out[i++]='%';out[i++]=hx[c>>4];out[i++]=hx[c&15];}}out[i]=0;}

static int fetch_one(entry *e){
 WCHAR f[MAX_PATH],part[MAX_PATH],tagf[MAX_PATH];char url[1200],enc[1000],extra[300]="",tag[128]="";dl d;http_resp r;int rc,tries;long long have;
 full_path(e->path,f,NULL);full_path(e->path,part,L".part");full_path(e->path,tagf,L".part.etag");
 {WCHAR dir[MAX_PATH];WCHAR *s;wcscpy(dir,f);s=wcsrchr(dir,'\\');if(s){*s=0;mkdirs(dir);}}
 enc_path(e->path,enc,sizeof enc);snprintf(url,sizeof url,"%s/raw-files/%s",g_origin,enc);
 for(tries=0;tries<5&&!g_inst.cancel;tries++){
  have=file_size(part);{char *t=read_file(tagf,NULL);if(t){snprintf(tag,sizeof tag,"%s",t);free(t);}else tag[0]=0;}
  if(have>e->size||(have>0&&!tag[0])){DeleteFileW(part);have=0;}
  if(have<0)have=0;
  if(have>0)snprintf(extra,sizeof extra,"Range: bytes=%I64d-\r\nIf-Range: %s\r\n",have,tag);else extra[0]=0;
  d.h=CreateFileW(part,GENERIC_WRITE,FILE_SHARE_READ,NULL,OPEN_ALWAYS,FILE_ATTRIBUTE_NORMAL,NULL);
  if(d.h==INVALID_HANDLE_VALUE){DWORD we=GetLastError();char why[200],pu[MAX_PATH*3];win_err(we,why,sizeof why);w2u(part,pu,sizeof pu);
   log_line("cannot write %s: %s (%lu)",pu,why,(unsigned long)we);
   snprintf(g_inst.error,sizeof g_inst.error,"cannot write %s: %s (error %lu)",e->path,why,(unsigned long)we);return -1;}
  {LARGE_INTEGER z;z.QuadPart=have;SetFilePointerEx(d.h,z,NULL,FILE_BEGIN);SetEndOfFile(d.h);}
  d.at=have;d.restarted=0;lock();g_inst.done+=have;snprintf(g_inst.current,sizeof g_inst.current,"%s",e->path);unlock();
  if(have>=e->size&&e->size>0){CloseHandle(d.h);goto done;}
  rc=http_request("GET",url,extra[0]?extra:NULL,NULL,0,&r,sink,&d,&g_inst.cancel);CloseHandle(d.h);
  if(r.status==200||r.status==206){if(r.etag[0])write_file(tagf,r.etag,strlen(r.etag));}
  if(!rc&&(r.status==404||r.status==410)){lock();g_inst.done-=d.at;unlock();DeleteFileW(part);DeleteFileW(tagf);log_line("not on the server: %s",e->path);return 1;}
  if(!rc&&r.status==416){lock();g_inst.done-=d.at;unlock();DeleteFileW(part);DeleteFileW(tagf);continue;}
  if(!rc&&(r.status==200||r.status==206)&&d.at==e->size)goto done;
  lock();g_inst.done-=d.at;unlock();/* counted again on the next try */
  if(g_inst.cancel)return -2;
  log_line("download %s: %s (HTTP %d, %I64d/%I64d)",e->path,rc?r.error:"short",r.status,d.at,e->size);
  if(!rc&&r.status>=400&&r.status!=429&&r.status<500){snprintf(g_inst.error,sizeof g_inst.error,"HTTP %d for %s",r.status,e->path);return -1;}
  Sleep(1000*(tries+1));}
 if(g_inst.cancel)return -2;
 snprintf(g_inst.error,sizeof g_inst.error,"download failed: %s",e->path);return -1;
done:
 {char t2[128]={0};char *t=read_file(tagf,NULL);if(t){snprintf(t2,sizeof t2,"%s",t);free(t);}
  if(!MoveFileExW(part,f,MOVEFILE_REPLACE_EXISTING)){snprintf(g_inst.error,sizeof g_inst.error,"cannot move %s (is the game running?)",e->path);return -1;}
  DeleteFileW(tagf);lock();e->have=1;snprintf(e->etag,sizeof e->etag,"%s",t2);g_inst.files_done++;unlock();}
 return 0;}

/* Repair: HEAD for every installed file, the ones that differ are dropped and download again. */
static void repair_pass(void){int i;
 for(i=0;i<g_n&&!g_inst.cancel;i++){entry *e=&g_list[i];char url[1200],enc[1000];http_resp r;WCHAR f[MAX_PATH];
  if(!e->have||local_config(e->path))continue;full_path(e->path,f,NULL);
  if(file_size(f)!=e->size){e->have=0;continue;}
  enc_path(e->path,enc,sizeof enc);snprintf(url,sizeof url,"%s/raw-files/%s",g_origin,enc);
  snprintf(g_inst.current,sizeof g_inst.current,"%s",e->path);
  if(http_request("HEAD",url,NULL,NULL,0,&r,NULL,NULL,&g_inst.cancel)==0&&r.status==200){
   if((r.clen>=0&&r.clen!=e->size)||(r.etag[0]&&e->etag[0]&&strcmp(r.etag,e->etag))){log_line("repair: %s changed",e->path);e->have=0;DeleteFileW(f);}}
  free(r.body);g_inst.files_done++;
  if(!(i%40))PostMessageW(g_notify,WM_APP_INSTALL,0,0);}
}

static DWORD WINAPI worker(LPVOID p){(void)p;
 for(;;){int i,rc;entry *e=NULL;lock();while(g_next<g_n&&(g_list[g_next].have))g_next++;if(g_next<g_n&&!g_inst.cancel&&!g_inst.failed)e=&g_list[g_next++];unlock();
  if(!e)break;
  if(local_config(e->path)){WCHAR f[MAX_PATH];full_path(e->path,f,NULL);if(file_size(f)>=0){lock();e->have=1;unlock();continue;}}
  rc=fetch_one(e);if(rc<0&&rc!=-2){lock();g_inst.failed=1;unlock();}
  (void)i;lock();if(g_inst.files_done%10==0)save_index();unlock();}
 return 0;}

static DWORD WINAPI install_thread(LPVOID p){
 HANDLE th[WORKERS];int i,n=0;long long need=0;ULARGE_INTEGER freeb;(void)p;
 g_inst.error[0]=0;g_inst.failed=0;
 if(!g_list&&files_manifest()){snprintf(g_inst.error,sizeof g_inst.error,"cannot load the file list from %s",g_origin);goto end;}
 /* XP, 7 Nov: every file failed with "cannot write" and nothing said why. The folder is created and tried first;
    a failure names the folder and the Windows reason (Access is denied, path not found, read-only media). */
 {DWORD we=dir_writable(g_dir);if(we){char why[200],du[MAX_PATH*3];win_err(we,why,sizeof why);w2u(g_dir,du,sizeof du);
   log_line("game folder %s not writable: %s (%lu)",du,why,(unsigned long)we);
   snprintf(g_inst.error,sizeof g_inst.error,"cannot write to the folder %s: %s (error %lu). Pick another folder with Folder...",du,why,(unsigned long)we);goto end;}}
 lock();read_index();unlock();
 if(g_repair){g_inst.files=0;for(i=0;i<g_n;i++)if(g_list[i].have)g_inst.files++;g_inst.files_done=0;g_inst.total=g_inst.done=0;repair_pass();lock();save_index();unlock();}
 g_inst.total=0;g_inst.done=0;g_inst.files_done=0;g_inst.files=0;
 for(i=0;i<g_n;i++){g_inst.total+=g_list[i].size;if(g_list[i].have)g_inst.done+=g_list[i].size;else{need+=g_list[i].size;n++;}}
 g_inst.files=n;
 if(GetDiskFreeSpaceExW(g_dir,&freeb,NULL,NULL)&&(long long)freeb.QuadPart<need+(256ll<<20)){
  snprintf(g_inst.error,sizeof g_inst.error,"not enough disk space: %.2f GB needed, %.2f GB free",need/1e9,freeb.QuadPart/1e9);goto end;}
 g_next=0;g_t0=GetTickCount();g_d0=g_inst.done;
 for(i=0;i<WORKERS;i++)th[i]=CreateThread(NULL,0,worker,NULL,0,NULL);
 while(WaitForMultipleObjects(WORKERS,th,TRUE,500)==WAIT_TIMEOUT){
  DWORD dt=GetTickCount()-g_t0;if(dt>2000){g_inst.speed=(g_inst.done-g_d0)*1000.0/dt;if(dt>10000){g_t0=GetTickCount()-5000;g_d0=g_inst.done-(long long)(g_inst.speed*5);}}
  PostMessageW(g_notify,WM_APP_INSTALL,0,0);}
 for(i=0;i<WORKERS;i++)CloseHandle(th[i]);
 lock();save_index();unlock();
 log_line("install %s: %d/%d files%s%s",g_inst.cancel?"paused":g_inst.failed?"failed":"done",g_inst.files_done,g_inst.files,g_inst.error[0]?", ":"",g_inst.error);
end:
 g_inst.running=0;PostMessageW(g_notify,WM_APP_INSTALL,1,0);return 0;}

void files_install_start(const WCHAR *dir,HWND notify,int repair){
 if(g_inst.running)return;wcsncpy(g_dir,dir,MAX_PATH-1);g_notify=notify;g_repair=repair;g_inst.running=1;g_inst.cancel=0;
 CloseHandle(CreateThread(NULL,0,install_thread,NULL,0,NULL));}
