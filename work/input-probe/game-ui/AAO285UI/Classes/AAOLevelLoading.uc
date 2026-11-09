//=============================================================================
// AAOLevelLoading: the original game's map loading screen in the AAO285 look (owner, 9 Nov 2026, reference
// launcher/assets/loading/urban-assault-3.jpg): the map picture over the whole screen, no big logo, at the bottom the
// map name (URBAN ASSAULT) and the mode (CLASSIC / DEATHMATCH / CO-OP ...) with the server's name.
//
// The engine draws a vignette ONCE (UD3D9RenderDevice::DisplayLoadingProgress keeps that frame) and then paints its
// own progress strip at the bottom from another thread: the stage text and the bar (docs/DEVICE-LOG.md, 9 Nov 05:00).
// aao285-run restyles that strip (thin gold bar, stage text on the right) and makes it StripPx() high; this screen
// leaves exactly that band pure black, so the strip and the picture meet without an edge.
//
// LoadingClass / ConnectingMenuClass point here only when the launcher writes them (desktop app, this package
// installed); Mode and Server come from the launcher too (User.ini [AAO285UI.AAOLevelLoading]).
//=============================================================================
class AAOLevelLoading extends Vignette config(User);

#exec TEXTURE IMPORT NAME=LoadUrbanAssault FILE="Textures\LoadUrbanAssault.tga" GROUP="Load" MIPS=OFF DXT=1
#exec TEXTURE IMPORT NAME=LoadSnakePlain FILE="Textures\LoadSnakePlain.tga" GROUP="Load" MIPS=OFF DXT=1
#exec TEXTURE IMPORT NAME=LoadDefault FILE="Textures\LoadDefault.tga" GROUP="Load" MIPS=OFF DXT=1

var config string Mode;     // already translated, e.g. "CLASSIC"
var config string Server;   // the server's name, e.g. "AAO285.gg | Public | MapVote"
var Texture Pictures[3];
var string PictureMaps[3];
var FinalBlend Shade[24];
var ConstantColor ShadeColor[24];
var FinalBlend Solid;
var ConstantColor SolidColor;
var int Draws;

// The strip the engine repaints, in pixels: the same formula as aao285-run (RestyleLoadingStrip).
static function float StripPx(float H)
{
	return float(int(64.0 * H / 1080.0 + 0.5));
}

// "Urban_Assault.aao?Name=x" or "...\Maps\Urban_Assault" -> "Urban_Assault"
static function string MapPackage(string S)
{
	local int P;
	P = InStr(S, "?");
	if (P >= 0) S = Left(S, P);
	P = InStr(S, "#");
	if (P >= 0) S = Left(S, P);
	while (InStr(S, "/") >= 0) S = Mid(S, InStr(S, "/") + 1);
	while (InStr(S, "\\") >= 0) S = Mid(S, InStr(S, "\\") + 1);
	P = InStr(S, ".");
	if (P >= 0) S = Left(S, P);
	return S;
}

// Urban_Assault -> URBAN ASSAULT, SFSnakePlain -> SF SNAKE PLAIN (as map_title in serve-isolated.py)
static function string MapTitle(string S)
{
	local int I;
	local string C, Prev, Out;
	if (Left(S, 2) == "SF" && Len(S) > 2 && Mid(S, 2, 1) != "_" && Mid(S, 2, 1) != " ") S = "SF " $ Mid(S, 2);
	for (I = 0; I < Len(S); I++)
	{
		C = Mid(S, I, 1);
		if (C == "_") C = " ";
		if (I > 0 && C != " " && Caps(C) == C && Locs(C) != C && Prev != " " && Locs(Prev) == Prev && Caps(Prev) != Prev) Out = Out $ " ";
		Out = Out $ C;
		Prev = C;
	}
	return Caps(Out);
}

function Texture PictureFor(string Package)
{
	local int I;
	for (I = 0; I < ArrayCount(PictureMaps); I++)
		if (PictureMaps[I] != "" && PictureMaps[I] ~= Package) return Pictures[I];
	return Pictures[ArrayCount(Pictures) - 1];
}

function FinalBlend Tint(int I, color Col)
{
	if (Shade[I] == None)
	{
		ShadeColor[I] = new class'ConstantColor';
		Shade[I] = new class'FinalBlend';
		Shade[I].Material = ShadeColor[I];
		Shade[I].FrameBufferBlending = FB_AlphaBlend;
		Shade[I].ZWrite = false;
		Shade[I].ZTest = false;
	}
	ShadeColor[I].Color = Col;
	return Shade[I];
}

function Rect(Canvas C, Material M, float X, float Y, float W, float H)
{
	C.Style = 1;
	C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
	C.SetPos(X, Y);
	C.DrawTile(M, W, H, 0, 0, 2, 2);
}

