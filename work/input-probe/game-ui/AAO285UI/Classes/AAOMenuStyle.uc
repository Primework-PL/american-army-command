// Native menu chrome. Existing GUI buttons retain their actions and hit targets.
// Skin 0: the dark-glass look (design/ingame-ui). Skin 1: the original America's Army menu colours (design/f1-menu:
// dark green bevel, sage text, gold selection). With Skin 1 the same object also re-skins the stock pages (Weapon class,
// Team, Map, Server info, Match stats, Help): one instance per native component, assigned by AAOScore.SkinTree, drawing
// only the surface; the component's own logic, text, icons and hit areas stay the engine's.
class AAOMenuStyle extends GUIStyles;

// The outer frame every tab shares, set by AAOScore.LayoutFooterA each frame: left / right inset and the bottom line.
var float FrameEdge, FrameBottom, FrameTop;
// 1 = list header captions as the original draws them ("Player Name"), set from AAOScore.HeadCase
var int HeadCase;
var bool bExitAction;
var GUITabControl TabControl;
var GUITabButton TabButton;
var AAOScore NavigationPage;
var int Skin;
// 0 button, 1 tab, 2 list well, 3 plain text (no surface), 4 header bar, 5 check box, 6 combo button, 7 unit letter,
// 8 selected list row, 9 strip (tab bar / footer), 10 scroll bar part, 11 panel, 12 hidden image
var int Role;
var bool bDeathmatch;      // set by AAOScore: the Team tab reads "JOIN" on deathmatch servers
var string KeyHint;        // tab key shown after the caption ("F1")
var GUIComponent Target;   // the native component whose OnDraw this object replaces (images, Role 11 / 12)
var bool bFavorite;        // the bottom bar's Favorite server button (heart icon)
var bool bFooter;          // a bottom bar button (full-size caption)
var bool bJoined;          // Team tab: "Joined" state of a Join button (gold, disabled look)
var Object TeamOwner;      // Team tab: AAOScore draws the band's header strip, roster and status (TeamBand = team + 1)
var int TeamBand;
var int InfoPage;          // Map / Server info / Match stats / Help: AAOScore draws the page (1 info, 2 map, 3 stats, 4 help)
var bool bGoldTab;         // the TRACKER tab: the tab bevel in gold, dark caption
var bool bGoldOutline;     // Team tab: the panel of your own team gets a gold outline
// Skin 1 scale, set by AAOScore.SetupScale every frame (px per rem; narrow width / short height breakpoints)
var float RootU;
var bool bNarrow, bShort;

function Configure(GUIController MenuController, optional GUIStyles Base)
{
 local int I;
 local color Ink;
 Controller = MenuController;
 for (I=0;I<15;I++)
 {
  FontNames[I] = "AAFontSmall";
  // Natively drawn text (headers, list rows, labels) keeps the stock page's own font; our own captions use the atlas.
  // (The 7 Nov "CreateFontIndirectA" stop was the direct3d9.mjs regression, not these font names.)
  if (Base != None && Role != 0 && Role != 1 && Role != 6 && Base.FontNames[I] != "") FontNames[I] = Base.FontNames[I];
 }
 Initialize();
 if (Base != None)
  for (I=0;I<4;I++) BorderOffsets[I] = Base.BorderOffsets[I];
 // Native text (list rows, labels, briefing): sage, cream for headers; the disabled state dimmer.
 if (Skin == 1)
 {
  Ink = class'Canvas'.static.MakeColor(168,198,156,255);
  if (Role == 4 || Role == 3) Ink = class'Canvas'.static.MakeColor(243,236,217,255);
  for (I=0;I<5;I++) { FontColors[I] = Ink; FontBKColors[I] = class'Canvas'.static.MakeColor(0,0,0,0); }
  FontColors[3].A = 110;
  if (Role == 1 || Role == 0) FontColors[1] = class'Canvas'.static.MakeColor(217,177,52,255);
 }
 // Bind delegates to this runtime instance, not the class default object.
 OnDraw = DrawSurface;
 OnDrawText = DrawCaption;
}

