/* Pictures for the XP launcher: map thumbnails and country flags from play.aao285.gg (launcher/assets/...), kept in
   %APPDATA%\AAO285-XP\cache, and avatars from data: URLs. GDI+ 1.0 (XP) decodes JPEG and PNG; SVG flags are served as
   PNG for the launcher (launcher/assets/flags/png/<cc>.png). Downloads run on one worker thread; the window gets
   WM_APP_IMG when a picture arrived and paints again. Pictures are drawn cover-fitted into a rounded box. */
#include <windows.h>
#include <objidl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "app.h"
#include "ui.h"

int WINAPI GdipLoadImageFromFile(const WCHAR*,void**);
int WINAPI GdipDisposeImage(void*);
int WINAPI GdipCreateBitmapFromStream(IStream*,void**);
int WINAPI GdipCreateFromHDC(HDC,void**);
int WINAPI GdipDeleteGraphics(void*);
int WINAPI GdipGetImageWidth(void*,UINT*);
int WINAPI GdipGetImageHeight(void*,UINT*);
int WINAPI GdipSetInterpolationMode(void*,int);
int WINAPI GdipSetSmoothingMode(void*,int);
int WINAPI GdipSetPixelOffsetMode(void*,int);
int WINAPI GdipCreatePath(int,void**);
int WINAPI GdipDeletePath(void*);
int WINAPI GdipAddPathArcI(void*,int,int,int,int,float,float);
int WINAPI GdipClosePathFigure(void*);
int WINAPI GdipSetClipPath(void*,void*,int);
int WINAPI GdipDrawImageRectRectI(void*,void*,int,int,int,int,int,int,int,int,int,void*,void*,void*);

#define NIMG 160
typedef struct{char url[300];WCHAR path[MAX_PATH];volatile LONG state;/* 0 free 1 queued 2 on disk 3 failed 4 loaded */void *bmp;}ient;
static ient g_img[NIMG];static int g_nimg;static HWND g_hw;static HANDLE g_wake;static CRITICAL_SECTION g_cs;static int g_run;

static void cache_path(const char *url,WCHAR *out){/* %APPDATA%\AAO285-XP\cache\<last path parts, unsafe chars as _> */
 char name[120];const char *p=strrchr(url,'/'),*q;int i=0;WCHAR d[MAX_PATH];
 q=p?p-1:url;while(q>url&&*q!='/')q--;if(*q=='/')q++;/* two last parts: flags/pl.png, maps/urban-assault.jpg */
 for(;*q&&i<118;q++){char c=*q;if(!((c>='a'&&c<='z')||(c>='A'&&c<='Z')||(c>='0'&&c<='9')||c=='.'||c=='-'))c='_';name[i++]=c;}name[i]=0;
 app_dir(d,MAX_PATH);_snwprintf(out,MAX_PATH,L"%s\\cache",d);out[MAX_PATH-1]=0;CreateDirectoryW(out,NULL);
 {WCHAR w[130];u2w(name,w,130);_snwprintf(out,MAX_PATH,L"%s\\cache\\%s",d,w);out[MAX_PATH-1]=0;}}

static DWORD WINAPI img_thread(LPVOID p){(void)p;
 for(;;){int i,found;WaitForSingleObject(g_wake,2000);if(!g_run)break;
  do{found=0;for(i=0;i<g_nimg;i++)if(g_img[i].state==1){http_resp r;int ok=0;found=1;
    if(http_request("GET",g_img[i].url,NULL,NULL,0,&r,NULL,NULL,NULL)==0&&r.status==200&&r.body&&r.len>0)ok=write_file(g_img[i].path,r.body,r.len)==0;
    free(r.body);if(!ok)log_line("picture not loaded: %s",g_img[i].url);
    InterlockedExchange(&g_img[i].state,ok?2:3);if(ok)PostMessageW(g_hw,WM_APP_IMG,0,0);}}while(found&&g_run);}
 return 0;}

void img_init(HWND notify){g_hw=notify;InitializeCriticalSection(&g_cs);g_wake=CreateEventW(NULL,FALSE,FALSE,NULL);g_run=1;CloseHandle(CreateThread(NULL,0,img_thread,NULL,0,NULL));}