// Text in the AAO285 typeface (AAOType) at Size pixels on screen; other characters with the engine's own font.
function float Text(Canvas C, string S, float X, float Y, int Face, float Size, color Ink, float TrackEm, optional bool bMeasure)
{
	local float Old, K, XL, YL;
	if (!class'AAOType'.static.Supports(S))
	{
		C.Font = C.MedFont;
		C.StrLen(S, XL, YL);
		if (!bMeasure)
		{
			C.Style = 1;
			C.DrawColor = Ink;
			C.SetPos(X, Y);
			C.DrawText(S, false);
		}
		return XL;
	}
	Old = class'AAOType'.default.Scale;
	K = Size / class'AAOType'.default.LineHeight[Face];
	class'AAOType'.default.Scale = K;
	XL = class'AAOType'.static.Width(S, Face, TrackEm * class'AAOType'.default.LineHeight[Face]);
	if (!bMeasure) class'AAOType'.static.Draw(C, S, X, Y, Face, Ink, TrackEm * class'AAOType'.default.LineHeight[Face]);
	class'AAOType'.default.Scale = Old;
	return XL;
}

simulated event DrawVignette(Canvas C, float Progress)
{
	local Texture Pic;
	local float W, H, K, Strip, X, Y, PW, PH, U, V, UL, VL, A, Y0, Y1, SliceH, ModeW, NameH;
	local int I;
	local string Package, Name;
	local color Gold, Muted, White;

	Draws++;
	W = C.ClipX; H = C.ClipY;
	Package = MapPackage(MapName);
	Log("AAOLevelLoading draw " $ Draws $ " " $ int(W) $ "x" $ int(H) $ " map " $ Package $ " progress " $ Progress);
	C.Reset();
	K = FMin(H / 1080.0, W / 1600.0);
	Strip = StripPx(H);

	// 1. the map picture, covering the screen (16:9 stored in a 2:1 texture)
	Pic = PictureFor(Package);
	Rect(C, Tint(23, class'Canvas'.static.MakeColor(8, 9, 11, 255)), 0, 0, W, H);
	if (Pic != None)
	{
		PW = Pic.USize; PH = Pic.VSize;
		U = 0; V = 0; UL = PW; VL = PH;
		if (W / H > 16.0 / 9.0) { VL = PH * (16.0 / 9.0) / (W / H); V = (PH - VL) * 0.42; }
		else { UL = PW * (W / H) / (16.0 / 9.0); U = (PW - UL) / 2; }
		C.Style = 1;
		C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
		C.SetPos(0, 0);
		C.DrawTile(Pic, W, H, U, V, UL, VL);
	}

	// 2. darkening: a soft top edge, a deep bottom gradient that ends in pure black where the engine's strip is
	Y1 = H - Strip;
	Y0 = H * 0.46;
	SliceH = (Y1 - Y0) / 20.0;
	for (I = 0; I < 20; I++)
	{
		A = float(I + 1) / 20.0;
		A = A * A * (3.0 - 2.0 * A);
		Rect(C, Tint(I, class'Canvas'.static.MakeColor(0, 0, 0, byte(245.0 * A))), 0, Y0 + I * SliceH, W, SliceH + 1);
	}
	Rect(C, Tint(20, class'Canvas'.static.MakeColor(0, 0, 0, 255)), 0, Y1, W, Strip + 1);
	Rect(C, Tint(21, class'Canvas'.static.MakeColor(0, 0, 0, 120)), 0, 0, W, 90 * K);

	// 3. map name and mode (left)
	Gold = class'Canvas'.static.MakeColor(232, 189, 104, 255);
	Muted = class'Canvas'.static.MakeColor(160, 167, 175, 255);
	White = class'Canvas'.static.MakeColor(255, 255, 255, 255);
	X = 72 * K;
	Y = Y1 - 30 * K - 17 * K;
	ModeW = 0;
	if (Mode != "")
	{
		ModeW = Text(C, Caps(Mode), X, Y, 22, 17 * K, Gold, 0.34);
		if (Server != "")
		{
			Rect(C, Tint(22, class'Canvas'.static.MakeColor(255, 255, 255, 80)), X + ModeW + 16 * K, Y + 2 * K, FMax(1, K), 14 * K);
			Text(C, Server, X + ModeW + 32 * K, Y, 22, 17 * K, Muted, 0.08);
		}
	}
	else if (Server != "") Text(C, Server, X, Y, 22, 17 * K, Muted, 0.08);
	Name = MapTitle(Package);
	NameH = 84 * K;
	Text(C, Name, X - 3 * K, Y - 10 * K - NameH, 6, NameH, White, 0.01);
}

defaultproperties
{
	Pictures(0)=Texture'AAO285UI.Load.LoadUrbanAssault'
	Pictures(1)=Texture'AAO285UI.Load.LoadSnakePlain'
	Pictures(2)=Texture'AAO285UI.Load.LoadDefault'
	PictureMaps(0)="Urban_Assault"
	PictureMaps(1)="SFSnakePlain"
	PictureMaps(2)=""
}