function bool DrawSurface(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height)
{
 local int StateIndex, Palette;
 if (NavigationPage != None) NavigationPage.DrawNavigationSurface(C);
 StateIndex = Clamp(MenuState,0,4);
 if (TabControl != None && TabControl.ActiveTab == TabButton) StateIndex = 5;
 if (Skin == 1)
 {
  if (Role == 3 || Role == 7 || Role == 12) return true;
  if (Role == 2) { class'AAOChrome'.static.Draw(C,19,Left,Top,Width,Height); return true; }
  if (Role == 8) { class'AAOChrome'.static.Draw(C,22,Left,Top,Width,Height); return true; }
  if (Role == 9) { class'AAOChrome'.static.Draw(C,20,Left,Top,Width,Height); return true; }
  if (Role == 11)
  {
   // the outer frame every tab shares (see DrawImage): the bottom bar's edges, down to the line above the bar
   if (class'AAOMenuStyle'.default.FrameBottom > Top && Width > C.SizeX * 0.8) class'AAOChrome'.static.Draw(C,18,class'AAOMenuStyle'.default.FrameEdge,Top,C.SizeX - 2 * class'AAOMenuStyle'.default.FrameEdge,class'AAOMenuStyle'.default.FrameBottom - Top);
   else class'AAOChrome'.static.Draw(C,18,Left,Top,Width,Height);
   return true;
  }
  if (Role == 4) { class'AAOChrome'.static.Draw(C,14,Left,Top,Width,Height); return true; }
  if (bJoined) { class'AAOChrome'.static.Draw(C,22,Left,Top,Width,Height); return true; }
  Palette = 14;
  if (StateIndex == 5) Palette = 16;
  else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Palette = 17;
  else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Focused' ||
           GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Pressed') Palette = 15;
  // tabs: square bevels glued together (design_8)
  if (TabControl != None) { if (Palette == 16) Palette = 25; else if (Palette == 15) Palette = 24; else Palette = 23; }
  if (TabControl != None && bGoldTab) Palette += 9;
  class'AAOChrome'.static.Draw(C,Palette,Left,Top,Width,Height);
  return true;
 }
 if (StateIndex == 5) Palette = 2;
 else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Palette = 3;
 else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Focused' ||
          GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Pressed') Palette = 1;
 // Keep the reference danger outline in both normal and focused states.
 if (bExitAction && Palette != 3)
 {
  if (Palette == 1) Palette = 12;
  else Palette = 11;
 }
 class'AAOChrome'.static.Draw(C,Palette,Left,Top,Width,Height);
 return true;
}

