// Pictures of the Tracker tab that are not a player's avatar (owner, 13 Nov 2026: "klany tez musza miec swoje avatary
// i bannery"): a clan's logo, a clan's banner, a player's own banner. Same way as AAOAvatars: the script cannot decode
// a picture, so it writes what it wants (Kind + WantName, WantId = -1 - a hash of both) and the client next to it
// (avatar-slot.mjs in the browser engine's worker) downloads the picture, writes PicW x PicH pixels into Slot and then
// ReadyId = WantId. Until then, and when there is no picture, Draw returns false and the page draws its own fallback.
// Kind 1 clan logo, 2 clan banner (name = the clan tag), 3 player banner (name = the account).
// One object per slot; AAOScore makes them (Pics) and gives each its own texture.
class AAOPicture extends Object;

#exec TEXTURE IMPORT NAME=PicLogo FILE="Textures\PicLogo.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicBanner FILE="Textures\PicBanner.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=DefBanner FILE="Textures\DefBanner.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=DefBannerClan FILE="Textures\DefBannerClan.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow0 FILE="Textures\PicRow0.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow1 FILE="Textures\PicRow1.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow2 FILE="Textures\PicRow2.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow3 FILE="Textures\PicRow3.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow4 FILE="Textures\PicRow4.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow5 FILE="Textures\PicRow5.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow6 FILE="Textures\PicRow6.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow7 FILE="Textures\PicRow7.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow8 FILE="Textures\PicRow8.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow9 FILE="Textures\PicRow9.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow10 FILE="Textures\PicRow10.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow11 FILE="Textures\PicRow11.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow12 FILE="Textures\PicRow12.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow13 FILE="Textures\PicRow13.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow14 FILE="Textures\PicRow14.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow15 FILE="Textures\PicRow15.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow16 FILE="Textures\PicRow16.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow17 FILE="Textures\PicRow17.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow18 FILE="Textures\PicRow18.tga" GROUP="UI" MIPS=OFF FLAGS=2
#exec TEXTURE IMPORT NAME=PicRow19 FILE="Textures\PicRow19.tga" GROUP="UI" MIPS=OFF FLAGS=2

var int WantId, ReadyId, Kind, PicW, PicH;
var Texture Slot;
var FinalBlend SlotBlend;
var string WantName;
var Texture DefTex[2];
var FinalBlend DefBlend[2];

function bool Show(int K, string N)
{
 local int I, H;
 if (N == "" || Slot == None) return false;
 H = K;
 for (I = 0; I < Len(N); I++) H = (H * 31 + Asc(Mid(N, I, 1))) & 67108863;
 Kind = K;
 WantName = N;
 WantId = -1 - H;
 return ReadyId != 0 && ReadyId == WantId;
}
// the picture covers the box: cut to the box's shape round the picture's middle. False = not there (yet).
function bool Draw(Canvas C, int K, string N, float X, float Y, float W, float H)
{
 local byte OldStyle;
 local color OldColor;
 local float U, V, UL, VL;
 if (!Show(K, N) || W <= 0 || H <= 0) return false;
 if (SlotBlend == None)
 {
  SlotBlend = new class'FinalBlend';
  SlotBlend.Material = Slot;
  SlotBlend.FrameBufferBlending = FB_AlphaBlend;
  SlotBlend.ZWrite = false;
  SlotBlend.ZTest = false;
 }
 UL = PicW; VL = PicH;
 if (W / H > float(PicW) / float(PicH)) VL = PicW * H / W; else UL = PicH * W / H;
 U = (PicW - UL) / 2; V = (PicH - VL) / 2;
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1; C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y); C.DrawTile(SlotBlend, W, H, U, V, UL, VL);
 C.Style = OldStyle; C.DrawColor = OldColor;
 return true;
}

// the default banner (the site's default strip; 1 = the clan one), cut to the box like a custom one
function DrawDefaultBanner(Canvas C, int Which, float X, float Y, float W, float H)
{
 local byte OldStyle;
 local color OldColor;
 local float V, VL;
 if (Which < 0 || Which > 1 || DefTex[Which] == None || W <= 0 || H <= 0) return;
 if (DefBlend[Which] == None)
 {
  DefBlend[Which] = new class'FinalBlend';
  DefBlend[Which].Material = DefTex[Which];
  DefBlend[Which].FrameBufferBlending = FB_AlphaBlend;
  DefBlend[Which].ZWrite = false;
  DefBlend[Which].ZTest = false;
 }
 VL = FMin(128, 512 * H / W); V = (128 - VL) / 2;
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1; C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y); C.DrawTile(DefBlend[Which], W, H, 0, V, 512, VL);
 C.Style = OldStyle; C.DrawColor = OldColor;
}

defaultproperties
{
 DefTex(0)=Texture'AAO285UI.UI.DefBanner'
 DefTex(1)=Texture'AAO285UI.UI.DefBannerClan'
 PicW=64
 PicH=64
}
