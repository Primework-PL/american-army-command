// Native menu chrome. Existing GUI buttons retain their actions and hit targets.
class AAOMenuStyle extends GUIStyles;

var bool bExitAction;
var GUITabControl TabControl;
var GUITabButton TabButton;
var ConstantColor Paint[12];
var FinalBlend Blend[12];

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

function Fill(Canvas C, int StateIndex, float X, float Y, float W, float H)
{
 C.SetPos(X,Y);
 C.DrawTile(Blend[StateIndex],W,H,0,0,2,2);
}
function bool DrawSurface(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height)
{
 local int StateIndex, I, R;
 local float Inset, InnerInset;
 local byte SavedStyle;
 local color SavedColor, Surface, Edge;
 StateIndex = Clamp(MenuState,0,4);
 if (TabControl != None && TabControl.ActiveTab == TabButton) StateIndex = 5;
 if (Blend[StateIndex] == None)
 {
  Surface = class'Canvas'.static.MakeColor(255,255,255,18);
  if (StateIndex == 5 || GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Focused' || GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Pressed')
   Surface = class'Canvas'.static.MakeColor(217,164,65,41);
  if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Surface.A = 9;
  Edge = class'Canvas'.static.MakeColor(255,255,255,36);
  if (StateIndex == 5) Edge = class'Canvas'.static.MakeColor(217,164,65,115);
  if (GetEnum(enum'XInterface.GUI.eMenuState',MenuState) == 'MSAT_Disabled') Edge.A = 18;
  Paint[StateIndex+6] = new class'ConstantColor'; Paint[StateIndex+6].Color = Edge;
  Blend[StateIndex+6] = new class'FinalBlend'; Blend[StateIndex+6].Material = Paint[StateIndex+6];
  Blend[StateIndex+6].FrameBufferBlending = FB_AlphaBlend;
  Blend[StateIndex+6].ZWrite = false; Blend[StateIndex+6].ZTest = false;
  Paint[StateIndex] = new class'ConstantColor'; Paint[StateIndex].Color = Surface;
  Blend[StateIndex] = new class'FinalBlend'; Blend[StateIndex].Material = Paint[StateIndex];
  Blend[StateIndex].FrameBufferBlending = FB_AlphaBlend;
  Blend[StateIndex].ZWrite = false; Blend[StateIndex].ZTest = false;
 }
 SavedStyle = C.Style; SavedColor = C.DrawColor;
 C.Style = 1; C.DrawColor = class'Canvas'.static.MakeColor(255,255,255,255);
 R = int(FMin(6,FMin(Width,Height)/2));
 Fill(C,StateIndex,Left,Top+R,Width,Height-2*R);
 for (I=0;I<R;I++)
 {
  Inset = R-Sqrt(R*R-(R-I-0.5)*(R-I-0.5));
  Fill(C,StateIndex,Left+Inset,Top+I,Width-2*Inset,1);
  Fill(C,StateIndex,Left+Inset,Top+Height-I-1,Width-2*Inset,1);
 }
 // One-pixel inset outline: draw only the ring, leaving the transparent centre intact.
 if (R > 0)
 {
  Fill(C,StateIndex+6,Left,Top+R,1,Height-2*R);
  Fill(C,StateIndex+6,Left+Width-1,Top+R,1,Height-2*R);
  for (I=0;I<R;I++)
  {
   Inset = R-Sqrt(R*R-(R-I-0.5)*(R-I-0.5));
   if (I == 0) InnerInset = Width/2;
   else InnerInset = R-Sqrt(FMax(0,(R-1)*(R-1)-(R-I-0.5)*(R-I-0.5)));
   Fill(C,StateIndex+6,Left+Inset,Top+I,InnerInset-Inset,1);
   Fill(C,StateIndex+6,Left+Width-InnerInset,Top+I,InnerInset-Inset,1);
   Fill(C,StateIndex+6,Left+Inset,Top+Height-I-1,InnerInset-Inset,1);
   Fill(C,StateIndex+6,Left+Width-InnerInset,Top+Height-I-1,InnerInset-Inset,1);
  }
 }
 C.Style = SavedStyle; C.DrawColor = SavedColor;
 return true;
}
function bool DrawCaption(Canvas C, eMenuState MenuState, float Left, float Top, float Width, float Height, eTextAlign Align, string Text, eFontScale FontScale)
{
 local color Ink;
 local float TW, X, Tracking;
 local int Face;
 Text = Caps(Text);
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