/* The bitmap for a URL, or NULL while it downloads (first call starts it). UI thread only. */
void *img_url(const char *url){
 int i;ient *e=NULL;if(!url||!*url)return NULL;
 for(i=0;i<g_nimg;i++)if(!strcmp(g_img[i].url,url)){e=&g_img[i];break;}
 if(!e){if(g_nimg>=NIMG)return NULL;e=&g_img[g_nimg++];snprintf(e->url,sizeof e->url,"%s",url);cache_path(url,e->path);
  if(GetFileAttributesW(e->path)!=INVALID_FILE_ATTRIBUTES)e->state=2;else{e->state=1;SetEvent(g_wake);}}
 if(e->state==2){void *b=NULL;if(GdipLoadImageFromFile(e->path,&b)==0&&b){e->bmp=b;e->state=4;}else{DeleteFileW(e->path);e->state=3;}}
 return e->state==4?e->bmp:NULL;}

/* data:image/...;base64,<...> -> bitmap (the caller frees it with img_free) */
void *img_data_uri(const char *uri){
 const char *b;size_t n,i,k=0;unsigned char *d;int v=0,bits=0;HGLOBAL m;IStream *s;void *img=NULL;
 if(!uri||strncmp(uri,"data:",5)||!(b=strstr(uri,";base64,")))return NULL;b+=8;n=strlen(b);d=malloc(n*3/4+4);
 for(i=0;i<n;i++){char c=b[i];int x;if(c>='A'&&c<='Z')x=c-'A';else if(c>='a'&&c<='z')x=c-'a'+26;else if(c>='0'&&c<='9')x=c-'0'+52;else if(c=='+'||c=='-')x=62;else if(c=='/'||c=='_')x=63;else continue;
  v=(v<<6)|x;bits+=6;if(bits>=8){bits-=8;d[k++]=(unsigned char)((v>>bits)&255);}}
 if(k&&(m=GlobalAlloc(GMEM_MOVEABLE,k))!=NULL){void *q=GlobalLock(m);if(q){memcpy(q,d,k);GlobalUnlock(m);if(CreateStreamOnHGlobal(m,TRUE,&s)==S_OK){GdipCreateBitmapFromStream(s,&img);s->lpVtbl->Release(s);}else GlobalFree(m);}else GlobalFree(m);}
 free(d);return img;}
void img_free(void *img){if(img)GdipDisposeImage(img);}
int img_size(void *img,UINT *w,UINT *h){*w=*h=0;if(!img)return 0;GdipGetImageWidth(img,w);GdipGetImageHeight(img,h);return *w>0&&*h>0;}

/* cover-fit into x,y,w,h with rounded corners (radius 0: square); the darker veil on top makes text readable */
void img_draw(HDC dc,void *img,int x,int y,int w,int h,int radius){
 void *g,*p=NULL;UINT iw=0,ih=0;int sx,sy,sw,sh;if(!img_size(img,&iw,&ih)||w<2||h<2)return;
 if(GdipCreateFromHDC(dc,&g))return;GdipSetSmoothingMode(g,4);GdipSetPixelOffsetMode(g,4);GdipSetInterpolationMode(g,7);
 if(radius>0){int d=radius*2;GdipCreatePath(0,&p);GdipAddPathArcI(p,x,y,d,d,180,90);GdipAddPathArcI(p,x+w-d-1,y,d,d,270,90);GdipAddPathArcI(p,x+w-d-1,y+h-d-1,d,d,0,90);GdipAddPathArcI(p,x,y+h-d-1,d,d,90,90);GdipClosePathFigure(p);GdipSetClipPath(g,p,0);}
 if((double)w/h>(double)iw/ih){sw=iw;sh=(int)((double)iw*h/w);sx=0;sy=(ih-sh)/2;}else{sh=ih;sw=(int)((double)ih*w/h);sy=0;sx=(iw-sw)/2;}
 GdipDrawImageRectRectI(g,img,x,y,w,h,sx,sy,sw,sh,2,NULL,NULL,NULL);
 if(p)GdipDeletePath(p);GdipDeleteGraphics(g);}
