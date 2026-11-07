/* AAO285 Classic (launcher for Windows XP SP3 .. 11) in the look of play.aao285.gg: photo background, glass panels,
   gold actions. Views: sign in -> servers + game files; Settings (same tabs and account keys as the web launcher:
   Video, Audio, Controls, Game & network, .ini files, Game files), saved to the account and used on every computer.
   Everything is painted here (ui.c); only text fields are real controls. Network calls run on worker threads. */
#include <windows.h>
#include <commctrl.h>
#include <commdlg.h>
#include <shlobj.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "app.h"
#include "ui.h"

extern char *g_account_ini[2];
#define T(en,plx) (pl?L##plx:L##en)
#define WM_APP_API (WM_APP+10)
#define IDC_CODE 101/* Enter in the sign-in code field */
enum{AT_ME=1,AT_LOGIN,AT_SERVERS,AT_SAVE,AT_LOGOUT,AT_INI,AT_STATS,AT_TRACKER,AT_BUG_SEND,AT_BUGS_MINE};
enum{V_LOGIN,V_HOME};
/* pages of the home view (left navigation, like play.aao285.gg: no Discord, XP's browser cannot open the site) */
enum{P_SERVERS,P_JACKET,P_TRACKER,P_HELP,P_BUG,P_N};
/* clickable regions, rebuilt on every paint */
enum{H_NONE,H_LOGIN,H_CODE,H_REGISTER,H_SITE,H_SETTINGS,H_ACCOUNT,H_SERVER,H_JOIN,H_REFRESH,H_INSTALL,H_PAUSE,H_REPAIR,H_FOLDER,
 H_CLOSESET,H_TAB,H_SEG,H_RANGE,H_CHECK,H_SELECT,H_INI_SAVE,H_INI_GAME,H_INI_FILE,H_INI_CLEAR,H_DEFAULTS,
 H_NAV,H_LANG,H_TRK_PREV,H_TRK_NEXT,H_TRK_ME,H_BUG_CAT,H_BUG_SEND,H_BUG_REFRESH,H_JACKET_REFRESH};
typedef struct{RECT r;int id,arg,arg2;}hit;
static hit hits[200];static int nhits;static int hover_id=-1,hover_arg=-1,hover_arg2=-1;

static HWND hw,hUser,hPass,hCode,hSrvPass,hIni[2],hBugTitle,hBugDesc,hBugSteps;static HBRUSH field_brush;static int pl,lang_set,view=V_LOGIN,set_open,tab,busy,page;
static char g_name[40];static WCHAR g_dir[MAX_PATH]=L"C:\\AAO285";static json *g_servers;static int sel_server,g_ready_files=-1,g_missing_files;static long long g_missing_bytes;
/* Personnel jacket (/api/stats/player/<name>), Tracker (/api/stats/tracker), bug reports (/api/bugs/mine) */
static json *g_stats,*g_tracker,*g_bugs;static int trk_page=1,trk_want=1,trk_busy,bug_cat,bug_busy;static void *g_avatar,*g_trk_av[25];static char g_trk_av_name[25][40];
static WCHAR g_bug_msg[300];static int bug_err;
static const char *BUG_CATS[8]={"crash","graphics","sound","controls","network","website","account","other"};
static const WCHAR *BUG_CATS_EN[8]={L"Game crash",L"Graphics",L"Sound",L"Controls",L"Network / servers",L"Launcher / website",L"Account",L"Other"};
static const WCHAR *BUG_CATS_PL[8]={L"Gra się wysypuje",L"Grafika",L"Dźwięk",L"Sterowanie",L"Sieć / serwery",L"Launcher / strona",L"Konto",L"Inne"};
static WCHAR g_status[400],g_auth_err[300],g_ini_msg[300];static int status_err,ini_err;static int game_state;/* 0 idle 1 starting 2 in game */
static int res_w[64],res_h[64],res_n;static int drag_row=-1;static RECT drag_rect;

/* ---- settings: the web launcher's keys for the Windows engine (launcher.js SETTINGS_TABS / DEFAULTS) ---- */
enum{S_DISPLAY,S_RES,S_TEX,S_BRIGHT,S_CONTRAST,S_GAMMA,S_MASTER,S_EFFECTS,S_MUSIC,S_SENS,S_INVERT,S_NET,S_N};
static const char *SKEY[S_N]={"displayMode","resolution","textureQuality","brightness","contrast","gamma","masterVolume","effectsVolume","musicVolume","mouseSensitivity","invertMouse","networkSpeed"};
static char sv[S_N][24];static double nv[S_N];
enum{R_SEG,R_RANGE,R_CHECK,R_SELECT};
typedef struct{int s,type,tab;const WCHAR *en,*pl,*hen,*hpl;double mn,mx,st;int fmt;int nopt;const char *ov[3];const WCHAR *oen[3],*opl[3];}srow;
static const srow ROWS[]={
 {S_DISPLAY,R_SEG,0,L"Display mode",L"Tryb wyświetlania",L"Auto starts the game full screen. Changes made in the game's own menu come back here.",L"Auto uruchamia grę na pełnym ekranie. Zmiany z menu gry wracają tutaj.",0,0,0,0,3,{"auto","window","fullscreen"},{L"Auto",L"Window",L"Fullscreen"},{L"Auto",L"Okno",L"Pełny ekran"}},
 {S_RES,R_SELECT,0,L"Game resolution",L"Rozdzielczość gry",L"Auto: your screen, at most Full HD. A size set in the game's menu comes back here.",L"Auto: Twój ekran, najwyżej Full HD. Rozmiar ustawiony w menu gry wraca tutaj.",0,0,0,0,0,{0},{0},{0}},
 {S_TEX,R_SEG,0,L"Texture quality",L"Jakość tekstur",L"Low and Medium load smaller textures (older graphics cards).",L"Niska i Średnia wczytują mniejsze tekstury (starsze karty graficzne).",0,0,0,0,3,{"low","medium","high"},{L"Low",L"Medium",L"High"},{L"Niska",L"Średnia",L"Wysoka"}},
 {S_BRIGHT,R_RANGE,0,L"Brightness",L"Jasność",L"Helps on dark maps and night missions.",L"Pomaga na ciemnych mapach i nocnych misjach.",.5,1.5,.05,2,0,{0},{0},{0}},
 {S_CONTRAST,R_RANGE,0,L"Contrast",L"Kontrast",L"How punchy the in-game image looks.",L"Jak wyrazisty jest obraz w grze.",.5,1.5,.05,2,0,{0},{0},{0}},
 {S_GAMMA,R_RANGE,0,L"Gamma",L"Gamma",L"Only the game window, not your monitor.",L"Tylko okno gry, nie Twój monitor.",.5,2.5,.05,2,0,{0},{0},{0}},
 {S_MASTER,R_RANGE,1,L"Master volume",L"Głośność ogólna",L"Above 1.0 the sound is amplified.",L"Powyżej 1.0 dźwięk jest wzmacniany.",0,2,.1,1,0,{0},{0},{0}},
 {S_EFFECTS,R_RANGE,1,L"Effects and weapons",L"Efekty i broń",L"Shots, footsteps, explosions and radio calls.",L"Strzały, kroki, wybuchy i komunikaty radiowe.",0,1,.05,9,0,{0},{0},{0}},
 {S_MUSIC,R_RANGE,1,L"Music",L"Muzyka",L"Music in menus and loading screens.",L"Muzyka w menu i na ekranach ładowania.",0,1,.05,9,0,{0},{0},{0}},
 {S_SENS,R_RANGE,2,L"Mouse sensitivity",L"Czułość myszy",L"The MouseSensitivity value from User.ini.",L"Wartość MouseSensitivity z User.ini.",.5,10,.1,1,0,{0},{0},{0}},
 {S_INVERT,R_CHECK,2,L"Invert Y axis",L"Odwróć oś Y",L"Moving the mouse up looks down.",L"Ruch myszy w górę patrzy w dół.",0,0,0,0,0,{0},{0},{0}},
 {S_NET,R_SEG,3,L"Network speed",L"Prędkość sieci",L"High sends more updates per second (ConfiguredInternetSpeed 20000).",L"Wysoka wysyła więcej aktualizacji na sekundę (ConfiguredInternetSpeed 20000).",0,0,0,0,2,{"standard","high"},{L"Standard",L"High"},{L"Standard",L"Wysoka"}}};
#define NROWS ((int)(sizeof ROWS/sizeof ROWS[0]))
static const WCHAR *TABS_EN[6]={L"VIDEO",L"AUDIO",L"CONTROLS",L"GAME & NETWORK",L".INI FILES",L"GAME FILES"};
static const WCHAR *TABS_PL[6]={L"OBRAZ",L"DŹWIĘK",L"STEROWANIE",L"GRA I SIEĆ",L"PLIKI .INI",L"PLIKI GRY"};

static void set_defaults(void){strcpy(sv[S_DISPLAY],"auto");strcpy(sv[S_RES],"auto");strcpy(sv[S_TEX],"high");strcpy(sv[S_NET],"standard");
 nv[S_BRIGHT]=nv[S_CONTRAST]=nv[S_GAMMA]=1;nv[S_MASTER]=nv[S_EFFECTS]=nv[S_MUSIC]=1;nv[S_SENS]=3;nv[S_INVERT]=0;}
static void settings_from(json *s){int i;if(!s)return;for(i=0;i<S_N;i++){json *v=json_get(s,SKEY[i]);if(!v)continue;
 if(v->type==J_STR)snprintf(sv[i],sizeof sv[i],"%s",v->s);else if(v->type==J_NUM||v->type==J_BOOL){double d=v->num;if(d!=d||d<-1e6||d>1e6)continue;/* a mad account value must not overflow the ini / display buffers */nv[i]=d;}}}

static void save_settings(void);
static void hide_bug_edits(void);
static void trk_fetch(int pg);
static void stats_fetch(void);
static void bugs_fetch(void);
/* launcher.js nativeSettings: the account settings as ini values for ArmyOps.exe */
static void push(game_start *g,int file,const char *sec,const char *key,const char *val){ini_set_t *s;if(g->nset>=40)return;s=&g->set[g->nset++];s->file=file;
 snprintf(s->section,sizeof s->section,"%s",sec);snprintf(s->key,sizeof s->key,"%s",key);snprintf(s->value,sizeof s->value,"%s",val);}
static double cl(double v,double a,double b){return v<a?a:v>b?b:v;}
/* launcher.js autoRes / resolveRes / resolveMode (0.2.0): 'auto' = the screen's real pixels fitted into 1920x1080
   (aspect kept), full screen. */
static void auto_res(int *w,int *h){DEVMODEW dm;int sw,sh;double k=1;memset(&dm,0,sizeof dm);dm.dmSize=sizeof dm;
 if(EnumDisplaySettingsW(NULL,ENUM_CURRENT_SETTINGS,&dm)){sw=dm.dmPelsWidth;sh=dm.dmPelsHeight;}else{sw=GetSystemMetrics(SM_CXSCREEN);sh=GetSystemMetrics(SM_CYSCREEN);}
 if(sw<640||sh<480){*w=1920;*h=1080;return;}
 if(1920.0/sw<k)k=1920.0/sw;if(1080.0/sh<k)k=1080.0/sh;*w=(int)(sw*k/2+.5)*2;*h=(int)(sh*k/2+.5)*2;}
static int res_eff(int *w,int *h){if(!strcmp(sv[S_RES],"ini"))return 0;if(!sv[S_RES][0]||!strcmp(sv[S_RES],"auto")){auto_res(w,h);return 1;}return sscanf(sv[S_RES],"%dx%d",w,h)==2;}
static int full_eff(void){return strcmp(sv[S_DISPLAY],"window")!=0;}
static void native_settings(game_start *g){const char *W="WinDrv.WindowsClient",*A="ALAudio.ALAudioSubsystem";char t[24];int w,h,i;
 push(g,0,W,"StartupFullscreen",full_eff()?"True":"False");
 if(res_eff(&w,&h)){const char *kx[3]={"WindowedViewportX","FullscreenViewportX","MenuViewportX"},*ky[3]={"WindowedViewportY","FullscreenViewportY","MenuViewportY"};
  for(i=0;i<3;i++){sprintf(t,"%d",w);push(g,0,W,kx[i],t);sprintf(t,"%d",h);push(g,0,W,ky[i],t);}}
 sprintf(t,"%.6f",cl(0.8*nv[S_BRIGHT],0,1));push(g,0,W,"Brightness",t);sprintf(t,"%.6f",cl(0.7*nv[S_CONTRAST],0,1));push(g,0,W,"Contrast",t);sprintf(t,"%.6f",cl(nv[S_GAMMA],.5,2.5));push(g,0,W,"Gamma",t);
 if(strcmp(sv[S_TEX],"high")){const char *lv=!strcmp(sv[S_TEX],"medium")?"Lower":"Low";const char *k[6]={"TextureDetailInterface","TextureDetailTerrain","TextureDetailWeaponSkin","TextureDetailPlayerSkin","TextureDetailWorld","TextureDetailRenderMap"};for(i=0;i<6;i++)push(g,0,W,k[i],lv);}
 /* always written: the account holds what the game had last time (settings_from_game reads the game's changes back) */
 sprintf(t,"%.6f",cl(nv[S_MASTER]*nv[S_EFFECTS],0,1));push(g,0,A,"SoundVolume",t);sprintf(t,"%.6f",cl(nv[S_MASTER]*nv[S_MUSIC],0,1));push(g,0,A,"MusicVolume",t);
 snprintf(t,sizeof t,"%.6f",cl(nv[S_SENS],0.01,100));push(g,1,"Engine.PlayerInput","MouseSensitivity",t);
 push(g,1,"Engine.PlayerInput","bInvertMouse",nv[S_INVERT]?"True":"False");
 push(g,1,"Engine.Player","ConfiguredInternetSpeed",!strcmp(sv[S_NET],"high")?"32768":"20000");/* like the web launcher: standard 20000, high 32768 (64-tick servers) */}

/* launcher.js settingsFromIni (0.2.0): what the player changed in the game's own menus (resolution, full screen, mouse,
   volumes, brightness / contrast / gamma) comes back into the launcher and the account after the game, so the next
   start (here, the Windows app or the browser) keeps it instead of writing the old values over it. */
static int ini_get(const char *text,const char *section,const char *key,char *out,int n){char head[96];const char *p=text;size_t hl,kl=strlen(key);int in=0;
 if(!text)return 0;snprintf(head,sizeof head,"[%s]",section);hl=strlen(head);
 while(*p){const char *eol=strchr(p,'\n');size_t ll=eol?(size_t)(eol-p):strlen(p);while(ll&&(p[ll-1]=='\r'||p[ll-1]==' '||p[ll-1]=='\t'))ll--;
  if(ll&&*p=='[')in=ll==hl&&!_strnicmp(p,head,hl);
  else if(in&&ll>kl&&!_strnicmp(p,key,kl)){const char *q=p+kl;while(*q==' '||*q=='\t')q++;
   if(*q=='='){int m=0;q++;while(*q==' '||*q=='\t')q++;while(q<p+ll&&m<n-1)out[m++]=*q++;out[m]=0;return 1;}}
  if(!eol)break;p=eol+1;}
 return 0;}