// A native image (page / box background) drawn as our chrome; the image itself is never drawn (OnDraw returns true).
function bool DrawImage(Canvas C)
{
 local byte SavedStyle;
 local color SavedColor;
 local Plane SavedModulate;
 if (Target == None || Role == 12) return true;
 if (InfoPage < 0) return true;
 // Weapon class: the page's background image is the outer frame every tab shares - the bottom bar's left and right
 // edges, down to the same line above the bar (owner 12 Nov 2026: "dolne menu odstaje i jest szersze")
 if (InfoPage == 7)
 {
  SavedStyle=C.Style; SavedColor=C.DrawColor; SavedModulate=C.ColorModulate;
  C.ColorModulate.X=1; C.ColorModulate.Y=1; C.ColorModulate.Z=1; C.ColorModulate.W=1;
  if (class'AAOMenuStyle'.default.FrameBottom > class'AAOMenuStyle'.default.FrameTop && class'AAOMenuStyle'.default.FrameTop > 0) class'AAOChrome'.static.Draw(C,18,class'AAOMenuStyle'.default.FrameEdge,class'AAOMenuStyle'.default.FrameTop,C.SizeX - 2 * class'AAOMenuStyle'.default.FrameEdge,class'AAOMenuStyle'.default.FrameBottom - class'AAOMenuStyle'.default.FrameTop);
  else if (class'AAOMenuStyle'.default.FrameBottom > Target.ActualTop()) class'AAOChrome'.static.Draw(C,18,class'AAOMenuStyle'.default.FrameEdge,Target.ActualTop(),C.SizeX - 2 * class'AAOMenuStyle'.default.FrameEdge,class'AAOMenuStyle'.default.FrameBottom - Target.ActualTop());
  else class'AAOChrome'.static.Draw(C,18,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight());
  C.Style=SavedStyle; C.DrawColor=SavedColor; C.ColorModulate=SavedModulate;
  return true;
 }
 if (InfoPage > 0 && AAOScore(TeamOwner) != None) { SavedStyle=C.Style; SavedColor=C.DrawColor; SavedModulate=C.ColorModulate; C.ColorModulate.X=1; C.ColorModulate.Y=1; C.ColorModulate.Z=1; C.ColorModulate.W=1; AAOScore(TeamOwner).DrawInfoPage(C, InfoPage, Target); C.Style=SavedStyle; C.DrawColor=SavedColor; C.ColorModulate=SavedModulate; return true; }
 SavedStyle=C.Style; SavedColor=C.DrawColor; SavedModulate=C.ColorModulate;
 C.ColorModulate.X=1; C.ColorModulate.Y=1; C.ColorModulate.Z=1; C.ColorModulate.W=1;
 // a team band of the Team page is a section inside the page frame, like the original's (inner box, its own border)
 if (Role == 2 || TeamBand > 0) class'AAOChrome'.static.Draw(C,19,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight());
 // a page's own background (Weapon class): the same outer frame as every other tab - the bottom bar's left and right
 // edges, down to the same line above the bar (owner 12 Nov 2026: "dolne menu odstaje i jest szersze")
 else if (Role == 11 && class'AAOMenuStyle'.default.FrameBottom > Target.ActualTop()) class'AAOChrome'.static.Draw(C,18,class'AAOMenuStyle'.default.FrameEdge,Target.ActualTop(),C.SizeX - 2 * class'AAOMenuStyle'.default.FrameEdge,class'AAOMenuStyle'.default.FrameBottom - Target.ActualTop());
 else class'AAOChrome'.static.Draw(C,18,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight());
 if (TeamBand > 0 && AAOScore(TeamOwner) != None) AAOScore(TeamOwner).DrawTeamBand(C, TeamBand - 1, Target);
 if (bGoldOutline) class'AAOChrome'.static.Draw(C,28,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight(),true,class'Canvas'.static.MakeColor(217,177,52,170));
 C.Style=SavedStyle; C.DrawColor=SavedColor; C.ColorModulate=SavedModulate;
 return true;
}

