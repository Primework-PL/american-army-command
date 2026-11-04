/* ui.c: drawing helpers for the XP launcher (style of play.aao285.gg) */
#ifndef AAO285_UI_H
#define AAO285_UI_H
#include <windows.h>
#define RES_BG 10
#define RES_LOGO 11
#define RES_FONT_B 12
#define RES_FONT_SB 13
/* design tokens (launcher/tokens.css) */
#define C_TEXT RGB(233,236,239)
#define C_TEXT2 RGB(195,202,209)
#define C_BODY RGB(185,192,199)
#define C_MUTED RGB(154,163,173)
#define C_GOLD RGB(217,164,65)
#define C_GOLDT RGB(232,189,104)
#define C_ONGOLD RGB(21,23,26)
#define C_ONLINE RGB(163,191,107)
#define C_RED RGB(224,108,96)
#define A_GLASS 0xE0121417      /* glass panels (more opaque than the web: no blur on XP) */
#define A_GLASS_SOFT 0xC0121417
#define A_TILE 0x0BFFFFFF
#define A_TILE_HI 0x1CFFFFFF
#define A_EDGE 0x17FFFFFF
#define A_GOLD 0xFFD9A441
#define A_GOLD_HI 0xFFE8B65A
#define A_FIELD 0xFF0C0D0F
#define A_FIELD_EDGE 0xFF2A2E33
extern HFONT F_HERO,F_TITLE,F_H,F_BTN,F_BTNL,F_LABEL,F_BODY,F_BODYB,F_SMALL,F_MONO,F_MAP;
void ui_init(void);
void ui_background(HDC dc,int W,int H);
void ui_logo(HDC dc,int x,int y,int h);
int ui_logo_w(int h);
void ui_round(HDC dc,int x,int y,int w,int h,int r,DWORD fill,DWORD line);
void ui_dot(HDC dc,int x,int y,int d,DWORD fill);
int ui_text(HDC dc,HFONT f,COLORREF c,int x,int y,const WCHAR *s,int spacing);
int ui_text_w(HDC dc,HFONT f,const WCHAR *s,int spacing);
int ui_text_box(HDC dc,HFONT f,COLORREF c,RECT r,const WCHAR *s,UINT flags,int spacing);
#endif