static int near_(double a,double b){return a-b<0.005&&b-a<0.005;}
static void settings_from_game(void){const char *A=g_account_ini[0],*U=g_account_ini[1],*W="WinDrv.WindowsClient",*AL="ALAudio.ALAudioSubsystem";char v[64],x[16],y[16];int ch=0,w,h;double d;
 if(!A&&!U)return;
 if(strcmp(sv[S_RES],"ini")&&ini_get(A,W,"StartupFullscreen",v,sizeof v)){int fs=!_stricmp(v,"true");
  if(ini_get(A,W,fs?"FullscreenViewportX":"WindowedViewportX",x,sizeof x)&&ini_get(A,W,fs?"FullscreenViewportY":"WindowedViewportY",y,sizeof y)){int gx=atoi(x),gy=atoi(y);
   if(gx>=320&&gx<=9999&&gy>=200&&gy<=9999&&!(res_eff(&w,&h)&&w==gx&&h==gy)){snprintf(sv[S_RES],sizeof sv[S_RES],"%dx%d",gx,gy);ch=1;}}
  if(fs!=full_eff()){strcpy(sv[S_DISPLAY],fs?"fullscreen":"window");ch=1;}}
 if(ini_get(U,"Engine.PlayerInput","MouseSensitivity",v,sizeof v)){d=atof(v);if(d>0&&d<=100&&!near_(d,nv[S_SENS])){nv[S_SENS]=(int)(d*100+.5)/100.0;ch=1;}}
 if(ini_get(U,"Engine.PlayerInput","bInvertMouse",v,sizeof v)&&(!_stricmp(v,"true")||!_stricmp(v,"false"))){int inv=!_stricmp(v,"true");if(inv!=(nv[S_INVERT]!=0)){nv[S_INVERT]=inv;ch=1;}}
 {double mv=nv[S_MASTER]>0?nv[S_MASTER]:1;
  if(ini_get(A,AL,"SoundVolume",v,sizeof v)){d=atof(v);if(d>=0&&d<=1&&!near_(d,cl(mv*nv[S_EFFECTS],0,1))){nv[S_EFFECTS]=(int)(cl(d/mv,0,1)*100+.5)/100.0;ch=1;}}
  if(ini_get(A,AL,"MusicVolume",v,sizeof v)){d=atof(v);if(d>=0&&d<=1&&!near_(d,cl(mv*nv[S_MUSIC],0,1))){nv[S_MUSIC]=(int)(cl(d/mv,0,1)*100+.5)/100.0;ch=1;}}}
 if(ini_get(A,W,"Brightness",v,sizeof v)){d=atof(v);if(d>=0&&d<=1&&!near_(d,cl(0.8*nv[S_BRIGHT],0,1))){nv[S_BRIGHT]=(int)(d/0.8*100+.5)/100.0;ch=1;}}
 if(ini_get(A,W,"Contrast",v,sizeof v)){d=atof(v);if(d>=0&&d<=1&&!near_(d,cl(0.7*nv[S_CONTRAST],0,1))){nv[S_CONTRAST]=(int)(d/0.7*100+.5)/100.0;ch=1;}}
 if(ini_get(A,W,"Gamma",v,sizeof v)){d=atof(v);if(d>=.5&&d<=2.5&&!near_(d,nv[S_GAMMA])){nv[S_GAMMA]=(int)(d*100+.5)/100.0;ch=1;}}
 if(ch){log_line("settings changed in the game came back into the launcher");save_settings();}}

/* ---- async API ---- */
typedef struct{int tag,st;json *j;char err[200];}ares;
typedef struct{int tag;char path[160];char *body;}areq;
static DWORD WINAPI athread(LPVOID p){areq *q=p;ares *o=calloc(1,sizeof *o);o->tag=q->tag;o->j=api(q->path,q->body,&o->st,o->err,sizeof o->err);
 if(q->body){SecureZeroMemory(q->body,strlen(q->body));free(q->body);}free(q);PostMessageW(hw,WM_APP_API,0,(LPARAM)o);return 0;}
static void async(int tag,const char *path,const char *body){areq *q=calloc(1,sizeof *q);q->tag=tag;snprintf(q->path,sizeof q->path,"%s",path);q->body=body?_strdup(body):NULL;CloseHandle(CreateThread(NULL,0,athread,q,0,NULL));}

static void cfg_path(WCHAR *p){app_dir(p,MAX_PATH);wcscat(p,L"\\settings.txt");}
static void save_cfg(void){WCHAR p[MAX_PATH];char d[MAX_PATH*3],t[1200];w2u(g_dir,d,sizeof d);snprintf(t,sizeof t,"dir=%s\nlang=%s\n",d,lang_set?(pl?"pl":"en"):"");cfg_path(p);write_file(p,t,strlen(t));}
static void load_cfg(void){WCHAR p[MAX_PATH];char *t,*l;cfg_path(p);t=read_file(p,NULL);if(!t)return;
 for(l=t;l&&*l;){char *nx=strchr(l,'\n');if(nx)*nx++=0;{char *e=l+strlen(l);while(e>l&&e[-1]=='\r')*--e=0;}if(!strncmp(l,"dir=",4)&&l[4])u2w(l+4,g_dir,MAX_PATH);
  if(!strncmp(l,"lang=",5)&&l[5]){pl=!strcmp(l+5,"pl");lang_set=1;}l=nx;}free(t);}
static void set_title(void){SetWindowTextW(hw,pl?L"AAO285 Classic - launcher America's Army 2.8.5":L"AAO285 Classic - America's Army 2.8.5 launcher");}
static void session_path(WCHAR *p){app_dir(p,MAX_PATH);wcscat(p,L"\\session.bin");}
static void save_session(void){WCHAR p[MAX_PATH];DATA_BLOB in,out;session_path(p);if(!g_cookie[0]){DeleteFileW(p);return;}in.pbData=(BYTE*)g_cookie;in.cbData=(DWORD)strlen(g_cookie);
 if(CryptProtectData(&in,L"AAO285",NULL,NULL,NULL,CRYPTPROTECT_UI_FORBIDDEN,&out)){write_file(p,out.pbData,out.cbData);LocalFree(out.pbData);}}
static void load_session(void){WCHAR p[MAX_PATH];size_t n;char *d;DATA_BLOB in,out;session_path(p);d=read_file(p,&n);if(!d)return;
 in.pbData=(BYTE*)d;in.cbData=(DWORD)n;if(CryptUnprotectData(&in,NULL,NULL,NULL,NULL,CRYPTPROTECT_UI_FORBIDDEN,&out)){if(out.cbData<sizeof g_cookie-1){memcpy(g_cookie,out.pbData,out.cbData);g_cookie[out.cbData]=0;}LocalFree(out.pbData);}free(d);}

static void set_status(const WCHAR *s,int err){wcsncpy(g_status,s,399);g_status[399]=0;status_err=err;InvalidateRect(hw,NULL,FALSE);}
static void set_status_u(const char *s,int err){WCHAR w[400];u2w(s,w,400);set_status(w,err);}
static void fmt_bytes(WCHAR *o,int n,long long b){if(b>=1000000000)_snwprintf(o,n,L"%.2f GB",b/1e9);else _snwprintf(o,n,L"%.0f MB",b/1e6);}
static void refresh_files(void){int c;g_missing_bytes=files_missing_bytes(g_dir,&c);g_missing_files=c;g_ready_files=c<0?-1:c==0;InvalidateRect(hw,NULL,FALSE);}

static void save_settings_soon(void){SetTimer(hw,3,700,NULL);}
static void save_settings(void){sb b={0};int i;sb_add(&b,"{");
 for(i=0;i<S_N;i++){if(i)sb_add(&b,",");sb_esc(&b,SKEY[i]);sb_add(&b,":");
  if(i==S_DISPLAY||i==S_RES||i==S_TEX||i==S_NET)sb_esc(&b,sv[i]);else if(i==S_INVERT)sb_add(&b,nv[i]?"true":"false");else sb_fmt(&b,"%.4g",nv[i]);}
 sb_add(&b,"}");if(g_name[0])async(AT_SAVE,"/api/settings",b.s);free(b.s);}

/* ---- child text fields ---- */
static WNDPROC edit_proc;
static LRESULT CALLBACK edit_sub(HWND h,UINT m,WPARAM w,LPARAM l){
 if(m==WM_KEYDOWN&&w==VK_RETURN&&(h==hUser||h==hPass)){PostMessageW(hw,WM_COMMAND,IDOK,0);return 0;}
 if(m==WM_KEYDOWN&&w==VK_RETURN&&h==hCode){PostMessageW(hw,WM_COMMAND,IDC_CODE,0);return 0;}
 if(m==WM_CHAR&&w==VK_RETURN&&(h==hUser||h==hPass||h==hCode))return 0;
 if(m==WM_KEYDOWN&&w=='A'&&GetKeyState(VK_CONTROL)<0){SendMessageW(h,EM_SETSEL,0,-1);return 0;}
 if(m==WM_SETFOCUS||m==WM_KILLFOCUS)InvalidateRect(hw,NULL,FALSE);
 return CallWindowProcW(edit_proc,h,m,w,l);}
static HWND mkedit2(DWORD st,HFONT f){HWND e=CreateWindowExW(0,L"EDIT",L"",WS_CHILD|WS_TABSTOP|(st&ES_MULTILINE?0:ES_AUTOHSCROLL)|st,0,0,10,10,hw,NULL,GetModuleHandleW(NULL),NULL);
 SendMessageW(e,WM_SETFONT,(WPARAM)f,TRUE);edit_proc=(WNDPROC)SetWindowLongPtrW(e,GWLP_WNDPROC,(LONG_PTR)edit_sub);return e;}
static HWND mkedit(DWORD st){HWND e=CreateWindowExW(0,L"EDIT",L"",WS_CHILD|WS_TABSTOP|ES_AUTOHSCROLL|st,0,0,10,10,hw,NULL,GetModuleHandleW(NULL),NULL);
 SendMessageW(e,WM_SETFONT,(WPARAM)(st&ES_MULTILINE?F_MONO:F_BODY),TRUE);edit_proc=(WNDPROC)SetWindowLongPtrW(e,GWLP_WNDPROC,(LONG_PTR)edit_sub);return e;}
static void place(HWND e,int x,int y,int w,int h,int show){if(show){MoveWindow(e,x,y,w,h,FALSE);if(!IsWindowVisible(e))ShowWindow(e,SW_SHOWNA);}else if(IsWindowVisible(e))ShowWindow(e,SW_HIDE);}

/* ---- drawing ---- */
static void add_hit(int x,int y,int w,int h,int id,int arg,int arg2){if(nhits<200){hits[nhits].r.left=x;hits[nhits].r.top=y;hits[nhits].r.right=x+w;hits[nhits].r.bottom=y+h;hits[nhits].id=id;hits[nhits].arg=arg;hits[nhits].arg2=arg2;nhits++;}}
static int hov(int id,int arg,int arg2){return hover_id==id&&hover_arg==arg&&hover_arg2==arg2;}
/* kind 0 gold, 1 outline, 2 glass; disabled: dim */
static void button(HDC dc,int x,int y,int w,int h,const WCHAR *t,int kind,int id,int arg,int disabled,HFONT f){
 int hv=!disabled&&hov(id,arg,0);DWORD fill,line=0;COLORREF tc;int sp=f==F_BTNL?4:2;
 if(kind==0){fill=disabled?0x55D9A441:hv?A_GOLD_HI:A_GOLD;tc=disabled?RGB(60,52,36):C_ONGOLD;}
 else if(kind==1){fill=hv?0x1AFFFFFF:0x0AFFFFFF;line=0x33FFFFFF;tc=disabled?C_MUTED:C_TEXT;}
 else{fill=hv?0xE0202328:A_GLASS_SOFT;tc=disabled?C_MUTED:C_GOLDT;}
 ui_round(dc,x,y,w,h,6,fill,line);
 {int tw=ui_text_w(dc,f,t,sp);SIZE z;HFONT o=SelectObject(dc,f);GetTextExtentPoint32W(dc,L"A",1,&z);SelectObject(dc,o);ui_text(dc,f,tc,x+(w-tw)/2,y+(h-z.cy)/2,t,sp);}
 if(!disabled)add_hit(x,y,w,h,id,arg,0);}
static void label(HDC dc,int x,int y,const WCHAR *t,COLORREF c){ui_text(dc,F_LABEL,c,x,y,t,2);}
static void field(HDC dc,HWND e,int x,int y,int w,int h,int multi){int f=GetFocus()==e;ui_round(dc,x,y,w,h,6,A_FIELD,f?A_GOLD:A_FIELD_EDGE);
 if(multi)place(e,x+8,y+8,w-16,h-16,1);else place(e,x+12,y+(h-20)/2,w-24,20,1);}
static void tag(HDC dc,int x,int y,const WCHAR *t,COLORREF c,DWORD bg){int w=ui_text_w(dc,F_LABEL,t,2)+14;ui_round(dc,x,y,w,20,3,bg,0);ui_text(dc,F_LABEL,c,x+7,y+2,t,2);}
static int tag_w(HDC dc,const WCHAR *t){return ui_text_w(dc,F_LABEL,t,2)+14;}

static void draw_login(HDC dc,int W,int H){
 int cw=460,ch=548,x=(W-cw)/2,y=(H-ch)/2+30,yy;RECT r;if(y<80)y=80;
 ui_round(dc,x,y,cw,ch,10,A_GLASS,A_EDGE);
 ui_text(dc,F_TITLE,C_TEXT,x+36,y+30,T("SIGN IN TO PLAY","ZALOGUJ SIĘ, ABY GRAĆ"),1);
 ui_round(dc,x+36,y+88,cw-72,62,6,A_TILE,0);
 r.left=x+50;r.top=y+98;r.right=x+cw-50;r.bottom=y+146;
 ui_text_box(dc,F_BODY,C_BODY,r,T("Player accounts live on our own server. Old americasarmy.com accounts no longer work: those servers are gone.","Konta graczy działają na naszym własnym serwerze. Stare konta americasarmy.com nie zadziałają, bo tamte serwery już nie istnieją."),DT_WORDBREAK,0);
 yy=y+162;label(dc,x+36,yy,T("ACCOUNT NAME","NAZWA GRACZA"),C_MUTED);field(dc,hUser,x+36,yy+22,cw-72,44,0);
 yy+=82;label(dc,x+36,yy,T("PASSWORD","HASŁO"),C_MUTED);field(dc,hPass,x+36,yy+22,cw-72,44,0);
 yy+=78;if(g_auth_err[0]){r.left=x+36;r.top=yy;r.right=x+cw-36;r.bottom=yy+20;ui_text_box(dc,F_BODY,C_RED,r,g_auth_err,DT_END_ELLIPSIS|DT_SINGLELINE,0);}
 yy+=24;button(dc,x+36,yy,cw-72,50,busy?T("SIGNING IN...","LOGOWANIE..."):T("SIGN IN AND PLAY","ZALOGUJ I GRAJ"),0,H_LOGIN,0,busy,F_BTN);
 yy+=58;{const WCHAR *a=T("No account yet? Create one on play.aao285.gg","Nie masz konta? Załóż je na play.aao285.gg");int aw=ui_text_w(dc,F_BODY,a,0);
  ui_text(dc,F_BODY,hov(H_REGISTER,0,0)?C_GOLD:C_GOLDT,x+(cw-aw)/2,yy,a,0);add_hit(x+(cw-aw)/2,yy,aw,18,H_REGISTER,0,0);}
 /* Google/Discord accounts have no password: a one-time code from play.aao285.gg (POST /api/login-code/redeem) */
 yy+=30;label(dc,x+36,yy,T("OR SIGN IN WITH A CODE","LUB ZALOGUJ KODEM"),C_MUTED);field(dc,hCode,x+36,yy+22,cw-72-200-12,44,0);
 button(dc,x+cw-36-200,yy+22,200,44,T("SIGN IN WITH CODE","ZALOGUJ KODEM"),1,H_CODE,0,busy,F_BTN);
 r.left=x+36;r.top=yy+72;r.right=x+cw-36;r.bottom=y+ch-6;
 ui_text_box(dc,F_SMALL,C_MUTED,r,T("Google or Discord account? Get a code on play.aao285.gg (Edit profile or Downloads). It works once, for 10 minutes.","Konto z Google lub Discord? Weź kod na play.aao285.gg (Edytuj profil lub Pobieranie). Działa raz, przez 10 minut."),DT_WORDBREAK|DT_CENTER,0);
 place(hSrvPass,0,0,0,0,0);place(hIni[0],0,0,0,0,0);place(hIni[1],0,0,0,0,0);hide_bug_edits();}

