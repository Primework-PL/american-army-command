/* Drawing for the XP launcher in the style of play.aao285.gg: the winter fortress photo under a dark veil, glass
   panels, gold actions, Barlow Condensed for headings and buttons (embedded, AddFontMemResourceEx), GDI+ for the
   images and the antialiased rounded shapes (gdiplus.dll is part of XP). */
#include <windows.h>
#include <objidl.h>
#include <stdio.h>
#include "app.h"
#include "ui.h"

typedef struct{UINT32 ver;void *cb;BOOL nobg,nocodecs;}GpStartIn;
int WINAPI GdiplusStartup(ULONG_PTR*,const GpStartIn*,void*);
int WINAPI GdipCreateBitmapFromStream(IStream*,void**);
int WINAPI GdipCreateFromHDC(HDC,void**);
int WINAPI GdipDeleteGraphics(void*);
int WINAPI GdipGetImageWidth(void*,UINT*);
int WINAPI GdipGetImageHeight(void*,UINT*);
int WINAPI GdipSetInterpolationMode(void*,int);
int WINAPI GdipSetSmoothingMode(void*,int);
int WINAPI GdipSetPixelOffsetMode(void*,int);
int WINAPI GdipCreateSolidFill(DWORD,void**);
int WINAPI GdipDeleteBrush(void*);
int WINAPI GdipCreatePath(int,void**);
int WINAPI GdipDeletePath(void*);
int WINAPI GdipAddPathArcI(void*,int,int,int,int,float,float);
int WINAPI GdipClosePathFigure(void*);
int WINAPI GdipFillPath(void*,void*,void*);
int WINAPI GdipDrawPath(void*,void*,void*);
int WINAPI GdipCreatePen1(DWORD,float,int,void**);
int WINAPI GdipDeletePen(void*);
int WINAPI GdipFillRectangleI(void*,void*,int,int,int,int);
int WINAPI GdipDrawImageRectRectI(void*,void*,int,int,int,int,int,int,int,int,int,void*,void*,void*);
int WINAPI GdipFillEllipseI(void*,void*,int,int,int,int);

HFONT F_HERO,F_TITLE,F_H,F_BTN,F_BTNL,F_LABEL,F_BODY,F_BODYB,F_SMALL,F_MONO,F_MAP;
static void *img_bg,*img_logo;static HBITMAP bg_cache;static int bg_w,bg_h;

static void *load_img(int id){HRSRC r=FindResourceW(NULL,MAKEINTRESOURCEW(id),RT_RCDATA);HGLOBAL g,m;DWORD n;void *p,*img=NULL;IStream *s;
 if(!r)return NULL;n=SizeofResource(NULL,r);p=LockResource(LoadResource(NULL,r));m=GlobalAlloc(GMEM_MOVEABLE,n);memcpy(GlobalLock(m),p,n);GlobalUnlock(m);
 if(CreateStreamOnHGlobal(m,TRUE,&s)==S_OK){GdipCreateBitmapFromStream(s,&img);s->lpVtbl->Release(s);}(void)g;return img;}
static void load_font(int id){HRSRC r=FindResourceW(NULL,MAKEINTRESOURCEW(id),RT_RCDATA);DWORD n,c=0;if(!r)return;n=SizeofResource(NULL,r);AddFontMemResourceEx(LockResource(LoadResource(NULL,r)),n,NULL,&c);}
static HFONT mkf(const WCHAR *face,int px,int w){return CreateFontW(-px,0,0,0,w,0,0,0,DEFAULT_CHARSET,OUT_TT_PRECIS,0,ANTIALIASED_QUALITY,0,face);}

void ui_init(void){
 GpStartIn in={1,NULL,FALSE,FALSE};ULONG_PTR tok;OSVERSIONINFOW v;const WCHAR *body;
 GdiplusStartup(&tok,&in,NULL);img_bg=load_img(RES_BG);img_logo=load_img(RES_LOGO);load_font(RES_FONT_B);load_font(RES_FONT_SB);
 v.dwOSVersionInfoSize=sizeof v;GetVersionExW(&v);body=v.dwMajorVersion>=6?L"Segoe UI":L"Tahoma";
 F_HERO=mkf(L"Barlow Condensed",54,FW_BOLD);F_TITLE=mkf(L"Barlow Condensed",34,FW_BOLD);F_MAP=mkf(L"Barlow Condensed",26,FW_BOLD);
 F_H=mkf(L"Barlow Condensed SemiBold",16,FW_NORMAL);F_BTN=mkf(L"Barlow Condensed",20,FW_BOLD);F_BTNL=mkf(L"Barlow Condensed",28,FW_BOLD);
 F_LABEL=mkf(L"Barlow Condensed SemiBold",14,FW_NORMAL);F_BODY=mkf(body,14,FW_NORMAL);F_BODYB=mkf(body,14,FW_SEMIBOLD);F_SMALL=mkf(body,12,FW_NORMAL);
 F_MONO=mkf(L"Consolas",14,FW_NORMAL);
}

