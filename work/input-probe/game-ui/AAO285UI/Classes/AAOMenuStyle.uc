// Native menu chrome. Existing GUI buttons retain their actions and hit targets.
class AAOMenuStyle extends GUIStyles;

var bool bExitAction;
var GUITabControl TabControl;
var GUITabButton TabButton;
var AAOScore NavigationPage;

function Configure(GUIController MenuController)
{
 local int I;
 Controller = MenuController;
 for (I=0;I<15;I++) FontNames[I] = "AAFontSmall";
 Initialize();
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
 local color Ink;
 local float TW, X, Tracking;
 local int Face;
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
 Ink = class'Canvas'.static.MakeColor(233,236,239,255);
 if (TabControl != None && TabControl.ActiveTab == TabButton) Ink = class'Canvas'.static.MakeColor(217,164,65,255);
 if (bExitAction) Ink = class'Canvas'.static.MakeColor(240,122,116,255);
 if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Ink.A = 90;
 TW = class'AAOType'.static.Width(Text,Face,Tracking);
 // Preserve caption alignment requested by the original native component.
 X = Left;
 if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Center') X += (Width-TW)/2;
 else if (GetEnum(enum'XInterface.GUI.eTextAlign',Align) == 'TXTA_Right') X += Width-TW;
 class'AAOType'.static.Draw(C,Text,X,Top+(Height-class'AAOType'.default.LineHeight[Face])/2,Face,Ink,Tracking);
 return true;
}
defaultproperties
{
 KeyName="AAO285Menu"
 OnDraw=DrawSurface
 OnDrawText=DrawCaption
}