static json *server_at(int i){json *s=json_get(g_servers,"servers"),*c;int k=0;for(c=s?s->child:NULL;c;c=c->next){if(!json_str(json_get(c,"nativeAddress"),NULL))continue;if(k++==i)return c;}return NULL;}
static int server_count(void){int n=0;while(server_at(n))n++;return n;}
static const WCHAR *class_text(const char *cls){return !strcmp(cls,"official")?T("OFFICIAL","OFICJALNY"):!strcmp(cls,"authorized")?T("AUTHORIZED","AUTORYZOWANY"):!strcmp(cls,"modded")?L"MODDED":T("UNAUTHORIZED","NIEAUTORYZOWANY");}
static void class_tags(HDC dc,int x,int y,json *s,int both){const char *cls=json_str(json_get(s,"class"),"");int off=!strcmp(cls,"official"),tr=json_true(json_get(s,"tracked"));const WCHAR *ct=class_text(cls);
 tag(dc,x,y,ct,off?C_GOLD:!strcmp(cls,"authorized")?C_TEXT:C_MUTED,off?0x26D9A441:0x14FFFFFF);
 if(both)tag(dc,x+tag_w(dc,ct)+8,y,tr?L"TRACKED":L"NON-TRACKED",tr?C_ONLINE:C_MUTED,tr?0x26A3BF6B:0x14FFFFFF);}

/* ---- pictures: map thumbnails and flags from play.aao285.gg (launcher.js mapThumbKey / flagImg) ---- */
static const char *MAP_THUMBS[]={"border","bridge","bridge-crossing","bridge-se","collapsed-tunnel","dusk","es2-border","es2-bridge","esl-dusk","fls","fls-assault","headquarters-raid","hq-raid","insurgent-camp","interdiction","jrtc-farm","jrtc-farm-raid","mountain-ambush","mountain-pass","mountain-pass-se","mout-mckenna","pipeline","pipeline-sf","pool-day","radio-tower","river-basin","river-village","rummage","sf-arctic","sf-blizzard","sf-courtyard","sf-csar","sf-dockside","sf-extraction","sf-floodgate","sf-hospital","sf-hospital-se","sf-oasis","sf-old-town","sf-pcr","sf-pipeline","sf-recon","sf-refinery","sf-sandstorm","sf-snake-plain","sf-taiga","sf-village","sf-water-treatment","smu-gh-rivervillage","smu-gh-sffloodgate","smu-gh-sfoldtown","smu-gh-sfrefinery","steamroller","swamp-raid","tunnel","urban-assault","weapons-cache","weapons-cache-se","woodland-outpost",NULL};
static const char *MAP_ALIAS[][2]={{"headquarters-raid","hq-raid"},{"jrtc-farm-raid","jrtc-farm"},{"fls-assault","fls"},{"bridge-se","bridge"},{"bridge-crossing-se","bridge-crossing"},{"mountain-pass-se","mountain-pass"},{"weapons-cache-se","weapons-cache"},{"urban-assault-se","urban-assault"},{"sf-hospital-se","sf-hospital"},{"sf-hospital-hostage-rescue","sf-hospital"},{"tunnel","collapsed-tunnel"},{NULL,NULL}};
static void slug(const char *m,char *o,int n){int i=0,dash=0;for(;*m&&i<n-1;m++){char c=*m;if(c>='A'&&c<='Z')c+=32;if((c>='a'&&c<='z')||(c>='0'&&c<='9')){o[i++]=c;dash=0;}else if(i&&!dash){o[i++]='-';dash=1;}}if(i&&o[i-1]=='-')i--;o[i]=0;}
static int thumb_has(const char *k){int i;for(i=0;MAP_THUMBS[i];i++)if(!strcmp(MAP_THUMBS[i],k))return 1;return 0;}
static const char *thumb_key(const char *k){int i;if(thumb_has(k))return k;for(i=0;MAP_ALIAS[i][0];i++)if(!strcmp(MAP_ALIAS[i][0],k)&&thumb_has(MAP_ALIAS[i][1]))return MAP_ALIAS[i][1];return NULL;}
static void *map_thumb(const char *map){char k[80],b[80],url[200];const char *r,*m=map;size_t n;if(!map||!*map)return NULL;
 slug(map,k,80);r=thumb_key(k);
 if(!r){if(!_strnicmp(m,"SMU GH ",7))m+=7;else if(!_strnicmp(m,"ESL ",4))m+=4;else if(*m=='['){const char *e=strchr(m,']');if(e)m=e+1;}while(*m==' ')m++;slug(m,b,80);r=thumb_key(b);
  if(!r){n=strlen(b);if(n>3&&!strcmp(b+n-3,"-se")){b[n-3]=0;if(thumb_has(b))r=b;}}}
 if(!r)return NULL;snprintf(url,sizeof url,"%s/launcher/assets/maps/%s.jpg",g_origin,r);return img_url(url);}
static void *flag_img(const char *cc){char url[200],c[3];if(!cc||strlen(cc)!=2)return NULL;c[0]=(char)(cc[0]|32);c[1]=(char)(cc[1]|32);c[2]=0;snprintf(url,sizeof url,"%s/launcher/assets/flags/png/%s.png",g_origin,c);return img_url(url);}
static void flag(HDC dc,int x,int y,const char *cc){void *f=flag_img(cc);if(f)img_draw(dc,f,x,y,20,14,2);else ui_round(dc,x,y,20,14,2,0x30FFFFFF,0);}
/* the photo box with a dark veil at the bottom (text sits on it) */
static void picture(HDC dc,void *img,int x,int y,int w,int h,int r){ui_round(dc,x,y,w,h,r,0xFF0E1013,0);if(img)img_draw(dc,img,x,y,w,h,r);else{const WCHAR *t=L"AA";int tw=ui_text_w(dc,F_BTN,t,2);ui_text(dc,F_BTN,RGB(60,66,74),x+(w-tw)/2,y+(h-20)/2,t,2);}}
static void num(char *o,int n,double v,int dec){if(dec==0)snprintf(o,n,"%.0f",v);else snprintf(o,n,"%.*f",dec,v);}
static void ago_text(WCHAR *o,int n,double at){double d=(double)time(NULL)-at;if(at<=0){wcsncpy(o,L"-",n);return;}
 if(d<90)wcsncpy(o,T("just now","przed chwilą"),n);else if(d<5400)_snwprintf(o,n,T("%d min ago","%d min temu"),(int)(d/60));else if(d<129600)_snwprintf(o,n,T("%d h ago","%d godz. temu"),(int)(d/3600));else _snwprintf(o,n,T("%d days ago","%d dni temu"),(int)(d/86400));}

static void top_bar(HDC dc,int W){
 int x=W-24,lh=38;ui_logo(dc,24,17,lh);
 x-=150;button(dc,x,20,150,34,L"PLAY.AAO285.GG",2,H_SITE,0,0,F_BTN);
 if(view==V_HOME){WCHAR n[40],ini[2]={0},rk[80]=L"";int nw,cw2;json *r=json_get(json_get(g_stats,"stats"),"rank");u2w(g_name,n,40);ini[0]=n[0]?n[0]:L'?';CharUpperW(ini);
  if(r){char t[80];snprintf(t,sizeof t,"%s · %s",json_str(json_get(r,"abbr"),""),json_str(json_get(r,"name"),""));u2w(t,rk,80);}
  x-=10+130;button(dc,x,20,130,34,T("SETTINGS","USTAWIENIA"),2,H_SETTINGS,0,0,F_BTN);
  nw=ui_text_w(dc,F_BODYB,n,0);{int rw2=rk[0]?ui_text_w(dc,F_SMALL,rk,0):0;if(rw2>nw)nw=rw2;}cw2=nw+60;x-=10+cw2;
  ui_round(dc,x,16,cw2,42,6,hov(H_ACCOUNT,0,0)?0xE0202328:A_GLASS_SOFT,0);
  if(g_avatar)img_draw(dc,g_avatar,x+5,21,32,32,16);else{ui_round(dc,x+5,21,32,32,16,0xFF4B5A2E,0);{int cw=ui_text_w(dc,F_BTN,ini,0);ui_text(dc,F_BTN,RGB(238,242,228),x+5+(32-cw)/2,25,ini,0);}}
  ui_text(dc,F_BODYB,C_TEXT,x+44,rk[0]?20:28,n,0);if(rk[0])ui_text(dc,F_SMALL,C_GOLDT,x+44,38,rk,0);add_hit(x,16,cw2,42,H_ACCOUNT,0,0);}
 /* language: EN | PL (saved in settings.txt) */
 x-=10+76;ui_round(dc,x,20,76,34,6,0x8008090B,0);
 {int k;for(k=0;k<2;k++){int a=(k==1)==(pl!=0);if(a)ui_round(dc,x+3+k*35,23,35,28,5,0x24FFFFFF,0);ui_text(dc,F_BTN,a?C_TEXT:hov(H_LANG,k,0)?C_TEXT2:C_MUTED,x+3+k*35+7,27,k?L"PL":L"EN",2);add_hit(x+3+k*35,23,35,28,H_LANG,k,0);}}}

/* left navigation (play.aao285.gg menu without Discord) */
static void nav(HDC dc,int x,int y,int w,int h){
 const WCHAR *it[P_N]={T("SERVERS","SERWERY"),T("PERSONNEL JACKET","TECZKA"),L"TRACKER",T("HELP","POMOC"),T("REPORT A BUG","ZGŁOŚ BŁĄD")};int i;
 ui_round(dc,x,y,w,h,10,A_GLASS,A_EDGE);
 for(i=0;i<P_N;i++){int iy=y+14+i*44,act=i==page;ui_round(dc,x+10,iy,w-20,38,6,act?0x24FFFFFF:hov(H_NAV,i,0)?0x10FFFFFF:0,0);
  if(act)ui_round(dc,x+10,iy+8,3,22,1,A_GOLD,0);ui_text(dc,F_BTN,act?C_TEXT:C_MUTED,x+26,iy+8,it[i],2);add_hit(x+10,iy,w-20,38,H_NAV,i,0);}
 {RECT r;r.left=x+12;r.right=x+w-12;r.top=y+h-44;r.bottom=y+h-8;ui_text_box(dc,F_SMALL,RGB(110,117,125),r,L"AAO285 Classic v" APP_VERSION,DT_CENTER|DT_WORDBREAK,0);}}

/* bottom bar: status on the left (label, text, short progress bar), four equal buttons on the right */
static void files_panel(HDC dc,int x,int y,int w,int h){
 WCHAR t[400],a[40],b[40],s[40];RECT r;int bw=126,gap=8,bx=x+w-16-4*bw-3*gap,by=y+(h-36)/2,pw=360;
 ui_round(dc,x,y,w,h,10,A_GLASS,A_EDGE);
 label(dc,x+20,y+10,T("GAME FILES","PLIKI GRY"),C_GOLD);
 if(g_inst.running){fmt_bytes(a,40,g_inst.done);fmt_bytes(b,40,g_inst.total);fmt_bytes(s,40,(long long)g_inst.speed);
  _snwprintf(t,400,T("%s of %s · %s/s · %d / %d files","%s z %s · %s/s · %d / %d plików"),a,b,s,g_inst.files_done,g_inst.files);}
 else if(g_ready_files<0)wcscpy(t,T("Loading the file list from play.aao285.gg...","Wczytywanie listy plików z play.aao285.gg..."));
 else if(g_ready_files)_snwprintf(t,400,T("Installed in %s","Zainstalowane w %s"),g_dir);
 else{fmt_bytes(a,40,g_missing_bytes);_snwprintf(t,400,T("%d files to download (%s) into %s","%d plików do pobrania (%s) do %s"),g_missing_files,a,g_dir);}
 r.left=x+20;r.top=y+28;r.right=bx-24;r.bottom=y+48;ui_text_box(dc,F_BODY,C_TEXT2,r,t,DT_SINGLELINE|DT_PATH_ELLIPSIS,0);
 {double f=g_inst.running&&g_inst.total?(double)g_inst.done/g_inst.total:g_ready_files==1?1:0;int py=y+h-18;if(pw>bx-24-(x+20))pw=bx-24-(x+20);
  ui_round(dc,x+20,py,pw,6,3,0xFF08090B,0);if(f>0)ui_round(dc,x+20,py,(int)(pw*f)<6?6:(int)(pw*f),6,3,A_GOLD,0);
  if(g_inst.running){WCHAR pc[16];_snwprintf(pc,16,L"%d%%",(int)(f*100));ui_text(dc,F_SMALL,C_MUTED,x+20+pw+10,py-5,pc,0);}}
 {const WCHAR *bt[4]={g_inst.running?T("INSTALLING","INSTALUJĘ"):T("INSTALL","INSTALUJ"),T("PAUSE","WSTRZYMAJ"),T("CHECK FILES","SPRAWDŹ PLIKI"),T("FOLDER...","FOLDER...")};
  button(dc,bx,by,bw,36,bt[0],g_ready_files==1?1:0,H_INSTALL,0,g_inst.running||g_ready_files!=0,F_BTN);bx+=bw+gap;
  button(dc,bx,by,bw,36,bt[1],1,H_PAUSE,0,!g_inst.running,F_BTN);bx+=bw+gap;
  button(dc,bx,by,bw,36,bt[2],1,H_REPAIR,0,g_inst.running||g_ready_files<0,F_BTN);bx+=bw+gap;
  button(dc,bx,by,bw,36,bt[3],1,H_FOLDER,0,g_inst.running,F_BTN);}}