// Normalize before native GUIButton wrapping as well as during custom drawing.
static function string CompactCaption(string Text)
{
 Text = Caps(Text);
 // Original captions contain line breaks; keep reference labels on one line.
 Text = Repl(Text,Chr(13),"");
 Text = Repl(Text,Chr(10)," ");
 if (Text == "ADD PLAYER AS BATTLE BUDDY") Text = "ADD BATTLE BUDDY";
 else if (Text == "REMOVE PLAYER AS BATTLE BUDDY") Text = "REMOVE BATTLE BUDDY";
 else if (Text == "ADD SERVER TO FAVORITES") Text = "FAVORITE SERVER";
 else if (Text == "REMOVE SERVER FROM FAVORITES") Text = "IN FAVORITES";
 return Text;
}
function bool DrawCaption(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height, eTextAlign Align, string Text, eFontScale FontScale)
{
 local color Ink, HintInk;
 local float TW, HW, X, Tracking;
 local int Face, HintFace;
 // Only buttons, tabs and header strips get the design face; list rows, labels and briefing text stay native.
 if (Skin == 1 && Role != 0 && Role != 1 && Role != 6 && Role != 4) return false;
 if (Skin == 1 && Role == 4 && class'AAOMenuStyle'.default.HeadCase == 1) return false;  // the original's own header caption
 Text = CompactCaption(Text);
 Face = 9; Tracking = 1.8;
 if (TabControl != None) { Face = 8; Tracking = 1.92; }
 // Use full render dimensions; ClipX/ClipY may already be restricted to this button.
 if (C.SizeX <= 1100 || C.SizeY <= 800)
 {
  Face = 11; Tracking = 1.56;
  if (TabControl != None) { Face = 10; Tracking = 1.68; }
 }
 if (!class'AAOType'.static.Supports(Text)) return false;
 if (Skin == 1 && class'AAOMenuStyle'.default.RootU > 0) return DrawCaptionA(C, MenuState, Left, Top, Width, Height, Align, Text);
 if (Skin == 1)
 {
  Ink = class'Canvas'.static.MakeColor(168,198,156,255);
  if (TabControl != None && TabControl.ActiveTab == TabButton) Ink = class'Canvas'.static.MakeColor(217,177,52,255);
  if (bExitAction) Ink = class'Canvas'.static.MakeColor(232,112,95,255);
 }
 else
 {
  Ink = class'Canvas'.static.MakeColor(233,236,239,255);
  if (TabControl != None && TabControl.ActiveTab == TabButton) Ink = class'Canvas'.static.MakeColor(217,164,65,255);
  if (bExitAction) Ink = class'Canvas'.static.MakeColor(240,122,116,255);
 }
 if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Ink.A = 90;
 TW = class'AAOType'.static.Width(Text,Face,Tracking);
 HW = 0; HintFace = 12;
 if (KeyHint != "") HW = 8 + class'AAOType'.static.Width(KeyHint,HintFace,1.2);
 // Preserve caption alignment requested by the original native component.
 X = Left;
 if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Center') X += (Width-TW-HW)/2;
 else if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Right') X += Width-TW-HW;
 class'AAOType'.static.Draw(C,Text,X,Top+(Height-class'AAOType'.default.LineHeight[Face])/2,Face,Ink,Tracking);
 if (HW > 0)
 {
  HintInk = Ink; HintInk.A = Max(60, int(Ink.A) * 7 / 10);
  if (Skin == 1 && TabControl != None && TabControl.ActiveTab != TabButton) HintInk = class'Canvas'.static.MakeColor(217,177,52,190);
  class'AAOType'.static.Draw(C,KeyHint,X+TW+8,Top+(Height-class'AAOType'.default.LineHeight[HintFace])/2+1,HintFace,HintInk,1.2);
 }
 return true;
}
// Skin 1 caption: Barlow 700 0.9375rem (0.82rem on narrow screens), letter-spacing 0.12em, sage / gold / red,
// key hint (F1..F4) in Plex Mono 0.6875rem after the tab caption (not on narrow screens), heart on Favorite server.
function bool DrawCaptionA(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height, eTextAlign Align, string Text)
{
 local float K, Mul, TW, HW, IW, X, U;
 local color Ink, HintInk;
 local bool bOn, bOff;
 U = class'AAOMenuStyle'.default.RootU;
 K = class'AAOType'.default.Scale;
 Mul = 1; if (class'AAOMenuStyle'.default.bNarrow) Mul = 0.875;
 // column header strips of the stock lists: Barlow 0.75rem cream, like the Score table's header bar
 if (Role == 4) return DrawHeaderCaptionA(C, Left, Top, Width, Height, Align, Text);
 bOn = TabControl != None && TabControl.ActiveTab == TabButton;
 bOff = GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled';
 Ink = class'Canvas'.static.MakeColor(168,198,156,255);
 if (bOn) Ink = class'Canvas'.static.MakeColor(217,177,52,255);
 if (bExitAction) Ink = class'Canvas'.static.MakeColor(232,112,95,255);
 if (bFavorite && Text == "IN FAVORITES") { Ink = class'Canvas'.static.MakeColor(111,135,107,255); bOff = false; }
 if (bJoined) { Ink = class'Canvas'.static.MakeColor(217,177,52,255); bOff = false; }
 if (bGoldTab) { Ink = class'Canvas'.static.MakeColor(28,22,6,255); if (bOn) Ink = class'Canvas'.static.MakeColor(12,9,2,255); }
 if (bOff) Ink.A = 100;
 if (TabButton != None && class'AAOMenuStyle'.default.bDeathmatch && Text == "TEAM") Text = "JOIN";
 class'AAOType'.default.Scale = U / 19.2 * Mul;
 TW = class'AAOType'.static.Width(Text, 27, 0.12 * 18);
 HW = 0;
 if (KeyHint != "" && !class'AAOMenuStyle'.default.bNarrow) HW = U * 0.5 + class'AAOType'.static.Width(KeyHint, 28, 0) * 0.6875 / (13.0 / 19.2) / Mul;
 IW = 0; if (bFavorite) IW = U * 1.5;
 X = Left + (Width - TW - HW - IW) / 2;
 if (bFavorite)
 {
  if (Text == "IN FAVORITES") class'AAOIcons'.static.Draw(C, 9, X, Top + (Height - U) / 2, U, U);
  else class'AAOIcons'.static.Draw(C, 8, X, Top + (Height - U) / 2, U, U);
  X += IW;
 }
 class'AAOType'.static.Draw(C, Text, X, Top + (Height - class'AAOType'.static.LH(27)) / 2, 27, Ink, 0.12 * 18);
 if (HW > 0)
 {
  HintInk = class'Canvas'.static.MakeColor(111,135,107,255);
  if (bOn) HintInk = class'Canvas'.static.MakeColor(217,177,52,178);
  class'AAOType'.default.Scale = U / 19.2;
  class'AAOType'.static.Draw(C, KeyHint, X + TW + U * 0.5, Top + (Height - class'AAOType'.static.LH(28)) / 2, 28, HintInk, 0);
 }
 class'AAOType'.default.Scale = K;
 return true;
}
function bool DrawHeaderCaptionA(Canvas C, float Left, float Top, float Width, float Height, eTextAlign Align, string Text)
{
 local float K, TW, X, U;
 U = class'AAOMenuStyle'.default.RootU;
 K = class'AAOType'.default.Scale;
 class'AAOType'.default.Scale = U / 19.2;
 Text = Caps(Text);
 TW = class'AAOType'.static.Width(Text, 22, 0.12 * 14);
 X = Left + U * 0.5;
 if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Center') X = Left + (Width - TW) / 2;
 else if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Right') X = Left + Width - TW - U * 0.5;
 class'AAOType'.static.Draw(C, Text, X, Top + (Height - class'AAOType'.static.LH(22)) / 2, 22, class'Canvas'.static.MakeColor(243,236,217,255), 0.12 * 14);
 class'AAOType'.default.Scale = K;
 return true;
}
defaultproperties
{
 KeyName="AAO285Menu"
 OnDraw=DrawSurface
 OnDrawText=DrawCaption
 FontNames(0)="AAFontSmall"
 FontNames(1)="AAFontSmall"
 FontNames(2)="AAFontSmall"
 FontNames(3)="AAFontSmall"
 FontNames(4)="AAFontSmall"
 FontNames(5)="AAFontSmall"
 FontNames(6)="AAFontSmall"
 FontNames(7)="AAFontSmall"
 FontNames(8)="AAFontSmall"
 FontNames(9)="AAFontSmall"
 FontNames(10)="AAFontSmall"
 FontNames(11)="AAFontSmall"
 FontNames(12)="AAFontSmall"
 FontNames(13)="AAFontSmall"
 FontNames(14)="AAFontSmall"
 FontColors(0)=(R=168,G=198,B=156,A=255)
 FontColors(1)=(R=168,G=198,B=156,A=255)
 FontColors(2)=(R=168,G=198,B=156,A=255)
 FontColors(3)=(R=168,G=198,B=156,A=255)
 FontColors(4)=(R=168,G=198,B=156,A=255)
 FontColors(3)=(R=168,G=198,B=156,A=110)
}
