// Native menu chrome. Existing GUI buttons retain their actions and hit targets.
// Skin 0: the dark-glass look (design/ingame-ui). Skin 1: the original America's Army menu colours (design/f1-menu:
// dark green bevel, sage text, gold selection). With Skin 1 the same object also re-skins the stock pages (Weapon class,
// Team, Map, Server info, Match stats, Help): one instance per native component, assigned by AAOScore.SkinTree, drawing
// only the surface; the component's own logic, text, icons and hit areas stay the engine's.
class AAOMenuStyle extends GUIStyles;

var bool bExitAction;
var GUITabControl TabControl;
var GUITabButton TabButton;
var AAOScore NavigationPage;
var int Skin;
// 0 button, 1 tab, 2 list well, 3 plain text (no surface), 4 header bar, 5 check box, 6 combo button, 7 unit letter,
// 8 selected list row, 9 strip (tab bar / footer), 10 scroll bar part, 11 panel, 12 hidden image
var int Role;
var string KeyHint;        // tab key shown after the caption ("F1")
var GUIComponent Target;   // the native component whose OnDraw this object replaces (images, Role 11 / 12)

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
  if (Role == 11) { class'AAOChrome'.static.Draw(C,18,Left,Top,Width,Height); return true; }
  if (Role == 4) { class'AAOChrome'.static.Draw(C,14,Left,Top,Width,Height); return true; }
  Palette = 14;
  if (StateIndex == 5) Palette = 16;
  else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Palette = 17;
  else if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Focused' ||
           GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Pressed') Palette = 15;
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
 SavedStyle=C.Style; SavedColor=C.DrawColor; SavedModulate=C.ColorModulate;
 C.ColorModulate.X=1; C.ColorModulate.Y=1; C.ColorModulate.Z=1; C.ColorModulate.W=1;
 if (Role == 2) class'AAOChrome'.static.Draw(C,19,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight());
 else class'AAOChrome'.static.Draw(C,18,Target.ActualLeft(),Target.ActualTop(),Target.ActualWidth(),Target.ActualHeight());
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
 else if (Text == "ADD SERVER TO FAVORITES") Text = "ADD TO FAVORITES";
 else if (Text == "REMOVE SERVER FROM FAVORITES") Text = "REMOVE FAVORITE";
 return Text;
}
function bool DrawCaption(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height, eTextAlign Align, string Text, eFontScale FontScale)
{
 local color Ink, HintInk;
 local float TW, HW, X, Tracking;
 local int Face, HintFace;
 // Only buttons and tabs get the design face; list rows, labels and briefing text stay native (FontColors above).
 if (Skin == 1 && Role != 0 && Role != 1 && Role != 6) return false;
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