static void draw_servers(HDC dc,int cx,int cy,int cw,int ch){
 int rw=300,lw=cw-rw-12,n=server_count(),i,rx=cx+lw+12;json *cur;RECT r;
 ui_round(dc,cx,cy,lw,ch,10,A_GLASS,A_EDGE);
 ui_text(dc,F_MAP,C_TEXT,cx+20,cy+14,T("SERVERS","SERWERY"),1);
 button(dc,cx+lw-20-110,cy+16,110,32,T("REFRESH","ODŚWIEŻ"),1,H_REFRESH,0,0,F_BTN);
 {int c0=cx+20,c1=cx+20+98,c2=cx+20+(int)((lw-40)*0.50),c3=cx+20+(int)((lw-40)*0.66),c4=cx+20+(int)((lw-40)*0.77),c5=cx+20+(int)((lw-40)*0.89);
  label(dc,c1,cy+58,T("SERVER","SERWER"),C_MUTED);label(dc,c2,cy+58,T("MAP","MAPA"),C_MUTED);label(dc,c3,cy+58,T("PLAYERS","GRACZE"),C_MUTED);label(dc,c4,cy+58,T("CLASS","KLASA"),C_MUTED);label(dc,c5,cy+58,T("STATS","STATYSTYKI"),C_MUTED);
  for(i=0;i<n;i++){json *s=server_at(i);int ry=cy+80+i*58,sel=i==sel_server;WCHAR w[200];char pc[32];if(ry+52>cy+ch-10)break;
   ui_round(dc,cx+10,ry,lw-20,52,6,sel?A_TILE_HI:hov(H_SERVER,i,0)?0x12FFFFFF:A_TILE,sel?0x66D9A441:0);
   if(sel)ui_round(dc,cx+10,ry+10,3,32,1,A_GOLD,0);
   picture(dc,map_thumb(json_str(json_get(s,"map"),"")),c0,ry+7,74,38,4);
   flag(dc,c1,ry+12,json_str(json_get(s,"country"),""));
   u2w(json_str(json_get(s,"name"),"?"),w,200);r.left=c1+26;r.top=ry+9;r.right=c2-10;r.bottom=ry+27;ui_text_box(dc,F_BODYB,C_TEXT,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,0);
   if(json_true(json_get(s,"password")))label(dc,c1,ry+29,T("PASSWORD","HASŁO"),C_MUTED);
   else{int np=(int)json_num(json_get(s,"players"),0);WCHAR q[60];_snwprintf(q,60,np==1?T("%d player online","%d gracz online"):np>0?T("%d players online","%d graczy online"):T("Empty: be the first","Pusty: bądź pierwszy"),np);ui_text(dc,F_SMALL,np>0?C_ONLINE:C_MUTED,c1,ry+30,q,0);}
   u2w(json_str(json_get(s,"map"),""),w,200);CharUpperW(w);r.left=c2;r.right=c3-8;r.top=ry+14;r.bottom=ry+40;ui_text_box(dc,F_BTN,C_TEXT2,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,1);
   snprintf(pc,sizeof pc,"%d / %d",(int)json_num(json_get(s,"players"),0),(int)json_num(json_get(s,"maxPlayers"),0));u2w(pc,w,40);ui_text(dc,F_MONO,json_num(json_get(s,"players"),0)>0?C_ONLINE:C_TEXT2,c3,ry+17,w,0);
   class_tags(dc,c4,ry+16,s,0);
   {int tr=json_true(json_get(s,"tracked"));tag(dc,c5,ry+16,tr?L"TRACKED":L"NON-TRACKED",tr?C_ONLINE:C_MUTED,tr?0x26A3BF6B:0x14FFFFFF);}
   add_hit(cx+10,ry,lw-20,52,H_SERVER,i,0);}
  if(!n){r.left=cx+20;r.top=cy+90;r.right=cx+lw-20;r.bottom=cy+150;ui_text_box(dc,F_BODY,C_MUTED,r,g_servers?T("No server for the PC game is online right now.","Żaden serwer dla gry PC nie jest teraz online."):T("Loading the server list...","Wczytywanie listy serwerów..."),DT_WORDBREAK,0);}}
 /* selected server + join */
 ui_round(dc,rx,cy,rw,ch,10,A_GLASS,A_EDGE);cur=server_at(sel_server);
 {int y=cy+16,pw=cur&&json_true(json_get(cur,"password")),can,ph=(rw-32)*9/16;WCHAR w[200];char pc[40];
  picture(dc,cur?map_thumb(json_str(json_get(cur,"map"),"")):NULL,rx+16,y,rw-32,ph,8);y+=ph+14;
  label(dc,rx+20,y,T("SELECTED SERVER","WYBRANY SERWER"),C_MUTED);y+=20;
  if(cur){u2w(json_str(json_get(cur,"map"),""),w,200);CharUpperW(w);r.left=rx+20;r.top=y;r.right=rx+rw-20;r.bottom=y+36;ui_text_box(dc,F_TITLE,C_TEXT,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,1);y+=40;
   flag(dc,rx+20,y+2,json_str(json_get(cur,"country"),""));u2w(json_str(json_get(cur,"name"),""),w,200);r.left=rx+46;r.top=y;r.bottom=y+36;ui_text_box(dc,F_BODY,C_TEXT2,r,w,DT_WORDBREAK|DT_END_ELLIPSIS,0);y+=40;
   snprintf(pc,sizeof pc,"%d / %d",(int)json_num(json_get(cur,"players"),0),(int)json_num(json_get(cur,"maxPlayers"),0));u2w(pc,w,40);{int tw=ui_text(dc,F_MONO,C_TEXT,rx+20,y,w,0);ui_text(dc,F_BODY,C_MUTED,rx+28+tw,y,T("players","graczy"),0);}y+=26;
   class_tags(dc,rx+20,y,cur,1);y+=30;}
  else{r.left=rx+20;r.top=y;r.right=rx+rw-20;r.bottom=y+60;ui_text_box(dc,F_BODY,C_MUTED,r,T("Pick a server on the left.","Wybierz serwer z listy."),DT_WORDBREAK,0);y+=60;}
  if(pw){label(dc,rx+20,y,T("SERVER PASSWORD","HASŁO SERWERA"),C_MUTED);field(dc,hSrvPass,rx+20,y+20,rw-40,36,0);y+=64;}else place(hSrvPass,0,0,0,0,0);
  can=cur&&g_name[0]&&g_ready_files==1&&!game_running()&&!g_inst.running;
  {int jy=cy+ch-16-56;if(jy<y+22)jy=y+22;
   button(dc,rx+16,jy,rw-32,56,game_state==2?T("IN GAME","W GRZE"):game_state==1?T("STARTING...","URUCHAMIANIE..."):T("JOIN GAME","DOŁĄCZ DO GRY"),0,H_JOIN,0,!can,F_BTNL);
   if(!can&&!game_running()){const WCHAR *why=!cur?L"":g_ready_files!=1?T("Install the game files first (below).","Najpierw zainstaluj pliki gry (poniżej)."):g_inst.running?T("Wait for the download to finish.","Poczekaj na koniec pobierania."):L"";
    r.left=rx+16;r.right=rx+rw-16;r.top=jy-22;r.bottom=jy-4;ui_text_box(dc,F_SMALL,C_MUTED,r,why,DT_CENTER|DT_SINGLELINE,0);}}}}

