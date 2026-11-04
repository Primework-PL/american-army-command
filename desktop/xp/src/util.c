/* Files, paths, UTF-8 and logging for the XP launcher (only APIs Windows XP SP3 has). */
#include <windows.h>
#include <shlobj.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include "mbedtls/sha256.h"
#include "app.h"

void u2w(const char *s,WCHAR *w,int wn){if(!MultiByteToWideChar(CP_UTF8,0,s?s:"",-1,w,wn))w[0]=0;}
void w2u(const WCHAR *w,char *s,int sn){if(!WideCharToMultiByte(CP_UTF8,0,w?w:L"",-1,s,sn,NULL,NULL))s[0]=0;}

char *read_file(const WCHAR *path,size_t *len){
 HANDLE h=CreateFileW(path,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_WRITE,NULL,OPEN_EXISTING,0,NULL);DWORD sz,got;char *b;
 if(h==INVALID_HANDLE_VALUE)return NULL;sz=GetFileSize(h,NULL);if(sz==INVALID_FILE_SIZE||sz>64u<<20){CloseHandle(h);return NULL;}
 b=malloc(sz+1);if(!ReadFile(h,b,sz,&got,NULL)||got!=sz){free(b);CloseHandle(h);return NULL;}
 CloseHandle(h);b[sz]=0;if(len)*len=sz;return b;
}
int write_file(const WCHAR *path,const void *d,size_t n){
 WCHAR tmp[MAX_PATH+8];HANDLE h;DWORD put;int ok;
 if(wcslen(path)>=MAX_PATH)return -1;wcscpy(tmp,path);wcscat(tmp,L".tmp");
 h=CreateFileW(tmp,GENERIC_WRITE,0,NULL,CREATE_ALWAYS,0,NULL);if(h==INVALID_HANDLE_VALUE)return -1;
 ok=WriteFile(h,d,(DWORD)n,&put,NULL)&&put==n;CloseHandle(h);
 if(!ok){DeleteFileW(tmp);return -1;}
 /* MoveFileEx with REPLACE_EXISTING exists on XP */
 if(!MoveFileExW(tmp,path,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH)){DeleteFileW(tmp);return -1;}
 return 0;
}
int mkdirs(const WCHAR *dir){
 WCHAR b[MAX_PATH];size_t i,n=wcslen(dir);if(n>=MAX_PATH)return -1;wcscpy(b,dir);
 for(i=3;i<=n;i++)if(b[i]=='\\'||b[i]=='/'||b[i]==0){WCHAR c=b[i];b[i]=0;CreateDirectoryW(b,NULL);b[i]=c;}
 return GetFileAttributesW(dir)==INVALID_FILE_ATTRIBUTES?-1:0;
}
void app_dir(WCHAR *out,int n){
 WCHAR base[MAX_PATH];if(SHGetFolderPathW(NULL,CSIDL_APPDATA|CSIDL_FLAG_CREATE,NULL,0,base)!=S_OK)GetTempPathW(MAX_PATH,base);
 _snwprintf(out,n,L"%s\\AAO285-XP",base);out[n-1]=0;CreateDirectoryW(out,NULL);
}
void log_line(const char *fmt,...){
 static CRITICAL_SECTION cs;static int init;WCHAR p[MAX_PATH];FILE *f;va_list a;SYSTEMTIME t;
 if(!init){InitializeCriticalSection(&cs);init=1;}
 EnterCriticalSection(&cs);app_dir(p,MAX_PATH);wcscat(p,L"\\launcher.log");
 f=_wfopen(p,L"ab");if(f){GetLocalTime(&t);fprintf(f,"%04d-%02d-%02d %02d:%02d:%02d ",t.wYear,t.wMonth,t.wDay,t.wHour,t.wMinute,t.wSecond);
  va_start(a,fmt);vfprintf(f,fmt,a);va_end(a);fputs("\r\n",f);fclose(f);}
 LeaveCriticalSection(&cs);
}
int sha256_file(const WCHAR *path,char hex[65]){
 HANDLE h=CreateFileW(path,GENERIC_READ,FILE_SHARE_READ,NULL,OPEN_EXISTING,0,NULL);mbedtls_sha256_context c;unsigned char d[32],*buf;DWORD got;int i;
 if(h==INVALID_HANDLE_VALUE)return -1;buf=malloc(1<<20);mbedtls_sha256_init(&c);mbedtls_sha256_starts(&c,0);
 while(ReadFile(h,buf,1<<20,&got,NULL)&&got)mbedtls_sha256_update(&c,buf,got);
 mbedtls_sha256_finish(&c,d);mbedtls_sha256_free(&c);free(buf);CloseHandle(h);
 for(i=0;i<32;i++)sprintf(hex+i*2,"%02x",d[i]);return 0;
}