/* the photo, cover-cropped to the window, under the page's dark veil (cached per size) */
void ui_background(HDC dc,int W,int H){
 HDC m;HBITMAP old;
 if(!bg_cache||bg_w!=W||bg_h!=H){HDC sc=GetDC(NULL);void *g,*b;UINT iw=1,ih=1;
  if(bg_cache)DeleteObject(bg_cache);bg_cache=CreateCompatibleBitmap(sc,W,H);ReleaseDC(NULL,sc);bg_w=W;bg_h=H;
  m=CreateCompatibleDC(dc);old=SelectObject(m,bg_cache);{RECT r={0,0,W,H};HBRUSH k=CreateSolidBrush(RGB(11,12,14));FillRect(m,&r,k);DeleteObject(k);}
  if(img_bg&&!GdipCreateFromHDC(m,&g)){int sx,sy,sw,sh;GdipGetImageWidth(img_bg,&iw);GdipGetImageHeight(img_bg,&ih);
   if((double)W/H>(double)iw/ih){sw=iw;sh=(int)((double)iw*H/W);sx=0;sy=(ih-sh)/3;}else{sh=ih;sw=(int)((double)ih*W/H);sy=0;sx=(iw-sw)/2;}
   GdipSetInterpolationMode(g,7);GdipDrawImageRectRectI(g,img_bg,0,0,W,H,sx,sy,sw,sh,2,NULL,NULL,NULL);
   /* veil: darker on the left where the text sits, like the web hero */
   {int x;for(x=0;x<W;x+=8){int a=200-(int)(90.0*x/W);GdipCreateSolidFill((DWORD)a<<24|0x0B0C0E,&b);GdipFillRectangleI(g,b,x,0,8,H);GdipDeleteBrush(b);}}
   GdipCreateSolidFill(0x70000000,&b);GdipFillRectangleI(g,b,0,0,W,90);GdipDeleteBrush(b);
   GdipDeleteGraphics(g);}
  SelectObject(m,old);DeleteDC(m);}
 m=CreateCompatibleDC(dc);old=SelectObject(m,bg_cache);BitBlt(dc,0,0,W,H,m,0,0,SRCCOPY);SelectObject(m,old);DeleteDC(m);
}
void ui_logo(HDC dc,int x,int y,int h){void *g;UINT iw,ih;if(!img_logo||GdipCreateFromHDC(dc,&g))return;GdipGetImageWidth(img_logo,&iw);GdipGetImageHeight(img_logo,&ih);
 GdipSetInterpolationMode(g,7);GdipDrawImageRectRectI(g,img_logo,x,y,(int)((double)iw*h/ih),h,0,0,iw,ih,2,NULL,NULL,NULL);GdipDeleteGraphics(g);}
int ui_logo_w(int h){UINT iw=1,ih=1;if(img_logo){GdipGetImageWidth(img_logo,&iw);GdipGetImageHeight(img_logo,&ih);}return (int)((double)iw*h/ih);}

static void *rpath(int x,int y,int w,int h,int r){void *p;int d=r*2;GdipCreatePath(0,&p);if(r<1)r=1,d=2;
 GdipAddPathArcI(p,x,y,d,d,180,90);GdipAddPathArcI(p,x+w-d-1,y,d,d,270,90);GdipAddPathArcI(p,x+w-d-1,y+h-d-1,d,d,0,90);GdipAddPathArcI(p,x,y+h-d-1,d,d,90,90);GdipClosePathFigure(p);return p;}
void ui_round(HDC dc,int x,int y,int w,int h,int r,DWORD fill,DWORD line){
 void *g,*p,*b,*pen;if(GdipCreateFromHDC(dc,&g))return;GdipSetSmoothingMode(g,4);GdipSetPixelOffsetMode(g,4);p=rpath(x,y,w,h,r);
 if(fill>>24){GdipCreateSolidFill(fill,&b);GdipFillPath(g,b,p);GdipDeleteBrush(b);}
 if(line>>24){GdipCreatePen1(line,1.0f,2,&pen);GdipDrawPath(g,pen,p);GdipDeletePen(pen);}
 GdipDeletePath(p);GdipDeleteGraphics(g);}
void ui_dot(HDC dc,int x,int y,int d,DWORD fill){void *g,*b;if(GdipCreateFromHDC(dc,&g))return;GdipSetSmoothingMode(g,4);GdipCreateSolidFill(fill,&b);GdipFillEllipseI(g,b,x,y,d,d);GdipDeleteBrush(b);GdipDeleteGraphics(g);}

int ui_text(HDC dc,HFONT f,COLORREF c,int x,int y,const WCHAR *s,int spacing){SIZE z;HFONT o=SelectObject(dc,f);SetBkMode(dc,TRANSPARENT);SetTextColor(dc,c);SetTextCharacterExtra(dc,spacing);
 TextOutW(dc,x,y,s,(int)wcslen(s));GetTextExtentPoint32W(dc,s,(int)wcslen(s),&z);SetTextCharacterExtra(dc,0);SelectObject(dc,o);return z.cx;}
int ui_text_w(HDC dc,HFONT f,const WCHAR *s,int spacing){SIZE z;HFONT o=SelectObject(dc,f);SetTextCharacterExtra(dc,spacing);GetTextExtentPoint32W(dc,s,(int)wcslen(s),&z);SetTextCharacterExtra(dc,0);SelectObject(dc,o);return z.cx;}
int ui_text_box(HDC dc,HFONT f,COLORREF c,RECT r,const WCHAR *s,UINT flags,int spacing){HFONT o=SelectObject(dc,f);int h;SetBkMode(dc,TRANSPARENT);SetTextColor(dc,c);SetTextCharacterExtra(dc,spacing);
 h=DrawTextW(dc,s,-1,&r,flags|DT_NOPREFIX);SetTextCharacterExtra(dc,0);SelectObject(dc,o);return h;}
