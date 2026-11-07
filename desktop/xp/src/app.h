/* AAO285 Classic launcher for Windows XP SP3 .. Windows 11 (docs/XP-LAUNCHER-PLAN.md). Shared declarations. */
#ifndef AAO285_APP_H
#define AAO285_APP_H
#include <windows.h>
#include <stddef.h>

#define APP_VERSION "0.3.0"

/* ---- json.c ---- */
enum{J_NULL,J_BOOL,J_NUM,J_STR,J_ARR,J_OBJ};
typedef struct json{int type;double num;char *s,*key;struct json *child,*next;int n;}json;
json *json_parse(const char *text);
void json_free(json *j);
json *json_get(json *o,const char *key);
const char *json_str(json *j,const char *def);
double json_num(json *j,double def);
int json_true(json *j);
typedef struct{char *s;size_t len,cap;}sb;/* growing UTF-8 string; free(b.s) */
void sb_add(sb *b,const char *s);
void sb_fmt(sb *b,const char *f,...);
void sb_esc(sb *b,const char *s);

/* ---- net.c ---- */
typedef struct{int status;long long clen;size_t got;char *body;size_t len;char etag[128],range[96],error[160];int cookie_set;}http_resp;
typedef int (*http_sink)(void *ctx,const unsigned char *b,size_t n,http_resp *r);/* nonzero: stop */
extern char g_cookie[160];
extern char g_origin[128];
void net_init(void);
int http_request(const char *method,const char *url,const char *extra,const char *body,size_t blen,http_resp *r,http_sink sink,void *ctx,volatile LONG *cancel);
json *api(const char *path,const char *body,int *status,char *err,int en);

/* ---- pacid.c ---- */
void pac_identity(sb *b);

/* ---- util.c ---- */
void u2w(const char *s,WCHAR *w,int wn);        /* UTF-8 -> UTF-16 */
void w2u(const WCHAR *w,char *s,int sn);        /* UTF-16 -> UTF-8 */
char *read_file(const WCHAR *path,size_t *len); /* NUL-terminated, free() */
int write_file(const WCHAR *path,const void *d,size_t n);/* via <path>.tmp + rename */
int mkdirs(const WCHAR *dir);                   /* creates every missing parent */
void win_err(DWORD e,char *out,int n);          /* Windows error text, UTF-8 */
DWORD dir_writable(const WCHAR *dir);           /* 0 or the Windows error (folder created, probe file written) */
void app_dir(WCHAR *out,int n);                 /* %APPDATA%\AAO285-XP (created) */
void log_line(const char *fmt,...);             /* %APPDATA%\AAO285-XP\launcher.log */
int sha256_file(const WCHAR *path,char hex[65]);

/* ---- files.c: game files from play.aao285.gg/raw-files (files.json), resume, repair ---- */
typedef struct{volatile LONG running,cancel;long long total,done;int files,files_done,failed;double speed;char error[200],current[260];}install_state;
extern install_state g_inst;
int files_manifest(void);                        /* loads files.json; 0 ok */
long long files_missing_bytes(const WCHAR *dir,int *count);
void files_install_start(const WCHAR *dir,HWND notify,int repair);/* background; posts WM_APP_INSTALL */
#define WM_APP_INSTALL (WM_APP+1)
#define WM_APP_GAME    (WM_APP+2)
#define WM_APP_DONE    (WM_APP+3)
#define WM_APP_IMG     (WM_APP+4)

/* ---- img.c: map thumbnails, flags (play.aao285.gg, cached on disk) and data: avatars, drawn with GDI+ ---- */
void img_init(HWND notify);
void *img_url(const char *url);                  /* bitmap or NULL while it downloads (then WM_APP_IMG) */
void *img_data_uri(const char *uri);             /* base64 data: URL -> bitmap; img_free() */
void img_free(void *img);
int img_size(void *img,UINT *w,UINT *h);
void img_draw(HDC dc,void *img,int x,int y,int w,int h,int radius);

/* ---- game.c: ArmyOps.exe in LAN mode (no americasarmy.com authorization), ini files ---- */
typedef struct{int file;char section[40],key[40],value[48];}ini_set_t;/* file 0 ArmyOps.ini, 1 User.ini */
typedef struct{char url[300];char name[40];WCHAR dir[MAX_PATH];HWND notify;ini_set_t set[40];int nset;}game_start;
int game_start_async(const game_start *g);       /* posts WM_APP_GAME with wParam: 1 started, 2 joined/playing, 0 closed, -1 failed */
int game_running(void);
#endif