/* a stat tile: big value, small label */
static void tile(HDC dc,int x,int y,int w,int h,const WCHAR *lab,const char *val,COLORREF c){WCHAR v[40];u2w(val,v,40);ui_round(dc,x,y,w,h,8,A_TILE,0);ui_text(dc,F_MAP,c,x+14,y+8,v,0);label(dc,x+14,y+h-24,lab,C_MUTED);}
static void draw_jacket(HDC dc,int cx,int cy,int cw,int ch){
 json *st=json_get(g_stats,"stats"),*rk=json_get(st,"rank"),*hn=json_get(st,"honor"),*pos=json_get(g_stats,"positions"),*lt=json_get(g_stats,"lastTracked");RECT r;WCHAR w[200];char t[120];int y=cy+16,x=cx+20;
 ui_round(dc,cx,cy,cw,ch,10,A_GLASS,A_EDGE);
 button(dc,cx+cw-20-110,cy+16,110,32,T("REFRESH","ODŚWIEŻ"),1,H_JACKET_REFRESH,0,0,F_BTN);
 if(!g_stats){r.left=x;r.top=y+20;r.right=cx+cw-20;r.bottom=y+80;ui_text_box(dc,F_BODY,C_MUTED,r,T("Loading your personnel jacket from play.aao285.gg...","Wczytywanie Twojej teczki z play.aao285.gg..."),DT_WORDBREAK,0);return;}
 if(g_avatar)img_draw(dc,g_avatar,x,y,84,84,10);else{WCHAR ini[2]={0};u2w(g_name,w,40);ini[0]=w[0];CharUpperW(ini);ui_round(dc,x,y,84,84,10,0xFF4B5A2E,0);{int iw=ui_text_w(dc,F_HERO,ini,0);ui_text(dc,F_HERO,RGB(238,242,228),x+(84-iw)/2,y+10,ini,0);}}
 u2w(json_str(json_get(g_stats,"name"),g_name),w,200);ui_text(dc,F_TITLE,C_TEXT,x+100,y-4,w,1);
 snprintf(t,sizeof t,"%s · %s",json_str(json_get(rk,"abbr"),"-"),json_str(json_get(rk,"name"),"-"));u2w(t,w,200);tag(dc,x+100,y+36,w,C_GOLD,0x26D9A441);
 {int tw=tag_w(dc,w);flag(dc,x+100+tw+10,y+39,json_str(json_get(g_stats,"country"),""));
  snprintf(t,sizeof t,"%s",json_str(json_get(g_stats,"serviceNo"),""));u2w(t,w,200);ui_text(dc,F_SMALL,C_MUTED,x+100+tw+36,y+38,w,0);}
 /* honor: level, points into the next level */
 {double lv=json_num(json_get(hn,"level"),0),into=json_num(json_get(hn,"into"),0),need=json_num(json_get(hn,"need"),1),f=need>0?into/need:0;int bw=cw-40-100-140;
  _snwprintf(w,200,T("HONOR %d · %d / %d to the next level","HONOR %d · %d / %d do następnego poziomu"),(int)lv,(int)into,(int)need);ui_text(dc,F_SMALL,C_TEXT2,x+100,y+62,w,0);
  ui_round(dc,x+100,y+80,bw,6,3,0xFF08090B,0);if(f>0)ui_round(dc,x+100,y+80,(int)(bw*f)<6?6:(int)(bw*f),6,3,A_GOLD,0);
  if(json_get(rk,"nextName")){snprintf(t,sizeof t,"%s: %s",pl?"Następna ranga":"Next rank",json_str(json_get(rk,"nextName"),""));u2w(t,w,200);ui_text(dc,F_SMALL,C_MUTED,x+100+bw+12,y+74,w,0);}}
 y+=108;
 {int tw=(cw-40-3*10)/4,k;const WCHAR *lab[8]={T("KILLS","ZABÓJSTWA"),T("DEATHS","ŚMIERCI"),L"K/D",T("SCORE","PUNKTY"),T("HOURS","GODZINY"),T("ROUNDS","RUNDY"),T("GLOBAL RANK","MIEJSCE W RANKINGU"),T("IN YOUR COUNTRY","W TWOIM KRAJU")};char v[8][24];
  num(v[0],24,json_num(json_get(st,"kills"),0),0);num(v[1],24,json_num(json_get(st,"deaths"),0),0);num(v[2],24,json_num(json_get(st,"kd"),0),2);num(v[3],24,json_num(json_get(st,"score"),0),0);
  num(v[4],24,json_num(json_get(st,"hours"),0),1);num(v[5],24,json_num(json_get(st,"rounds"),0),0);
  if(json_get(pos,"global"))snprintf(v[6],24,"#%d",(int)json_num(json_get(pos,"global"),0));else strcpy(v[6],"-");if(json_get(pos,"country"))snprintf(v[7],24,"#%d",(int)json_num(json_get(pos,"country"),0));else strcpy(v[7],"-");
  for(k=0;k<8;k++)tile(dc,x+(k%4)*(tw+10),y+(k/4)*74,tw,64,lab[k],v[k],k==2||k==3?C_GOLDT:C_TEXT);y+=74*2+6;}
 /* maps */
 {json *maps=json_get(g_stats,"maps"),*m;int c0=x,c1=x+(cw-40)*44/100,c2=x+(cw-40)*56/100,c3=x+(cw-40)*67/100,c4=x+(cw-40)*78/100,c5=x+(cw-40)*89/100,k=0;
  label(dc,c0,y,T("MAPS","MAPY"),C_GOLD);label(dc,c1,y,T("ROUNDS","RUNDY"),C_MUTED);label(dc,c2,y,T("KILLS","ZABÓJSTWA"),C_MUTED);label(dc,c3,y,T("DEATHS","ŚMIERCI"),C_MUTED);label(dc,c4,y,L"K/D",C_MUTED);label(dc,c5,y,T("SCORE","PUNKTY"),C_MUTED);y+=22;
  for(m=maps?maps->child:NULL;m&&y+24<cy+ch-30;m=m->next,k++){char v[24];if(k&1)ui_round(dc,c0-8,y-2,cw-40+16,24,4,0x08FFFFFF,0);
   u2w(json_str(json_get(m,"map"),""),w,200);r.left=c0;r.top=y+2;r.right=c1-10;r.bottom=y+22;ui_text_box(dc,F_BODYB,C_TEXT,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,0);
   num(v,24,json_num(json_get(m,"rounds"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c1,y+3,w,0);num(v,24,json_num(json_get(m,"kills"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c2,y+3,w,0);
   num(v,24,json_num(json_get(m,"deaths"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c3,y+3,w,0);num(v,24,json_num(json_get(m,"kd"),0),2);u2w(v,w,40);ui_text(dc,F_MONO,C_GOLDT,c4,y+3,w,0);
   num(v,24,json_num(json_get(m,"score"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT,c5,y+3,w,0);y+=24;}
  if(!k){r.left=c0;r.top=y;r.right=cx+cw-20;r.bottom=y+40;ui_text_box(dc,F_BODY,C_MUTED,r,T("No tracked rounds yet. Play on an official or authorized server.","Jeszcze żadnej śledzonej rundy. Zagraj na serwerze oficjalnym lub autoryzowanym."),DT_WORDBREAK,0);}}
 if(lt){WCHAR ag[60];ago_text(ag,60,json_num(json_get(lt,"at"),0));u2w(json_str(json_get(lt,"server"),""),w,200);{WCHAR line[300];_snwprintf(line,300,T("Last tracked: %s · %s","Ostatnio śledzony: %s · %s"),w,ag);r.left=x;r.top=cy+ch-26;r.right=cx+cw-20;r.bottom=cy+ch-6;ui_text_box(dc,F_SMALL,C_MUTED,r,line,DT_SINGLELINE|DT_END_ELLIPSIS,0);}}}

static void draw_tracker(HDC dc,int cx,int cy,int cw,int ch){
 json *rows=json_get(g_tracker,"rows"),*rw;RECT r;WCHAR w[200];int x=cx+20,y=cy+56,k=0,rh,pages=(int)json_num(json_get(g_tracker,"pages"),1),cnt=(int)json_num(json_get(g_tracker,"count"),0);
 int c0=x,c1=x+40,c2=x+(cw-40)*40/100,c3=x+(cw-40)*54/100,c4=x+(cw-40)*64/100,c5=x+(cw-40)*74/100,c6=x+(cw-40)*83/100,c7=x+(cw-40)*92/100;
 ui_round(dc,cx,cy,cw,ch,10,A_GLASS,A_EDGE);
 ui_text(dc,F_MAP,C_TEXT,x,cy+14,L"TRACKER",1);
 {WCHAR pg[80];_snwprintf(pg,80,T("%d players · page %d / %d","%d graczy · strona %d / %d"),cnt,trk_page,pages<1?1:pages);ui_text(dc,F_SMALL,C_MUTED,x+110,cy+24,pg,0);}
 button(dc,cx+cw-20-90,cy+16,90,32,T("NEXT","DALEJ"),1,H_TRK_NEXT,0,trk_busy||trk_page>=pages,F_BTN);
 button(dc,cx+cw-20-90-8-90,cy+16,90,32,T("PREV","WSTECZ"),1,H_TRK_PREV,0,trk_busy||trk_page<=1,F_BTN);
 if(g_name[0])button(dc,cx+cw-20-90-8-90-8-90,cy+16,90,32,T("SHOW ME","POKAŻ MNIE"),1,H_TRK_ME,0,trk_busy,F_BTN);
 label(dc,c0,y,L"#",C_MUTED);label(dc,c1,y,T("PLAYER","GRACZ"),C_MUTED);label(dc,c2,y,T("RANK","RANGA"),C_MUTED);label(dc,c3,y,T("KILLS","ZABÓJSTWA"),C_MUTED);label(dc,c4,y,T("DEATHS","ŚMIERCI"),C_MUTED);label(dc,c5,y,L"K/D",C_MUTED);label(dc,c6,y,T("SCORE","PUNKTY"),C_MUTED);label(dc,c7,y,T("HOURS","GODZINY"),C_MUTED);y+=22;
 rh=(cy+ch-10-y)/25;if(rh>24)rh=24;if(rh<18)rh=18;
 if(!g_tracker){r.left=x;r.top=y+10;r.right=cx+cw-20;r.bottom=y+60;ui_text_box(dc,F_BODY,C_MUTED,r,trk_busy?T("Loading the Tracker...","Wczytywanie Trackera..."):T("The Tracker could not be loaded.","Nie udało się wczytać Trackera."),DT_WORDBREAK,0);return;}
 for(rw=rows?rows->child:NULL;rw&&y+rh<=cy+ch-8;rw=rw->next,k++){const char *nm=json_str(json_get(rw,"name"),"");int me=g_name[0]&&!_stricmp(nm,g_name);char v[24];json *rk=json_get(rw,"rank");
  if(me)ui_round(dc,c0-8,y-1,cw-40+16,rh,4,0x26D9A441,0);else if(k&1)ui_round(dc,c0-8,y-1,cw-40+16,rh,4,0x08FFFFFF,0);
  snprintf(v,24,"%d",(int)json_num(json_get(rw,"position"),k+1));u2w(v,w,40);ui_text(dc,F_MONO,C_MUTED,c0,y+(rh-16)/2,w,0);
  if(k<25&&g_trk_av[k])img_draw(dc,g_trk_av[k],c1,y+(rh-16)/2,16,16,8);flag(dc,c1+22,y+(rh-14)/2,json_str(json_get(rw,"country"),""));
  u2w(nm,w,200);r.left=c1+48;r.top=y+(rh-16)/2;r.right=c2-8;r.bottom=r.top+18;ui_text_box(dc,me?F_BODYB:F_BODY,me?C_GOLDT:C_TEXT,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,0);
  u2w(json_str(json_get(rk,"abbr"),"-"),w,40);ui_text(dc,F_LABEL,C_GOLD,c2,y+(rh-14)/2,w,1);{int aw=ui_text_w(dc,F_LABEL,w,1);u2w(json_str(json_get(rk,"name"),""),w,80);r.left=c2+aw+8;r.right=c3-6;r.top=y+(rh-16)/2;r.bottom=r.top+18;ui_text_box(dc,F_SMALL,C_MUTED,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,0);}
  num(v,24,json_num(json_get(rw,"kills"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c3,y+(rh-16)/2,w,0);num(v,24,json_num(json_get(rw,"deaths"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c4,y+(rh-16)/2,w,0);
  num(v,24,json_num(json_get(rw,"kd"),0),2);u2w(v,w,40);ui_text(dc,F_MONO,C_GOLDT,c5,y+(rh-16)/2,w,0);num(v,24,json_num(json_get(rw,"score"),0),0);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT,c6,y+(rh-16)/2,w,0);
  num(v,24,json_num(json_get(rw,"seconds"),0)/3600.0,1);u2w(v,w,40);ui_text(dc,F_MONO,C_TEXT2,c7,y+(rh-16)/2,w,0);y+=rh;}
 if(!k){r.left=x;r.top=y+10;r.right=cx+cw-20;r.bottom=y+60;ui_text_box(dc,F_BODY,C_MUTED,r,T("No players on this page.","Brak graczy na tej stronie."),DT_WORDBREAK,0);}}

static void draw_help(HDC dc,int cx,int cy,int cw,int ch){
 static const WCHAR *H_EN[]={L"INSTALLING THE GAME",L"Click Install at the bottom. The launcher downloads the 4.5 GB of America's Army 2.8.5 files from play.aao285.gg into the folder shown there (Folder... changes it). Pause stops the download; Install goes on where it stopped. Check files compares every file with the server and repairs what differs.",
  L"JOINING A SERVER",L"Pick a server in the list and click Join game (or double-click the server). The game starts, connects and comes back to the launcher when you leave. Official and Authorized servers are tracked: kills, deaths and score count in your Personnel jacket and in the Tracker.",
  L"ACCOUNT AND SIGN-IN CODE",L"One account for the browser version, the Windows app and this launcher. Google or Discord accounts have no password: get a one-time sign-in code on play.aao285.gg (Edit profile or Downloads) and type it on the sign-in page.",
  L"SETTINGS",L"Settings (top right) hold the game's video, audio, controls and network values and your own ArmyOps.ini / User.ini. They are saved on your account and used on every computer you sign in on. Changes made in the game's own menu come back here after you leave the game.",
  L"PROBLEMS",L"The game does not start or joins nothing: Check files first. Something else is wrong: use Report a bug on the left; the launcher adds its version and your Windows version so the staff can help. The log is in %APPDATA%\\AAO285-XP\\launcher.log.",NULL};
 static const WCHAR *H_PL[]={L"INSTALACJA GRY",L"Kliknij Instaluj na dole. Launcher pobiera 4,5 GB plików America's Army 2.8.5 z play.aao285.gg do pokazanego tam folderu (Folder... go zmienia). Wstrzymaj zatrzymuje pobieranie; Instaluj wznawia je od miejsca przerwania. Sprawdź pliki porównuje każdy plik z serwerem i naprawia to, co się różni.",
  L"DOŁĄCZANIE DO SERWERA",L"Wybierz serwer z listy i kliknij Dołącz do gry (albo kliknij serwer dwa razy). Gra startuje, łączy się i po wyjściu wraca do launchera. Serwery Oficjalne i Autoryzowane są śledzone: zabójstwa, śmierci i punkty liczą się w Twojej teczce i w Trackerze.",
  L"KONTO I KOD LOGOWANIA",L"Jedno konto do wersji w przeglądarce, aplikacji Windows i tego launchera. Konta Google i Discord nie mają hasła: weź jednorazowy kod logowania na play.aao285.gg (Edytuj profil lub Pobieranie) i wpisz go na stronie logowania.",
  L"USTAWIENIA",L"Ustawienia (prawy górny róg) trzymają wartości obrazu, dźwięku, sterowania i sieci oraz Twoje ArmyOps.ini / User.ini. Zapisują się na koncie i działają na każdym komputerze po zalogowaniu. Zmiany z menu gry wracają tutaj po wyjściu z gry.",
  L"PROBLEMY",L"Gra nie startuje albo nie łączy się: najpierw Sprawdź pliki. Coś innego nie działa: użyj Zgłoś błąd po lewej; launcher dodaje swoją wersję i wersję Windows, żeby ekipa mogła pomóc. Log jest w %APPDATA%\\AAO285-XP\\launcher.log.",NULL};
 const WCHAR **h=pl?H_PL:H_EN;int i,y=cy+54,x=cx+20;RECT r;
 ui_round(dc,cx,cy,cw,ch,10,A_GLASS,A_EDGE);ui_text(dc,F_MAP,C_TEXT,x,cy+14,T("HELP","POMOC"),1);
 for(i=0;h[i]&&y<cy+ch-30;i+=2){int th;label(dc,x,y,h[i],C_GOLD);y+=20;r.left=x;r.top=y;r.right=cx+cw-20;r.bottom=cy+ch-10;th=ui_text_box(dc,F_BODY,C_BODY,r,h[i+1],DT_WORDBREAK,0);y+=th+14;}}

static void hide_bug_edits(void){place(hBugTitle,0,0,0,0,0);place(hBugDesc,0,0,0,0,0);place(hBugSteps,0,0,0,0,0);}
static void draw_bug(HDC dc,int cx,int cy,int cw,int ch){
 int fw=(cw-12)*56/100,lx=cx+fw+12,lw=cw-fw-12,x=cx+20,y=cy+14,eh;RECT r;json *rep;int k=0;WCHAR w[200];
 ui_round(dc,cx,cy,fw,ch,10,A_GLASS,A_EDGE);ui_text(dc,F_MAP,C_TEXT,x,y,T("REPORT A BUG","ZGŁOŚ BŁĄD"),1);y+=40;
 r.left=x;r.top=y;r.right=cx+fw-20;r.bottom=y+36;ui_text_box(dc,F_SMALL,C_MUTED,r,T("Goes straight to the AAO285 staff with the launcher and Windows version. Answers show on the right and in your account on play.aao285.gg.","Trafia prosto do ekipy AAO285 razem z wersją launchera i Windows. Odpowiedzi widać po prawej i na koncie na play.aao285.gg."),DT_WORDBREAK,0);y+=40;
 label(dc,x,y,T("CATEGORY","KATEGORIA"),C_MUTED);ui_round(dc,x,y+18,fw-40,34,6,A_FIELD,hov(H_BUG_CAT,0,0)?A_GOLD:A_FIELD_EDGE);ui_text(dc,F_BODY,C_TEXT,x+12,y+26,pl?BUG_CATS_PL[bug_cat]:BUG_CATS_EN[bug_cat],0);ui_text(dc,F_BODY,C_MUTED,x+fw-40-24,y+25,L"\x25BE",0);add_hit(x,y+18,fw-40,34,H_BUG_CAT,0,0);y+=62;
 label(dc,x,y,T("TITLE (SHORT)","TYTUŁ (KRÓTKO)"),C_MUTED);field(dc,hBugTitle,x,y+18,fw-40,36,0);y+=64;
 eh=(cy+ch-y-50-24-2*24)/2;if(eh<60)eh=60;
 label(dc,x,y,T("WHAT HAPPENED","CO SIĘ STAŁO"),C_MUTED);field(dc,hBugDesc,x,y+18,fw-40,eh,1);y+=eh+28;
 label(dc,x,y,T("STEPS TO REPEAT IT (OPTIONAL)","JAK TO POWTÓRZYĆ (OPCJONALNIE)"),C_MUTED);field(dc,hBugSteps,x,y+18,fw-40,eh,1);y+=eh+28;
 button(dc,x,y,180,38,bug_busy?T("SENDING...","WYSYŁANIE..."):T("SEND REPORT","WYŚLIJ ZGŁOSZENIE"),0,H_BUG_SEND,0,bug_busy,F_BTN);
 if(g_bug_msg[0]){r.left=x+192;r.top=y+2;r.right=cx+fw-20;r.bottom=y+38;ui_text_box(dc,F_BODY,bug_err?C_RED:C_ONLINE,r,g_bug_msg,DT_WORDBREAK|DT_END_ELLIPSIS,0);}
 /* my reports */
 ui_round(dc,lx,cy,lw,ch,10,A_GLASS,A_EDGE);ui_text(dc,F_MAP,C_TEXT,lx+20,cy+14,T("MY REPORTS","MOJE ZGŁOSZENIA"),1);button(dc,lx+lw-20-100,cy+16,100,32,T("REFRESH","ODŚWIEŻ"),1,H_BUG_REFRESH,0,0,F_BTN);
 y=cy+58;
 for(rep=json_get(g_bugs,"reports");rep;rep=NULL){json *b;for(b=rep->child;b&&y+58<cy+ch-8;b=b->next,k++){const char *st=json_str(json_get(b,"status"),"new");const WCHAR *sl=!strcmp(st,"new")?T("NEW","NOWE"):!strcmp(st,"confirmed")?T("CONFIRMED","POTWIERDZONE"):!strcmp(st,"in_progress")?T("IN PROGRESS","W TOKU"):!strcmp(st,"fixed")?T("FIXED","NAPRAWIONE"):!strcmp(st,"wont_fix")?T("WON'T FIX","NIE BĘDZIE"):T("DUPLICATE","DUPLIKAT");
   COLORREF sc=!strcmp(st,"fixed")?C_ONLINE:!strcmp(st,"new")?C_GOLD:C_TEXT2;WCHAR ag[60];char t[40];
   ui_round(dc,lx+10,y,lw-20,52,6,A_TILE,0);snprintf(t,40,"#%d",(int)json_num(json_get(b,"id"),0));u2w(t,w,40);ui_text(dc,F_MONO,C_MUTED,lx+20,y+9,w,0);
   u2w(json_str(json_get(b,"title"),""),w,200);r.left=lx+62;r.top=y+8;r.right=lx+lw-20;r.bottom=y+26;ui_text_box(dc,F_BODYB,C_TEXT,r,w,DT_SINGLELINE|DT_END_ELLIPSIS,0);
   tag(dc,lx+20,y+28,sl,sc,0x14FFFFFF);ago_text(ag,60,json_num(json_get(b,"updated"),0));ui_text(dc,F_SMALL,C_MUTED,lx+20+tag_w(dc,sl)+10,y+30,ag,0);
   {int nc=0;json *c=json_get(b,"comments");if(c)nc=c->n;if(nc){WCHAR cc[40];_snwprintf(cc,40,T("%d answer(s)","%d odp."),nc);int cw2=ui_text_w(dc,F_SMALL,cc,0);ui_text(dc,F_SMALL,C_GOLDT,lx+lw-20-cw2,y+30,cc,0);}}
   y+=58;}}
 if(!k){r.left=lx+20;r.top=y+10;r.right=lx+lw-20;r.bottom=y+80;ui_text_box(dc,F_BODY,C_MUTED,r,g_bugs?T("No reports yet.","Jeszcze żadnych zgłoszeń."):T("Loading...","Wczytywanie..."),DT_WORDBREAK,0);}}

static void draw_home(HDC dc,int W,int H){
 int nx=24,ny=84,nw=176,bh=76,by=H-24-bh,cx=nx+nw+12,cy=ny,cw=W-24-cx,ch=by-12-cy;
 nav(dc,nx,ny,nw,by-12-ny);
 if(page!=P_BUG)hide_bug_edits();if(page!=P_SERVERS)place(hSrvPass,0,0,0,0,0);
 if(page==P_SERVERS)draw_servers(dc,cx,cy,cw,ch);else if(page==P_JACKET)draw_jacket(dc,cx,cy,cw,ch);else if(page==P_TRACKER)draw_tracker(dc,cx,cy,cw,ch);else if(page==P_HELP)draw_help(dc,cx,cy,cw,ch);else draw_bug(dc,cx,cy,cw,ch);
 files_panel(dc,24,by,W-48,bh);
 if(!set_open){place(hIni[0],0,0,0,0,0);place(hIni[1],0,0,0,0,0);}
 place(hUser,0,0,0,0,0);place(hPass,0,0,0,0,0);place(hCode,0,0,0,0,0);}

static void fmt_val(const srow *r,double v,WCHAR *o){o[15]=0;if(r->fmt==9)_snwprintf(o,15,L"%d%%",(int)(v*100+.5));else if(r->fmt==2)_snwprintf(o,15,L"%.2f",v);else _snwprintf(o,15,L"%.1f",v);}
static void draw_settings(HDC dc,int W,int H){
 int pw=W-80>1040?1040:W-80,ph=H-120,px=(W-pw)/2,py=80,i,cx,cy,cw;RECT r;
 ui_round(dc,0,0,W,H,0,0x99050607,0);nhits=0;/* the overlay owns the clicks */hide_bug_edits();place(hSrvPass,0,0,0,0,0);
 ui_round(dc,px,py,pw,ph,12,0xF0121417,A_EDGE);
 ui_text(dc,F_TITLE,C_TEXT,px+32,py+24,T("SETTINGS","USTAWIENIA"),1);
 ui_text(dc,F_BODY,C_MUTED,px+34,py+66,T("Saved to your account and loaded on any computer you sign in on.","Zapisują się na Twoim koncie i wczytują na każdym komputerze po zalogowaniu."),0);
 button(dc,px+pw-32-120,py+28,120,36,T("CLOSE","ZAMKNIJ"),1,H_CLOSESET,0,0,F_BTN);
 for(i=0;i<6;i++){int ty=py+110+i*46,act=i==tab;ui_round(dc,px+24,ty,190,38,6,act?0x24FFFFFF:hov(H_TAB,i,0)?0x10FFFFFF:0,0);
  if(act)ui_round(dc,px+24,ty+8,3,22,1,A_GOLD,0);ui_text(dc,F_BTN,act?C_TEXT:C_MUTED,px+42,ty+8,pl?TABS_PL[i]:TABS_EN[i],2);add_hit(px+24,ty,190,38,H_TAB,i,0);}
 cx=px+240;cy=py+110;cw=pw-240-32;
 if(tab<4){int k=0;
  for(i=0;i<NROWS;i++){const srow *rw=&ROWS[i];int ry,ctl;if(rw->tab!=tab)continue;ry=cy+k*72;k++;
   ui_round(dc,cx,ry,cw,64,8,A_TILE,0);
   ui_text(dc,F_BODYB,C_TEXT,cx+18,ry+12,pl?rw->pl:rw->en,0);
   r.left=cx+18;r.top=ry+32;r.right=cx+cw-340;r.bottom=ry+60;ui_text_box(dc,F_SMALL,C_MUTED,r,pl?rw->hpl:rw->hen,DT_WORDBREAK|DT_END_ELLIPSIS,0);
   ctl=cx+cw-320;
   if(rw->type==R_SEG){int o,sw=300/rw->nopt;ui_round(dc,ctl,ry+14,300,36,6,0x8008090B,0);
    for(o=0;o<rw->nopt;o++){int a=!strcmp(sv[rw->s],rw->ov[o]);if(a)ui_round(dc,ctl+3+o*sw,ry+17,sw-6,30,5,0x24FFFFFF,0);
     {const WCHAR *ot=pl?rw->opl[o]:rw->oen[o];WCHAR up[40];int tw;wcsncpy(up,ot,39);up[39]=0;CharUpperW(up);tw=ui_text_w(dc,F_BTN,up,2);ui_text(dc,F_BTN,a?C_TEXT:hov(H_SEG,i,o)?C_TEXT2:C_MUTED,ctl+o*sw+(sw-tw)/2,ry+21,up,2);}
     add_hit(ctl+o*sw,ry+14,sw,36,H_SEG,i,o);}}
   else if(rw->type==R_RANGE){double f=(nv[rw->s]-rw->mn)/(rw->mx-rw->mn);WCHAR v[16];int tx=ctl,tw=230;if(f<0)f=0;if(f>1)f=1;
    ui_round(dc,tx,ry+29,tw,6,3,0xFF08090B,0);ui_round(dc,tx,ry+29,(int)(tw*f)<6?6:(int)(tw*f),6,3,A_GOLD,0);ui_dot(dc,tx+(int)(tw*f)-8,ry+24,16,hov(H_RANGE,i,0)||drag_row==i?0xFFFFFFFF:0xFFE9ECEF);
    fmt_val(rw,nv[rw->s],v);ui_round(dc,tx+tw+14,ry+16,56,32,6,0x8008090B,0);{int vw=ui_text_w(dc,F_MONO,v,0);ui_text(dc,F_MONO,C_TEXT,tx+tw+14+(56-vw)/2,ry+23,v,0);}
    add_hit(tx-8,ry+14,tw+16,36,H_RANGE,i,0);if(drag_row==i){drag_rect.left=tx;drag_rect.right=tx+tw;}}
   else if(rw->type==R_CHECK){int on=nv[rw->s]!=0;ui_round(dc,ctl+300-56,ry+18,56,28,14,on?A_GOLD:0xFF2A2E33,0);ui_dot(dc,on?ctl+300-56+30:ctl+300-56+4,ry+22,20,0xFFFFFFFF);add_hit(ctl+300-60,ry+14,60,36,H_CHECK,i,0);}
   else if(rw->type==R_SELECT){WCHAR v[60];int w2,h2;if(!strcmp(sv[S_RES],"ini"))wcscpy(v,T("From ArmyOps.ini","Z ArmyOps.ini"));else if(!sv[S_RES][0]||!strcmp(sv[S_RES],"auto")){auto_res(&w2,&h2);_snwprintf(v,60,L"Auto (%d × %d)",w2,h2);}else if(sscanf(sv[S_RES],"%dx%d",&w2,&h2)==2)_snwprintf(v,60,L"%d × %d%s",w2,h2,w2==1920&&h2==1080?L" (Full HD)":L"");else u2w(sv[S_RES],v,60);
    ui_round(dc,ctl,ry+14,300,36,6,A_FIELD,hov(H_SELECT,i,0)?A_GOLD:A_FIELD_EDGE);ui_text(dc,F_BODY,C_TEXT,ctl+14,ry+23,v,0);ui_text(dc,F_BODY,C_MUTED,ctl+300-24,ry+22,L"\x25BE",0);add_hit(ctl,ry+14,300,36,H_SELECT,i,0);}}
  {const WCHAR *dt=T("RESTORE DEFAULTS","PRZYWRÓĆ DOMYŚLNE");int dw=ui_text_w(dc,F_BTN,dt,2)+36;button(dc,px+pw-32-120-12-dw,py+28,dw,36,dt,1,H_DEFAULTS,0,0,F_BTN);}
  place(hIni[0],0,0,0,0,0);place(hIni[1],0,0,0,0,0);}
 else if(tab==4){int ew=(cw-16)/2,eh=ph-110-170;
  r.left=cx;r.top=cy;r.right=cx+cw;r.bottom=cy+44;ui_text_box(dc,F_BODY,C_BODY,r,T("Paste your own ArmyOps.ini and User.ini. Changes from the Video, Audio and Controls tabs go into these files automatically; keys you add by hand stay as they are. Banned values are refused (PAC Anticheat).","Wklej własne ArmyOps.ini i User.ini. Zmiany z zakładek Obraz, Dźwięk i Sterowanie trafiają do tych plików automatycznie, a klucze dopisane ręcznie zostają. Zakazane wartości są odrzucane (PAC Anticheat)."),DT_WORDBREAK,0);
  label(dc,cx,cy+52,L"ARMYOPS.INI",C_GOLD);label(dc,cx+ew+16,cy+52,L"USER.INI",C_GOLD);
  field(dc,hIni[0],cx,cy+74,ew,eh,1);field(dc,hIni[1],cx+ew+16,cy+74,ew,eh,1);
  {int by=cy+74+eh+14;button(dc,cx,by,200,40,T("SAVE TO ACCOUNT","ZAPISZ NA KONCIE"),0,H_INI_SAVE,0,0,F_BTN);
   button(dc,cx+212,by,170,40,T("FROM THE GAME","Z PLIKÓW GRY"),1,H_INI_GAME,0,0,F_BTN);button(dc,cx+394,by,150,40,T("FROM FILE...","Z PLIKU..."),1,H_INI_FILE,0,0,F_BTN);
   button(dc,cx+556,by,120,40,T("CLEAR","WYCZYŚĆ"),1,H_INI_CLEAR,0,0,F_BTN);
   if(g_ini_msg[0]){r.left=cx;r.top=by+50;r.right=cx+cw;r.bottom=by+90;ui_text_box(dc,F_BODY,ini_err?C_RED:C_ONLINE,r,g_ini_msg,DT_WORDBREAK,0);}}}
 else{place(hIni[0],0,0,0,0,0);place(hIni[1],0,0,0,0,0);files_panel(dc,cx,cy,cw,76);hide_bug_edits();
  r.left=cx;r.top=cy+96;r.right=cx+cw;r.bottom=cy+200;ui_text_box(dc,F_BODY,C_MUTED,r,T("The same files the browser version uses (play.aao285.gg/files.json). Check files compares every file with the server and downloads what changed. A paused download goes on where it stopped.","Te same pliki, których używa wersja w przeglądarce (play.aao285.gg/files.json). Sprawdź pliki porównuje każdy plik z serwerem i pobiera to, co się zmieniło. Wstrzymane pobieranie wznawia się od miejsca przerwania."),DT_WORDBREAK,0);}
 place(hSrvPass,0,0,0,0,0);}

static void paint(HDC out,int W,int H){
 HDC dc=CreateCompatibleDC(out);HBITMAP bm=CreateCompatibleBitmap(out,W,H),old=SelectObject(dc,bm);
 nhits=0;ui_background(dc,W,H);top_bar(dc,W);
 if(view==V_LOGIN)draw_login(dc,W,H);else draw_home(dc,W,H);
 if(set_open&&view==V_HOME)draw_settings(dc,W,H);
 if(g_status[0]){RECT r;r.left=24;r.right=W-24;r.top=H-20;r.bottom=H-2;ui_text_box(dc,F_SMALL,status_err?C_RED:C_MUTED,r,g_status,DT_SINGLELINE|DT_END_ELLIPSIS,0);}
 if(view==V_LOGIN){RECT r;r.left=W-240;r.right=W-24;r.top=H-20;r.bottom=H-2;ui_text_box(dc,F_SMALL,RGB(110,117,125),r,L"AAO285 Classic v" APP_VERSION,DT_RIGHT|DT_SINGLELINE,0);}
 BitBlt(out,0,0,W,H,dc,0,0,SRCCOPY);SelectObject(dc,old);DeleteObject(bm);DeleteDC(dc);}

/* ---- actions ---- */
static void show_view(int v){view=v;if(v==V_HOME)set_open=0;InvalidateRect(hw,NULL,FALSE);if(v==V_LOGIN)SetFocus(hUser);}
static void ini_to_edits(void){int i;for(i=0;i<2;i++){const char *s=g_account_ini[i]?g_account_ini[i]:"";sb b={0};const char *p;WCHAR *w;int n;
 sb_add(&b,"");for(p=s;*p;p++){char c[3]={*p,0,0};if(*p=='\n'&&(p==s||p[-1]!='\r')){c[0]='\r';c[1]='\n';}sb_add(&b,c);}/* edits want CRLF */
 n=(int)b.len+1;w=malloc(n*sizeof(WCHAR));u2w(b.s,w,n);SetWindowTextW(hIni[i],w);free(w);free(b.s);}}
static void do_login(void){WCHAR u[64],p[128];char uu[200],pp[400];sb b={0};if(busy)return;
 GetWindowTextW(hUser,u,64);GetWindowTextW(hPass,p,128);w2u(u,uu,sizeof uu);w2u(p,pp,sizeof pp);
 if(!uu[0]||!pp[0]){wcscpy(g_auth_err,T("Enter your account name and password.","Wpisz nazwę gracza i hasło."));InvalidateRect(hw,NULL,FALSE);return;}
 g_auth_err[0]=0;busy=1;sb_add(&b,"{\"username\":");sb_esc(&b,uu);sb_add(&b,",\"password\":");sb_esc(&b,pp);pac_identity(&b);sb_add(&b,"}");SecureZeroMemory(pp,sizeof pp);SecureZeroMemory(p,sizeof p);
 async(AT_LOGIN,"/api/login",b.s);SecureZeroMemory(b.s,b.len);free(b.s);SetWindowTextW(hPass,L"");InvalidateRect(hw,NULL,FALSE);}
/* Sign-in code (8 characters, no 0/O/1/I; spaces and dashes ignored): same reply and session cookie as /api/login */
static void do_code(void){WCHAR c[24];char cu[16];int i,k=0;sb b={0};if(busy)return;GetWindowTextW(hCode,c,24);
 for(i=0;c[i]&&k<12;i++){WCHAR ch=c[i];if(ch==L' '||ch==L'-')continue;if(ch>=L'a'&&ch<=L'z')ch-=32;if(!((ch>=L'A'&&ch<=L'Z')||(ch>=L'0'&&ch<=L'9'))){k=-1;break;}cu[k++]=(char)ch;}
 if(k!=8){wcscpy(g_auth_err,T("Enter the 8-character code from play.aao285.gg.","Wpisz 8-znakowy kod z play.aao285.gg."));InvalidateRect(hw,NULL,FALSE);return;}
 cu[k]=0;g_auth_err[0]=0;busy=1;sb_add(&b,"{\"code\":");sb_esc(&b,cu);pac_identity(&b);sb_add(&b,"}");
 async(AT_LOGIN,"/api/login-code/redeem",b.s);SecureZeroMemory(b.s,b.len);free(b.s);SecureZeroMemory(cu,sizeof cu);SetWindowTextW(hCode,L"");InvalidateRect(hw,NULL,FALSE);}
static void do_join(void){json *s=server_at(sel_server);game_start *g;WCHAR pw[64];char pwu[200],clean[64];int k=0;const char *q;
 if(!s||!g_name[0]||g_ready_files!=1||game_running())return;
 {/* PAC Anticheat: account, network and computer not banned (server: /api/pac/status) */
  sb b={0};int st;char err[200];json *j;sb_add(&b,"{\"stage\":\"start\"");pac_identity(&b);sb_add(&b,"}");
  j=api("/api/pac/status",b.s,&st,err,sizeof err);free(b.s);
  if(st==403||(j&&json_true(json_get(j,"banned")))){WCHAR w[300];u2w(json_str(json_get(j,"reason"),err),w,300);set_status(w,1);json_free(j);InvalidateRect(hw,NULL,FALSE);return;}
  json_free(j);}
 g=calloc(1,sizeof *g);
 GetWindowTextW(hSrvPass,pw,64);w2u(pw,pwu,sizeof pwu);for(q=pwu;*q&&k<60;q++)if(*q!='?'&&*q!='#'&&*q!=' '&&*q!='"')clean[k++]=*q;clean[k]=0;
 snprintf(g->url,sizeof g->url,"%s%s%s",json_str(json_get(s,"nativeAddress"),""),json_true(json_get(s,"password"))&&clean[0]?"?password=":"",json_true(json_get(s,"password"))?clean:"");
 snprintf(g->name,sizeof g->name,"%s",g_name);wcscpy(g->dir,g_dir);g->notify=hw;native_settings(g);
 /* server join without the original menu (owner, 4 Nov): ArmyOps.exe opens its loading screen instead of the main menu
    (sign-in page, menu music) while it connects, music off; game.c collect_ini puts the player's values back */
 push(g,0,"Engine.GameEngine","MainMenuClass","AGP_Interface.AAMainMenu");/* loading screen as main menu withdrawn (black screen + Critical Error, 4 Nov); writing the original repairs old ini files */push(g,0,"ALAudio.ALAudioSubsystem","MusicVolume","0.000000");
 if(game_start_async(g)==0){game_state=1;set_status(T("Starting America's Army...","Uruchamianie America's Army..."),0);}free(g);InvalidateRect(hw,NULL,FALSE);}
static void pick_folder(void){BROWSEINFOW bi;LPITEMIDLIST id;WCHAR p[MAX_PATH];if(g_inst.running)return;memset(&bi,0,sizeof bi);bi.hwndOwner=hw;bi.lpszTitle=T("Folder for the game files","Folder na pliki gry");bi.ulFlags=BIF_RETURNONLYFSDIRS|BIF_NEWDIALOGSTYLE;
 id=SHBrowseForFolderW(&bi);if(id&&SHGetPathFromIDListW(id,p)){size_t n=wcslen(p);if(n>3&&p[n-1]=='\\')p[n-1]=0;
  if(wcslen(p)<MAX_PATH-60){WCHAR t[MAX_PATH];const WCHAR *bn=wcsrchr(p,'\\');_snwprintf(t,MAX_PATH,L"%s\\System\\ArmyOps.exe",p);
   if(GetFileAttributesW(t)==INVALID_FILE_ATTRIBUTES&&_wcsicmp(bn?bn+1:p,L"AAO285"))wcscat(p,L"\\AAO285");wcscpy(g_dir,p);save_cfg();refresh_files();}}
 if(id)CoTaskMemFree(id);}
static void res_menu(int x,int y){HMENU m=CreatePopupMenu();int k;POINT pt={x,y};
 {int aw,ah;WCHAR t[80];auto_res(&aw,&ah);_snwprintf(t,80,L"Auto (%d × %d)",aw,ah);AppendMenuW(m,MF_STRING|(!strcmp(sv[S_RES],"auto")||!sv[S_RES][0]?MF_CHECKED:0),999,t);}
 AppendMenuW(m,MF_STRING|(!strcmp(sv[S_RES],"ini")?MF_CHECKED:0),1000,T("From ArmyOps.ini","Z ArmyOps.ini"));
 for(k=0;k<res_n;k++){WCHAR t[60];char c[24];snprintf(c,sizeof c,"%dx%d",res_w[k],res_h[k]);_snwprintf(t,60,L"%d × %d%s",res_w[k],res_h[k],res_w[k]==1920&&res_h[k]==1080?L"  (Full HD)":L"");AppendMenuW(m,MF_STRING|(!strcmp(sv[S_RES],c)?MF_CHECKED:0),1001+k,t);}
 ClientToScreen(hw,&pt);k=TrackPopupMenu(m,TPM_RETURNCMD|TPM_LEFTALIGN,pt.x,pt.y,0,hw,NULL);DestroyMenu(m);
 if(k==999)strcpy(sv[S_RES],"auto");else if(k==1000)strcpy(sv[S_RES],"ini");else if(k>1000)snprintf(sv[S_RES],sizeof sv[S_RES],"%dx%d",res_w[k-1001],res_h[k-1001]);if(k)save_settings_soon();InvalidateRect(hw,NULL,FALSE);}
static void fill_res(void){DEVMODEW dm;DWORD i;int k,j;static const int std[][2]={{1024,768},{1280,720},{1280,1024},{1366,768},{1600,900},{1920,1080}};
 memset(&dm,0,sizeof dm);dm.dmSize=sizeof dm;
 for(i=0;EnumDisplaySettingsW(NULL,i,&dm)&&res_n<58;i++){int dup=0;if(dm.dmPelsWidth<800||dm.dmBitsPerPel<16)continue;for(k=0;k<res_n;k++)if(res_w[k]==(int)dm.dmPelsWidth&&res_h[k]==(int)dm.dmPelsHeight)dup=1;
  if(!dup){res_w[res_n]=dm.dmPelsWidth;res_h[res_n]=dm.dmPelsHeight;res_n++;}}
 for(j=0;j<6;j++){int dup=0;for(k=0;k<res_n;k++)if(res_w[k]==std[j][0]&&res_h[k]==std[j][1])dup=1;if(!dup){res_w[res_n]=std[j][0];res_h[res_n]=std[j][1];res_n++;}}
 for(j=0;j<res_n;j++)for(k=j+1;k<res_n;k++)if(res_w[k]*10000+res_h[k]<res_w[j]*10000+res_h[j]){int a=res_w[j],b=res_h[j];res_w[j]=res_w[k];res_h[j]=res_h[k];res_w[k]=a;res_h[k]=b;}}
static void range_set(int row,int x){const srow *r=&ROWS[row];double f,v;if(drag_rect.right<=drag_rect.left)return;f=(double)(x-drag_rect.left)/(drag_rect.right-drag_rect.left);if(f<0)f=0;if(f>1)f=1;
 v=r->mn+f*(r->mx-r->mn);v=r->mn+(int)((v-r->mn)/r->st+.5)*r->st;nv[r->s]=v;InvalidateRect(hw,NULL,FALSE);}
static char *edit_text_u(HWND e){int n=GetWindowTextLengthW(e)+1;WCHAR *w=malloc(n*sizeof(WCHAR));char *u=malloc(n*3+1);GetWindowTextW(e,w,n);w2u(w,u,n*3+1);free(w);return u;}
static void ini_save(int clear){sb b={0};int i;sb_add(&b,"{\"ini\":{");
 if(!clear)for(i=0;i<2;i++){char *u=edit_text_u(hIni[i]);if(*u){if(b.s[b.len-1]!='{')sb_add(&b,",");sb_esc(&b,i?"User.ini":"ArmyOps.ini");sb_add(&b,":");sb_esc(&b,u);}free(u);}
 sb_add(&b,"}}");async(AT_INI,"/api/settings",b.s);free(b.s);wcscpy(g_ini_msg,T("Saving...","Zapisywanie..."));ini_err=0;InvalidateRect(hw,NULL,FALSE);}
static void set_latin1(HWND e,const char *t){int n=(int)strlen(t),k;WCHAR *w=malloc((n+1)*sizeof(WCHAR));for(k=0;k<=n;k++)w[k]=(unsigned char)t[k];SetWindowTextW(e,w);free(w);}
static void ini_from_game(void){int i,got=0;for(i=0;i<2;i++){WCHAR p[MAX_PATH];char *t;_snwprintf(p,MAX_PATH,L"%s\\System\\%s",g_dir,i?L"User.ini":L"ArmyOps.ini");t=read_file(p,NULL);if(t){set_latin1(hIni[i],t);free(t);got++;}}
 wcscpy(g_ini_msg,got?T("Loaded from the game folder. Save to keep them on your account.","Wczytano z folderu gry. Zapisz, aby zachować je na koncie."):T("The game folder has no ini files yet (install the game files first).","Folder gry nie ma jeszcze plików ini (najpierw zainstaluj pliki gry)."));ini_err=!got;InvalidateRect(hw,NULL,FALSE);}
static void ini_from_file(void){OPENFILENAMEW o;WCHAR f[MAX_PATH]=L"";char *t;memset(&o,0,sizeof o);o.lStructSize=sizeof o;o.hwndOwner=hw;o.lpstrFilter=L"ini (*.ini)\0*.ini\0*.*\0*.*\0";o.lpstrFile=f;o.nMaxFile=MAX_PATH;o.Flags=OFN_FILEMUSTEXIST;
 if(!GetOpenFileNameW(&o))return;t=read_file(f,NULL);if(!t)return;{const WCHAR *bn=wcsrchr(f,'\\');set_latin1(hIni[bn&&!_wcsicmp(bn+1,L"User.ini")?1:0],t);}free(t);InvalidateRect(hw,NULL,FALSE);}

static void trk_fetch(int pg){char p[120];if(pg<1)pg=1;snprintf(p,sizeof p,"/api/stats/tracker?tab=players&page=%d",pg);trk_want=pg;trk_busy=1;async(AT_TRACKER,p,NULL);InvalidateRect(hw,NULL,FALSE);}
static void stats_fetch(void){char p[120];if(!g_name[0])return;snprintf(p,sizeof p,"/api/stats/player/%s",g_name);async(AT_STATS,p,NULL);}
static void bugs_fetch(void){async(AT_BUGS_MINE,"/api/bugs/mine",NULL);}
static void drop_user_data(void){int i;json_free(g_stats);g_stats=NULL;json_free(g_tracker);g_tracker=NULL;json_free(g_bugs);g_bugs=NULL;img_free(g_avatar);g_avatar=NULL;
 for(i=0;i<25;i++){img_free(g_trk_av[i]);g_trk_av[i]=NULL;g_trk_av_name[i][0]=0;}g_bug_msg[0]=0;trk_page=1;page=P_SERVERS;}
static void os_text(char *o,int n){OSVERSIONINFOEXW v;memset(&v,0,sizeof v);v.dwOSVersionInfoSize=sizeof v;GetVersionExW((OSVERSIONINFOW*)&v);
 snprintf(o,n,"Windows %lu.%lu build %lu%s%S",(unsigned long)v.dwMajorVersion,(unsigned long)v.dwMinorVersion,(unsigned long)v.dwBuildNumber,v.szCSDVersion[0]?" ":"",v.szCSDVersion);}
static void bug_send(void){char *ti,*de,*st,os[120];sb b={0};if(bug_busy)return;ti=edit_text_u(hBugTitle);de=edit_text_u(hBugDesc);st=edit_text_u(hBugSteps);
 if(strlen(ti)<6||strlen(de)<10){wcscpy(g_bug_msg,T("Give a title (6+ characters) and describe what happened (10+).","Podaj tytuł (min. 6 znaków) i opisz, co się stało (min. 10)."));bug_err=1;free(ti);free(de);free(st);InvalidateRect(hw,NULL,FALSE);return;}
 os_text(os,sizeof os);sb_add(&b,"{\"category\":");sb_esc(&b,BUG_CATS[bug_cat]);sb_add(&b,",\"title\":");sb_esc(&b,ti);sb_add(&b,",\"description\":");sb_esc(&b,de);sb_add(&b,",\"steps\":");sb_esc(&b,st);
 sb_add(&b,",\"diagnostics\":{\"launcher\":\"AAO285 Classic " APP_VERSION "\",\"platform\":\"win32-xp\",\"os\":");sb_esc(&b,os);sb_add(&b,",\"language\":");sb_esc(&b,pl?"pl":"en");sb_add(&b,",\"game\":");sb_esc(&b,game_state==2?"in game":game_state==1?"starting":g_ready_files==1?"installed":"not installed");sb_add(&b,"}}");
 free(ti);free(de);free(st);bug_busy=1;bug_err=0;wcscpy(g_bug_msg,L"");async(AT_BUG_SEND,"/api/bugs",b.s);free(b.s);InvalidateRect(hw,NULL,FALSE);}
/* Install: the game folder must be writable; when the default C:\AAO285 is not (limited account, read-only disk),
   the launcher moves to My Documents\AAO285 by itself and says so (XP, 7 Nov: "cannot write" on every file). */
static void do_install(int repair){WCHAR alt[MAX_PATH];DWORD we;if(g_ready_files<0||g_inst.running)return;we=dir_writable(g_dir);
 if(we&&!repair){char why[200];WCHAR w[200],msg[400];win_err(we,why,sizeof why);u2w(why,w,200);
  if(SHGetFolderPathW(NULL,CSIDL_PERSONAL|CSIDL_FLAG_CREATE,NULL,0,alt)==S_OK&&wcslen(alt)<MAX_PATH-10){wcscat(alt,L"\\AAO285");
   if(!dir_writable(alt)){_snwprintf(msg,400,T("%s cannot be written (%s). The game files go to %s instead.","Nie można zapisywać w %s (%s). Pliki gry trafią do %s."),g_dir,w,alt);wcscpy(g_dir,alt);save_cfg();refresh_files();set_status(msg,0);}
   else{_snwprintf(msg,400,T("%s cannot be written (%s). Pick another folder with Folder...","Nie można zapisywać w %s (%s). Wybierz inny folder przez Folder..."),g_dir,w);set_status(msg,1);return;}}}
 if(repair)set_status(T("Checking the files with the server...","Sprawdzanie plików z serwerem..."),0);files_install_start(g_dir,hw,repair);InvalidateRect(hw,NULL,FALSE);}

static void click(int id,int arg,int arg2,int x,int y){
 switch(id){
 case H_NAV:page=arg;SetFocus(hw);if(page==P_JACKET&&!g_stats)stats_fetch();if(page==P_TRACKER&&!g_tracker&&!trk_busy)trk_fetch(1);if(page==P_BUG&&!g_bugs)bugs_fetch();InvalidateRect(hw,NULL,FALSE);break;
 case H_LANG:pl=arg;lang_set=1;save_cfg();set_title();InvalidateRect(hw,NULL,FALSE);break;
 case H_TRK_PREV:if(trk_page>1)trk_fetch(trk_page-1);break;
 case H_TRK_NEXT:trk_fetch(trk_page+1);break;
 case H_TRK_ME:{int pos=(int)json_num(json_get(json_get(g_stats,"positions"),"global"),0);trk_fetch(pos>0?(pos-1)/25+1:1);if(!g_stats)stats_fetch();}break;
 case H_JACKET_REFRESH:stats_fetch();break;
 case H_BUG_REFRESH:bugs_fetch();break;
 case H_BUG_SEND:bug_send();break;
 case H_BUG_CAT:{HMENU m=CreatePopupMenu();POINT pt={x,y};int k;for(k=0;k<8;k++)AppendMenuW(m,MF_STRING|(k==bug_cat?MF_CHECKED:0),100+k,pl?BUG_CATS_PL[k]:BUG_CATS_EN[k]);
  ClientToScreen(hw,&pt);k=TrackPopupMenu(m,TPM_RETURNCMD|TPM_LEFTALIGN,pt.x,pt.y,0,hw,NULL);DestroyMenu(m);if(k>=100)bug_cat=k-100;InvalidateRect(hw,NULL,FALSE);}break;
 case H_LOGIN:do_login();break;
 case H_CODE:do_code();break;
 case H_REGISTER:case H_SITE:ShellExecuteW(hw,L"open",L"https://play.aao285.gg/",NULL,NULL,SW_SHOWNORMAL);break;
 case H_SETTINGS:set_open=1;ini_to_edits();g_ini_msg[0]=0;InvalidateRect(hw,NULL,FALSE);break;
 case H_CLOSESET:set_open=0;SetFocus(hw);InvalidateRect(hw,NULL,FALSE);break;
 case H_ACCOUNT:{HMENU m=CreatePopupMenu();POINT pt={x,y};int k;AppendMenuW(m,MF_STRING,3,T("Personnel jacket","Teczka"));AppendMenuW(m,MF_STRING,1,T("Settings","Ustawienia"));AppendMenuW(m,MF_SEPARATOR,0,NULL);AppendMenuW(m,MF_STRING,2,T("Sign out","Wyloguj"));
  ClientToScreen(hw,&pt);k=TrackPopupMenu(m,TPM_RETURNCMD,pt.x,pt.y,0,hw,NULL);DestroyMenu(m);
  if(k==1)click(H_SETTINGS,0,0,0,0);
  else if(k==3)click(H_NAV,P_JACKET,0,0,0);
  else if(k==2){async(AT_LOGOUT,"/api/logout","{}");g_name[0]=0;drop_user_data();show_view(V_LOGIN);}}break;
 case H_SERVER:sel_server=arg;InvalidateRect(hw,NULL,FALSE);break;
 case H_JOIN:do_join();break;
 case H_REFRESH:async(AT_SERVERS,"/api/servers",NULL);break;
 case H_INSTALL:do_install(0);break;
 case H_REPAIR:do_install(1);break;
 case H_PAUSE:g_inst.cancel=1;break;
 case H_FOLDER:pick_folder();break;
 case H_TAB:tab=arg;if(tab==4)ini_to_edits();InvalidateRect(hw,NULL,FALSE);break;
 case H_SEG:strcpy(sv[ROWS[arg].s],ROWS[arg].ov[arg2]);save_settings_soon();InvalidateRect(hw,NULL,FALSE);break;
 case H_CHECK:nv[ROWS[arg].s]=!nv[ROWS[arg].s];save_settings_soon();InvalidateRect(hw,NULL,FALSE);break;
 case H_SELECT:res_menu(x,y);break;
 case H_DEFAULTS:set_defaults();save_settings_soon();InvalidateRect(hw,NULL,FALSE);break;
 case H_INI_SAVE:ini_save(0);break;
 case H_INI_CLEAR:SetWindowTextW(hIni[0],L"");SetWindowTextW(hIni[1],L"");ini_save(1);break;
 case H_INI_GAME:ini_from_game();break;
 case H_INI_FILE:ini_from_file();break;}}

/* Update: https://aao285.gg/downloads/latest.json key "xp": {version,url,sha256} */
static int newer(const char *a,const char *b){int x[3]={0},y[3]={0},i;sscanf(a,"%d.%d.%d",&x[0],&x[1],&x[2]);sscanf(b,"%d.%d.%d",&y[0],&y[1],&y[2]);for(i=0;i<3;i++)if(x[i]!=y[i])return x[i]>y[i];return 0;}
typedef struct{HANDLE h;}fsink;
static int fs_write(void *c,const unsigned char *b,size_t n,http_resp *r){DWORD put;if(r->status!=200)return 0;return !WriteFile(((fsink*)c)->h,b,(DWORD)n,&put,NULL)||put!=n;}
static DWORD WINAPI update_thread(LPVOID p){
 http_resp r;json *j,*x;const char *ver,*url,*sha;(void)p;
 if(http_request("GET","https://aao285.gg/downloads/latest.json",NULL,NULL,0,&r,NULL,NULL,NULL)||r.status!=200){free(r.body);return 0;}
 j=json_parse(r.body);free(r.body);x=json_get(j,"xp");ver=json_str(json_get(x,"version"),NULL);url=json_str(json_get(x,"url"),NULL);sha=json_str(json_get(x,"sha256"),NULL);
 if(ver&&url&&sha&&!strncmp(url,"https://",8)&&strlen(sha)==64&&newer(ver,APP_VERSION)){
  WCHAR msg[300],self[MAX_PATH],tmp[MAX_PATH],vw[20];u2w(ver,vw,20);
  /* forced updates (owner, 5 Nov: "always force"): latest.json required:true -> no "No", it installs right away */
  int req=json_true(json_get(j,"required"));
  if(req)_snwprintf(msg,300,T("AAO285 Classic %s is required (you have %s). It downloads and installs now.","Wymagana jest wersja AAO285 Classic %s (masz %s). Pobiera się i instaluje teraz."),vw,L"" APP_VERSION);
  else _snwprintf(msg,300,T("AAO285 Classic %s is available (you have %s). Download and install it now?","Dostępna jest wersja AAO285 Classic %s (masz %s). Pobrać i zainstalować teraz?"),vw,L"" APP_VERSION);
  if(req?(MessageBoxW(hw,msg,L"AAO285",MB_OK|MB_ICONWARNING),1):MessageBoxW(hw,msg,L"AAO285",MB_YESNO|MB_ICONINFORMATION)==IDYES){fsink f;char hex[65];
   GetModuleFileNameW(NULL,self,MAX_PATH);_snwprintf(tmp,MAX_PATH,L"%s.new",self);
   f.h=CreateFileW(tmp,GENERIC_WRITE,0,NULL,CREATE_ALWAYS,0,NULL);
   if(f.h!=INVALID_HANDLE_VALUE){int ok=!http_request("GET",url,NULL,NULL,0,&r,fs_write,&f,NULL)&&r.status==200;CloseHandle(f.h);
    if(ok&&!sha256_file(tmp,hex)&&!_stricmp(hex,sha)){WCHAR old[MAX_PATH];_snwprintf(old,MAX_PATH,L"%s.old",self);DeleteFileW(old);
     /* a running exe can be renamed: the new one takes its name, the old one is deleted at the next start */
     if(MoveFileW(self,old)&&MoveFileW(tmp,self)){STARTUPINFOW si;PROCESS_INFORMATION pi;memset(&si,0,sizeof si);si.cb=sizeof si;
      if(CreateProcessW(self,NULL,NULL,NULL,FALSE,0,NULL,NULL,&si,&pi)){CloseHandle(pi.hThread);CloseHandle(pi.hProcess);PostMessageW(hw,WM_CLOSE,0,1);}}
     else MessageBoxW(hw,T("The update could not replace the launcher file.","Aktualizacja nie mogła podmienić pliku launchera."),L"AAO285",MB_ICONWARNING);}
    else{DeleteFileW(tmp);MessageBoxW(hw,T("The update download failed or did not match its checksum.","Pobieranie aktualizacji nie powiodło się albo suma kontrolna się nie zgadza."),L"AAO285",MB_ICONWARNING);}}}}
 json_free(j);return 0;}
static DWORD WINAPI manifest_thread(LPVOID p){(void)p;PostMessageW(hw,WM_APP_DONE,files_manifest()?1:0,1);return 0;}

static void on_api(ares *o){
 switch(o->tag){
 case AT_LOGIN:busy=0;if(o->st==200){save_session();async(AT_ME,"/api/me",NULL);}else u2w(o->err[0]?o->err:"Network error",g_auth_err,300);break;
 case AT_ME:if(o->st==200&&o->j){json *s=json_get(o->j,"settings"),*ini=json_get(s,"ini");int i;const char *n[2]={"ArmyOps.ini","User.ini"};
   snprintf(g_name,sizeof g_name,"%s",json_str(json_get(o->j,"username"),""));set_defaults();settings_from(s);
   for(i=0;i<2;i++){const char *v=json_str(json_get(ini,n[i]),NULL);free(g_account_ini[i]);g_account_ini[i]=v?_strdup(v):NULL;}
   img_free(g_avatar);g_avatar=img_data_uri(json_str(json_get(o->j,"avatar"),NULL));
   show_view(V_HOME);async(AT_SERVERS,"/api/servers",NULL);stats_fetch();if(!status_err)set_status(L"",0);}
  else{g_name[0]=0;if(o->st==401){g_cookie[0]=0;save_session();}else if(o->err[0])set_status_u(o->err,1);show_view(V_LOGIN);}break;
 case AT_SERVERS:if(o->st==200&&o->j){json_free(g_servers);g_servers=o->j;o->j=NULL;if(sel_server>=server_count())sel_server=0;}else if(o->err[0])set_status_u(o->err,1);break;
 case AT_SAVE:if(o->st!=200)set_status_u(o->err[0]?o->err:"Settings not saved",1);break;
 case AT_STATS:if(o->st==200&&o->j){json_free(g_stats);g_stats=o->j;o->j=NULL;if(!g_avatar)g_avatar=img_data_uri(json_str(json_get(g_stats,"avatar"),NULL));}else if(o->err[0]&&page==P_JACKET)set_status_u(o->err,1);break;
 case AT_TRACKER:trk_busy=0;if(o->st==200&&o->j){json *rw;int i=0;json_free(g_tracker);g_tracker=o->j;o->j=NULL;trk_page=trk_want;
   for(rw=json_get(g_tracker,"rows")?json_get(g_tracker,"rows")->child:NULL;rw&&i<25;rw=rw->next,i++){const char *nm=json_str(json_get(rw,"name"),"");
    if(strcmp(nm,g_trk_av_name[i])){img_free(g_trk_av[i]);g_trk_av[i]=img_data_uri(json_str(json_get(rw,"avatar"),NULL));snprintf(g_trk_av_name[i],40,"%s",nm);}}
   for(;i<25;i++){img_free(g_trk_av[i]);g_trk_av[i]=NULL;g_trk_av_name[i][0]=0;}}
  else if(o->err[0])set_status_u(o->err,1);break;
 case AT_BUG_SEND:bug_busy=0;if(o->st==200){_snwprintf(g_bug_msg,300,T("Sent as report #%d. Thank you!","Wysłano jako zgłoszenie #%d. Dziękujemy!"),(int)json_num(json_get(o->j,"id"),0));bug_err=0;SetWindowTextW(hBugTitle,L"");SetWindowTextW(hBugDesc,L"");SetWindowTextW(hBugSteps,L"");bugs_fetch();}
  else{u2w(o->err[0]?o->err:"Not sent",g_bug_msg,300);bug_err=1;}break;
 case AT_BUGS_MINE:if(o->st==200&&o->j){json_free(g_bugs);g_bugs=o->j;o->j=NULL;}break;
 case AT_INI:if(o->st==200){json *s=json_get(o->j,"settings"),*ini=json_get(s,"ini");int i;const char *n[2]={"ArmyOps.ini","User.ini"};
   for(i=0;i<2;i++){const char *v=json_str(json_get(ini,n[i]),NULL);free(g_account_ini[i]);g_account_ini[i]=v?_strdup(v):NULL;}
   wcscpy(g_ini_msg,T("Saved to your account. The game starts with these files.","Zapisano na koncie. Gra wystartuje z tymi plikami."));ini_err=0;}
  else{u2w(o->err[0]?o->err:"Not saved",g_ini_msg,300);ini_err=1;}break;}
 json_free(o->j);free(o);InvalidateRect(hw,NULL,FALSE);}

static LRESULT CALLBACK wndproc(HWND h,UINT m,WPARAM w,LPARAM l){
 switch(m){
 case WM_CREATE:hw=h;field_brush=CreateSolidBrush(RGB(12,13,15));
  hUser=mkedit(0);hPass=mkedit(ES_PASSWORD);hCode=mkedit(ES_UPPERCASE);hSrvPass=mkedit(ES_PASSWORD);SendMessageW(hUser,EM_SETLIMITTEXT,19,0);SendMessageW(hCode,EM_SETLIMITTEXT,12,0);
  hIni[0]=mkedit(ES_MULTILINE|ES_WANTRETURN|ES_AUTOVSCROLL|WS_VSCROLL|WS_HSCROLL);hIni[1]=mkedit(ES_MULTILINE|ES_WANTRETURN|ES_AUTOVSCROLL|WS_VSCROLL|WS_HSCROLL);
  SendMessageW(hIni[0],EM_SETLIMITTEXT,512*1024,0);SendMessageW(hIni[1],EM_SETLIMITTEXT,512*1024,0);
  hBugTitle=mkedit(0);SendMessageW(hBugTitle,EM_SETLIMITTEXT,120,0);
  hBugDesc=mkedit2(ES_MULTILINE|ES_WANTRETURN|ES_AUTOVSCROLL|WS_VSCROLL,F_BODY);SendMessageW(hBugDesc,EM_SETLIMITTEXT,4000,0);
  hBugSteps=mkedit2(ES_MULTILINE|ES_WANTRETURN|ES_AUTOVSCROLL|WS_VSCROLL,F_BODY);SendMessageW(hBugSteps,EM_SETLIMITTEXT,2000,0);
  set_defaults();fill_res();img_init(h);SetTimer(h,1,30,NULL);SetTimer(h,2,60000,NULL);return 0;
 case WM_TIMER:
  if(w==1){KillTimer(h,1);set_status(T("Connecting to play.aao285.gg...","Łączenie z play.aao285.gg..."),0);
   CloseHandle(CreateThread(NULL,0,manifest_thread,NULL,0,NULL));load_session();if(g_cookie[0])async(AT_ME,"/api/me",NULL);else show_view(V_LOGIN);
   CloseHandle(CreateThread(NULL,0,update_thread,NULL,0,NULL));}
  else if(w==2){if(view==V_HOME&&!game_running())async(AT_SERVERS,"/api/servers",NULL);}
  else if(w==3){KillTimer(h,3);save_settings();}
  return 0;
 case WM_SIZE:InvalidateRect(h,NULL,FALSE);return 0;
 case WM_APP_IMG:InvalidateRect(h,NULL,FALSE);return 0;
 case WM_ERASEBKGND:return 1;
 case WM_PAINT:{PAINTSTRUCT ps;RECT r;HDC dc=BeginPaint(h,&ps);GetClientRect(h,&r);paint(dc,r.right,r.bottom);EndPaint(h,&ps);
  {HWND e[9]={hUser,hPass,hCode,hSrvPass,hIni[0],hIni[1],hBugTitle,hBugDesc,hBugSteps};int i;for(i=0;i<9;i++)if(IsWindowVisible(e[i]))InvalidateRect(e[i],NULL,FALSE);}return 0;}
 case WM_CTLCOLOREDIT:case WM_CTLCOLORSTATIC:SetTextColor((HDC)w,C_TEXT);SetBkColor((HDC)w,RGB(12,13,15));return (LRESULT)field_brush;
 case WM_MOUSEMOVE:{int x=(short)LOWORD(l),y=(short)HIWORD(l),i,id=-1,a=-1,a2=-1;TRACKMOUSEEVENT t;
  if(drag_row>=0){range_set(drag_row,x);return 0;}
  for(i=nhits-1;i>=0;i--){POINT p={x,y};if(PtInRect(&hits[i].r,p)){id=hits[i].id;a=hits[i].arg;a2=hits[i].arg2;break;}}
  if(id!=hover_id||a!=hover_arg||a2!=hover_arg2){hover_id=id;hover_arg=a;hover_arg2=a2;InvalidateRect(h,NULL,FALSE);}
  SetCursor(LoadCursor(NULL,id>0?IDC_HAND:IDC_ARROW));t.cbSize=sizeof t;t.dwFlags=TME_LEAVE;t.hwndTrack=h;t.dwHoverTime=0;TrackMouseEvent(&t);return 0;}
 case WM_MOUSELEAVE:hover_id=-1;InvalidateRect(h,NULL,FALSE);return 0;
 case WM_SETCURSOR:if(LOWORD(l)==HTCLIENT&&(HWND)w==h)return TRUE;break;
 case WM_LBUTTONDOWN:{int x=(short)LOWORD(l),y=(short)HIWORD(l),i;SetFocus(h);
  for(i=nhits-1;i>=0;i--){POINT p={x,y};if(PtInRect(&hits[i].r,p)){if(hits[i].id==H_RANGE){drag_row=hits[i].arg;SetCapture(h);{RECT c;HDC d;GetClientRect(h,&c);d=GetDC(h);paint(d,c.right,c.bottom);ReleaseDC(h,d);}range_set(drag_row,x);}else click(hits[i].id,hits[i].arg,hits[i].arg2,x,y);break;}}
  InvalidateRect(h,NULL,FALSE);return 0;}
 case WM_LBUTTONUP:if(drag_row>=0){drag_row=-1;ReleaseCapture();save_settings_soon();InvalidateRect(h,NULL,FALSE);}return 0;
 case WM_LBUTTONDBLCLK:{int x=(short)LOWORD(l),y=(short)HIWORD(l),i;for(i=nhits-1;i>=0;i--){POINT p={x,y};if(PtInRect(&hits[i].r,p)){if(hits[i].id==H_SERVER)do_join();break;}}return 0;}
 case WM_KEYDOWN:if(w==VK_ESCAPE&&set_open){set_open=0;InvalidateRect(h,NULL,FALSE);}return 0;
 case WM_COMMAND:if(LOWORD(w)==IDOK&&view==V_LOGIN)do_login();
  if(LOWORD(w)==IDC_CODE&&HIWORD(w)==0&&view==V_LOGIN)do_code();
  if(HIWORD(w)==EN_SETFOCUS||HIWORD(w)==EN_KILLFOCUS)InvalidateRect(h,NULL,FALSE);return 0;
 case WM_APP_API:on_api((ares*)l);return 0;
 case WM_APP_INSTALL:if(w)refresh_files();if(w&&g_inst.error[0])set_status_u(g_inst.error,1);else if(w)set_status(g_inst.cancel?T("Download paused. Install goes on where it stopped.","Pobieranie wstrzymane. Instaluj wznowi je od miejsca przerwania."):T("Game files ready.","Pliki gry gotowe."),0);
  InvalidateRect(h,NULL,FALSE);return 0;
 case WM_APP_GAME:{int s=(int)w;
  if(s==1){game_state=1;set_status(T("America's Army is starting...","America's Army się uruchamia..."),0);}
  else if(s==2){game_state=2;set_status(T("In game. The launcher waits until you leave.","W grze. Launcher czeka, aż wyjdziesz."),0);}
  else if(s==-1){game_state=0;set_status(l==1?T("The server did not answer (75 s).","Serwer nie odpowiedział (75 s)."):l==7?T("PAC Anticheat: this account, network or computer is banned.","PAC Anticheat: to konto, sieć lub komputer ma bana."):l==5?T("Core.dll missing or unknown: use Check files.","Brak lub nieznany Core.dll: użyj Sprawdź pliki."):l==4?T("The game's ini files could not be written.","Nie można zapisać plików ini gry."):T("The game could not join the server.","Gra nie mogła dołączyć do serwera."),1);}
  else if(s==0){game_state=0;if(l==0)settings_from_game();/* game.c posts (0,0) after collect_ini */if(!status_err)set_status(T("Back in the launcher.","Z powrotem w launcherze."),0);}
  if(s!=1&&s!=2){ShowWindow(h,SW_RESTORE);SetForegroundWindow(h);}InvalidateRect(h,NULL,FALSE);return 0;}
 case WM_APP_DONE:if(l==1){if(w)set_status(T("play.aao285.gg cannot be reached. Check the internet connection.","Brak połączenia z play.aao285.gg. Sprawdź internet."),1);else if(!status_err)set_status(L"",0);}
  if(!game_running())game_state=0;refresh_files();if(view==V_HOME&&l!=1)async(AT_SERVERS,"/api/servers",NULL);return 0;
 case WM_CLOSE:if(!l&&game_running()&&MessageBoxW(h,T("The game is still running. Close the launcher anyway?","Gra nadal działa. Zamknąć launcher mimo to?"),L"AAO285",MB_YESNO|MB_ICONQUESTION)!=IDYES)return 0;
  if(g_inst.running){int k;g_inst.cancel=1;for(k=0;k<50&&g_inst.running;k++)Sleep(100);}DestroyWindow(h);return 0;
 case WM_DESTROY:PostQuitMessage(0);return 0;}
 return DefWindowProcW(h,m,w,l);}

int WINAPI wWinMain(HINSTANCE inst,HINSTANCE prev,LPWSTR cmd,int show){
 WNDCLASSW wc;MSG msg;INITCOMMONCONTROLSEX icc;HANDLE one;int sw,sh,W=1180,H=760;RECT wa,wr;DWORD style=WS_OVERLAPPED|WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX|WS_CLIPCHILDREN;(void)prev;(void)cmd;
 one=CreateMutexW(NULL,TRUE,L"AAO285-XP-Launcher");if(GetLastError()==ERROR_ALREADY_EXISTS){HWND o=FindWindowW(L"AAO285XP",NULL);if(o){ShowWindow(o,SW_RESTORE);SetForegroundWindow(o);}return 0;}(void)one;
 {WCHAR self[MAX_PATH],old[MAX_PATH];GetModuleFileNameW(NULL,self,MAX_PATH);_snwprintf(old,MAX_PATH,L"%s.old",self);DeleteFileW(old);}
 pl=PRIMARYLANGID(GetUserDefaultUILanguage())==LANG_POLISH;load_cfg();
 icc.dwSize=sizeof icc;icc.dwICC=ICC_STANDARD_CLASSES;InitCommonControlsEx(&icc);CoInitialize(NULL);
 net_init();ui_init();log_line("AAO285 Classic " APP_VERSION " start");
 memset(&wc,0,sizeof wc);wc.style=CS_DBLCLKS;wc.lpfnWndProc=wndproc;wc.hInstance=inst;wc.hCursor=LoadCursor(NULL,IDC_ARROW);wc.hIcon=LoadIconW(inst,MAKEINTRESOURCEW(1));wc.lpszClassName=L"AAO285XP";
 /* fixed-size window (owner, 7 Nov): the layout is drawn for one size; on a small screen (XP 1024x768) it shrinks to the work area */
 RegisterClassW(&wc);if(!SystemParametersInfoW(SPI_GETWORKAREA,0,&wa,0)){wa.left=wa.top=0;wa.right=GetSystemMetrics(SM_CXSCREEN);wa.bottom=GetSystemMetrics(SM_CYSCREEN);}
 sw=wa.right-wa.left;sh=wa.bottom-wa.top;wr.left=0;wr.top=0;wr.right=W;wr.bottom=H;AdjustWindowRect(&wr,style,FALSE);
 if(wr.right-wr.left>sw)W-=wr.right-wr.left-sw;if(wr.bottom-wr.top>sh)H-=wr.bottom-wr.top-sh;wr.left=0;wr.top=0;wr.right=W;wr.bottom=H;AdjustWindowRect(&wr,style,FALSE);
 hw=CreateWindowExW(0,L"AAO285XP",L"AAO285 Classic",style,wa.left+(sw-(wr.right-wr.left))/2,wa.top+(sh-(wr.bottom-wr.top))/2,wr.right-wr.left,wr.bottom-wr.top,NULL,NULL,inst,NULL);
 set_title();ShowWindow(hw,show);UpdateWindow(hw);
 while(GetMessageW(&msg,NULL,0,0)){if(!IsDialogMessageW(hw,&msg)){TranslateMessage(&msg);DispatchMessageW(&msg);}}
 return 0;}
