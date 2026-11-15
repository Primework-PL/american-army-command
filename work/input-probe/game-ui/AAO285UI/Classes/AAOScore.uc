//=============================================================================
// AAOScore: the AAO285 scoreboard inside the game's own Esc menu (owner, 5 Nov 2026: "in the game, instead of the
// current scoreboard after Esc, not an overlay"). Visual source: design/ingame-ui.
// Native Canvas draws supplied font atlases, team emblems, original AA point columns and tracker ranks.
// Enemy/KIA columns are game points, not event counts. The anchored card uses replicated actual K/D.
// Team colors are fixed to side index; round wins come from TeamInfo.teamScore.
//
// AAGameMenu builds its tabs from PanelClasses[] / TournamentPanelClasses[] ("AGP_Interface.AAGameMenu_Score" is
// entry 0): the browser runtime and the native helpers point that entry at "AAO285UI.AAOScore" in memory.
// Texts: AAOText (generated from launcher/strings.json). English is forced for the current owner review.
//=============================================================================
class AAOScore extends AATeamGamePanel config(User);

var config string Lang;
// Skin 0 = dark glass (design/ingame-ui, the first look); 1 = the original America's Army menu colours (design/f1-menu,
// owner 7 Nov 2026: "dopasowane kolorystycznie do oryginału"). Chrome indices / colours are set by ApplySkin().
var config int Skin;
// Panel opacity (owner 12 Nov 2026: "przeswit zbyt przeswitujacy ... rozne wersje"): 0 = the panel texture alone
// (60 % dark), up to 510 = two more layers of it; see AAOChrome.Draw. [AAO285UI.AAOScore] Glass=... in User.ini.
var config int Glass;
// Column headers (owner 12 Nov 2026: "moze nie drukowanymi ... tak jak w oryginale czyli Class, Honor, Player Name"):
// 0 = capitals in the header face (as live), 1 = the original's "Class / Honor / Player Name" in the text face; the
// Weapon class list headers then draw their own original captions (AAOMenuStyle). For comparison pictures.
var config int HeadCase;
var int ChromePanel, ChromeStrip, ChromeFooter, ChromeCard, ChromeWell, ChromeBar, ChromeGold;
var color cColHead, cStrip, cChip;
var array<GUIComponent> Skinned;
var array<GUIComponent> ImgComp;
var array<AAOMenuStyle> ImgStyle;
var AAOMenuStyle JoinedStyle, JoinStyle[2];
var AAUnitGMCList UnitList;
var int TabFontBucket;
var int SkinPass, SkinFrame;
var bool bStackSkinned;
var GUITabButton LastActiveTab;
var AAGameMenu StyledPage, HookedPage;
// Skin 1 scale state (SetupScale): px per rem, breakpoints, column geometry of the current table
var float AU;
var bool bH820, bH640, bW1100;
var float ColX[12], ColW[12], ColWid[12];
var float SecL[10], SecR[10];  // grid look sections (LayoutSections)
var Canvas CanvasRef;
// Player card actions (design/f1-menu PNG 02-05): Mute voice / Vote kick / Report. Vote kick goes to the game's own
// HumanController.ServerVoteKick (reasons 1-5 as in the original 'votekick'); mute and report are requests for the
// launcher (gpu-init-worker reads ActionSerial / ActionRequest and the launcher mutes the voice participant or posts
// the report to the aao285.gg API). Owner 15 Nov 2026 (native game): mutes live in AAOVoiceHud (saved, sent to the
// server); a report goes to the server as "mutate aao report <reason> <name>" (AAOBootstrap -> aa-server ->
// /api/server/act -> staff reports + Discord), for native and browser clients alike.
var string ActionRequest;
var int ActionSerial;
// Team voice (owner, 8 Nov 2026): PlayerID + 1 of every team mate talking right now, written by the browser launcher
// (gpu-init-worker watchSpeaking, from the LiveKit active speakers of the player's team room); 0 = empty slot.
var int SpeakIds[16];
var AAOAvatars AvatarSlot;   // account avatar on the player card (AAOAvatars, docs/AVATARS-IN-GAME.md)
var float TBL, TBW;
var FinalBlend GroupBlend[32];  // original AA group icons (DrawGroupIcon)           // Team tab bands inside the page backdrop (left, width as fractions of the page)
var array<string> MutedNames, ReportedNames;   // MutedNames: only when no AAOVoiceHud is found
var float VoiceBtnL, VoiceBtnT, VoiceBtnR, VoiceBtnB;   // "all voice off" speaker at the top right of the table
var int CardMode;            // 0 buttons, 1 vote reasons, 2 report reasons, 3 "Reported", 4 "Vote started"
var float BtnL[3], BtnR[3], BtnT, BtnB;
var float ReasonL[6], ReasonR[6], ReasonT[6], ReasonB[6];
var int NumReasons;
var string VoteReason[5], ReportKey[6], ReportReason[6];
var AAOMenuStyle MenuButtonStyle, ExitButtonStyle, FavStyle;

var Texture White;
// 128: the Tracker tab alone uses some forty colours (K/D tiers, chips); with 32 a full cache silently drew nothing
var ConstantColor SurfaceColor[128];
var FinalBlend SurfaceBlend[128];
var int SurfaceCount;
var Texture RankTex[13], RankDevTex[13];
var FinalBlend RankBlend[26];
var bool DrawingDeadRow;
var string RankIcon[13], RankName[13];
var int RankHonor[13];
var color cScoreValue, cPenalty;
var color cGold, cText, cText2, cMuted, cBlue, cRed, cGlass, cBlock, cRowLine, cMine, cHover, cDev, cHonor, cWestRow, cEastRow, cMineEdge, cFFARow;
var int LangIdx;
var float TableRowH;
var int TypeFace, ActiveScrollTeam;
var int TeamCapacity[2], TeamOffset[2], TeamCount[2];
var float ScrollX[2], ScrollT[2], ScrollB[2];
var AAOGameState SharedState;
var AAGameMenu_TeamSelect TeamPage;
// Server info hit boxes (links, buttons), rebuilt every frame by DrawServerInfoA
var float HitL[16], HitT[16], HitR[16], HitB[16];
// Tracker tab (see EnsureTrackerTab): the panel, this player's line, the last question / shown answer, the view
var AAOTrackerTab TrackerTab;
var AAGameMenu TrackerTabPage;
var AAOTrackerLink TrkLink;
// TrkView 0 list (TrkMode 0 players, 1 clans, 2 PAC search), 1 a player's jacket (TrkTab, TrkPPage), 2 a clan
var int TrkAsk, TrkShown, TrkView, TrkBackView, TrkMode, TrkTab, TrkPPage, TrkPage, TrkPeriod, TrkTries;
var string TrkHead, TrkRow[22], TrkRowName[22], TrkQ, TrkName, TrkClan;
var float TrkSendAt, TrkAskedAt, TrkNextLive;
var bool bTrkWaiting;
var float THitL[48], THitT[48], THitR[48], THitB[48];
var int THitAct[48], THitN;
var float TrkSearchL, TrkSearchT, TrkSearchW, TrkSearchH;
var string TrkPeriodName[3], TrkModeName[3], TrkModeSub[3], TrkTabName[7], TrkTabKey[7];
// pictures next to avatars (AAOPicture): 0 a clan's logo, 1 a banner (clan or player), 2..21 the logos of the clan rows
var AAOPicture Pics[22];
// the table being drawn: column edges, weights and captions (TrkLayout / TrkHeadRow)
var float TCX[12], TCW[12], TCWt[12];
var string TCName[12];
var int TCN;
var int HitAct[16], HitN;
var bool bBrowserHost;
var bool bTeamDMHidden, bWeaponDMHidden;
var bool bDMWeaponFirst;       // deathmatch: Weapon class was opened once for a player not in the match yet (owner, 9 Nov)
var string DMClass;          // deathmatch weapon class chosen on this client (r / ar / s; the server keeps it per player)   // set by the browser engine's worker: links / copy go to the launcher page
var config string LinkLabel[8], LinkShort[8], LinkUrl[8];
var string HelpCol[8], HelpColText[8], HelpIconName[13], HelpIconText[13], HelpKey[12], HelpKeyText[12];
var int HelpIcon[13];
var color HelpIconCol[13];
var float TeamT;  // where the shared page frame starts, as a fraction of the page panel (PageT)
var float TeamK;  // Team (F3) layout per design/f1-menu archive 9 (PNG 11)
// Valid only during one OnDraw; never retain a slot across replication updates.
var PlayerReplicationInfo FrameSlotPRI[64];
var int FrameSlotValue[64], FrameSlotCount;
var bool FrameStateSearched;

// what the last frame drew, for clicks
var float RowTop[64], RowBottom[64], RowLeft, RowRight;
var float RowStartX[64], RowEndX[64];
var float SpectatorHeight, SpecMoreL, SpecMoreT, SpecMoreR, SpecMoreB;
var int SpecStart, SpecNext;
var PlayerReplicationInfo RowPRI[64];
var int NumRows;
var PlayerReplicationInfo CardPRI;
var float BackL, BackT, BackR, BackB;
var float CardL, CardT, CardW, CardH;

function InitComponent(GUIController MyController, GUIComponent MyOwner)
{
	local int i;

	Super.InitComponent(MyController, MyOwner);
	OnDraw = InternalOnDraw;
	OnClick = InternalOnClick;
 OnKeyEvent = InternalOnKeyEvent;
	White = Texture(DynamicLoadObject("Engine.WhiteSquareTexture", class'Texture'));
	for (i = 0; i < 13; i++)
	{
		RankTex[i] = Texture(DynamicLoadObject("AAO285_Ranks.rank_" $ RankIcon[i], class'Texture', true));
		RankDevTex[i] = Texture(DynamicLoadObject("AAO285_Ranks.rankdev_" $ RankIcon[i], class'Texture', true));
	}
	// Owner decision, 5 Nov 2026: English only until the scoreboard is approved.
	LangIdx = class'AAOText'.static.LangIndex("en");
	ApplySkin();
	// The menu may open on another tab (F2 / F3 at join) and this panel then never draws: hook the footer image, which
	// is drawn on every tab, and style the page from there once its tabs exist (HookPage / DrawFooterSurface).
	HookPage();
}

function HookPage()
{
 local AAGameMenu Page;
 Page = AAGameMenu(OwnerPage());
 if (Page == None || Page == HookedPage || Page.i_MidGamePanel == None) return;
 Page.i_MidGamePanel.OnDraw = DrawFooterSurface;
 HookedPage = Page;
}

// Colours and nine-slice surfaces of the chosen skin (design/f1-menu/README.md "The original AA look").
function ApplySkin()
{
 ChromePanel=13; ChromeStrip=4; ChromeFooter=5; ChromeCard=-1; ChromeWell=-1; ChromeBar=-1; ChromeGold=-1;
 cColHead=cMuted;
 cStrip=class'Canvas'.static.MakeColor(255,255,255,9);
 cChip=class'Canvas'.static.MakeColor(255,255,255,15);
 if (Skin != 1) return;
 ChromePanel=18; ChromeStrip=20; ChromeFooter=20; ChromeCard=21; ChromeWell=19; ChromeBar=14; ChromeGold=22;
 cGold=class'Canvas'.static.MakeColor(217,177,52,255);
 cText=class'Canvas'.static.MakeColor(243,236,217,255);
 cText2=class'Canvas'.static.MakeColor(168,198,156,255);
 cMuted=class'Canvas'.static.MakeColor(127,154,120,255);
 cBlue=class'Canvas'.static.MakeColor(138,137,224,255);
 cRed=class'Canvas'.static.MakeColor(208,72,90,255);
 cScoreValue=class'Canvas'.static.MakeColor(243,236,217,255);
 cPenalty=class'Canvas'.static.MakeColor(232,112,95,255);
 cHonor=class'Canvas'.static.MakeColor(159,199,217,255);
 cBlock=class'Canvas'.static.MakeColor(168,198,156,22);
 cMine=class'Canvas'.static.MakeColor(217,177,52,41);
 cMineEdge=class'Canvas'.static.MakeColor(217,177,52,160);
 cWestRow=class'Canvas'.static.MakeColor(150,30,45,41);
 cEastRow=class'Canvas'.static.MakeColor(70,70,170,46);
 cFFARow=class'Canvas'.static.MakeColor(168,198,156,13);
 cHover=class'Canvas'.static.MakeColor(168,198,156,30);
 cDev=class'Canvas'.static.MakeColor(217,177,52,255);
 cColHead=class'Canvas'.static.MakeColor(243,236,217,255);
 cStrip=class'Canvas'.static.MakeColor(168,198,156,13);
 cChip=class'Canvas'.static.MakeColor(168,198,156,22);
}

function string T(string Key) { return class'AAOText'.static.Get(Key, LangIdx); }

// ---- small drawing helpers ------------------------------------------------------------------------------------
// Resolve a surface once per shape, not once per rounded scanline.
function FinalBlend ResolveSurface(color Col)
{
 local int I;
 if (DrawingDeadRow) Col.A = int(Col.A * 0.55);
 for (I = 0; I < SurfaceCount; I++)
  if (SurfaceColor[I].Color.R == Col.R && SurfaceColor[I].Color.G == Col.G &&
      SurfaceColor[I].Color.B == Col.B && SurfaceColor[I].Color.A == Col.A) break;
 if (I == SurfaceCount)
 {
  if (SurfaceCount == 128) return None;
  SurfaceColor[I] = new class'ConstantColor';
  SurfaceColor[I].Color = Col;
  SurfaceBlend[I] = new class'FinalBlend';
  SurfaceBlend[I].Material = SurfaceColor[I];
  SurfaceBlend[I].FrameBufferBlending = FB_AlphaBlend;
  SurfaceBlend[I].ZWrite = false;
  SurfaceBlend[I].ZTest = false;
  SurfaceCount++;
 }
 return SurfaceBlend[I];
}
function SurfaceTile(Canvas C, FinalBlend Surface, float X, float Y, float W, float H)
{
 C.SetPos(X, Y);
 C.DrawTile(Surface, W, H, 0, 0, 2, 2);
}
function Box(Canvas C, float X, float Y, float W, float H, color Col)
{
 local byte SavedStyle;
 local FinalBlend Surface;
 Surface = ResolveSurface(Col);
 if (Surface == None) return;
 SavedStyle = C.Style;
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 SurfaceTile(C, Surface, X, Y, W, H);
 C.Style = SavedStyle;
}
// Fixed-radius alpha masks avoid per-frame square roots and scanline draw calls.
function Panel(Canvas C, float X, float Y, float W, float H, float Radius, color Col)
{
 local int Index;
 // Nine-slice masks use the Canvas tint directly; no ConstantColor material is needed.
 if (DrawingDeadRow) Col.A = int(Col.A * 0.55);
 Index = 6;
 if (Radius >= 14) Index = 10;
 else if (Radius >= 12) Index = 9;
 else if (Radius >= 8) Index = 8;
 else if (Radius >= 6) Index = 7;
 class'AAOChrome'.static.Draw(C, Index, X, Y, W, H, true, Col);
}
// One-pixel rounded inset outline, preserving the reference row corners.
function RoundedFrame(Canvas C, float X, float Y, float W, float H, float Radius, color Col)
{
 local int I, R;
 local byte SavedStyle;
 local FinalBlend Surface;
 local float OuterInset, InnerInset;
 Surface = ResolveSurface(Col);
 if (Surface == None) return;
 SavedStyle = C.Style;
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 R = int(Radius);
 SurfaceTile(C, Surface, X, Y + R, 1, H - 2 * R);
 SurfaceTile(C, Surface, X + W - 1, Y + R, 1, H - 2 * R);
 for (I = 0; I < R; I++)
 {
  OuterInset = R - Sqrt(R * R - (R - I - 0.5) * (R - I - 0.5));
  if (I == 0)
  {
   SurfaceTile(C, Surface, X + OuterInset, Y, W - 2 * OuterInset, 1);
   SurfaceTile(C, Surface, X + OuterInset, Y + H - 1, W - 2 * OuterInset, 1);
  }
  else
  {
   InnerInset = R - Sqrt((R - 1) * (R - 1) - (R - I - 0.5) * (R - I - 0.5));
   SurfaceTile(C, Surface, X + OuterInset, Y + I, InnerInset - OuterInset, 1);
   SurfaceTile(C, Surface, X + W - InnerInset, Y + I, InnerInset - OuterInset, 1);
   SurfaceTile(C, Surface, X + OuterInset, Y + H - I - 1, InnerInset - OuterInset, 1);
   SurfaceTile(C, Surface, X + W - InnerInset, Y + H - I - 1, InnerInset - OuterInset, 1);
  }
 }
 C.Style = SavedStyle;
}
function float PlayerTag(Canvas C, string Label, float X, float Y, color Ink)
{
 local int SavedFace;
 local float TW, TH;
 SavedFace = TypeFace; TypeFace = 5;
 Measure(C, Label, TW, TH);
 Panel(C, X, Y, TW + 10, 18, 4, cMine);
 Txt(C, Label, X + 5, Y + (18 - TH) / 2, Ink);
 TypeFace = SavedFace;
 return X + TW + 16;
}
function Frame(Canvas C, float X, float Y, float W, float H, color Col)
{
	Box(C, X, Y, W, 1, Col); Box(C, X, Y + H - 1, W, 1, Col);
	Box(C, X, Y, 1, H, Col); Box(C, X + W - 1, Y, 1, H, Col);
}
function Txt(Canvas C, string S, float X, float Y, color Col)
{
 if (DrawingDeadRow) Col.A = int(Col.A * 0.55);
	if (class'AAOType'.static.Supports(S))
	{
		class'AAOType'.static.Draw(C, S, X, Y, TypeFace, Col);
		return;
	}
	// Preserve names outside the atlas coverage using the original Unicode font.
	C.DrawColor = Col;
	C.SetPos(X, Y);
	C.DrawText(S, false);
}
function TxtR(Canvas C, string S, float RightX, float Y, color Col)
{
	local float XL, YL;
	Measure(C, S, XL, YL);
	Txt(C, S, RightX - XL, Y, Col);
}
// Numeric values use the reference's monospaced face; labels retain their own face.
function NumR(Canvas C, string S, float RightX, float Y, color Col)
{
 local int SavedFace;
 SavedFace = TypeFace;
 if (C.SizeX <= 1100 || C.SizeY <= 800) TypeFace = 3;
 else TypeFace = 2;
 TxtR(C, S, RightX, Y, Col);
 TypeFace = SavedFace;
}
// Reference column labels: Barlow Condensed 600, 11 px, .14em tracking.
function ColumnLabel(Canvas C, string S, float X, float Y, optional bool bRight)
{
 S = Caps(S);
 if (bRight) X -= class'AAOType'.static.Width(S, 12, 1.54);
 class'AAOType'.static.Draw(C, S, X, Y, 12, cColHead, 1.54);
}
function Measure(Canvas C, string S, out float XL, out float YL)
{
 if (class'AAOType'.static.Supports(S))
 {
  XL = class'AAOType'.static.Width(S, TypeFace);
  YL = class'AAOType'.default.LineHeight[TypeFace];
 }
 else C.StrLen(S, XL, YL);
}
function float TextH(Canvas C)
{
 return class'AAOType'.default.LineHeight[TypeFace];
}
function SetFont(Canvas C, string FontName)
{
 local GUIFont F;
 // Keep the original font available solely for names outside atlas coverage.
 F = Controller.GetMenuFont(FontName);
 if (F != None) C.Font = F.GetFont(C.SizeX);
 if (FontName == "AAFontHeader" || FontName == "AAFontLarge") TypeFace = 4;
 else if (C.SizeX <= 1100 || C.SizeY <= 800) TypeFace = 1;
 else TypeFace = 0;
}
function string Fit(Canvas C, string S, float MaxW)
{
 local float XL, YL;
 local int Low, High, Middle;
 if (MaxW <= 0 || S == "") return "";
 Measure(C, S, XL, YL);
 if (XL <= MaxW) return S;
 // Never return an overflowing character when even the ellipsis cannot fit.
 Measure(C, "...", XL, YL);
 if (XL > MaxW) return "";
 // Find the longest fitting prefix without remeasuring every shorter string.
 Low = 0; High = Len(S) - 1;
 while (Low < High)
 {
  Middle = (Low + High + 1) / 2;
  Measure(C, Left(S, Middle) $ "...", XL, YL);
  if (XL <= MaxW) Low = Middle;
  else High = Middle - 1;
 }
 return Left(S, Low) $ "...";
}

// ---- data -----------------------------------------------------------------------------------------------------
function int RankOf(int Honor)
{
	local int i, r;
	Honor = Clamp(Honor, 10, 110);
	for (i = 0; i < 13; i++)
		if (Honor >= RankHonor[i])
			r = i;
	return r;
}
function bool IsDev(PlayerReplicationInfo P)
{
	// owner / developers: the stock Dev Team group (1) or our rank + DEV groups (38..50)
	return P._Group == 1 || (P._Group >= 38 && P._Group <= 50);
}
function int TeamOf(PlayerReplicationInfo P)
{
	if (P == None || P.bOnlySpectator || P.bIsSpectator || P.Team == None)
		return 255;
	return P.Team.TeamIndex;
}
// The engine's Score_* fields are points. Actual K/D comes from server STS2 event counts.
function AAOGameState State()
{
 local AAOGameState G;
 if (SharedState != None && SharedState.bDeleteMe) SharedState=None;
 if (SharedState == None && !FrameStateSearched)
 {
  FrameStateSearched=true;
  if (PlayerOwner() != None)
   foreach PlayerOwner().DynamicActors(class'AAOGameState', G)
   { if (!G.bDeleteMe) { SharedState=G; break; } }
 }
 return SharedState;
}
// Deathmatch (server sets AAOGameState.bFreeForAll): one shared list, no teams, no round wins (owner, 6 Nov).
function bool FFA()
{
 return State() != None && SharedState.bFreeForAll;
}
function bool Coop()
{
 return State() != None && SharedState.bCoop && !SharedState.bFreeForAll;
}
function ResetFrameSlots()
{
 local int I;
 for (I=0; I<FrameSlotCount; I++) FrameSlotPRI[I]=None;
 FrameSlotCount=0;
 FrameStateSearched=false;
}
function int CountSlot(PlayerReplicationInfo P)
{
 local AAOGameState G;
 local int I, Slot;
 if (P==None) return -1;
 for (I=0; I<FrameSlotCount; I++)
  if (FrameSlotPRI[I]==P) return FrameSlotValue[I];
 if (SharedState != None && SharedState.bDeleteMe) SharedState=None;
 if (SharedState == None && !FrameStateSearched)
 {
  FrameStateSearched=true;
  if (PlayerOwner() != None)
   foreach PlayerOwner().DynamicActors(class'AAOGameState', G)
   { if (!G.bDeleteMe) { SharedState=G; break; } }
 }
 Slot=-1;
 if (SharedState != None) Slot=SharedState.PlayerSlot(P);
 if (FrameSlotCount<64)
 {
  FrameSlotPRI[FrameSlotCount]=P;
  FrameSlotValue[FrameSlotCount]=Slot;
  FrameSlotCount++;
 }
 return Slot;
}
// Ping in milliseconds (owner, 12 Nov 2026: "realny system pingow"): the server's measure from AAOGameState for every
// row, so a player reads for himself what the others read for him. Without it (older server, slot not received yet):
// the engine's byte, which holds milliseconds / 4 for the other players but plain milliseconds for the local player
// (his client overwrites it), so the own row takes the client's ExactPing instead of "* 4".
function int PingOf(PlayerReplicationInfo P)
{
 local int I;
 if (P == None) return 0;
 I = CountSlot(P);
 if (I >= 0 && SharedState.GetPing(I) >= 0) return SharedState.GetPing(I);
 if (PlayerOwner() != None && P == PlayerOwner().PlayerReplicationInfo) return int(1000.0 * PlayerOwner().ExactPing);
 return int(P.Ping) * 4;
}
function int KillCount(PlayerReplicationInfo P)
{
 local int I;
 I = CountSlot(P);
 if (I < 0) return -1;
 return SharedState.GetKills(I);
}
function int DeathCount(PlayerReplicationInfo P)
{
 local int I;
 I = CountSlot(P);
 if (I < 0) return -1;
 return SharedState.GetDeaths(I);
}
function string CountText(int N)
{
 if (N < 0) return "-";
 return string(N);
}
function string KD(int K, int D)
{
	local float R;
	if (K < 0 || D < 0) return "-";
	if (D <= 0)
		R = K;
	else
		R = float(K) / float(D);
	return class'AAOText'.static.Fixed2(R);
}
function bool Alive(PlayerReplicationInfo P)
{
	local GameReplicationInfo GRI;
	local int i;
	if (P == None || PlayerOwner() == None)
		return false;
	GRI = PlayerOwner().GameReplicationInfo;
	if (GRI == None)
		return false;
	for (i = 0; i < GRI.PRIArray.Length; i++)
		if (GRI.PRIArray[i] == P)
			return true;
	return false;
}

// list order: Deathmatch most kills first (then score); teams best score first (then kills)
function bool Before(PlayerReplicationInfo A, PlayerReplicationInfo B, bool bKills)
{
	if (bKills)
		return KillCount(B) < KillCount(A) || (KillCount(B) == KillCount(A) && B.Score_Total < A.Score_Total);
	return B.Score_Total < A.Score_Total || (B.Score_Total == A.Score_Total && KillCount(B) < KillCount(A));
}

// players of one team, best score first
function CollectTeam(int Team, out array<PlayerReplicationInfo> Out)
{
	local GameReplicationInfo GRI;
	local int i, j;
	local PlayerReplicationInfo P;
	local bool bAll;

	Out.Length = 0;
	if (PlayerOwner() == None)
		return;
	bAll = FFA();
	if (bAll && Team != 0)
		return;
	GRI = PlayerOwner().GameReplicationInfo;
	if (GRI == None)
		return;
	for (i = 0; i < GRI.PRIArray.Length; i++)
	{
		P = GRI.PRIArray[i];
		if (P == None || (!bAll && TeamOf(P) != Team) || (bAll && TeamOf(P) == 255))
			continue;
		j = Out.Length;
		Out.Length = j + 1;
		while (j > 0 && Before(P, Out[j - 1], bAll))
		{
			Out[j] = Out[j - 1];
			j--;
		}
		Out[j] = P;
	}
}

function float TeamMinHeight(Canvas C)
{
 local float EmblemSize, LabelH;
 EmblemSize = 96;
 LabelH = class'AAOType'.default.LineHeight[0];
 if (C.SizeX <= 1100 || C.SizeY <= 800)
 {
  EmblemSize = 76;
  LabelH = class'AAOType'.default.LineHeight[1];
 }
 // Header + top-aligned emblem + team/Alive offsets + text + bottom inset.
 // Shared by row capacity, panel height and drawing, including empty teams.
 return 8 + LabelH * 1.6 + EmblemSize + 32 + LabelH + 8;
}

function DrawPlayerRoles(Canvas C, PlayerReplicationInfo P, float X, float Y)
{
 local byte Alpha;
 Alpha = 255;
 if (P.bDead) Alpha = 140;
 // Original PRI methods compare assigned leaders with self, not requested roles.
 if (P.IsSquadLeader())
 { class'AAOArt'.static.DrawRole(C, 0, X, Y, Alpha); X += 25; }
 else if (P.isTeamLeader())
 { class'AAOArt'.static.DrawRole(C, 1, X, Y, Alpha); X += 25; }
 if (P.bIsMedic) class'AAOArt'.static.DrawRole(C, 2, X, Y, Alpha);
}

// ---- table ----------------------------------------------------------------------------------------------------
function float DrawTeam(Canvas C, float X, float Y, float W, int Team, string Label, color TeamCol, PlayerReplicationInfo Me)
{
	local array<PlayerReplicationInfo> List;
	local int i, R, Visible, RankSlot, CountrySlot, Living;
 local byte FlagAlpha;
	local float RowH, HeadH, CY, ColW, NameX, IconS, TH, BadgeX, BadgeW, BadgeY, BlockH, WinW, WinH, EmblemSize, BadgeGap, TagReserve, TagX, NameWidth, NameHeight;
	local string DisplayName, TeamLabel, AliveLabel;
	local PlayerReplicationInfo P;
	local color Col;
	local Texture Icon;
	local bool bAll;

	bAll = FFA();
	CollectTeam(Team, List);

	SetFont(C, "AAFontSmall");
	TH = TextH(C);
	RowH = TableRowH;
 HeadH = 8;
 BadgeX = X;
 BadgeW = 128; BadgeGap = 18; EmblemSize = 96;
 if (C.SizeX <= 1100 || C.SizeY <= 800)
 { BadgeW = 96; BadgeGap = 12; EmblemSize = 76; }
 if (bAll) { BadgeW = 0; BadgeGap = 0; }
 X += BadgeW + BadgeGap;
 W -= BadgeW + BadgeGap;
 ColW = W * 0.065;
 TeamCount[Team] = List.Length;
 Visible = Min(List.Length, TeamCapacity[Team]);
 TeamOffset[Team] = Clamp(TeamOffset[Team], 0, Max(0, List.Length - Visible));
 BlockH = FMax(TeamMinHeight(C), HeadH + TH * 1.6 + RowH * Max(Visible, 1) + 8);
 if (!bAll)
 {
 // Align the score emblem with the first player row, independent of roster height.
 // Alive counts the entire team, including rows outside the visible scroll area.
 TypeFace = 5;
 TeamLabel = Fit(C, Label, BadgeW);
 Measure(C, TeamLabel, WinW, WinH);
 BadgeY = Y + HeadH + TH * 1.6;
 // Skin 1 (design PNG 01): the badge's top is the column bar's top
 if (Skin == 1) BadgeY = Y + HeadH - 4;
 if (Skin == 1) class'AAOArt'.static.DrawTeam(C, Team + 2, BadgeX + (BadgeW - EmblemSize) / 2, BadgeY, EmblemSize);
 else class'AAOArt'.static.DrawTeam(C, Team, BadgeX + (BadgeW - EmblemSize) / 2, BadgeY, EmblemSize);
 TypeFace = 6;
 if (EmblemSize == 76) TypeFace = 7;
 Measure(C, TeamWins(Team), WinW, WinH);
 if (Skin == 1)
  Txt(C, TeamWins(Team), BadgeX + (BadgeW - WinW) / 2, BadgeY + (EmblemSize - WinH) / 2, cText);
 else
 Txt(C, TeamWins(Team), BadgeX + (BadgeW - WinW) / 2,
  BadgeY + EmblemSize * 0.70 - class'AAOType'.default.Baseline[TypeFace],
  class'Canvas'.static.MakeColor(255,255,255,255));
 TypeFace = 5;
 Measure(C, TeamLabel, WinW, WinH);
 Txt(C, TeamLabel, BadgeX + (BadgeW - WinW) / 2, BadgeY + EmblemSize + 10, TeamCol);
 SetFont(C, "AAFontSmall");
 for (i = 0; i < List.Length; i++)
  if (!List[i].bDead) Living++;
 AliveLabel = "Alive " $ string(Living) $ " / " $ string(List.Length);
 Measure(C, AliveLabel, WinW, WinH);
 Txt(C, AliveLabel, BadgeX + (BadgeW - WinW) / 2,
  BadgeY + EmblemSize + 32, cMuted);
 if (Skin == 1)
 {
  // team score sum (design: "Σ 354"); the sigma is outside the ASCII atlas, so "SUM" in the label face
  Living = 0;
  for (i = 0; i < List.Length; i++) Living += List[i].Score_Total;
  TypeFace = 12;
  AliveLabel = "SUM";
  Measure(C, AliveLabel, WinW, WinH);
  Txt(C, AliveLabel, BadgeX + (BadgeW - WinW) / 2 - 18, BadgeY + EmblemSize + 54, cMuted);
  TypeFace = 3;
  Txt(C, string(Living), BadgeX + (BadgeW - WinW) / 2 + 14, BadgeY + EmblemSize + 51, cText2);
  SetFont(C, "AAFontSmall");
 }
 }
 CY = Y + HeadH;

	// Original AA scoring points, in the supplied design's order.
	// Skin 1: the column names sit on a green bevel bar, the rows in a dark well (design/f1-menu PNG 01).
	if (ChromeBar >= 0) class'AAOChrome'.static.Draw(C, ChromeBar, X, CY - 4, W, TH * 1.6 - 2);
	if (ChromeWell >= 0) class'AAOChrome'.static.Draw(C, ChromeWell, X, CY + TH * 1.6, W, RowH * Max(Visible, 1));
	ColumnLabel(C, "HONOR", X + 18, CY);
 ColumnLabel(C, "CLASS", X + 88, CY);
	ColumnLabel(C, "PLAYER NAME", X + 174, CY);
	if (bAll)
	{
	// Deathmatch: the winner is the one with most kills (server STS2 counts), then score.
	ColumnLabel(C, "Kills", X + W - 14 - ColW * 4, CY, true);
	ColumnLabel(C, "Deaths", X + W - 14 - ColW * 3, CY, true);
	ColumnLabel(C, "K/D", X + W - 14 - ColW * 2, CY, true);
	ColumnLabel(C, "Score", X + W - 14 - ColW * 1, CY, true);
	ColumnLabel(C, "Ping", X + W - 14 - ColW * 0, CY, true);
	}
	else
	{
	ColumnLabel(C, "Score", X + W - 14 - ColW * 6, CY, true);
	ColumnLabel(C, "Goals", X + W - 14 - ColW * 5, CY, true);
	ColumnLabel(C, "Leader", X + W - 14 - ColW * 4, CY, true);
	ColumnLabel(C, "Enemy", X + W - 14 - ColW * 3, CY, true);
	ColumnLabel(C, "KIA", X + W - 14 - ColW * 2, CY, true);
	ColumnLabel(C, "ROE", X + W - 14 - ColW * 1, CY, true);
	ColumnLabel(C, "Ping", X + W - 14 - ColW * 0, CY, true);
	}
	CY += TH * 1.6;

	if (List.Length == 0)
	{
		Txt(C, T("sb2NoPlayers"), X + 16, CY + (RowH - TH) / 2, cMuted);
		return Y + BlockH;
	}
 ScrollX[Team] = X + W + 2;
 ScrollT[Team] = CY;
 ScrollB[Team] = Y + BlockH - 8;
 if (List.Length > Visible)
 {
  Box(C, ScrollX[Team], CY, 6, ScrollB[Team] - CY, cBlock);
  Box(C, ScrollX[Team], CY + (ScrollB[Team] - CY) * TeamOffset[Team] / List.Length,
   6, (ScrollB[Team] - CY) * Visible / List.Length, cMuted);
 }
	IconS = RowH - 6;
	for (i = TeamOffset[Team]; i < TeamOffset[Team] + Visible; i++)
	{
		P = List[i];
  DrawingDeadRow = P.bDead;

  if (P==CardPRI)
  {
   Panel(C,X,CY,W,RowH,6,class'Canvas'.static.MakeColor(255,255,255,31));
   RoundedFrame(C,X,CY,W,RowH,6,class'Canvas'.static.MakeColor(255,255,255,77));
  }
  // own row (owner 14 Nov 2026: "podswietlalo sama nazwe ... a nie caly wiersz", as in the original): no gold
  // row fill, the name alone is drawn gold below
		else if (Controller.MouseX >= X && Controller.MouseX <= X + W && Controller.MouseY >= CY && Controller.MouseY < CY + RowH)
			Panel(C, X, CY, W, RowH, 6, cHover);
  else if (bAll) Panel(C, X, CY, W, RowH, 6, cFFARow);
  else if (Team == 0) Panel(C, X, CY, W, RowH, 6, cWestRow);
  else Panel(C, X, CY, W, RowH, 6, cEastRow);

  // The reference death marker sits above the row fill and is not faded.
  if (P.bDead)
   class'AAOArt'.static.DrawDeadCross(C, X + 2, CY + (RowH - 7) / 2);


		// rank icon (rank + DEV corner for owner / developers)
		R = RankOf(P._iTrust);
		if (IsDev(P))
			Icon = RankDevTex[R];
		else
			Icon = RankTex[R];
		if (Icon != None)
		{
			RankSlot = R;
   if (IsDev(P)) RankSlot += 13;
   if (RankBlend[RankSlot] == None)
   {
    RankBlend[RankSlot] = new class'FinalBlend';
    RankBlend[RankSlot].Material = Icon;
    RankBlend[RankSlot].FrameBufferBlending = FB_AlphaBlend;
    RankBlend[RankSlot].ZWrite = false;
    RankBlend[RankSlot].ZTest = false;
   }
   C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
   if (DrawingDeadRow) C.DrawColor.A = 140;
			C.SetPos(X + 58, CY + 3);
			C.DrawTile(RankBlend[RankSlot], IconS, IconS, 0, 0, Icon.USize, Icon.VSize);
		}
		DrawPlayerRoles(C, P, X + 88, CY + (RowH - 20) / 2);
  CountrySlot = CountSlot(P);
  // account tier badge (staff / VIP / veteran) in the third class slot
  if (CountrySlot >= 0 && SharedState.GetTier(CountrySlot) > 0)
  {
   FlagAlpha = 255; if (DrawingDeadRow) FlagAlpha = 140;
   class'AAOArt'.static.DrawTier(C, SharedState.GetTier(CountrySlot), X + 142, CY + (RowH - 20) / 2, FlagAlpha);
  }
		NameX = X + 174;
  FlagAlpha = 255;
  if (DrawingDeadRow) FlagAlpha = 140;
  if (CountrySlot >= 0 && class'AAOFlags'.static.Draw(C, SharedState.GetCountry(CountrySlot), NameX, CY + (RowH - 12) / 2, FlagAlpha))
   NameX += 26;
		if (P == Me)
			Col = cGold;
		else
			Col = cText;
  TagReserve = 0;
  if (P.bAdmin) TagReserve += 52;
  if (IsDev(P)) TagReserve += 40;
  DisplayName = Fit(C, P.PlayerName, X + W - 14 - ColW * 7 - NameX - TagReserve);
  Txt(C, DisplayName, NameX, CY + (RowH - TH) / 2, Col);
  Measure(C, DisplayName, NameWidth, NameHeight);
  TagX = NameX + NameWidth + 8;
  if (IsMuted(P.PlayerName))
  {
   class'AAOIcons'.static.Draw(C, 13, TagX, CY + (RowH - 16) / 2, 16, 16, cPenalty, true);
   TagX += 22;
  }
  else if (IsSpeaking(P))
  {
   class'AAOIcons'.static.Draw(C, 15, TagX, CY + (RowH - 16) / 2, 16, 16, class'Canvas'.static.MakeColor(163,191,107,255), true);
   TagX += 22;
  }
  if (P.bAdmin) TagX = PlayerTag(C, "ADMIN", TagX, CY + (RowH - 18) / 2, cGold);
  if (IsDev(P)) TagX = PlayerTag(C, "DEV", TagX, CY + (RowH - 18) / 2, cDev);
		NumR(C, string(P._iTrust), X + 54, CY + (RowH - TH) / 2, MeInk(P == Me, cHonor));
		if (bAll)
		{
		NumR(C, CountText(KillCount(P)), X + W - 14 - ColW * 4, CY + (RowH - TH) / 2, MeInk(P == Me, cText));
		NumR(C, CountText(DeathCount(P)), X + W - 14 - ColW * 3, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
		NumR(C, KD(KillCount(P), DeathCount(P)), X + W - 14 - ColW * 2, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
		Col = cScoreValue;
		if (P.Score_Total < 0) Col = cPenalty;
		NumR(C, string(P.Score_Total), X + W - 14 - ColW * 1, CY + (RowH - TH) / 2, MeInk(P == Me, Col));
		}
		else
		{
  Col = cScoreValue;
  if (P.Score_Total < 0) Col = cPenalty;
		NumR(C, string(P.Score_Total), X + W - 14 - ColW * 6, CY + (RowH - TH) / 2, MeInk(P == Me, Col));
		NumR(C, string(P.Score_Objectives), X + W - 14 - ColW * 5, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
		NumR(C, string(P.Score_Leadership), X + W - 14 - ColW * 4, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
		NumR(C, string(P.Score_Kills), X + W - 14 - ColW * 3, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
		NumR(C, string(P.Score_Deaths), X + W - 14 - ColW * 2, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));
  Col = cText2;
  if (P.Score_ROE < 0) Col = cPenalty;
		NumR(C, string(P.Score_ROE), X + W - 14 - ColW * 1, CY + (RowH - TH) / 2, MeInk(P == Me, Col));
		}
		NumR(C, string(PingOf(P)), X + W - 14 - ColW * 0, CY + (RowH - TH) / 2, MeInk(P == Me, cText2));


		if (NumRows < 64)
		{
			RowTop[NumRows] = CY;
			RowBottom[NumRows] = CY + RowH;
			RowPRI[NumRows] = P;
   RowStartX[NumRows] = X; RowEndX[NumRows] = X + W;
			NumRows++;
		}
  DrawingDeadRow = false;
		CY += RowH;
	}
	RowLeft = X;
	RowRight = X + W;
	return Y + BlockH;
}

function string TeamWins(int Index)
{
 local GameReplicationInfo G;
 if (PlayerOwner() == None || Index < 0 || Index > 1) return "-";
 G = PlayerOwner().GameReplicationInfo;
 if (G == None || G.Teams[Index] == None) return "-";
 // AGP_TeamInfo.ScoreRound increments teamScore only when bWon is true.
 return string(G.Teams[Index].teamScore);
}

function string TeamLabel(int Index, string Fallback)
{
 local string Label, TournamentName;
 local HumanController HC;
 if (PlayerOwner() == None || Index < 0 || Index > 1) return Fallback;
 // Match original AAGameMenu_Score.InitComponent, including tournament names.
 Label = PlayerOwner().Level.TeamName[Index];
 if (Label == "") Label = Fallback;
 HC = HumanController(PlayerOwner());
 if (HC != None && HC.bTournamentServer)
 {
  TournamentName = HC.GetTeamName(Index);
  if (TournamentName != "") Label = Label $ " [" $ TournamentName $ "]";
 }
 return Label;
}

function string MatchClock(GameReplicationInfo G)
{
 local int Seconds, Minutes;
 local string SecondText;
 if (G == None) return "--:--";
 // Original GRI.Timer increments/decrements RemainingTime according to bCountUp.
 Seconds = Max(0, G.RemainingTime);
 Minutes = Seconds / 60;
 Seconds = Seconds % 60;
 SecondText = string(Seconds);
 if (Seconds < 10) SecondText = "0" $ SecondText;
 if (Minutes < 10) return "0" $ string(Minutes) $ ":" $ SecondText;
 return string(Minutes) $ ":" $ SecondText;
}

// Keep spectator identity objects available for native chips and anchored cards.
// Do not infer spectators from a missing team alone: a player can be joining.
function CollectSpectators(out array<PlayerReplicationInfo> List)
{
 local GameReplicationInfo G;
 local PlayerReplicationInfo P;
 local int I, J;
 List.Length = 0;
 if (PlayerOwner() == None) return;
 G = PlayerOwner().GameReplicationInfo;
 if (G == None) return;
 for (I=0; I<G.PRIArray.Length; I++)
 {
  P = G.PRIArray[I];
  if (P == None || P.bDeleteMe || !(P.bIsSpectator || P.bOnlySpectator)) continue;
  // The same replicated object must not acquire two clickable chips.
  for (J=0; J<List.Length; J++) if (List[J] == P) break;
  if (J == List.Length) List[List.Length] = P;
 }
 // Network PRI insertion order is not a presentation order. Keep existing
 // players in join-ID order when replication rebuilds the array.
 for (I=1; I<List.Length; I++)
 {
  P=List[I]; J=I;
  while (J>0 && List[J-1].PlayerID>P.PlayerID)
  { List[J]=List[J-1]; J--; }
  List[J]=P;
 }
}

// Measure and draw with the same geometry. Two wrapped rows, then native paging.
function float SpectatorStrip(Canvas C, float L, float Y, float W, bool bDraw)
{
 local array<PlayerReplicationInfo> List;
 local PlayerReplicationInfo P;
 local int I, Slot, R, SavedFace;
 local float X, DY, CW, NW, NH, HW, HH, TX, BadgeW;
 local string Country, NameText;
 local bool HasFlag;
 local Texture RankIcon;
 local color StripColor, ChipColor;
 CollectSpectators(List);
 if (bDraw) { SpecMoreR=0; SpecNext=0; }
 if (List.Length == 0) { SpecStart=0; return 0; }
 if (SpecStart >= List.Length) SpecStart=0;
 SavedFace=TypeFace; TypeFace=1;
 X=L+115; DY=8;
 StripColor=cStrip;
 ChipColor=cChip;
 if (bDraw)
 {
  Panel(C,L,Y,W,SpectatorHeight,8,StripColor);
  TypeFace=5; Txt(C,"SPECTATORS",L+10,Y+15,class'Canvas'.static.MakeColor(163,191,107,255)); TypeFace=1;
 }
 for (I=SpecStart; I<List.Length; I++)
 {
  P=List[I]; Country=""; Slot=CountSlot(P);
  if (Slot>=0) Country=SharedState.GetCountry(Slot);
  HasFlag=class'AAOFlags'.static.HasFlag(Country);
  TypeFace=3; Measure(C,string(P._iTrust),HW,HH); TypeFace=1;
  BadgeW=0; if (P.bAdmin) BadgeW=52; else if (IsDev(P)) BadgeW=40;
  NameText=Fit(C,P.PlayerName,FMax(30,FMin(190,W-250-BadgeW)));
  Measure(C,NameText,NW,NH);
  CW=20+18+8+HW+8+NW+BadgeW;
  if (HasFlag) CW+=24;
  if (X+CW>L+W-100) { X=L+10; DY+=38; }
  if (DY>46) break;
  if (bDraw)
  {
   Panel(C,X,Y+DY,CW,28,6,ChipColor); TX=X+10;
   if (HasFlag) { class'AAOFlags'.static.Draw(C,Country,TX,Y+DY+8,255,16,11); TX+=24; }
   R=RankOf(P._iTrust); if (IsDev(P)) R+=13;
   if (R>=13) RankIcon=RankDevTex[R-13]; else RankIcon=RankTex[R];
   if (RankBlend[R]==None)
   {
    RankBlend[R]=new class'FinalBlend';
    RankBlend[R].Material=RankIcon;
    RankBlend[R].FrameBufferBlending=FB_AlphaBlend;
    RankBlend[R].ZWrite=false; RankBlend[R].ZTest=false;
   }
   C.Style=1; C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,255);
   C.SetPos(TX,Y+DY+5); C.DrawTile(RankBlend[R],18,18,0,0,RankIcon.USize,RankIcon.VSize); TX+=26;
   TypeFace=3; Txt(C,string(P._iTrust),TX,Y+DY+(28-HH)/2,cHonor); TX+=HW+8;
   TypeFace=1; Txt(C,NameText,TX,Y+DY+(28-NH)/2,cText); TX+=NW+8;
   if (P.bAdmin) PlayerTag(C,"ADMIN",TX,Y+DY+5,cGold);
   else if (IsDev(P)) PlayerTag(C,"DEV",TX,Y+DY+5,cDev);
   if (NumRows<64)
   {
    RowPRI[NumRows]=P; RowTop[NumRows]=Y+DY; RowBottom[NumRows]=Y+DY+28;
    RowStartX[NumRows]=X; RowEndX[NumRows]=X+CW; NumRows++;
   }
  }
  X+=CW+10;
 }
 if (bDraw && (I<List.Length || SpecStart>0))
 {
  SpecNext=I; if (I>=List.Length) SpecNext=0;
  SpecMoreL=L+W-90; SpecMoreR=L+W-10; SpecMoreT=Y+8; SpecMoreB=Y+36;
  Panel(C,SpecMoreL,SpecMoreT,80,28,6,ChipColor);
  TypeFace=5;
  if (SpecNext==0) Txt(C,"FIRST",SpecMoreL+12,Y+14,cText2);
  else Txt(C,"MORE",SpecMoreL+12,Y+14,cText2);
 }
 TypeFace=SavedFace;
 // A shorter final page must not move the navigation button or team rows.
 if (SpecStart>0) return 82;
 return FMin(DY,46)+36;
}

function DrawTable(Canvas C, float L, float T0, float W, float H)
{
	local PlayerReplicationInfo Me;

	local float Y, TH;
	local string MapTitle;

	local GameReplicationInfo GRI;

	NumRows = 0;
	Me = None;
	if (PlayerOwner() != None)
		Me = PlayerOwner().PlayerReplicationInfo;

 // Native replicated metadata, laid out as a title and secondary server line.
 GRI = None;
 if (PlayerOwner() != None) GRI = PlayerOwner().GameReplicationInfo;
 MapTitle = "AMERICA'S ARMY 2.8.5";
 if (PlayerOwner() != None && PlayerOwner().Level.Title != "")
  MapTitle = PlayerOwner().Level.Title;
 if (GRI != None && GRI.GameName != "") MapTitle = GameTitle(GRI.GameName) $ " | " $ MapTitle;
 SetFont(C, "AAFontLarge");
 class'AAOArt'.static.DrawBrand(C,L+4,T0,44);
 Txt(C, Caps(Fit(C, MapTitle, W - 210)), L + 60, T0, cText);
 if (GRI != None) TxtR(C, MatchClock(GRI), L + W - 4, T0, cText);
 SetFont(C, "AAFontSmall");
 TH = TextH(C);
 if (GRI != None)
  Txt(C, Fit(C, GRI.ServerName, W - 210), L + 60, T0 + 32, cText2);
 Y = T0 + 64;

 // Stable map-side colors: West/side 0 red, East/side 1 blue, independent of viewer.
 if (FFA())
  Y = DrawTeam(C, L, Y, W, 0, "Deathmatch", cText, Me);
 else
 {
 Y = DrawTeam(C, L, Y, W, 0, TeamLabel(0, Repl(T("sb2TeamN"), "{n}", "1")), cRed, Me);
 Y = DrawTeam(C, L, Y + 14, W, 1, TeamLabel(1, Repl(T("sb2TeamN"), "{n}", "2")), cBlue, Me);
 }

 if (SpectatorHeight>0) SpectatorStrip(C,L,Y+10,W,true);
 else { SpecMoreR=0; SetFont(C,"AAFontSmall"); TxtR(C,"Click a player for quick actions",L+W,Y+6,cMuted); }

}

// ---- player card ----------------------------------------------------------------------------------------------
function Stat(Canvas C, float X, float Y, float W, string Label, string Value)
{
 local int SavedFace;
 SavedFace = TypeFace;
 Panel(C, X, Y, W - 6, 52, 8, cBlock);
 TypeFace = 5;
 Txt(C, Caps(Label), X + 10, Y + 7, cMuted);
 TypeFace = 2;
 Txt(C, Value, X + 10, Y + 26, cText);
 TypeFace = SavedFace;
}

function string CardInitial(string PlayerName)
{
 local int I, N;
 local string S;
 for (I=0; I<Len(PlayerName); I++)
 {
  S=Caps(Mid(PlayerName,I,1)); N=Asc(S);
  if ((N>=65 && N<=90) || (N>=48 && N<=57)) return S;
 }
 return "?";
}

function CardStat(Canvas C, float X, float Y, float W, string Label, string Value, bool bRatio)
{
 local int SavedFace;
 local color Ink;
 SavedFace=TypeFace;
 if (ChromeWell >= 0) class'AAOChrome'.static.Draw(C,ChromeWell,X,Y,W,60);
 else
 {
 Panel(C,X,Y,W,60,10,class'Canvas'.static.MakeColor(12,14,17,128));
 RoundedFrame(C,X,Y,W,60,10,class'Canvas'.static.MakeColor(255,255,255,15));
 }
 Ink=cText;
 if (bRatio) Ink=class'Canvas'.static.MakeColor(163,191,107,255);
 TypeFace=13;
 Txt(C,Fit(C,Value,W-24),X+12,Y+10,Ink);
 TypeFace=14;
 Txt(C,Label,X+12,Y+35,cMuted);
 TypeFace=SavedFace;
}

function DrawCard(Canvas C, float L, float T0, float W, float H)
{
 local PlayerReplicationInfo P;
 local int R, I, Slot, RankedLevel;
 local float AnchorY, Offset, NameW, TW, TH, TileW;
 local bool bTracker, bRanked;
 local string Country, Staff;
 local Texture Icon;
 local color Surface, AvatarColor, RankedColor;
 P=CardPRI;
 AnchorY=-1;
 for (I=0; I<NumRows; I++)
  if (RowPRI[I]==P) { AnchorY=RowBottom[I]; break; }
 if (AnchorY<0) { CardPRI=None; return; }
 // The card is constrained by the viewport, not the scoreboard panel.
 // Compact report cards may extend below the table (reference PNG 09).
 CardW=FMin(432,C.SizeX-24);
 Slot=CountSlot(P);
 bTracker=SharedState!=None && Slot>=0 && SharedState.HasTracker(Slot);
 bRanked=SharedState!=None && Slot>=0 && SharedState.HasRanked(Slot);
 CardH=96;
 if (bTracker) CardH=188;
 // actions: a row of three buttons, then the reasons / the result line (never on your own card)
 if (P != PlayerOwner().PlayerReplicationInfo)
 {
  CardH += 52;
  if (CardMode == 1 || CardMode == 2) CardH += 36 + 30 * 3;
  else if (CardMode == 3 || CardMode == 4) CardH += 30;
 }
 Offset=150;
 if (C.SizeX<=1100 || C.SizeY<=800) Offset=120;
 CardL=FClamp(RowStartX[I]+Offset,12,FMax(12,C.SizeX-12-CardW));
 CardT=AnchorY+4;
 if (CardT+CardH>C.SizeY-12) CardT=RowTop[I]-CardH-4;
 CardT=FClamp(CardT,12,FMax(12,C.SizeY-12-CardH));
 Surface=class'Canvas'.static.MakeColor(18,20,23,184);
 if (ChromeCard >= 0) class'AAOChrome'.static.Draw(C,ChromeCard,CardL,CardT,CardW,CardH);
 else
 {
 Panel(C,CardL,CardT,CardW,CardH,16,Surface);
 RoundedFrame(C,CardL,CardT,CardW,CardH,16,class'Canvas'.static.MakeColor(255,255,255,31));
 }
 AvatarColor=class'Canvas'.static.MakeColor(32,63,134,255);
 if (P.Team!=None && P.Team.TeamIndex==0)
  AvatarColor=class'Canvas'.static.MakeColor(143,30,41,255);
 Panel(C,CardL+16,CardT+16,60,60,10,AvatarColor);
 Avatars().Draw(C,P,CardL+16,CardT+16,60);
 Country=""; Slot=CountSlot(P);
 if (Slot>=0) Country=SharedState.GetCountry(Slot);
 if (class'AAOFlags'.static.CountryName(Country)!="")
 {
  Panel(C,CardL+55,CardT+62,28,20,3,class'Canvas'.static.MakeColor(18,20,23,255));
  class'AAOFlags'.static.Draw(C,Country,CardL+57,CardT+64,255,24,16);
 }
 Staff="";
 if (IsDev(P)) Staff="DEV";
 else if (P.bAdmin) Staff="ADMIN";
 NameW=CardW-112;
 if (bRanked) NameW-=126;
 if (Staff!="") NameW-=56;
 SetFont(C,"AAFontHeader");
 TypeFace=4;
 Txt(C,Fit(C,P.PlayerName,NameW),CardL+92,CardT+14,cText);
 if (Staff!="")
 {
  SetFont(C,"AAFontSmall");
  Txt(C,Staff,CardL+92+NameW+8,CardT+19,cGold);
 }
 R=RankOf(P._iTrust); Icon=RankTex[R];
 if (IsDev(P)) Icon=RankDevTex[R];
 if (Icon!=None)
 {
  C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,255);
  C.SetPos(CardL+92,CardT+43);
  C.DrawTile(Icon,18,18,0,0,Icon.USize,Icon.VSize);
 }
 TypeFace=15;
 Txt(C,Fit(C,RankName[R],NameW-24),CardL+116,CardT+43,cText2);
 TypeFace=14;
 Txt(C,"Honor",CardL+92,CardT+65,cMuted);
 Measure(C,"Honor ",TW,TH);
 TypeFace=19;
 Txt(C,string(P._iTrust),CardL+92+TW,CardT+65,cHonor);
 if (bRanked)
 {
  RankedLevel=SharedState.GetRankedLevel(Slot);
  RankedColor=cMuted;
  if (RankedLevel==2 || RankedLevel==3) RankedColor=class'Canvas'.static.MakeColor(163,191,107,255);
  else if (RankedLevel>=4 && RankedLevel<=7) RankedColor=class'Canvas'.static.MakeColor(232,189,104,255);
  else if (RankedLevel==8 || RankedLevel==9) RankedColor=class'Canvas'.static.MakeColor(224,135,74,255);
  else if (RankedLevel==10) RankedColor=class'Canvas'.static.MakeColor(240,122,116,255);
  class'AAOArt'.static.DrawRankedRing(C,CardL+CardW-62,CardT+16,SharedState.GetRankedProgress(Slot),RankedColor);
  TypeFace=18;
  Staff="-";
  if (RankedLevel>0) Staff=string(RankedLevel);
  Measure(C,Staff,TW,TH);
  Txt(C,Staff,CardL+CardW-39-TW/2,CardT+39-TH/2,RankedColor);
  TypeFace=16;
  TxtR(C,Caps(T("qv_ranked")),CardL+CardW-72,CardT+20,cMuted);
  TypeFace=17;
  Staff=T("qv_unranked");
  if (RankedLevel>0) Staff=Repl(T("qv_level"),"{n}",string(RankedLevel));
  TxtR(C,Caps(Staff),CardL+CardW-72,CardT+36,cText);
 }
 if (bTracker)
 {
  TypeFace=12;
  Txt(C,T("qv_tracker"),CardL+16,CardT+96,cMuted);
  TileW=(CardW-44)/3;
  CardStat(C,CardL+16,CardT+112,TileW,T("qv_kills"),string(SharedState.GetTrackerKills(Slot)),false);
  CardStat(C,CardL+22+TileW,CardT+112,TileW,T("qv_deaths"),string(SharedState.GetTrackerDeaths(Slot)),false);
  CardStat(C,CardL+28+2*TileW,CardT+112,TileW,T("qv_kd"),KD(SharedState.GetTrackerKills(Slot),SharedState.GetTrackerDeaths(Slot)),true);
 }
 if (P != PlayerOwner().PlayerReplicationInfo)
 {
  if (bTracker) DrawCardActions(C, P, CardT + 188 + 8);
  else DrawCardActions(C, P, CardT + 96 + 8);
 }
}

// The game reports itself as "America's Army"; the header names the version (owner, 8 Nov 2026).
function string GameTitle(string Name)
{
 if (Name ~= "America's Army") return Name $ " 2.8.5";
 return Name;
}

function bool IsSpeaking(PlayerReplicationInfo P)
{
 local int I;
 if (P == None) return false;
 for (I = 0; I < 16; I++) if (SpeakIds[I] == P.PlayerID + 1) return true;
 // replicated by the server (native clients): both teams in it, voice is per team
 if (SharedState == None || PlayerOwner() == None || PlayerOwner().PlayerReplicationInfo == None) return false;
 if (!SharedState.bFreeForAll && (P.Team == None || P.Team != PlayerOwner().PlayerReplicationInfo.Team)) return false;
 for (I = 0; I < 16; I++) if (SharedState.SpeakIds[I] == P.PlayerID + 1) return true;
 return false;
}

function AAOVoiceHud VoiceHud()
{
 local int I;
 if (PlayerOwner() == None || PlayerOwner().Player == None) return None;
 for (I = 0; I < PlayerOwner().Player.LocalInteractions.Length; I++)
  if (AAOVoiceHud(PlayerOwner().Player.LocalInteractions[I]) != None) return AAOVoiceHud(PlayerOwner().Player.LocalInteractions[I]);
 return None;
}
function bool IsMyName(string PlayerName)
{
 return PlayerOwner() != None && PlayerOwner().PlayerReplicationInfo != None && PlayerOwner().PlayerReplicationInfo.PlayerName ~= PlayerName;
}
// this one player (the card's Mute button)
function bool IsMutedOne(string PlayerName)
{
 local int I;
 local AAOVoiceHud H;
 H = VoiceHud();
 if (H != None) return H.IsMutedName(PlayerName);
 for (I = 0; I < MutedNames.Length; I++) if (MutedNames[I] ~= PlayerName) return true;
 return false;
}
function bool MuteAllOn()
{
 local AAOVoiceHud H;
 H = VoiceHud();
 return H != None && H.bMuteAll;
}
// not heard: muted alone, or everyone with "all voice off" (the rows' red crossed speaker)
function bool IsMuted(string PlayerName)
{
 if (IsMyName(PlayerName)) return false;
 return MuteAllOn() || IsMutedOne(PlayerName);
}
function ToggleMuteAll()
{
 local AAOVoiceHud H;
 H = VoiceHud();
 if (H == None) return;
 H.SetMuteAll(!H.bMuteAll);
 if (H.bMuteAll) ActionRequest = "muteall:1"; else ActionRequest = "muteall:0";
 ActionSerial++;
}
// the speaker at the top right of the table: green = voice on, red crossed = everyone muted
function DrawVoiceToggle(Canvas C, float R, float Y, float S)
{
 local string L;
 local color Ink;
 local float TW;
 L = "VOICE ON"; Ink = RGBA(163,191,107,255);
 if (MuteAllOn()) { L = "VOICE OFF"; Ink = cPenalty; }
 TW = WA(L, 22, 0.9, 0.1);
 VoiceBtnR = R; VoiceBtnL = R - S - RM(0.5) - TW - RM(1.0); VoiceBtnT = Y; VoiceBtnB = Y + S + RM(0.5);
 class'AAOChrome'.static.Draw(C, ChromeWell, VoiceBtnL, VoiceBtnT, VoiceBtnR - VoiceBtnL, VoiceBtnB - VoiceBtnT);
 if (MuteAllOn()) class'AAOIcons'.static.Draw(C, 13, VoiceBtnL + RM(0.5), Y + RM(0.25), S, S, Ink, true);
 else class'AAOIcons'.static.Draw(C, 12, VoiceBtnL + RM(0.5), Y + RM(0.25), S, S, Ink, true);
 DA(C, L, VoiceBtnL + RM(0.5) + S + RM(0.5), Y + (S + RM(0.5) - LHA(22, 0.9)) / 2, 22, Ink, 0.9, 0.1);
}
function bool IsReported(string PlayerName)
{
 local int I;
 for (I = 0; I < ReportedNames.Length; I++) if (ReportedNames[I] ~= PlayerName) return true;
 return false;
}
function CardButton(Canvas C, int I, float X, float Y, float W, string Label, color Ink, bool bOn)
{
 local float TW;
 local int SavedFace;
 if (ChromeBar >= 0)
 {
  if (bOn) class'AAOChrome'.static.Draw(C, 16, X, Y, W, 36);
  else class'AAOChrome'.static.Draw(C, ChromeBar, X, Y, W, 36);
 }
 else { Panel(C, X, Y, W, 36, 6, cBlock); RoundedFrame(C, X, Y, W, 36, 6, class'Canvas'.static.MakeColor(255,255,255,31)); }
 SavedFace = TypeFace; TypeFace = 9;
 TW = class'AAOType'.static.Width(Caps(Label), 9, 1.8);
 class'AAOType'.static.Draw(C, Caps(Label), X + (W - TW) / 2, Y + (36 - class'AAOType'.default.LineHeight[9]) / 2, 9, Ink, 1.8);
 TypeFace = SavedFace;
 BtnL[I] = X; BtnR[I] = X + W;
}
function DrawCardActions(Canvas C, PlayerReplicationInfo P, float Y)
{
 local float W, X, RW;
 local int I, N, Cols, SavedFace;
 local string Label;
 local color Ink;
 W = (CardW - 32 - 12) / 3;
 BtnT = Y; BtnB = Y + 36;
 Ink = cText2;
 if (IsMuted(P.PlayerName)) Ink = cPenalty;
 Label = T("qv_mute");
 if (IsMutedOne(P.PlayerName)) Label = "Muted";
 CardButton(C, 0, CardL + 16, Y, W, Label, Ink, IsMutedOne(P.PlayerName));
 CardButton(C, 1, CardL + 22 + W, Y, W, T("qv_trackerbtn"), cGold, false);
 Ink = cPenalty; Label = T("qv_report");
 if (IsReported(P.PlayerName)) { Ink = cMuted; Label = T("qv_reported"); }
 CardButton(C, 2, CardL + 28 + 2 * W, Y, W, Label, Ink, CardMode == 2);
 NumReasons = 0;
 SavedFace = TypeFace;
 if (CardMode == 1 || CardMode == 2)
 {
  Y += 44;
  TypeFace = 12;
  if (CardMode == 1) Txt(C, Caps(T("qv_votereason")), CardL + 16, Y, cMuted);
  else Txt(C, Caps(T("qv_reportreason")), CardL + 16, Y, cMuted);
  Y += 18;
  N = 6; if (CardMode == 1) N = 5;
  Cols = 2;
  RW = (CardW - 32 - 6) / Cols;
  TypeFace = 14;
  for (I = 0; I < N; I++)
  {
   X = CardL + 16 + (I % Cols) * (RW + 6);
   if (I > 0 && I % Cols == 0) Y += 30;
   if (ChromeWell >= 0) class'AAOChrome'.static.Draw(C, ChromeWell, X, Y, RW, 26);
   else Panel(C, X, Y, RW, 26, 4, cBlock);
   if (CardMode == 1) Label = VoteReason[I]; else Label = ReportReason[I];
   Txt(C, Fit(C, Label, RW - 16), X + 8, Y + 5, cText);
   ReasonL[I] = X; ReasonR[I] = X + RW; ReasonT[I] = Y; ReasonB[I] = Y + 26;
  }
  NumReasons = N;
 }
 else if (CardMode == 3 || CardMode == 4)
 {
  TypeFace = 14;
  if (CardMode == 3) Txt(C, T("qv_thanks"), CardL + 16, Y + 44, cGold);
  else Txt(C, T("qv_votestarted"), CardL + 16, Y + 44, cGold);
 }
 TypeFace = SavedFace;
}
function CardAction(int Button)
{
 local PlayerReplicationInfo P;
 local int I;
 P = CardPRI;
 if (P == None) return;
 if (Button == 0)
 {
  if (IsMutedOne(P.PlayerName))
  {
   for (I = MutedNames.Length - 1; I >= 0; I--) if (MutedNames[I] ~= P.PlayerName) MutedNames.Remove(I, 1);
   if (VoiceHud() != None) VoiceHud().SetMuted(P.PlayerName, false);
   ActionRequest = "unmute:" $ P.PlayerName;
  }
  else
  {
   MutedNames[MutedNames.Length] = P.PlayerName;
   if (VoiceHud() != None) VoiceHud().SetMuted(P.PlayerName, true);
   ActionRequest = "mute:" $ P.PlayerName;
  }
  ActionSerial++;
 }
 // Tracker instead of Vote kick (owner, 15 Nov 2026: "ludzie beda naduzywac"): the player's jacket in our TRACKER tab
 else if (Button == 1) CardTracker(P.PlayerName);
 else if (Button == 2 && !IsReported(P.PlayerName)) { if (CardMode == 2) CardMode = 0; else CardMode = 2; }
}
function CardTracker(string N)
{
 EnsureTrackerTab();
 if (TrackerTab == None || N == "") return;
 TrkOpenPlayer(N);
 CardPRI = None; CardMode = 0;
 ShowTabOf(TrackerTab);
}
function CardReason(int I)
{
 local PlayerReplicationInfo P;
 local HumanController HC;
 P = CardPRI;
 if (P == None) return;
 if (CardMode == 1)
 {
  HC = HumanController(PlayerOwner());
  if (HC != None) HC.ServerVoteKick(P.PlayerName, I + 1);
  CardMode = 4;
 }
 else if (CardMode == 2)
 {
  ReportedNames[ReportedNames.Length] = P.PlayerName;
  if (PlayerOwner() != None) PlayerOwner().Mutate("aao report " $ ReportKey[I] $ " " $ P.PlayerName);
  CardMode = 3;
 }
}

function ApplyMenuStyle()
{
 local AAGameMenu Page;
 local AAOMenuStyle TabStyle;
 local int I;
 Page = AAGameMenu(OwnerPage());
 if (Page == None || Page == StyledPage) return;
 // Not before the page is complete (its tabs are added after this panel's InitComponent).
 if (Page.c_Tabs == None || Page.c_Tabs.TabStack.Length == 0 || Page.b_Exit == None || Page.i_MidGamePanel == None) return;
 // The reference dims the scene beneath all menu controls, independently of
 // the translucent panels. GUIPage paints Background before its children.
 Page.Background = class'AAOChrome'.static.SceneBackground();
 Page.BackgroundColor = class'Canvas'.static.MakeColor(255,255,255,255);
 Page.BackgroundRStyle = MSTY_Alpha;
 MenuButtonStyle = new class'AAOMenuStyle';
 ExitButtonStyle = new class'AAOMenuStyle';
 MenuButtonStyle.Skin = Skin;
 ExitButtonStyle.Skin = Skin;
 ExitButtonStyle.bExitAction = true;
 MenuButtonStyle.Configure(Controller);
 ExitButtonStyle.Configure(Controller);
 if (Page.b_Settings != None) Page.b_Settings.Style = MenuButtonStyle;
 if (Page.b_Leave != None) Page.b_Leave.Style = MenuButtonStyle;
 if (Page.b_Exit != None) Page.b_Exit.Style = ExitButtonStyle;

 if (Page.b_FavoriteServerAction != None)
 {
  FavStyle = new class'AAOMenuStyle';
  FavStyle.Skin = Skin; FavStyle.bFavorite = true;
  FavStyle.Configure(Controller);
  Page.b_FavoriteServerAction.Style = FavStyle;
 }
 if (Page.c_Tabs != None)
  for (I=0;I<Page.c_Tabs.TabStack.Length;I++)
  {
   TabStyle = new class'AAOMenuStyle';
   TabStyle.Skin = Skin;
   TabStyle.Role = 1;
   // The original menu's keys (AAGameMenu.InternalOnKeyEvent: F1 Score, F2 Weapon class, F3 Team, F4 Map).
   if (Page.c_Tabs.TabStack[I].Caption ~= "Score") TabStyle.KeyHint = "F1";
   else if (Page.c_Tabs.TabStack[I].Caption ~= "Weapon Class") TabStyle.KeyHint = "F2";
   else if (Page.c_Tabs.TabStack[I].Caption ~= "Team" || Page.c_Tabs.TabStack[I].Caption ~= "Join") TabStyle.KeyHint = "F3";
   else if (Page.c_Tabs.TabStack[I].Caption ~= "Map") TabStyle.KeyHint = "F4";
   TabStyle.Configure(Controller);
   TabStyle.TabControl = Page.c_Tabs;
   TabStyle.TabButton = Page.c_Tabs.TabStack[I];
   if (I == 0) TabStyle.NavigationPage = Self;
   Page.c_Tabs.TabStack[I].Style = TabStyle;
  }
 if (Page.i_MidGamePanel != None) Page.i_MidGamePanel.OnDraw = DrawFooterSurface;
 StyledPage = Page;
 SkinPass = 0;
 if (Skin == 1) SkinStyleStack();
}

// Skin 1: the engine's registered styles that the stock pages draw with natively (list rows' Select buttons, column
// headers, selections) are replaced in the controller's stack by ours of the matching role, keeping their KeyName so
// GetStyle(name) finds them. Once per game session; the main menu's own styles (MainMenuButton...) are not touched.
function SkinStyleStack()
{
 if (bStackSkinned || Controller == None) return;
 bStackSkinned = true;
 // RegisterStyle replaces the stack entry with the same KeyName (XInterface.GUIController.RegisterStyle).
 ReplaceStyle(class'AAOStyleSquareButton');
 ReplaceStyle(class'AAOStyleSquareMenuButton');
 ReplaceStyle(class'AAOStyleRoundButton');
 ReplaceStyle(class'AAOStyleSectionHeaderTop');
 ReplaceStyle(class'AAOStyleListSelection');
 ReplaceStyle(class'AAOStyleEditBox');
 ReplaceStyle(class'AAOStyleCheckBox');
 ReplaceStyle(class'AAOStyleComboButton');
 ReplaceStyle(class'AAOStyleVertUpButton');
 ReplaceStyle(class'AAOStyleVertDownButton');
 ReplaceStyle(class'AAOStyleVertGrip');
 Log("AAO skin: controller styles registered");
}
// The replacement keeps the stock style's fonts (native text: headers, rows) unless it draws its own captions.
function ReplaceStyle(class<AAOMenuStyle> C)
{
 local GUIStyles Old;
 local AAOMenuStyle S;
 local int I;
 Old = Controller.GetStyle(C.default.KeyName, FontScale);
 Controller.RegisterStyle(C, true);
 S = AAOMenuStyle(Controller.GetStyle(C.default.KeyName, FontScale));
 if (S == None || Old == None || Old == S || S.Role == 0 || S.Role == 1 || S.Role == 6) return;
 for (I = 0; I < 15; I++) if (Old.FontNames[I] != "") S.FontNames[I] = Old.FontNames[I];
 // the header / row text is placed with the style's border offsets: keep the stock ones
 for (I = 0; I < 4; I++) S.BorderOffsets[I] = Old.BorderOffsets[I];
 S.Initialize();
}

// ---- Skin 1 on the stock pages -----------------------------------------------------------------------------------
// Every native component of the game menu (Weapon class, Team, Map, Server info, Match stats, Help) keeps its class,
// logic, text and hit area; only its GUIStyles object is replaced by an AAOMenuStyle of the matching role, and
// background images are drawn as our panels. Unknown classes are left alone and logged once.
function SkinTree(GUIMultiComponent M, int Depth)
{
 local int I;
 local GUIComponent C;
 if (M == None || Depth > 10) return;
 // Controls holds every child (images, labels, lists); Components only the focusable ones.
 for (I = 0; I < M.Controls.Length; I++)
 {
  C = M.Controls[I];
  if (C == None || C == Self) continue;
  SkinComponent(C);
  if (GUIMultiComponent(C) != None) SkinTree(GUIMultiComponent(C), Depth + 1);
 }
}
function AAOMenuStyle MakeSkinStyle(int Role, GUIStyles Base)
{
 local AAOMenuStyle S;
 S = new class'AAOMenuStyle';
 S.Skin = Skin;
 S.Role = Role;
 S.Configure(Controller, Base);
 return S;
}
function SkinComponent(GUIComponent C)
{
 local AAOMenuStyle S;
 local string Key, Cls;
 local int Role, J;
 local GUIListBase L;
 if (AAOMenuStyle(C.Style) != None || GUITabButton(C) != None) return;
 // the footer image keeps DrawFooterSurface (key hints), the tab strip is ours already
 if (StyledPage != None && (C == StyledPage.i_MidGamePanel || C == StyledPage.c_Tabs)) return;
 for (J = 0; J < Skinned.Length; J++) if (Skinned[J] == C) return;
 Key = ""; if (C.Style != None) Key = C.Style.KeyName;
 Cls = string(C.Class.Name);
 Role = -1;
 // The overhead map (GUIImageButton 'MapImage') is content, not chrome.
 if (GUIImageButton(C) != None)
 {
  Skinned[Skinned.Length] = C;
  return;
 }
 if (GUIImage(C) != None)
 {
  // page background = panel; the boxes inside (BG1, BG2, PreferenceBack, LoadoutBack, Info) = wells.
  // Team: no page background, the two team boxes are panels of their own (design/f1-menu PNG 11).
  Role = 2;
  if (C.Name == 'MyBackground') Role = 11;
  if (C.MenuOwner != None && C.MenuOwner.IsA('AAGameMenu_TeamSelect'))
  {
   if (C.Name == 'MyBackground') Role = 12;
   else Role = 11;
  }
  S = MakeSkinStyle(Role, C.Style);
  S.Target = C;
  C.OnDraw = S.DrawImage;
  ImgComp[ImgComp.Length] = C; ImgStyle[ImgStyle.Length] = S;
  Skinned[Skinned.Length] = C;
  Log("AAO skin: image " $ Cls $ " " $ C.Name $ " role=" $ Role);
  return;
 }
 if (GUILabel(C) != None)
 {
  if (C.Name == 'TeamMsg1' || C.Name == 'TeamMsg2') GUILabel(C).TextColor = cGold;
  else if (C.Name == 'TeamName1' || C.Name == 'TeamName2' || C.Name == 'ServerNameLabel' || C.Name == 'TitleLabel') GUILabel(C).TextColor = cText;
  else GUILabel(C).TextColor = cText2;
  Skinned[Skinned.Length] = C;
  Log("AAO skin: label " $ Cls $ " " $ C.Name $ " style=" $ Key);
  return;
 }
 if (GUIButton(C) != None)
 {
  Role = 0;
  if (InStr(Key, "Vert") >= 0 || InStr(Cls, "Scroll") >= 0) Role = 10;
  else if (InStr(Cls, "Combo") >= 0 || InStr(Key, "Combo") >= 0) Role = 6;
  else if (InStr(Cls, "CheckBox") >= 0 || InStr(Key, "Check") >= 0) Role = 5;
 }
 else if (C.IsA('GUIMultiColumnListHeader')) Role = 4;
 else if (GUIListBase(C) != None)
 {
  Role = 2;
  // Weapon class: our own row drawing (design_8 PNG 07); clicks, buttons and the slot logic stay the list's own
  if (AAUnitGMCList(C) != None) { UnitList = AAUnitGMCList(C); UnitList.OnDrawItem = DrawUnitRowA; }
  L = GUIListBase(C);
  if (L.SelectedStyle != None) L.SelectedStyle = MakeSkinStyle(8, L.SelectedStyle);
  if (L.SectionStyle != None) L.SectionStyle = MakeSkinStyle(4, L.SectionStyle);
  if (L.OutlineStyle != None) L.OutlineStyle = MakeSkinStyle(3, L.OutlineStyle);
  // Team page briefing (owner 12 Nov 2026: "zdejmij to tlo ... zadnej wyspy, zostaw sam scroll"): the text list inside
  // the briefing box draws no box of its own; it stands on the team band like in the original
  if (GUIScrollText(C) != None && C.MenuOwner != None && (AAGameMenu_TeamSelect(C.MenuOwner) != None || AAGameMenu_TeamSelect(C.MenuOwner.MenuOwner) != None)) Role = 3;
  // Help page: the stock page's three text boxes are replaced by our page; their lists draw no box either (with the
  // original frames their borders showed under it, 12 Nov 2026)
  if (GUIScrollText(C) != None && C.MenuOwner != None && (AAGameMenu_Help(C.MenuOwner) != None || AAGameMenu_Help(C.MenuOwner.MenuOwner) != None)) Role = 3;
 }
 else if (C.IsA('GUIEditBox')) Role = 2;
 else if (C.IsA('GUIListBoxBase') || C.IsA('GUIScrollTextBox') || C.IsA('GUIVertScrollBar') || C.IsA('GUIMenuOption') || C.IsA('GUIComboBox')) Role = 3;
 if (Role < 0)
 {
  Skinned[Skinned.Length] = C;
  Log("AAO skin: left alone " $ Cls $ " " $ C.Name $ " style=" $ Key);
  return;
 }
 C.Style = MakeSkinStyle(Role, C.Style);
 Skinned[Skinned.Length] = C;
 Log("AAO skin: " $ Cls $ " " $ C.Name $ " style=" $ Key $ " role=" $ Role);
}

// Draw the reference navigation container behind the original native tab buttons.
function bool DrawNavigationSurface(Canvas C)
{
 local float X, Y, R, H;
 local int I;
 local byte SavedStyle;
 local color SavedColor;
 local Plane SavedModulate;
 if (StyledPage == None || StyledPage.c_Tabs == None) return false;
 // Skin 1: the stock pages get our surfaces; a tab's panel may be made when the tab is first shown, so look again
 // for the first frames and after every tab change (cheap: already skinned components are skipped).
 if (Skin == 1 && (SkinPass < 3 || StyledPage.c_Tabs.ActiveTab != LastActiveTab))
 {
  SkinPass++;
  LastActiveTab = StyledPage.c_Tabs.ActiveTab;
  SkinTree(StyledPage, 0);
  if (StyledPage.i_MidGamePanel != None) StyledPage.i_MidGamePanel.OnDraw = DrawFooterSurface;
 }
 if (StyledPage.c_Tabs.TabStack.Length == 0) return true;
 X = StyledPage.c_Tabs.ActualLeft() - 4;
 Y = StyledPage.c_Tabs.ActualTop() - 4;
 R = X;
 for (I=0; I<StyledPage.c_Tabs.TabStack.Length; I++)
  R = FMax(R, StyledPage.c_Tabs.TabStack[I].ActualLeft() + StyledPage.c_Tabs.TabStack[I].ActualWidth());
 H = StyledPage.c_Tabs.TabHeight * C.SizeY + 8;
 SavedStyle=C.Style; SavedColor=C.DrawColor; SavedModulate=C.ColorModulate;
 C.ColorModulate.X=1; C.ColorModulate.Y=1; C.ColorModulate.Z=1; C.ColorModulate.W=1;
 class'AAOChrome'.static.Draw(C,ChromeStrip,X,Y,FMin(R+4,C.SizeX)-X,H);
 C.Style=SavedStyle; C.DrawColor=SavedColor; C.ColorModulate=SavedModulate;
 return true;
}

// Replace only the original footer image; original controls keep their native delegates.
function bool DrawFooterSurface(Canvas C)
{
 local float X, Y, W, H, HintY, HintW, HintH;
 local int SavedFace, I;
 local byte SavedStyle;
 local color SavedColor;
 local Plane SavedModulate;
 ApplyMenuStyle();
 if (StyledPage == None || StyledPage.i_MidGamePanel == None) return false;
 // Skin 1: the stock pages get our surfaces; a tab's panel may be made when the tab is first shown, so look again
 // for the first frames and after every tab change (cheap: already skinned components are skipped).
 SkinFrame++;
 if (Skin == 1 && StyledPage.c_Tabs != None && (SkinPass < 3 || StyledPage.c_Tabs.ActiveTab != LastActiveTab || SkinFrame % 45 == 0))
 {
  SkinPass++;
  LastActiveTab = StyledPage.c_Tabs.ActiveTab;
  SkinTree(StyledPage, 0);
  // The tab panels hang off the tab buttons, not off the page's component list.
  for (I = 0; I < StyledPage.c_Tabs.TabStack.Length; I++)
   if (StyledPage.c_Tabs.TabStack[I].MyPanel != None && StyledPage.c_Tabs.TabStack[I].MyPanel != Self)
   {
    SkinComponent(StyledPage.c_Tabs.TabStack[I].MyPanel);
    SkinTree(StyledPage.c_Tabs.TabStack[I].MyPanel, 1);
   }
  // whatever the walk did, the footer image draws the strip and the key hints
  StyledPage.i_MidGamePanel.OnDraw = DrawFooterSurface;
 }
 X = StyledPage.i_MidGamePanel.ActualLeft();
 if (Skin == 1)
 {
  LayoutMenuChrome(C);
  SavedStyle = C.Style; SavedColor = C.DrawColor; SavedModulate = C.ColorModulate;
  C.ColorModulate.X = 1; C.ColorModulate.Y = 1; C.ColorModulate.Z = 1; C.ColorModulate.W = 1;
  DrawFooterA(C, StyledPage.i_MidGamePanel.ActualLeft(), StyledPage.i_MidGamePanel.ActualTop(), StyledPage.i_MidGamePanel.ActualWidth(), StyledPage.i_MidGamePanel.ActualHeight());
  UpdateTeamPage();
  UpdateInfoPages();
  EnsureTrackerTab();
  C.Style = SavedStyle; C.DrawColor = SavedColor; C.ColorModulate = SavedModulate;
  return true;
 }

 Y = StyledPage.i_MidGamePanel.ActualTop();
 W = StyledPage.i_MidGamePanel.ActualWidth();
 H = StyledPage.i_MidGamePanel.ActualHeight();
 SavedStyle = C.Style; SavedColor = C.DrawColor; SavedModulate = C.ColorModulate;
 C.ColorModulate.X = 1; C.ColorModulate.Y = 1;
 C.ColorModulate.Z = 1; C.ColorModulate.W = 1;
 class'AAOChrome'.static.Draw(C,ChromeFooter,X,Y,W,H);
 // Reference chat hints are labels, not an input field or a second chat UI.
 SavedFace = TypeFace;
 TypeFace = 1;
 Measure(C, "Team say", HintW, HintH);
 HintY = Y + (H - HintH) / 2;
 if (ChromeBar >= 0) class'AAOChrome'.static.Draw(C, ChromeBar, X + 12, HintY - 4, 22, HintH + 8);
 else Box(C, X + 14, HintY - 1, 18, HintH + 2, cBlock);
 Txt(C, "T", X + 19, HintY, cText2);
 Txt(C, "Say", X + 38, HintY, cMuted);
 if (ChromeBar >= 0) class'AAOChrome'.static.Draw(C, ChromeBar, X + 74, HintY - 4, 22, HintH + 8);
 else Box(C, X + 76, HintY - 1, 18, HintH + 2, cBlock);
 Txt(C, "Y", X + 81, HintY, cText2);
 Txt(C, "Team say", X + 100, HintY, cMuted);
 TypeFace = SavedFace;
 C.Style = SavedStyle; C.DrawColor = SavedColor; C.ColorModulate = SavedModulate;
 return true;
}
// Keep the original Favorites service and its add/remove/disabled decisions.
function LayoutFooter(Canvas C)
{
 local GUIComponent Items[5];
 local float Weights[5];
 local float Edge, Padding, Gap, ButtonH, Y, X, Available, Width;
 local int I;
 if (StyledPage == None) return;
 // Retire both original buddy controls; retain only the server-favorite action.
 if (StyledPage.co_BattleBuddyChoices!=None)
 { StyledPage.co_BattleBuddyChoices.bVisible=false; StyledPage.co_BattleBuddyChoices.bAcceptsInput=false; }
 if (StyledPage.b_BattleBuddyAction!=None)
 { StyledPage.b_BattleBuddyAction.bVisible=false; StyledPage.b_BattleBuddyAction.bAcceptsInput=false; StyledPage.b_BattleBuddyAction.DisableMe(); }
 if (StyledPage.b_FavoriteServerAction != None)
  StyledPage.b_FavoriteServerAction.Caption = class'AAOMenuStyle'.static.CompactCaption(StyledPage.b_FavoriteServerAction.Caption);
 Edge=12; Padding=8; Gap=8; ButtonH=44;
 if (C.SizeX<=1100 || C.SizeY<=800) ButtonH=40;
 Y=C.SizeY-Edge-Padding-ButtonH;
 X=Edge+Padding;
 Available=C.SizeX-2*(Edge+Padding)-4*Gap;
 if (Available<=0) return;
 Items[0]=None; // Reserved for the reference chat-key hints.
 Items[1]=StyledPage.b_FavoriteServerAction;
 Items[2]=StyledPage.b_Settings;
 Items[3]=StyledPage.b_Leave;
 Items[4]=StyledPage.b_Exit;
 Weights[0]=0.28; Weights[1]=0.24; Weights[2]=0.16;
 Weights[3]=0.16; Weights[4]=0.16;
 for (I=0;I<5;I++)
 {
  Width=Available*Weights[I];
  if (Items[I]!=None)
  {
   Items[I].WinLeft=X/C.SizeX; Items[I].WinTop=Y/C.SizeY;
   Items[I].WinWidth=Width/C.SizeX; Items[I].WinHeight=ButtonH/C.SizeY;
  }
  X+=Width+Gap;
 }
 if (StyledPage.i_MidGamePanel!=None)
 {
  StyledPage.i_MidGamePanel.WinLeft=Edge/C.SizeX;
  StyledPage.i_MidGamePanel.WinTop=(Y-Padding)/C.SizeY;
  StyledPage.i_MidGamePanel.WinWidth=(C.SizeX-2*Edge)/C.SizeX;
  StyledPage.i_MidGamePanel.WinHeight=(ButtonH+2*Padding)/C.SizeY;
 }
}

// Native control geometry, not a visual offset: hit testing follows the same bounds.
function LayoutMenuChrome(Canvas C)
{
 local float Edge, TabPixels;
 if (Skin == 1) { LayoutMenuChromeA(C); return; }
 if (StyledPage == None || StyledPage.c_Tabs == None || C.SizeX < 1 || C.SizeY < 1) return;
 Edge = 24; TabPixels = 40;
 if (C.SizeX <= 1100 || C.SizeY <= 800) { Edge = 12; TabPixels = 36; }
 StyledPage.c_Tabs.WinLeft = (Edge + 4) / C.SizeX;
 StyledPage.c_Tabs.WinTop = (Edge + 4) / C.SizeY;
 StyledPage.c_Tabs.WinWidth = 1 - 2 * (Edge + 4) / C.SizeX;
 StyledPage.c_Tabs.TabHeight = TabPixels / C.SizeY;
 // Use native tab layout so spacing also separates the actual click targets.
 // The supplied navigation uses a four-pixel gap between buttons.
 if (AAGUITabControl(StyledPage.c_Tabs) != None)
  AAGUITabControl(StyledPage.c_Tabs).TabHSpacing = 4;

 LayoutFooter(C);
 // The tab panel must end before the footer, including its mouse-capture area.
 if (StyledPage.i_MidGamePanel != None)
 {
  StyledPage.c_Tabs.WinHeight = FMax(TabPixels,
   StyledPage.i_MidGamePanel.ActualTop() - 12 - (Edge + 4)) / C.SizeY;
  // Native tab layout stretches this child through the footer regardless of
  // WinHeight. Only accept/capture mouse input in the actual content region;
  // native footer controls retain their own delegates and disabled state.
  bAcceptsInput = Controller.MouseY < StyledPage.i_MidGamePanel.ActualTop() - 12;
  bCaptureMouse = bAcceptsInput;
 }
}

// ==== Skin 1 (design/f1-menu, archive 8, 8 Nov 2026): full-screen layout, rem scale, team strips ==================
// One scale like the prototype: U = clamp(12.6, min(W * 0.011111, H * 0.017778), 26) px per rem. The Skin 1 font faces
// (20..31) are baked at 19.2 px = 1 rem (1920x1080) and drawn with AAOType.Scale = U / 19.2 * size factor.
// Breakpoints: height <= 820 (tighter rows), height <= 640 (smaller buttons), width <= 1100 (narrow columns).
function float RM(float Rem) { return Rem * AU; }
function SetupScale(Canvas C)
{
 AU = FClamp(FMin(C.SizeX * 0.011111, C.SizeY * 0.017778), 12.6, 26);
 bH820 = C.SizeY <= 820; bH640 = C.SizeY <= 640; bW1100 = C.SizeX <= 1100;
 class'AAOChrome'.default.Extra = Clamp(Glass, 0, 510);
 class'AAOMenuStyle'.default.HeadCase = HeadCase;
 class'AAOType'.default.Scale = AU / 19.2;
 class'AAOMenuStyle'.default.RootU = AU;
 class'AAOMenuStyle'.default.bNarrow = bW1100;
 class'AAOMenuStyle'.default.bShort = bH820;
}
// baked pixel size of a Skin 1 face (letter-spacing in em is turned into baked px with it)
function float BakedPx(int Face)
{
 switch (Face)
 {
  case 20: return 29; case 21: return 24; case 22: return 14; case 23: return 17; case 24: return 17; case 25: return 17;
  case 26: return 14; case 27: return 18; case 28: return 13; case 29: return 34; case 30: return 29; case 31: return 24;
 }
 return 16;
}
// Mul: size relative to the baked size (e.g. 1.25rem title from the 1.5rem face = 0.8333). TrackEm: CSS letter-spacing.
function float WA(string S, int Face, optional float Mul, optional float TrackEm)
{
 local float XL, YL, K;
 if (Mul <= 0) Mul = 1;
 K = class'AAOType'.default.Scale;
 if (!class'AAOType'.static.Supports(S)) { CanvasRef.StrLen(S, XL, YL); return XL; }
 class'AAOType'.default.Scale = K * Mul;
 XL = class'AAOType'.static.Width(S, Face, TrackEm * BakedPx(Face));
 class'AAOType'.default.Scale = K;
 return XL;
}
function float LHA(int Face, optional float Mul)
{
 if (Mul <= 0) Mul = 1;
 return class'AAOType'.default.LineHeight[Face] * class'AAOType'.default.Scale * Mul;
}
function DA(Canvas C, string S, float X, float Y, int Face, color Col, optional float Mul, optional float TrackEm)
{
 local float K;
 if (Mul <= 0) Mul = 1;
 if (DrawingDeadRow) Col.A = int(Col.A * 0.45);
 if (!class'AAOType'.static.Supports(S))
 {
  C.DrawColor = Col; C.SetPos(X, Y); C.DrawText(S, false);
  return;
 }
 K = class'AAOType'.default.Scale;
 class'AAOType'.default.Scale = K * Mul;
 class'AAOType'.static.Draw(C, S, X, Y, Face, Col, TrackEm * BakedPx(Face));
 class'AAOType'.default.Scale = K;
}
// text vertically centred in a box of height H starting at Y
function DAC(Canvas C, string S, float X, float Y, float H, int Face, color Col, optional float Mul, optional float TrackEm)
{
 DA(C, S, X, Y + (H - LHA(Face, Mul)) / 2, Face, Col, Mul, TrackEm);
}
function DAR(Canvas C, string S, float RightX, float Y, float H, int Face, color Col, optional float Mul, optional float TrackEm)
{
 DAC(C, S, RightX - WA(S, Face, Mul, TrackEm), Y, H, Face, Col, Mul, TrackEm);
}
function string FitA(string S, float MaxW, int Face, optional float Mul, optional float TrackEm)
{
 local int Low, High, Middle;
 if (MaxW <= 0 || S == "") return "";
 if (WA(S, Face, Mul, TrackEm) <= MaxW) return S;
 if (WA("...", Face, Mul, TrackEm) > MaxW) return "";
 Low = 0; High = Len(S) - 1;
 while (Low < High)
 {
  Middle = (Low + High + 1) / 2;
  if (WA(Left(S, Middle) $ "...", Face, Mul, TrackEm) <= MaxW) Low = Middle;
  else High = Middle - 1;
 }
 return Left(S, Low) $ "...";
}
function SolidA(Canvas C, float X, float Y, float W, float H, color Col)
{
 if (DrawingDeadRow) Col.A = int(Col.A * 0.45);
 Box(C, X, Y, W, H, Col);
}
function OutlineA(Canvas C, float X, float Y, float W, float H, color Col)
{
 SolidA(C, X, Y, W, 1, Col); SolidA(C, X, Y + H - 1, W, 1, Col);
 SolidA(C, X, Y, 1, H, Col); SolidA(C, X + W - 1, Y, 1, H, Col);
}
function TagA(Canvas C, string Label, out float X, float Y, float H, color Back, color Ink)
{
 local float W, BH;
 BH = RM(1.0);
 W = WA(Label, 22, 0.94, 0.14) + RM(0.75);
 SolidA(C, X, Y + (H - BH) / 2, W, BH, Back);
 DAC(C, Label, X + RM(0.375), Y + (H - BH) / 2, BH, 22, Ink, 0.94, 0.14);
 X += W + RM(0.375);
}
function color RGBA(int R, int G, int B, int A) { return class'Canvas'.static.MakeColor(R, G, B, A); }

// weapon class letter from the replicated class name (empty: not known yet, the box is hidden)
function string WeaponLetter(PlayerReplicationInfo P)
{
 local string S;
 S = Caps(P.sCurrentWeaponClass);
 if (S == "") return "";
 if (InStr(S, "SNIPER") >= 0 || InStr(S, "MARKSMAN") >= 0 || InStr(S, "M24") >= 0 || InStr(S, "M82") >= 0 || InStr(S, "SVD") >= 0 || InStr(S, "SPR") >= 0 || S == "S") return "S";
 if (InStr(S, "AUTO") >= 0 || InStr(S, "SAW") >= 0 || InStr(S, "M249") >= 0 || InStr(S, "RPK") >= 0 || S == "AR") return "AR";
 return "R";
}
function string FireteamLetter(PlayerReplicationInfo P)
{
 local string S;
 if (P.IsSquadLeader()) return "";
 S = Caps(Left(P.SquadName, 1));
 if (S == "A" || S == "B" || S == "C" || S == "D") return S;
 return "";
}
// distinction (account tier) colour: 1 staff gold star, 2 VIP blue diamond (supporter), 3 veteran green laurel
function DrawDistinction(Canvas C, int Tier, float X, float Y, float W, float H)
{
 local color Col;
 local int Icon;
 if (Tier == 1) { Col = RGBA(217,177,52,255); Icon = 10; }
 else if (Tier == 2) { Col = RGBA(159,199,217,255); Icon = 6; }
 else if (Tier == 3) { Col = RGBA(163,191,107,255); Icon = 7; }
 else return;
 if (DrawingDeadRow) Col.A = 115;
 class'AAOChrome'.static.Draw(C, 30, X, Y, W, H);
 class'AAOChrome'.static.Draw(C, 28, X, Y, W, H, true, Col);
 Col = RGBA(255,255,255,255); if (DrawingDeadRow) Col.A = 115;
 if (Icon == 10) { class'AAOIcons'.static.Draw(C, Icon, X + (W - H * 0.84) / 2, Y + H * 0.08, H * 0.84, H * 0.84); return; }  // AAO285 staff: our logo (owner 8 Nov)
 class'AAOIcons'.static.Draw(C, Icon, X + (W - H * 0.78) / 2, Y + H * 0.11, H * 0.78, H * 0.78, Col, true);
}
// The original America's Army group icon (PRI._Group, AATeamList.Group: 1 Dev Team, 5 U.S. Army Active, 9 Navy, ...),
// owner 8 Nov: "zniknely oryginalne ikonki ... US Army Active chcielibysmy zostawic". 25..50 are our rank textures
// (the rank is already in the honor column), so they are not drawn here.
function bool DrawGroupIcon(Canvas C, PlayerReplicationInfo P, float X, float Y, float S)
{
 if (P._Group >= 25 && P._Group <= 50) return false;
 return DrawGroupTex(C, P._Group, X, Y, S);
}
function bool DrawGroupTex(Canvas C, int G, float X, float Y, float S)
{
 local Material M;
 if (G <= 0 || (G >= 25 && G <= 50) || G >= class'AATeamList'.default.Group.Length) return false;
 M = class'AATeamList'.default.Group[G];
 if (M == None) return false;
 if (GroupBlend[G % 32] == None || GroupBlend[G % 32].Material != M)
 {
  GroupBlend[G % 32] = new class'FinalBlend';
  GroupBlend[G % 32].Material = M;
  GroupBlend[G % 32].FrameBufferBlending = FB_AlphaBlend;
  GroupBlend[G % 32].ZWrite = false; GroupBlend[G % 32].ZTest = false;
 }
 C.Style = 1;
 C.DrawColor = RGBA(255,255,255,255); if (DrawingDeadRow) C.DrawColor.A = 115;
 C.SetPos(X, Y);
 C.DrawTile(GroupBlend[G % 32], S, S, 0, 0, M.MaterialUSize(), M.MaterialVSize());
 return true;
}
// Class cell like the original: fireteam letter, distinction, position, weapon class box, medic
function DrawClassCell(Canvas C, PlayerReplicationInfo P, float X, float Y, float H, int Slot)
{
 local float BW, BH, BY;
 local string S;
 local color Ink;
 local byte A;
 local int I0;
 BH = RM(1.25); BW = RM(1.375); BY = Y + (H - BH) / 2;
 A = 255; if (DrawingDeadRow) A = 115;
 S = FireteamLetter(P);
 if (S != "") DAC(C, S, X, Y, H, 21, RGBA(168,198,156,255), 0.66);
 X += RM(0.95);
 if (DrawGroupIcon(C, P, X, BY, BH)) X += BH + 3;
 if (Slot >= 0 && SharedState != None && SharedState.GetTier(Slot) > 0)
 { DrawDistinction(C, SharedState.GetTier(Slot), X, BY, BW, BH); X += BW + 3; }
 if (TeamOf(P) == 0 || TeamOf(P) == 1)
 {
  class'AAOChrome'.static.Draw(C, 27, X, BY, BW, BH, true, RGBA(255,255,255,A));
  if (P.IsSquadLeader()) I0 = 0; else if (P.isTeamLeader()) I0 = 1; else I0 = 2;
  class'AAOIcons'.static.Draw(C, I0, X + (BW - RM(0.85)) / 2, BY + (BH - RM(0.85)) / 2, RM(0.85), RM(0.85), RGBA(233,236,239,A), true);
  X += BW + 3;
 }
 S = WeaponLetter(P);
 if (S != "")
 {
  BW = FMax(RM(1.375), WA(S, 28) + RM(0.5));
  class'AAOChrome'.static.Draw(C, 26, X, BY, BW, BH, true, RGBA(255,255,255,A));
  Ink = RGBA(163,195,138,255);
  DAC(C, S, X + (BW - WA(S, 28)) / 2, BY, BH, 28, Ink);
  X += BW + 3;
 }
 if (P.bIsMedic)
 {
  BW = RM(1.375);
  class'AAOChrome'.static.Draw(C, 26, X, BY, BW, BH, true, RGBA(255,255,255,A));
  Ink = RGBA(226,64,64,A);
  Box(C, X + BW / 2 - RM(0.09), BY + BH * 0.2, RM(0.18), BH * 0.6, Ink);
  Box(C, X + BW / 2 - BH * 0.3, BY + BH / 2 - RM(0.09), BH * 0.6, RM(0.18), Ink);
 }
}
function DrawRankA(Canvas C, PlayerReplicationInfo P, float X, float Y, float S)
{
 local int R, RankSlot;
 local Texture Icon;
 R = RankOf(P._iTrust);
 if (IsDev(P)) Icon = RankDevTex[R]; else Icon = RankTex[R];
 if (Icon == None) return;
 RankSlot = R; if (IsDev(P)) RankSlot += 13;
 if (RankBlend[RankSlot] == None)
 {
  RankBlend[RankSlot] = new class'FinalBlend';
  RankBlend[RankSlot].Material = Icon;
  RankBlend[RankSlot].FrameBufferBlending = FB_AlphaBlend;
  RankBlend[RankSlot].ZWrite = false; RankBlend[RankSlot].ZTest = false;
 }
 C.Style = 1;
 C.DrawColor = RGBA(255,255,255,255); if (DrawingDeadRow) C.DrawColor.A = 115;
 C.SetPos(X, Y); C.DrawTile(RankBlend[RankSlot], S, S, 0, 0, Icon.USize, Icon.VSize);
}

// column x positions (left edges) and widths, design --cols: dead, class, honor, rank, player, 4x num, kia, roe, ping
function LayoutColumns(float X, float W)
{
 local int I;
 local float Gap, Fixed, FrSum, Unit;
 local float Fr[12];
 if (bW1100)
 {
  ColWid[0]=1; ColWid[1]=7.4; ColWid[2]=2.7; ColWid[3]=1.5; ColWid[5]=2.9; ColWid[6]=2.9; ColWid[7]=2.9; ColWid[8]=2.9; ColWid[9]=2.7; ColWid[10]=2.9; ColWid[11]=2.5; Gap=0.4;
 }
 else
 {
  ColWid[0]=1.125; ColWid[1]=8.6; ColWid[2]=2.9; ColWid[3]=1.625; ColWid[5]=3.875; ColWid[6]=3.875; ColWid[7]=3.875; ColWid[8]=3.875; ColWid[9]=3.375; ColWid[10]=3.625; ColWid[11]=3.125; Gap=0.625;
 }
 X += RM(0.625); W -= RM(0.625) + RM(0.75);
 // owner 8 Nov (screenshots at 800x600 and 1920x1080, "like the old version"): class / honor / rank stay in rem, the player
 // column and the number columns share the rest like the original AA table: player 2.3, Score / Goals / Leader / Enemy 1,
 // KIA .55, ROE .58, Ping .70 (measured on both screenshots, same ratios); numbers centred under their headers.
 Fr[4]=2.3; Fr[5]=1; Fr[6]=1; Fr[7]=1; Fr[8]=1; Fr[9]=0.55; Fr[10]=0.58; Fr[11]=0.70;
 // Deathmatch (design archive 9 --dm-cols): # | class | honor | rank | player 2.6 | score kills deaths 1 | K/D .9 | streak .7 | ping .7
 if (FFA()) { Fr[4]=2.6; Fr[5]=1; Fr[6]=1; Fr[7]=1; Fr[8]=0.9; Fr[9]=0.7; Fr[10]=0; Fr[11]=0.7; }
 Fixed = 0; FrSum = 0;
 for (I = 0; I < 4; I++) { ColW[I] = RM(ColWid[I]); Fixed += ColW[I]; }
 for (I = 4; I < 12; I++) FrSum += Fr[I];
 Unit = FMax(RM(1), (W - Fixed - 11 * RM(Gap)) / FrSum);
 for (I = 4; I < 12; I++) ColW[I] = Unit * Fr[I];
 for (I = 0; I < 12; I++) { ColX[I] = X; X += ColW[I] + RM(Gap); }
}
function float ColR(int I) { return ColX[I] + ColW[I]; }
// text centred in column I (number columns and their headers)
function DAM(Canvas C, string S, int I, float Y, float H, int Face, color Col, optional float Mul, optional float TrackEm)
{
 DAC(C, S, ColX[I] + (ColW[I] - WA(S, Face, Mul, TrackEm)) / 2, Y, H, Face, Col, Mul, TrackEm);
}

// ---- Grid look, table v2 (owner 9 Nov 2026, the old AA table as the model: "zlotawe/zolte bordery ... kolumny podzielone
// na sekcje ... jak w excelu ... odswiezone, zeby sie czulo ze sie przechodzi z jednej wersji tabeli do v2"). Classic
// Score only (MapVote / Public): every column is its own section - separate header cells with a gold edge, thin gold
// lines between the columns through the rows, faint gold lines between rows, a gold frame round the list.
// Sections: class (with the dead mark) | honor + rank | player | score | goals | leader | enemy | kia | roe | ping.
function bool GridLook() { return !FFA() && !Coop(); }
function LayoutSections(float X, float W)
{
 local int I, E;
 SecL[0] = X;
 for (I = 0; I < 10; I++)
 {
  if (I == 0) E = 1; else if (I == 1) E = 3; else E = I + 2;
  if (I == 9) SecR[I] = X + W;
  else { SecR[I] = float(int((ColR(E) + ColX[E + 1]) / 2)); SecL[I + 1] = SecR[I]; }
 }
}
// Original AA look (owner 9 Nov: "zobacz oryginal i zrob jak w oryginale", design/f1-menu/reference/original-scoreboard.png):
// every column has its own header cell (dark green bar, thin khaki edge, small gap between cells), the list sits a few
// pixels below in its own box with the same thin khaki edge; no lines inside the list.
function color Khaki() { return RGBA(176,166,112,110); }
function float GridGap() { return FMax(2, float(int(RM(0.16)))); }
function GridHeader(Canvas C, float Y, float H)
{
 local int I;
 local float L, R, G;
 G = GridGap();
 for (I = 0; I < 10; I++)
 {
  L = SecL[I]; R = SecR[I];
  if (I > 0) L += float(int(G / 2));
  if (I < 9) R -= G - float(int(G / 2));
  class'AAOChrome'.static.Draw(C, 23, L, Y, R - L, H);
  OutlineA(C, L, Y, R - L, H, Khaki());
 }
}
// header label centred in section I
// One header cell of the score table: capitals in the header face, or the original's wording in the text face.
function HeadCell(Canvas C, string S, int I, float FY)
{
 if (HeadCase != 1) { DSC(C, S, I, FY, HeadBarH(), 22, cColHead, 1, ColTrack()); return; }
 if (S == "CLASS") S = "Class"; else if (S == "HONOR") S = "Honor"; else if (S == "PLAYER NAME") S = "Player Name";
 else if (S == "SCORE") S = "Score"; else if (S == "GOALS") S = "Goals"; else if (S == "LEADER") S = "Leader";
 else if (S == "ENEMY") S = "Enemy"; else if (S == "PING") S = "Ping";
 DSC(C, S, I, FY, HeadBarH(), 23, RGBA(243,246,238,255), 1.08);
}
function DSC(Canvas C, string S, int I, float Y, float H, int Face, color Col, optional float Mul, optional float TrackEm)
{
 DAC(C, S, (SecL[I] + SecR[I] - WA(S, Face, Mul, TrackEm)) / 2, Y, H, Face, Col, Mul, TrackEm);
}

function float TeamStripH() { if (bH820) return RM(1.9); return RM(2.25); }
function float HeadBarH() { if (bH820) return RM(1.4); return RM(1.625); }
function float RowHA() { if (bH640) return RM(1.38); if (bH820) return RM(1.5); return RM(1.75); }

// one team: info strip, column header bar, rows in a well, "more players below" strip; returns nothing, fills hit rows
function DrawTeamA(Canvas C, float X, float Y, float W, float H, int Team, string Label, color TeamCol, PlayerReplicationInfo Me)
{
 local array<PlayerReplicationInfo> List;
 local int I, Living, Fit, Visible, Slot;
 local float SY, BH, BS, TX, RowY, RowH, ListT, ListH, MoreH, NameX, NameW, TagX, FY, StripGap;
 local string S;
 local PlayerReplicationInfo P;
 local color Ink, RowTint, NumInk;
 local bool bAll, bGrid, bMe;
 local float HeadGap;
 bAll = FFA();
 CollectTeam(Team, List);
 TeamCount[Team] = List.Length;
 StripGap = RM(0.375); if (bH820) StripGap = RM(0.25);
 // info strip: badge with rounds won, name, Alive x / y, Rounds won n on the right
 BH = TeamStripH();
 if (!bAll)
 {
  class'AAOArt'.static.DrawTeam(C, Team + 2, X + RM(0.125), Y, BH);
  S = TeamWins(Team);
  DA(C, S, X + RM(0.125) + (BH - WA(S, 21, BH / RM(1.25) * 0.62)) / 2, Y + (BH - LHA(21, BH / RM(1.25) * 0.62)) / 2, 21, RGBA(255,255,255,255), BH / RM(1.25) * 0.62);
  TX = X + RM(0.125) + BH + RM(0.75);
 }
 else TX = X + RM(0.125);
 BS = 1; if (bH820) BS = 0.84; if (bW1100) BS = 0.8;
 if (bAll) Label = "Free for all";
 DAC(C, Caps(Label), TX, Y, BH, 21, TeamCol, BS, 0.1);
 TX += WA(Caps(Label), 21, BS, 0.1) + RM(0.75);
 for (I = 0; I < List.Length; I++) if (!List[I].bDead) Living++;
 if (bAll)
 {
  DAC(C, "Players", TX, Y, BH, 26, cMuted, 0.93); TX += WA("Players ", 26, 0.93);
  S = string(List.Length); if (PlayerOwner() != None && PlayerOwner().Level.Game == None && SharedState != None && SharedState.TeamMax > 0) S = S $ " / " $ string(SharedState.TeamMax * 2);
  DAC(C, S, TX, Y, BH, 25, cText, 0.93); TX += WA(S, 25, 0.93) + RM(0.75);
 }
 DAC(C, "Alive", TX, Y, BH, 26, cMuted, 0.93);
 TX += WA("Alive ", 26, 0.93);
 S = string(Living) $ " / " $ string(List.Length);
 DAC(C, S, TX, Y, BH, 25, cText, 0.93);
 if (!bAll)
 {
  S = TeamWins(Team);
  DAR(C, S, X + W - RM(0.125), Y, BH, 25, cText, 0.93);
  DAR(C, "Rounds won ", X + W - RM(0.125) - WA(S, 25, 0.93), Y, BH, 26, cMuted, 0.93);
 }
 else if (List.Length > 0)
 {
  // leader (most kills) on the right
  S = string(KillCount(List[0]));
  if (PlayerOwner() != None && PlayerOwner().GameReplicationInfo != None && PlayerOwner().GameReplicationInfo.GoalScore > 0) S = S $ " / " $ string(PlayerOwner().GameReplicationInfo.GoalScore);
  DAR(C, " kills", X + W - RM(0.125), Y, BH, 26, cMuted, 0.93);
  DAR(C, S, X + W - RM(0.125) - WA(" kills", 26, 0.93), Y, BH, 25, cText, 0.93);
  TX = X + W - RM(0.125) - WA(" kills", 26, 0.93) - WA(S, 25, 0.93) - RM(0.6);
  SolidA(C, TX, Y + BH * 0.5 - RM(0.085), RM(0.17), RM(0.17), cMuted);
  TX -= RM(0.6);
  DAR(C, List[0].PlayerName, TX, Y, BH, 25, cText, 0.93);
  DAR(C, "Leader ", TX - WA(List[0].PlayerName, 25, 0.93), Y, BH, 26, cMuted, 0.93);
 }
 Y += BH + StripGap; H -= BH + StripGap;
 // table box: well, header bar
 bGrid = GridLook();
 LayoutColumns(X, W);
 FY = Y;
 if (bGrid)
 {
  HeadGap = GridGap() + 2;
  LayoutSections(X, W);
  class'AAOChrome'.static.Draw(C, ChromeWell, X, Y + HeadBarH() + HeadGap - 1, W, H - HeadBarH() - HeadGap + 1);
  OutlineA(C, X, Y + HeadBarH() + HeadGap - 1, W, H - HeadBarH() - HeadGap + 1, Khaki());
  GridHeader(C, FY, HeadBarH());
  HeadCell(C, "CLASS", 0, FY);
  HeadCell(C, "HONOR", 1, FY);
  HeadCell(C, "PLAYER NAME", 2, FY);
  HeadCell(C, "SCORE", 3, FY);
  HeadCell(C, "GOALS", 4, FY);
  HeadCell(C, "LEADER", 5, FY);
  HeadCell(C, "ENEMY", 6, FY);
  HeadCell(C, "KIA", 7, FY);
  HeadCell(C, "ROE", 8, FY);
  HeadCell(C, "PING", 9, FY);
 }
 else
 {
 HeadGap = 1;
 class'AAOChrome'.static.Draw(C, ChromeWell, X, Y, W, H);
 class'AAOChrome'.static.Draw(C, 23, X, Y, W, HeadBarH());
 DAC(C, "CLASS", ColX[1], FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 DAR(C, "HONOR", ColR(2), FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 DAC(C, "PLAYER NAME", ColX[4], FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 if (bAll)
 {
  DAM(C, "#", 0, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "SCORE", 5, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "KILLS", 6, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "DEATHS", 7, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "K/D", 8, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "STREAK", 9, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 }
 else
 {
  DAM(C, "SCORE", 5, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "GOALS", 6, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "LEADER", 7, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "ENEMY", 8, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "KIA", 9, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
  DAM(C, "ROE", 10, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 }
 DAM(C, "PING", 11, FY, HeadBarH(), 22, cColHead, 1, ColTrack());
 }
 // rows
 RowH = RowHA();
 ListT = Y + HeadBarH() + HeadGap;
 ListH = H - HeadBarH() - HeadGap - 3;
 Fit = Max(1, int((ListH + 1) / (RowH + 1)));
 MoreH = 0;
 if (List.Length > Fit)
 {
  MoreH = RM(1.3);
  Fit = Max(1, int((ListH - MoreH + 1) / (RowH + 1)));
 }
 TeamCapacity[Team] = Fit;
 Visible = Min(List.Length, Fit);
 TeamOffset[Team] = Clamp(TeamOffset[Team], 0, Max(0, List.Length - Visible));
 ScrollX[Team] = X + W - 6; ScrollT[Team] = ListT; ScrollB[Team] = ListT + Fit * (RowH + 1);
 if (List.Length == 0) DAC(C, T("sb2NoPlayers"), ColX[4], ListT, RowH, 23, cMuted);
 if (Team == 0) RowTint = RGBA(150,30,45,77); else RowTint = RGBA(70,70,170,82);
 for (I = TeamOffset[Team]; I < TeamOffset[Team] + Visible; I++)
 {
  P = List[I];
  RowY = ListT + (I - TeamOffset[Team]) * (RowH + 1);
  // background: zebra + team fade from the left (60 %), local gold, open card, hover
  if ((I - TeamOffset[Team]) % 2 == 1) Box(C, X, RowY, W, RowH, RGBA(168,198,156,26));
  else Box(C, X, RowY, W, RowH, RGBA(168,198,156,15));
  if (!bAll) class'AAOIcons'.static.Draw(C, 11, X, RowY, W, RowH, RowTint, true);
  // own row (owner 15 Nov 2026, like the original): no gold fill or frame, only our values are gold (MeInk below)
  bMe = P == Me;
  if (P == CardPRI) { Box(C, X, RowY, W, RowH, RGBA(168,198,156,41)); OutlineA(C, X, RowY, W, RowH, RGBA(168,198,156,128)); }
  else if (Controller.MouseX >= X && Controller.MouseX <= X + W && Controller.MouseY >= RowY && Controller.MouseY < RowY + RowH)
   Box(C, X, RowY, W, RowH, RGBA(255,255,255,16));
  if (bAll)
  {
   // place: 1 gold, 2 silver, 3 bronze (ranked by kills, then score: Before())
   if (I == 0) Ink = RGBA(217,177,52,255); else if (I == 1) Ink = RGBA(200,206,212,255); else if (I == 2) Ink = RGBA(205,140,90,255); else Ink = RGBA(207,220,198,255);
   DAM(C, string(I + 1), 0, RowY, RowH, 25, Ink, RowMul());
  }
  else if (P.bDead) DAC(C, "x", ColX[0] + (ColW[0] - WA("x", 26, 0.9)) / 2, RowY, RowH, 26, RGBA(143,169,136,255), 0.9);
  DrawingDeadRow = P.bDead;
  Slot = CountSlot(P);
  DrawClassCell(C, P, ColX[1], RowY, RowH, Slot);
  DAR(C, string(P._iTrust), ColR(2) - RM(0.15), RowY, RowH, 25, MeInk(bMe, RGBA(159,199,217,255)), RowMul());
  DrawRankA(C, P, ColX[3] + (ColW[3] - RM(1.375)) / 2, RowY + (RowH - RM(1.375)) / 2, RM(1.375));
  NameX = ColX[4];
  if (Slot >= 0 && class'AAOFlags'.static.HasFlag(SharedState.GetCountry(Slot)))
  {
   if (DrawingDeadRow) class'AAOFlags'.static.Draw(C, SharedState.GetCountry(Slot), NameX, RowY + (RowH - RM(0.75)) / 2, 115, RM(1.125), RM(0.75));
   else class'AAOFlags'.static.Draw(C, SharedState.GetCountry(Slot), NameX, RowY + (RowH - RM(0.75)) / 2, 255, RM(1.125), RM(0.75));
   NameX += RM(1.125) + RM(0.5);
  }
  NameW = ColR(4) - NameX;
  if (P.bAdmin) NameW -= RM(3.4);
  if (IsMuted(P.PlayerName) || IsSpeaking(P)) NameW -= RM(1.6);
  S = FitA(P.PlayerName, NameW, 23, RowMul());
  if (P == Me) Ink = cGold; else Ink = cText;
  DAC(C, S, NameX, RowY, RowH, 23, Ink, RowMul());
  TagX = NameX + WA(S, 23, RowMul()) + RM(0.5);
  if (IsMuted(P.PlayerName))
  {
   class'AAOIcons'.static.Draw(C, 13, TagX, RowY + (RowH - RM(1)) / 2, RM(1), RM(1), cPenalty, true);
   TagX += RM(1.5);
  }
  else if (IsSpeaking(P))
  {
   class'AAOIcons'.static.Draw(C, 15, TagX, RowY + (RowH - RM(1)) / 2, RM(1), RM(1), RGBA(163,191,107,255), true);
   TagX += RM(1.5);
  }
  if (P.bAdmin) TagA(C, "ADMIN", TagX, RowY, RowH, RGBA(217,177,52,255), RGBA(20,22,14,255));
  NumInk = RGBA(201,220,192,255);
  if (bAll)
  {
   DAM(C, string(P.Score_Total), 5, RowY, RowH, 25, MeInk(bMe, NumColor(P.Score_Total, cText)), RowMul());
   DAM(C, CountText(KillCount(P)), 6, RowY, RowH, 25, MeInk(bMe, RGBA(163,191,107,255)), RowMul());
   DAM(C, CountText(DeathCount(P)), 7, RowY, RowH, 24, MeInk(bMe, NumInk), RowMul());
   if (KillCount(P) >= DeathCount(P) || DeathCount(P) <= 0) Ink = RGBA(163,191,107,255); else Ink = RGBA(232,112,95,255);
   DAM(C, KD(KillCount(P), DeathCount(P)), 8, RowY, RowH, 24, MeInk(bMe, Ink), RowMul());
   if (Slot >= 0 && SharedState != None && SharedState.Streak[Slot] > 0) DAM(C, string(SharedState.Streak[Slot]), 9, RowY, RowH, 24, MeInk(bMe, NumInk), RowMul());
  }
  else
  {
   DAM(C, string(P.Score_Total), 5, RowY, RowH, 25, MeInk(bMe, NumColor(P.Score_Total, cText)), RowMul());
   DAM(C, string(P.Score_Objectives), 6, RowY, RowH, 24, MeInk(bMe, NumColor(P.Score_Objectives, NumInk)), RowMul());
   DAM(C, string(P.Score_Leadership), 7, RowY, RowH, 24, MeInk(bMe, NumColor(P.Score_Leadership, NumInk)), RowMul());
   DAM(C, string(P.Score_Kills), 8, RowY, RowH, 24, MeInk(bMe, NumColor(P.Score_Kills, NumInk)), RowMul());
   DAM(C, string(P.Score_Deaths), 9, RowY, RowH, 24, MeInk(bMe, NumColor(P.Score_Deaths, NumInk)), RowMul());
   DAM(C, string(P.Score_ROE), 10, RowY, RowH, 24, MeInk(bMe, NumColor(P.Score_ROE, NumInk)), RowMul());
  }
  DrawingDeadRow = false;
  DAM(C, string(PingOf(P)), 11, RowY, RowH, 24, MeInk(bMe, PingColor(PingOf(P))), RowMul());
  if (NumRows < 64)
  {
   RowTop[NumRows] = RowY; RowBottom[NumRows] = RowY + RowH; RowPRI[NumRows] = P;
   RowStartX[NumRows] = X; RowEndX[NumRows] = X + W; NumRows++;
  }
 }
 DrawingDeadRow = false;
 // slim scrollbar and the "more players below" strip
 if (List.Length > Visible)
 {
  Box(C, X + W - 5, ListT, 4, Fit * (RowH + 1), RGBA(6,10,9,153));
  Box(C, X + W - 5, ListT + Fit * (RowH + 1) * TeamOffset[Team] / List.Length, 4, Fit * (RowH + 1) * Visible / List.Length, RGBA(63,107,88,255));
  I = List.Length - TeamOffset[Team] - Visible;
  if (I > 0)
  {
   class'AAOChrome'.static.Draw(C, 29, X, Y + H - MoreH, W, MoreH);
   S = "v  " $ string(I) $ " MORE PLAYERS BELOW";
   DAC(C, S, X + (W - WA(S, 22, 0.9, 0.14)) / 2, Y + H - MoreH, MoreH, 22, RGBA(168,198,156,255), 0.9, 0.14);
  }
 }
}
function float RowMul() { if (bH820) return 0.937; return 1; }
function float ColTrack() { if (bW1100) return 0.08; return 0.12; }
function color NumColor(int V, color Base) { if (V < 0) return cPenalty; return Base; }
// own row: every value in gold, like the original paints your whole row in one colour (class icons and rank untouched)
function color MeInk(bool bMe, color Base) { if (bMe) return cGold; return Base; }
function color PingColor(int Ms)
{
 if (Ms <= 60) return RGBA(163,191,107,255);
 if (Ms <= 150) return RGBA(217,177,52,255);
 return cPenalty;
}

// spectators line: same order as a row (distinction, honor, rank, flag, name, ADMIN), hint on the right
function float SpecStripH() { if (bH820) return RM(2.0); return RM(2.35); }
function DrawSpectatorsA(Canvas C, float X, float Y, float W)
{
 local array<PlayerReplicationInfo> List;
 local PlayerReplicationInfo P;
 local int I, Slot;
 local float H, CX, CW, ChipH, TX, HintW;
 local string S, Country;
 H = SpecStripH(); ChipH = H - RM(0.6);
 class'AAOChrome'.static.Draw(C, ChromeWell, X, Y, W, H);
 if (GridLook()) OutlineA(C, X, Y, W, H, Khaki());
 DAC(C, "SPECTATORS", X + RM(0.625), Y, H, 22, RGBA(116,176,125,255), 1.08, 0.14);
 S = "Click a player for quick actions";
 HintW = WA(S, 26);
 if (!bW1100) DAR(C, S, X + W - RM(0.625), Y, H, 26, RGBA(111,135,107,255));
 else HintW = 0;
 CX = X + RM(0.625) + WA("SPECTATORS", 22, 1.08, 0.14) + RM(0.75);
 CollectSpectators(List);
 for (I = 0; I < List.Length; I++)
 {
  P = List[I]; Slot = CountSlot(P); Country = "";
  if (Slot >= 0) Country = SharedState.GetCountry(Slot);
  CW = RM(0.55) * 2 + WA(string(P._iTrust), 25, 0.93) + RM(0.45) + RM(1.125) + RM(0.45) + WA(P.PlayerName, 23, 0.93);
  if (Slot >= 0 && SharedState.GetTier(Slot) > 0) CW += RM(1.375) + RM(0.45);
  if (P._Group > 0 && (P._Group < 25 || P._Group > 50)) CW += RM(1.25) + RM(0.45);
  if (class'AAOFlags'.static.HasFlag(Country)) CW += RM(1.125) + RM(0.45);
  if (P.bAdmin) CW += RM(3.2);
  if (CX + CW > X + W - HintW - RM(1.25)) break;
  Box(C, CX, Y + (H - ChipH) / 2, CW, ChipH, RGBA(168,198,156,26));
  TX = CX + RM(0.55);
  if (Slot >= 0 && SharedState.GetTier(Slot) > 0)
  { DrawDistinction(C, SharedState.GetTier(Slot), TX, Y + (H - RM(1.25)) / 2, RM(1.375), RM(1.25)); TX += RM(1.375) + RM(0.45); }
  if (P._Group > 0 && (P._Group < 25 || P._Group > 50) && DrawGroupIcon(C, P, TX, Y + (H - RM(1.25)) / 2, RM(1.25))) TX += RM(1.25) + RM(0.45);
  DAC(C, string(P._iTrust), TX, Y, H, 25, RGBA(159,199,217,255), 0.93); TX += WA(string(P._iTrust), 25, 0.93) + RM(0.45);
  DrawRankA(C, P, TX, Y + (H - RM(1.125)) / 2, RM(1.125)); TX += RM(1.125) + RM(0.45);
  if (class'AAOFlags'.static.HasFlag(Country))
  { class'AAOFlags'.static.Draw(C, Country, TX, Y + (H - RM(0.75)) / 2, 255, RM(1.125), RM(0.75)); TX += RM(1.125) + RM(0.45); }
  DAC(C, P.PlayerName, TX, Y, H, 23, cText, 0.93); TX += WA(P.PlayerName, 23, 0.93) + RM(0.45);
  if (P.bAdmin) TagA(C, "ADMIN", TX, Y, H, RGBA(217,177,52,255), RGBA(20,22,14,255));
  if (NumRows < 64) { RowPRI[NumRows] = P; RowTop[NumRows] = Y; RowBottom[NumRows] = Y + H; RowStartX[NumRows] = CX; RowEndX[NumRows] = CX + CW; NumRows++; }
  CX += CW + RM(0.5);
 }
}

// header: logo, GAME | MAP, server, clock
function float DrawHeaderA(Canvas C, float X, float Y, float W)
{
 local GameReplicationInfo GRI;
 local float LogoS, TitleMul, TX, H, TW;
 local string MapTitle, GameName, Sub;
 LogoS = RM(2.75); if (bH820) LogoS = RM(2.2);
 TitleMul = 1; if (bH820) TitleMul = 0.8333;
 H = LogoS;
 class'AAOIcons'.static.Draw(C, 10, X, Y, LogoS, LogoS);
 TX = X + LogoS + RM(0.875);
 if (PlayerOwner() != None) GRI = PlayerOwner().GameReplicationInfo;
 MapTitle = "AMERICA'S ARMY 2.8.5";
 if (PlayerOwner() != None && PlayerOwner().Level.Title != "") MapTitle = PlayerOwner().Level.Title;
 GameName = ""; if (GRI != None) GameName = GameTitle(GRI.GameName);
 if (FFA()) GameName = "Deathmatch";
 if (GameName != "")
 {
  DA(C, Caps(GameName), TX, Y, 20, cText, TitleMul, 0.06);
  TW = WA(Caps(GameName), 20, TitleMul, 0.06);
  DA(C, " | ", TX + TW, Y, 20, RGBA(111,135,107,255), TitleMul, 0.06);
  TW += WA(" | ", 20, TitleMul, 0.06);
 }
 DA(C, Caps(FitA(MapTitle, W - (TX - X) - TW - RM(17), 20, TitleMul, 0.06)), TX + TW, Y, 20, cText, TitleMul, 0.06);
 Sub = ""; if (GRI != None) Sub = GRI.ServerName;
 if (FFA())
 {
  // design 21: "AAO285 Official #1 | play.aao285.gg:1716 | First to 30 kills" (dots drawn by DotLine)
  if (PlayerOwner() != None && PlayerOwner().Level.GetAddressURL() != "") Sub = Sub $ " | " $ PlayerOwner().Level.GetAddressURL();
  if (GRI != None && GRI.GoalScore > 0) Sub = Sub $ " | First to " $ string(GRI.GoalScore) $ " kills";
  DotLine(C, FitA(Sub, W - (TX - X) - RM(8), 26), TX, Y + LHA(20, TitleMul) * 0.95, 26, RGBA(143,169,136,255), RGBA(143,169,136,255));
 }
 else DA(C, FitA(Sub, W - (TX - X) - RM(8), 26), TX, Y + LHA(20, TitleMul) * 0.95, 26, RGBA(143,169,136,255));
 // all voice off / on (owner 15 Nov 2026: "w prawym gornym rogu ... glosniczek"), left of the match clock
 if (GRI != None) DrawVoiceToggle(C, X + W - FMax(WA(MatchClock(GRI), 29), WA("Time left", 26)) - RM(1.0), Y, RM(1.25));
 else DrawVoiceToggle(C, X + W, Y, RM(1.25));
 if (GRI != None)
 {
  if (bH820) DA(C, MatchClock(GRI), X + W - WA(MatchClock(GRI), 29, 0.8), Y, 29, cText, 0.8);
  else DA(C, MatchClock(GRI), X + W - WA(MatchClock(GRI), 29), Y, 29, cText);
  if (FFA()) DA(C, "Time left", X + W - WA("Time left", 26), Y + LHA(29, 0.95), 26, RGBA(207,220,198,255));
 }
 return H;
}

function bool InternalOnDrawA(Canvas C)
{
 local float L, T0, W, H, PX, PY, G, HeadH, TeamH, SpecH, Y, BottomY;
 local PlayerReplicationInfo Me;
 local byte OldStyle;
 local color OldColor;
 local Plane OldModulate;
 CanvasRef = C;
 ResetFrameSlots();
 SetupScale(C);
 ApplyMenuStyle();
 LayoutMenuChrome(C);
 NumRows = 0;
 if (PlayerOwner() != None) Me = PlayerOwner().PlayerReplicationInfo;
 OldStyle = C.Style; OldColor = C.DrawColor; OldModulate = C.ColorModulate;
 C.ColorModulate.X = 1; C.ColorModulate.Y = 1; C.ColorModulate.Z = 1; C.ColorModulate.W = 1; C.Style = 1;
 // the content panel fills the screen between the tab bar and the bottom bar, same left/right edge as both
 L = RM(0.75); W = C.SizeX - 2 * L;
 T0 = FrameTopA();
 if (bH640) BottomY = C.SizeY - RM(4.1); else BottomY = C.SizeY - RM(4.75);
 H = BottomY - T0;
 class'AAOChrome'.static.Draw(C, ChromePanel, L, T0, W, H);
 PX = RM(1.375); PY = RM(1.125); G = RM(0.75);
 if (bH820) { PX = RM(1.0); PY = RM(0.75); G = RM(0.5); }
 Y = T0 + PY;
 HeadH = DrawHeaderA(C, L + PX, Y, W - 2 * PX);
 Y += HeadH + G;
 SpecH = SpecStripH();
 TeamH = T0 + H - PY - SpecH - G - Y;
 if (FFA()) DrawTeamA(C, L + PX, Y, W - 2 * PX, TeamH, 0, "Deathmatch", cText, Me);
 else if (Coop()) DrawCoopA(C, L + PX, Y, W - 2 * PX, TeamH, G, Me);
 else
 {
  TeamH = (TeamH - G) / 2;
  DrawTeamA(C, L + PX, Y, W - 2 * PX, TeamH, 0, TeamLabel(0, Repl(T("sb2TeamN"), "{n}", "1")), cRed, Me);
  DrawTeamA(C, L + PX, Y + TeamH + G, W - 2 * PX, TeamH, 1, TeamLabel(1, Repl(T("sb2TeamN"), "{n}", "2")), cBlue, Me);
  Y += TeamH + G;
 }
 DrawSpectatorsA(C, L + PX, T0 + H - PY - SpecH, W - 2 * PX);
 if (CardPRI != None && !Alive(CardPRI)) CardPRI = None;
 if (CardPRI != None) DrawCardA(C);
 C.Style = OldStyle; C.DrawColor = OldColor; C.ColorModulate = OldModulate;
 return true;
}

// ---- Co-op (owner 8 Nov 2026, COOP-PROPOSAL.md: Team stays "Team", no place numbers, Top hunter yes) ---------------------
// One human band like classic (the players' side), then the Enemy forces panel instead of the AI team's table: enemies
// alive / down this round, the mission's required objectives, and the player with the most kills.
function DrawCoopA(Canvas C, float X, float Y, float W, float H, float G, PlayerReplicationInfo Me)
{
 local int HT;
 local float EH;
 HT = 0; if (TeamSize(0) == 0 && TeamSize(1) > 0) HT = 1;
 EH = RM(7.4); if (bH820) EH = RM(6.2);
 if (HT == 0) DrawTeamA(C, X, Y, W, H - G - EH, 0, TeamLabel(0, Repl(T("sb2TeamN"), "{n}", "1")), cRed, Me);
 else DrawTeamA(C, X, Y, W, H - G - EH, 1, TeamLabel(1, Repl(T("sb2TeamN"), "{n}", "2")), cBlue, Me);
 DrawCoopEnemyA(C, X, Y + H - EH, W, EH, HT);
}
function DrawCoopEnemyA(Canvas C, float X, float Y, float W, float H, int HT)
{
 local array<PlayerReplicationInfo> List;
 local PlayerReplicationInfo Best;
 local int I, K, BestK, Total, D, T2;
 local float SH, BY, CX, CW, TX, BarW;
 local string S, Name, Rest;
 local color Red, Green;
 Red = RGBA(232,112,95,255); Green = RGBA(163,191,107,255);
 class'AAOChrome'.static.Draw(C, 18, X, Y, W, H);
 // top hunter: most kills on the players' side (kills from the server's stats, else ENEMY points / 10)
 CollectTeam(HT, List);
 BestK = 0;
 for (I = 0; I < List.Length; I++)
 {
  K = KillCount(List[I]); if (K < 0) K = List[I].Score_Kills / 10;
  if (K > BestK) { BestK = K; Best = List[I]; }
 }
 S = ""; if (Best != None) S = "Top hunter  " $ Best.PlayerName $ "  " $ string(BestK) $ " kills";
 SH = StripA(C, X, Y, W, "Enemy forces", "AI", S, RGBA(232,112,95,255));
 BY = Y + SH + RM(0.55);
 CW = (W - RM(2.25)) / 2;
 // enemies
 CX = X + RM(0.75);
 DAC(C, "ENEMIES", CX, BY, RM(1.2), 22, cGold, 1.0, 0.12);
 TX = CX + WA("ENEMIES", 22, 1.0, 0.12) + RM(1.2);
 DAC(C, "Alive", TX, BY, RM(1.2), 26, RGBA(207,220,198,255), 1.0); TX += WA("Alive", 26, 1.0) + RM(0.4);
 DAC(C, string(SharedState.AIAlive), TX, BY, RM(1.2), 25, Red, 1.3); TX += WA(string(SharedState.AIAlive), 25, 1.3) + RM(1.2);
 DAC(C, "Down", TX, BY, RM(1.2), 26, RGBA(207,220,198,255), 1.0); TX += WA("Down", 26, 1.0) + RM(0.4);
 DAC(C, string(SharedState.AIDown), TX, BY, RM(1.2), 25, Green, 1.3);
 Total = SharedState.AIAlive + SharedState.AIDown;
 BarW = CW - RM(0.75);
 SolidA(C, CX, BY + RM(1.7), BarW, RM(0.45), RGBA(168,198,156,30));
 if (Total > 0) SolidA(C, CX, BY + RM(1.7), BarW * SharedState.AIDown / Total, RM(0.45), Green);
 DAC(C, "Enemies come in waves: the count grows while the round runs.", CX, BY + RM(2.5), RM(1.1), 26, RGBA(143,169,136,255), 0.92);
 // mission
 CX = X + RM(1.5) + CW;
 SolidA(C, CX - RM(0.75), BY, 1, H - SH - RM(1.1), RGBA(63,95,82,255));
 DAC(C, "MISSION", CX, BY, RM(1.2), 22, cGold, 1.0, 0.12);
 TX = CX + WA("MISSION", 22, 1.0, 0.12) + RM(1.2);
 if (SharedState.ObjTotal > 0)
 {
  DAC(C, "Objectives", TX, BY, RM(1.2), 26, RGBA(207,220,198,255), 1.0); TX += WA("Objectives", 26, 1.0) + RM(0.4);
  S = string(SharedState.ObjDone) $ " / " $ string(SharedState.ObjTotal);
  DAC(C, S, TX, BY, RM(1.2), 25, cGold, 1.3);
  SolidA(C, CX, BY + RM(1.7), BarW, RM(0.45), RGBA(168,198,156,30));
  SolidA(C, CX, BY + RM(1.7), BarW * SharedState.ObjDone / SharedState.ObjTotal, RM(0.45), cGold);
  // groups: "description|done|total"
  S = "";
  for (I = 0; I < 4; I++)
  {
   if (SharedState.CoopObj[I] == "") continue;
   Rest = SharedState.CoopObj[I];
   K = InStr(Rest, "|"); if (K < 0) continue;
   Name = Left(Rest, K); Rest = Mid(Rest, K + 1);
   K = InStr(Rest, "|"); if (K < 0) continue;
   D = int(Left(Rest, K)); T2 = int(Mid(Rest, K + 1));
   if (S != "") S = S $ "   |   ";
   S = S $ Name $ " " $ string(D) $ " / " $ string(T2);
  }
  if (S != "") DAC(C, FitA(S, BarW, 26, 0.92), CX, BY + RM(2.5), RM(1.1), 26, RGBA(219,230,211,255), 0.92);
 }
 else DAC(C, "No required objectives reported yet", TX, BY, RM(1.2), 26, RGBA(143,169,136,255), 1.0);
}

// player card (design PNG 02): solid, next to the clicked row, below if it fits, else above, always on screen
function DrawCardA(Canvas C)
{
 local PlayerReplicationInfo P;
 local int R, I, Slot, RankedLevel;
 local float AnchorTop, AnchorBottom, AnchorX, Pad, AvS, NX, NW, TileW, TY, Y;
 local bool bTracker, bRanked;
 local string Country, S;
 local color AvatarColor, RankedColor;
 local Texture Icon;
 P = CardPRI;
 AnchorTop = -1;
 for (I = 0; I < NumRows; I++) if (RowPRI[I] == P) { AnchorTop = RowTop[I]; AnchorBottom = RowBottom[I]; AnchorX = RowStartX[I]; break; }
 if (AnchorTop < 0) { CardPRI = None; return; }
 Slot = CountSlot(P);
 bTracker = SharedState != None && Slot >= 0 && SharedState.HasTracker(Slot);
 bRanked = SharedState != None && Slot >= 0 && SharedState.HasRanked(Slot);
 Pad = RM(1); AvS = RM(3.75);
 CardW = FMin(RM(27), C.SizeX - RM(1.5));
 CardH = Pad + AvS + Pad;
 if (bTracker) CardH += RM(1.0) + RM(3.6) + RM(0.75);
 if (P != PlayerOwner().PlayerReplicationInfo)
 {
  CardH += RM(2.25) + RM(0.25);
  if (CardMode == 1 || CardMode == 2) CardH += RM(1.4) + RM(2.3) * 3;
  else if (CardMode == 3 || CardMode == 4) CardH += RM(1.6);
 }
 CardL = FClamp(AnchorX + RM(10), RM(0.75), FMax(RM(0.75), C.SizeX - RM(0.75) - CardW));
 CardT = AnchorBottom + RM(0.25);
 if (CardT + CardH > C.SizeY - RM(0.75)) CardT = AnchorTop - CardH - RM(0.25);
 CardT = FClamp(CardT, RM(0.75), FMax(RM(0.75), C.SizeY - RM(0.75) - CardH));
 class'AAOChrome'.static.Draw(C, 21, CardL, CardT, CardW, CardH);
 // avatar: team gradient, default soldier, flag in the corner
 AvatarColor = RGBA(74,74,166,255); if (TeamOf(P) == 0) AvatarColor = RGBA(143,36,51,255);
 Box(C, CardL + Pad, CardT + Pad, AvS, AvS, AvatarColor);
 Avatars().Draw(C, P, CardL + Pad, CardT + Pad, AvS);
 Country = ""; if (Slot >= 0) Country = SharedState.GetCountry(Slot);
 if (class'AAOFlags'.static.HasFlag(Country))
 {
  Box(C, CardL + Pad + AvS - RM(1.2), CardT + Pad + AvS - RM(0.75), RM(1.5) + 4, RM(1) + 4, RGBA(19,28,25,255));
  class'AAOFlags'.static.Draw(C, Country, CardL + Pad + AvS - RM(1.2) + 2, CardT + Pad + AvS - RM(0.75) + 2, 255, RM(1.5), RM(1));
 }
 NX = CardL + Pad + AvS + RM(1);
 NW = CardW - (NX - CardL) - Pad; if (bRanked) NW -= RM(7.5);
 Y = CardT + Pad;
 DA(C, FitA(P.PlayerName, NW, 30, 0.97, 0.02), NX, Y, 30, cText, 0.97, 0.02);
 Y += LHA(30, 0.97) * 0.95;
 R = RankOf(P._iTrust);
 DrawRankA(C, P, NX, Y, RM(1.125));
 DA(C, RankName[R], NX + RM(1.125) + RM(0.375), Y + (RM(1.125) - LHA(23, 0.93)) / 2, 23, RGBA(168,198,156,255), 0.93);
 Y += RM(1.35);
 DA(C, "Honor ", NX, Y, 26, RGBA(143,169,136,255), 0.93);
 DA(C, string(P._iTrust), NX + WA("Honor ", 26, 0.93), Y, 25, RGBA(159,199,217,255), 0.86);
 if (IsDev(P)) DA(C, "DEV", NX + WA("Honor ", 26, 0.93) + WA(string(P._iTrust), 25, 0.86) + RM(0.5), Y, 22, cGold, 0.94, 0.14);
 if (bRanked)
 {
  RankedLevel = SharedState.GetRankedLevel(Slot);
  RankedColor = RGBA(143,169,136,255);
  if (RankedLevel == 2 || RankedLevel == 3) RankedColor = RGBA(163,191,107,255);
  else if (RankedLevel >= 4 && RankedLevel <= 7) RankedColor = RGBA(232,189,104,255);
  else if (RankedLevel == 8 || RankedLevel == 9) RankedColor = RGBA(224,135,74,255);
  else if (RankedLevel == 10) RankedColor = RGBA(240,122,116,255);
  class'AAOArt'.static.DrawRankedRing(C, CardL + CardW - Pad - 46, CardT + Pad, SharedState.GetRankedProgress(Slot), RankedColor);
  S = "-"; if (RankedLevel > 0) S = string(RankedLevel);
  DA(C, S, CardL + CardW - Pad - 23 - WA(S, 25, 1.1) / 2, CardT + Pad + 23 - LHA(25, 1.1) / 2, 25, RankedColor, 1.1);
  DAR(C, "RANKED", CardL + CardW - Pad - 46 - RM(0.6), CardT + Pad, RM(1.0), 22, RGBA(143,169,136,255), 0.83, 0.14);
  S = T("qv_unranked"); if (RankedLevel > 0) S = Repl(T("qv_level"), "{n}", string(RankedLevel));
  DAR(C, Caps(S), CardL + CardW - Pad - 46 - RM(0.6), CardT + Pad + RM(1.0), RM(1.4), 21, cText, 0.71, 0.08);
 }
 TY = CardT + Pad + AvS + Pad;
 if (bTracker)
 {
  DA(C, "TRACKER  ALL TIME", CardL + Pad, TY, 22, RGBA(143,169,136,255), 0.92, 0.14);
  DAR(C, "aao285.gg", CardL + CardW - Pad, TY, RM(0.9), 28, RGBA(111,135,107,255));
  TY += RM(1.0);
  TileW = (CardW - 2 * Pad - RM(0.75)) / 3;
  CardTileA(C, CardL + Pad, TY, TileW, string(SharedState.GetTrackerKills(Slot)), T("qv_kills"), cText);
  CardTileA(C, CardL + Pad + TileW + RM(0.375), TY, TileW, string(SharedState.GetTrackerDeaths(Slot)), T("qv_deaths"), cText);
  CardTileA(C, CardL + Pad + 2 * (TileW + RM(0.375)), TY, TileW, KD(SharedState.GetTrackerKills(Slot), SharedState.GetTrackerDeaths(Slot)), T("qv_kd"), RGBA(163,191,107,255));
  TY += RM(3.6) + RM(0.75);
 }
 if (P != PlayerOwner().PlayerReplicationInfo) DrawCardActionsA(C, P, TY);
}
function CardTileA(Canvas C, float X, float Y, float W, string Value, string Label, color Ink)
{
 class'AAOChrome'.static.Draw(C, ChromeWell, X, Y, W, RM(3.6));
 DA(C, FitA(Value, W - RM(1.5), 31), X + RM(0.75), Y + RM(0.55), 31, Ink);
 DA(C, Label, X + RM(0.75), Y + RM(0.55) + LHA(31) * 1.0, 26, RGBA(143,169,136,255));
}
function DrawCardActionsA(Canvas C, PlayerReplicationInfo P, float Y)
{
 local float W, X, RW, Pad;
 local int I, N;
 local string Label;
 local color Ink;
 Pad = RM(1);
 W = (CardW - 2 * Pad - RM(0.75)) / 3;
 BtnT = Y; BtnB = Y + RM(2.25);
 Ink = cText2; Label = T("qv_mute");
 if (IsMutedOne(P.PlayerName)) { Label = "Muted"; Ink = cPenalty; }
 CardButtonA(C, 0, CardL + Pad, Y, W, Label, Ink, IsMutedOne(P.PlayerName));
 CardButtonA(C, 1, CardL + Pad + W + RM(0.375), Y, W, T("qv_trackerbtn"), cGold, false);
 Ink = cPenalty; Label = T("qv_report");
 if (IsReported(P.PlayerName)) { Ink = cMuted; Label = T("qv_reported"); }
 CardButtonA(C, 2, CardL + Pad + 2 * (W + RM(0.375)), Y, W, Label, Ink, CardMode == 2);
 NumReasons = 0;
 Y += RM(2.25) + RM(0.5);
 if (CardMode == 1 || CardMode == 2)
 {
  if (CardMode == 1) DA(C, Caps(T("qv_votereason")), CardL + Pad, Y, 22, cPenalty, 0.92, 0.14);
  else DA(C, Caps(T("qv_reportreason")), CardL + Pad, Y, 22, cPenalty, 0.92, 0.14);
  Y += RM(1.2);
  N = 6; if (CardMode == 1) N = 5;
  RW = (CardW - 2 * Pad - RM(0.375)) / 2;
  for (I = 0; I < N; I++)
  {
   X = CardL + Pad + (I % 2) * (RW + RM(0.375));
   if (I > 0 && I % 2 == 0) Y += RM(2.3);
   class'AAOChrome'.static.Draw(C, ChromeWell, X, Y, RW, RM(2.0));
   if (CardMode == 1) Label = VoteReason[I]; else Label = ReportReason[I];
   DAC(C, FitA(Label, RW - RM(1), 26), X + RM(0.5), Y, RM(2.0), 26, cText);
   ReasonL[I] = X; ReasonR[I] = X + RW; ReasonT[I] = Y; ReasonB[I] = Y + RM(2.0);
  }
  NumReasons = N;
 }
 else if (CardMode == 3) DA(C, T("qv_thanks"), CardL + Pad, Y, 26, cGold);
 else if (CardMode == 4) DA(C, T("qv_votestarted"), CardL + Pad, Y, 26, cGold);
}
function CardButtonA(Canvas C, int I, float X, float Y, float W, string Label, color Ink, bool bOn)
{
 if (bOn) class'AAOChrome'.static.Draw(C, 16, X, Y, W, RM(2.25));
 else class'AAOChrome'.static.Draw(C, 14, X, Y, W, RM(2.25));
 DAC(C, Caps(Label), X + (W - WA(Caps(Label), 27, 0.93, 0.12)) / 2, Y, RM(2.25), 27, Ink, 0.93, 0.12);
 BtnL[I] = X; BtnR[I] = X + W;
}

// Skin 1 chrome: tab bar glued to the top left corner (square tabs, 1 px gap), bottom bar with the same edge as the panel
function LayoutMenuChromeA(Canvas C)
{
 local float TabH;
 if (StyledPage == None || StyledPage.c_Tabs == None || C.SizeX < 1 || C.SizeY < 1) return;
 SetupScale(C);
 TabH = RM(2.2); if (bH820) TabH = RM(2.0);
 StyledPage.c_Tabs.WinLeft = 0;
 StyledPage.c_Tabs.WinTop = 0;
 StyledPage.c_Tabs.WinWidth = 1;
 StyledPage.c_Tabs.TabHeight = TabH / C.SizeY;
 if (AAGUITabControl(StyledPage.c_Tabs) != None) AAGUITabControl(StyledPage.c_Tabs).TabHSpacing = 1;
 TabFontsForScale();
 LayoutFooterA(C);
 if (StyledPage.i_MidGamePanel != None)
 {
  StyledPage.c_Tabs.WinHeight = FMax(TabH, StyledPage.i_MidGamePanel.ActualTop() - RM(0.4)) / C.SizeY;
  bAcceptsInput = Controller.MouseY < StyledPage.i_MidGamePanel.ActualTop() - RM(0.2);
  bCaptureMouse = bAcceptsInput;
 }
}
// The tab control sizes tabs with the style's engine font (TextSize is native): pick a bigger engine font when the
// rem scale grows, so the tabs are wide enough for our scaled captions (1600x1200, 1920x1200, 2560x1440).
function TabFontsForScale()
{
 local int B, I, J;
 local string F;
 local AAOMenuStyle S;
 B = 0; F = "AAFontSmall";
 if (AU > 17.5) { B = 1; F = "AAFontMedium"; }
 if (AU > 21.5) { B = 2; F = "AAFontLarge"; }
 if (B == TabFontBucket || StyledPage == None || StyledPage.c_Tabs == None) return;
 TabFontBucket = B;
 for (I = 0; I < StyledPage.c_Tabs.TabStack.Length; I++)
 {
  S = AAOMenuStyle(StyledPage.c_Tabs.TabStack[I].Style);
  if (S == None) continue;
  for (J = 0; J < 15; J++) S.FontNames[J] = F;
  S.Initialize();
 }
}
function float FooterButtonW(GUIButton B, float Mul, float PadX, bool bHeart)
{
 local float W;
 if (B == None) return 0;
 W = WA(class'AAOMenuStyle'.static.CompactCaption(B.Caption), 27, Mul, 0.12) + 2 * PadX;
 if (bHeart) W += RM(1) + RM(0.5);
 return W;
}
function PlaceButton(Canvas C, GUIButton B, out float RightX, float Y, float W, float H)
{
 if (B == None || W <= 0) return;
 B.bWrapCaption = false;
 B.Caption = class'AAOMenuStyle'.static.CompactCaption(B.Caption);
 if (AAOMenuStyle(B.Style) != None) AAOMenuStyle(B.Style).bFooter = true;
 RightX -= W;
 B.WinLeft = RightX / C.SizeX; B.WinTop = Y / C.SizeY; B.WinWidth = W / C.SizeX; B.WinHeight = H / C.SizeY;
 RightX -= RM(0.5);
}
function LayoutFooterA(Canvas C)
{
 local float BtnH, Pad, Edge, BarTop, X, Mul, PadX;
 if (StyledPage == None) return;
 if (StyledPage.co_BattleBuddyChoices != None) { StyledPage.co_BattleBuddyChoices.bVisible = false; StyledPage.co_BattleBuddyChoices.bAcceptsInput = false; }
 if (StyledPage.b_BattleBuddyAction != None) { StyledPage.b_BattleBuddyAction.bVisible = false; StyledPage.b_BattleBuddyAction.bAcceptsInput = false; StyledPage.b_BattleBuddyAction.DisableMe(); }
 BtnH = RM(2.625); if (bH640) BtnH = RM(2.3);
 Pad = RM(0.5); Edge = RM(0.75);
 BarTop = C.SizeY - RM(0.625) - BtnH - 2 * Pad;
 class'AAOMenuStyle'.default.FrameEdge = Edge; class'AAOMenuStyle'.default.FrameBottom = BarTop - RM(0.5); class'AAOMenuStyle'.default.FrameTop = FrameTopA();
 Mul = 1; PadX = RM(1.125);
 if (bW1100) { Mul = 0.875; PadX = RM(0.7); }
 X = C.SizeX - Edge - Pad;
 PlaceButton(C, StyledPage.b_Exit, X, BarTop + Pad, FooterButtonW(StyledPage.b_Exit, Mul, PadX, false), BtnH);
 PlaceButton(C, StyledPage.b_Leave, X, BarTop + Pad, FooterButtonW(StyledPage.b_Leave, Mul, PadX, false), BtnH);
 PlaceButton(C, StyledPage.b_Settings, X, BarTop + Pad, FooterButtonW(StyledPage.b_Settings, Mul, PadX, false), BtnH);
 PlaceButton(C, StyledPage.b_FavoriteServerAction, X, BarTop + Pad, FooterButtonW(StyledPage.b_FavoriteServerAction, Mul, PadX, true), BtnH);
 if (StyledPage.i_MidGamePanel != None)
 {
  StyledPage.i_MidGamePanel.WinLeft = Edge / C.SizeX;
  StyledPage.i_MidGamePanel.WinTop = BarTop / C.SizeY;
  StyledPage.i_MidGamePanel.WinWidth = (C.SizeX - 2 * Edge) / C.SizeX;
  StyledPage.i_MidGamePanel.WinHeight = (BtnH + 2 * Pad) / C.SizeY;
 }
}
// Team tab (design_8 "Team (F3)"): the Join button is always there - Join / Switch to / Joined (gold, disabled) /
// Team full (disabled); team names in team colours with "x / max players · n rounds won"; gold outline on your team.
// The stock page keeps its logic (JoinTeam / RequestChangeTeam / SpectateTeam); while you are moving to the other team
// (desired team differs) its own Remain / "going to team" texts stay.
function UpdateTeamPage()
{
 local AAGameMenu_TeamSelect TS;
 local int I, J, MyTeam, Desired, Count[2], TMax;
 local PlayerReplicationInfo PRI;
 local GameReplicationInfo G;
 local string Cap;
 local bool bFull;
 if (StyledPage == None || StyledPage.c_Tabs == None || PlayerOwner() == None) return;
 for (I = 0; I < StyledPage.c_Tabs.TabStack.Length; I++)
  if (AAGameMenu_TeamSelect(StyledPage.c_Tabs.TabStack[I].MyPanel) != None)
  {
   TS = AAGameMenu_TeamSelect(StyledPage.c_Tabs.TabStack[I].MyPanel);
   // deathmatch: no team choice, the tab reads "Join (F3)" (design archive 9); the caption itself stays "Team" (F3 finds it by it)
   class'AAOMenuStyle'.default.bDeathmatch = FFA();
  }
 if (TS == None) return;
 TeamPage = TS;
 // the page's own background draws the F1 / F2 backdrop (it is drawn before the bands, briefings and buttons)
 HookInfoBackground(TS.i_Background, 6);
 if (TS.i_Background != None) { PlaceTeamPart(TS.i_Background, 0, 0, 1, 1); TS.i_Background.bVisible = true; }
 LayoutTeamPage(TS);
 if (FFA()) { for (I = 0; I < 2; I++) for (J = 0; J < ImgComp.Length; J++) if (ImgComp[J] == TS.i_Team[I]) { ImgStyle[J].bGoldOutline = false; ImgStyle[J].TeamBand = I + 1; ImgStyle[J].TeamOwner = self; } return; }
 PRI = PlayerOwner().PlayerReplicationInfo;
 G = PlayerOwner().GameReplicationInfo;
 if (PRI == None || G == None) return;
 MyTeam = 255; if (PRI.Team != None) MyTeam = PRI.Team.TeamIndex;
 Desired = PRI.DesiredTeam;
 for (J = 0; J < G.PRIArray.Length; J++)
  if (G.PRIArray[J] != None && !G.PRIArray[J].bDeleteMe && (TeamOf(G.PRIArray[J]) == 0 || TeamOf(G.PRIArray[J]) == 1)) Count[TeamOf(G.PRIArray[J])]++;
 TMax = 0; if (State() != None) TMax = SharedState.TeamMax;
 if (JoinedStyle == None) { JoinedStyle = MakeSkinStyle(0, None); JoinedStyle.bJoined = true; }
 for (I = 0; I < 2; I++)
 {
  if (TS.l_TeamName[I] != None)
  {
   Cap = Caps(TeamLabel(I, "TEAM " $ string(I + 1))) $ "   " $ string(Count[I]);
   if (TMax > 0) Cap = Cap $ " / " $ string(TMax);
   Cap = Cap $ " PLAYERS  -  " $ TeamWins(I) $ " ROUNDS WON";
   TS.l_TeamName[I].Caption = Cap;
   if (I == 0) TS.l_TeamName[I].TextColor = cRed; else TS.l_TeamName[I].TextColor = cBlue;
  }
  for (J = 0; J < ImgComp.Length; J++) if (ImgComp[J] == TS.i_Team[I]) { ImgStyle[J].bGoldOutline = MyTeam == I && Desired == I; ImgStyle[J].TeamBand = I + 1; ImgStyle[J].TeamOwner = self; }
  if (TS.l_TeamName[I] != None) TS.l_TeamName[I].bVisible = false;
  if (TS.l_TeamMsg[I] != None) TS.l_TeamMsg[I].bVisible = false;
  if (TS.b_Join[I] == None) continue;
  if (AAOMenuStyle(TS.b_Join[I].Style) != None && !AAOMenuStyle(TS.b_Join[I].Style).bJoined) JoinStyle[I] = AAOMenuStyle(TS.b_Join[I].Style);
  if (MyTeam == I && Desired != I) continue;          // leaving: stock Remain
  if (MyTeam != I && Desired == I) continue;          // joining at round end: stock text
  bFull = TMax > 0 && Count[I] >= TMax && MyTeam != I;
  TS.b_Join[I].bVisible = true;
  TS.b_Join[I].bWrapCaption = false;
  if (MyTeam == I)
  {
   TS.b_Join[I].Caption = "JOINED";  // drawn with a check mark by the Joined style
   TS.b_Join[I].Style = JoinedStyle;
   if (TS.b_Join[I].MenuState != MSAT_Disabled) TS.b_Join[I].DisableMe();
  }
  else
  {
   if (JoinStyle[I] != None) TS.b_Join[I].Style = JoinStyle[I];
   if (bFull) Cap = "TEAM FULL";
   else if (MyTeam == 1 - I) Cap = "SWITCH TO " $ Caps(TeamLabel(I, "TEAM " $ string(I + 1)));
   else Cap = "JOIN " $ Caps(TeamLabel(I, "TEAM " $ string(I + 1)));
   if (bW1100 && !bFull) { if (MyTeam == 1 - I) Cap = "SWITCH TEAM"; else Cap = "JOIN TEAM"; }
   TS.b_Join[I].Caption = Cap;
   if (bFull && TS.b_Join[I].MenuState != MSAT_Disabled) TS.b_Join[I].DisableMe();
   else if (!bFull && TS.b_Join[I].MenuState == MSAT_Disabled) TS.b_Join[I].EnableMe();
  }
 }
}
// ---- Team (F3), classic team select (design/f1-menu README "Team (F3)", PNG 11 / 11b / 11c) -----------------------------
// Panel-relative layout from the README's screen fractions (content area 0.0524 .. 0.918 of the screen at 1920x1080):
// West band on top, East below, Auto select / hint / Spectate bar under them.
function PlaceTeamPart(GUIComponent G, float L, float T, float W, float H)
{
 if (G == None) return;
 G.bBoundToParent = true; G.bScaleToParent = true;
 G.WinLeft = L; G.WinTop = T; G.WinWidth = W; G.WinHeight = H;
}
function LayoutTeamPage(AAGameMenu_TeamSelect TS)
{
 local int I;
 local float BT, K;
 // the bands stand inside the shared page frame (PageT / PageK)
 K = PageK(TS); TeamT = PageT(TS);
 TeamK = K;
 if (FFA()) { LayoutTeamPageDM(TS, K); return; }
 RestoreTeamPage(TS);
 // owner 8 Nov 20:30: same dark page backdrop as F1 / F2 (DrawTeamBackdrop), the bands sit inside it like F1's tables
 for (I = 0; I < 2; I++)
 {
  BT = 0.012 + 0.458 * I;
  PlaceTeamPart(TS.i_Team[I], TBL, TeamT + BT * K, TBW, 0.446 * K);
  // owner 12 Nov 2026: the briefing over the full width as on the original page; the roster rows are drawn under it (DrawTeamBand)
  PlaceTeamPart(TS.lb_Briefing[I], TBL + TBW * 0.0076, TeamT + (BT + 0.0688) * K, TBW * 0.9848, 0.2560 * K);
  PlaceTeamPart(TS.b_Join[I], TBL + TBW * 0.8604, TeamT + (BT + 0.3780) * K, TBW * 0.132, 0.0533 * K);
  if (TS.lb_Briefing[I] != None && TS.lb_Briefing[I].MyScrollBar != None) TS.lb_Briefing[I].MyScrollBar.bVisible = true;
 }
 PlaceTeamPart(TS.b_Auto, TBL + 0.0075, TeamT + 0.9230 * K, 0.1062, 0.0513 * K);
 PlaceTeamPart(TS.b_Spectate, TBL + TBW - 0.0075 - 0.1062, TeamT + 0.9230 * K, 0.1062, 0.0513 * K);
}

function DrawTeamBand(Canvas C, int Team, GUIComponent Img)
{
 local float L, T, W, H, HS, BS, X, Y, CW, RH, RX, RY, BtnL, BtnT, BtnH, PL, PT, PW, PH, NameW;
 local array<PlayerReplicationInfo> List;
 local PlayerReplicationInfo P, Me;
 local int I, Slots, MyTeam, Other, TMax, Slot, Cols;
 local float BtnW, BarT, BarH;
 local string S;
 local color TeamCol, Ink;
 SetupScale(C);
 CanvasRef = C;
 if (FFA()) { if (Team == 0) DrawDMJoin(C, Img); return; }
 L = Img.ActualLeft(); T = Img.ActualTop(); W = Img.ActualWidth(); H = Img.ActualHeight();
 Me = None; if (PlayerOwner() != None) Me = PlayerOwner().PlayerReplicationInfo;
 MyTeam = 255; if (Me != None && Me.Team != None) MyTeam = Me.Team.TeamIndex;
 TMax = 0; if (State() != None) TMax = SharedState.TeamMax;
 if (Team == 0) TeamCol = RGBA(236,100,117,255); else TeamCol = RGBA(157,156,240,255);
 // header strip: solid, 1 px line, badge with rounds won, team name, players, rounds won, YOUR TEAM
 HS = FMax(RM(1.9), H * 0.118);
 // inside the band's own two border lines (owner 12 Nov 2026: every section keeps its border, as in the original)
 SolidA(C, L + 2, T + 2, W - 4, HS - 2, RGBA(30,53,48,255));
 SolidA(C, L + 2, T + HS - 1, W - 4, 1, RGBA(63,95,82,255));
 BS = HS * 0.72;
 class'AAOArt'.static.DrawTeam(C, Team + 2, L + RM(0.6), T + (HS - BS) / 2, BS);
 S = TeamWins(Team);
 DA(C, S, L + RM(0.6) + (BS - WA(S, 21, BS / RM(1.25) * 0.62)) / 2, T + (HS - LHA(21, BS / RM(1.25) * 0.62)) / 2, 21, RGBA(255,255,255,255), BS / RM(1.25) * 0.62);
 X = L + RM(0.6) + BS + RM(0.8);
 S = Caps(TeamLabel(Team, "Team " $ string(Team + 1)));
 DAC(C, S, X, T, HS, 21, TeamCol, 1.3, 0.1);
 X += WA(S, 21, 1.3, 0.1) + RM(1.2);
 CollectTeam(Team, List);
 S = string(List.Length); if (TMax > 0) S = S $ " / " $ string(TMax);
 DAC(C, S, X, T, HS, 25, RGBA(243,236,217,255), 1.15); X += WA(S, 25, 1.15) + RM(0.35);
 DAC(C, "players", X, T, HS, 26, RGBA(207,220,198,255), 1.15); X += WA("players", 26, 1.15) + RM(1.2);
 S = TeamWins(Team);
 DAC(C, S, X, T, HS, 25, RGBA(243,236,217,255), 1.15); X += WA(S, 25, 1.15) + RM(0.35);
 DAC(C, "rounds won", X, T, HS, 26, RGBA(207,220,198,255), 1.15);
 if (MyTeam == Team)
 {
  S = "YOUR TEAM";
  X = L + W - RM(0.9) - WA(S, 22, 0.94, 0.14) - RM(0.75);
  SolidA(C, X, T + (HS - RM(1.3)) / 2, WA(S, 22, 0.94, 0.14) + RM(0.75), RM(1.3), RGBA(217,177,52,41));
  class'AAOChrome'.static.Draw(C, 28, X, T + (HS - RM(1.3)) / 2, WA(S, 22, 0.94, 0.14) + RM(0.75), RM(1.3), true, RGBA(217,177,52,170));
  DAC(C, S, X + RM(0.375), T + (HS - RM(1.3)) / 2, RM(1.3), 22, cGold, 0.94, 0.14);
 }
 // the briefing has no background and no frame of its own (owner 12 Nov 2026: "zdejmij to tlo, zostaw sam scroll ...
 // zadnej wyspy"): the text stands on the band like in the original, only its scroll bar is there
 // roster (owner 12 Nov 2026, design/f1-menu/teams-fix-2026-11-12.png: "wrocic do oryginalnego stylu ... z lekkim
 // ulepszeniem ilu jest graczy"): like the original page the briefing takes the full width; the players stand UNDER it
 // in rows (rank, flag, name - yours gold -, honor), five or more to a row, left of the Join button. No empty slots:
 // the header says "8 / 10 players" and the line over the button how many places are free.
 RX = L + W * 0.0076; RY = T + H * (0.3330 / 0.446);
 RH = FMax(H * (0.0400 / 0.446), RM(1.45));
 BtnL = L + W * 0.8604; BtnW = W * 0.132; BtnT = T + H * (0.3780 / 0.446); BtnH = H * (0.0533 / 0.446);
 if (TeamPage != None && TeamPage.b_Join[Team] != None)
 { BtnL = TeamPage.b_Join[Team].ActualLeft(); BtnW = TeamPage.b_Join[Team].ActualWidth(); BtnT = TeamPage.b_Join[Team].ActualTop(); BtnH = TeamPage.b_Join[Team].ActualHeight(); }
 Cols = Clamp((List.Length + 1) / 2, 5, 8);
 CW = (BtnL - RM(0.8) - RX - (Cols - 1) * RM(0.3)) / Cols;
 Slots = Min(List.Length, 2 * Cols);
 for (I = 0; I < Slots; I++)
 {
  X = RX + (I % Cols) * (CW + RM(0.3)); Y = RY + (I / Cols) * (RH + H * (0.0050 / 0.446));
  P = List[I];
  if (P == Me) { SolidA(C, X, Y, CW, RH, RGBA(217,177,52,41)); class'AAOChrome'.static.Draw(C, 28, X, Y, CW, RH, true, RGBA(217,177,52,140)); Ink = cGold; }
  else { SolidA(C, X, Y, CW, RH, RGBA(168,198,156,31)); Ink = RGBA(233,236,230,255); }
  DrawRankA(C, P, X + RM(0.35), Y + (RH - RM(1.1)) / 2, RM(1.1));
  NameW = X + RM(0.35) + RM(1.1) + RM(0.45);
  Slot = CountSlot(P);
  if (Slot >= 0 && class'AAOFlags'.static.HasFlag(SharedState.GetCountry(Slot)))
  {
   class'AAOFlags'.static.Draw(C, SharedState.GetCountry(Slot), NameW, Y + (RH - RM(0.7)) / 2, 255, RM(1.05), RM(0.7));
   NameW += RM(1.05) + RM(0.45);
  }
  S = string(P._iTrust);
  DAR(C, S, X + CW - RM(0.45), Y, RH, 25, RGBA(159,199,217,255), 0.9);
  DAC(C, FitA(P.PlayerName, X + CW - RM(0.9) - WA(S, 25, 0.9) - NameW, 23, 1.05), NameW, Y, RH, 23, Ink, 1.05);
 }
 // status line over the Join button, right-aligned with it (the first roster row's height)
 Other = List.Length - TeamCount[1 - Team];
 if (MyTeam == Team) { S = "You are on this team"; Ink = cGold; }
 else if (TMax > 0 && List.Length >= TMax) { S = "Team full (" $ string(List.Length) $ " / " $ string(TMax) $ ")"; Ink = RGBA(232,112,95,255); }
 else if (List.Length > TeamSize(1 - Team)) { S = "More players than the other team"; Ink = cGold; }
 else if (TMax > 0) { S = string(TMax - List.Length) $ " free slots"; Ink = RGBA(219,230,211,255); }
 else { S = ""; }
 if (S != "") DAR(C, FitA(S, BtnW + RM(4), 26, 1.0), BtnL + BtnW, RY, BtnT - RY, 26, Ink, 1.0);
 // bottom bar (Auto select / hint / Spectate) under the East band
 if (Team == 1 && TeamPage != None)
 {
  PL = TeamPage.ActualLeft(); PT = TeamPage.ActualTop(); PW = TeamPage.ActualWidth(); PH = TeamPage.ActualHeight();
  // a bordered section of its own; the two buttons sit in it with the same space above and below (owner 12 Nov 2026:
  // "sekcja auto select i spectate ... sie rozjechalo": the buttons used to reach under the bar's lower edge)
  // the box is measured from the buttons themselves (where the engine really put them), the same space above and
  // below: on the pictures of 12 Nov the buttons stood 11 px lower than their fractions said
  BarT = PT + PH * (TeamT + 0.9256 * TeamK); BarH = PH * 0.0640 * TeamK;
  if (TeamPage.b_Auto != None && TeamPage.b_Auto.ActualHeight() > 0) { BarT = TeamPage.b_Auto.ActualTop() - RM(0.35); BarH = TeamPage.b_Auto.ActualHeight() + RM(0.7); }
  class'AAOChrome'.static.Draw(C, 19, PL + PW * TBL, BarT, PW * TBW, BarH);
  S = "Read the mission briefing, then pick a team. Teams are balanced by the server.";
  DAC(C, S, PL + (PW - WA(S, 26, 0.95)) / 2, BarT, BarH, 26, RGBA(207,220,198,255), 0.95);
 }
}
// The dark page backdrop of F1 / F2 (owner 8 Nov 20:30: "takie domyslnie tlo ciemne ... wszedzie"): one panel over the
// page above the footer; the page's own panels sit on top of it, so the game world does not show through ("podwojne tlo").
function DrawPageBackdrop(Canvas C, GUIComponent P)
{
 if (P == None) return;
 if (FrameBottomA() > FrameTopA()) { class'AAOChrome'.static.Draw(C, 18, RM(0.75), FrameTopA(), C.SizeX - 2 * RM(0.75), FrameBottomA() - FrameTopA()); return; }
 class'AAOChrome'.static.Draw(C, 18, P.ActualLeft() + P.ActualWidth() * 0.0075, P.ActualTop(), P.ActualWidth() * 0.985, P.ActualHeight() * PageK(P));
}
function DrawTeamBackdrop(Canvas C)
{
 SetupScale(C);
 DrawPageBackdrop(C, TeamPage);
}
function int TeamSize(int Team)
{
 local array<PlayerReplicationInfo> List;
 CollectTeam(Team, List);
 return List.Length;
}
// ---- Map, Server info, Match stats, Help (design/f1-menu archive 9, PNG 12-15) ----------------------------------------
// The stock pages keep their logic (map image, objectives list, stats captions, favourites); their labels are hidden
// and the page background (MyBackground) draws our layout: panels with a solid header strip, gold section labels.
function GUIComponent FindTabPanel(name ClassName)
{
 local int I;
 if (StyledPage == None || StyledPage.c_Tabs == None) return None;
 for (I = 0; I < StyledPage.c_Tabs.TabStack.Length; I++)
  if (StyledPage.c_Tabs.TabStack[I].MyPanel != None && StyledPage.c_Tabs.TabStack[I].MyPanel.IsA(ClassName)) return StyledPage.c_Tabs.TabStack[I].MyPanel;
 return None;
}
function HideParts(GUIComponent G) { if (G != None) { G.bVisible = false; G.bAcceptsInput = false; } }
// ---- The one page frame every tab shares (owner 12 Nov 2026: "te same marginesy ... zeby tabela nie zmieniala polozenia
// miedzy zakladkami ... team, map, server info, match stats, help najezdzaja na gorny pasek"): left / right = the bottom
// bar's edges, top = the Score page's top (a small gap under the tab bar), bottom = the line above the bottom bar.
// Pages whose parts are placed as fractions of their panel use PageT (where the frame starts) + fraction * PageK.
function float FrameTopA() { if (bH820) return RM(2.7); return RM(2.95); }
function float FrameBottomA() { return class'AAOMenuStyle'.default.FrameBottom; }
function float PageT(GUIComponent P)
{
 if (P == None || P.ActualHeight() <= 0 || FrameBottomA() <= 0) return 0;
 return FClamp((FrameTopA() - P.ActualTop()) / P.ActualHeight(), 0, 0.2);
}
function float PageK(GUIComponent P)
{
 if (P != None && P.ActualHeight() > 0 && FrameBottomA() > FrameTopA())
  return FClamp((FrameBottomA() - FrameTopA()) / P.ActualHeight(), 0.5, 1);
 if (StyledPage != None && StyledPage.i_MidGamePanel != None && P.ActualHeight() > 0)
  return FClamp((StyledPage.i_MidGamePanel.ActualTop() - RM(0.5) - P.ActualTop()) / P.ActualHeight(), 0.5, 1);
 return 1;
}
function HookInfoBackground(GUIImage Img, int Kind)
{
 local int J;
 if (Img == None) return;
 for (J = 0; J < ImgComp.Length; J++) if (ImgComp[J] == Img) { ImgStyle[J].TeamOwner = self; ImgStyle[J].InfoPage = Kind; }
}
function UpdateInfoPages()
{
 local AAGameMenu_ServerInfo SI;
 local AAGameMenu_Map MP;
 local AAGameMenu_PlayerStats PS;
 local AAGameMenu_Help HP;
 local float K;
 SI = AAGameMenu_ServerInfo(FindTabPanel('AAGameMenu_ServerInfo'));
 if (SI != None)
 {
  HookInfoBackground(SI.i_Background, -1); HookInfoBackground(SI.i_Info, 1);
  PlaceTeamPart(SI.i_Info, 0, 0, 1, 1); SI.i_Info.bVisible = true;
  HideParts(SI.l_ServerName); HideParts(SI.l_AdminName); HideParts(SI.l_AdminEmail);
  HideParts(SI.l_MOTDLine1); HideParts(SI.l_MOTDLine2); HideParts(SI.l_MOTDLine3); HideParts(SI.l_MOTDLine4);
  HideParts(SI.l_Game); HideParts(SI.l_Time); HideParts(SI.l_Map); HideParts(SI.l_Teams[0]); HideParts(SI.l_Teams[1]);
  SI.bAcceptsInput = true; SI.bCaptureMouse = true; SI.OnClick = InfoClick;
 }
 MP = AAGameMenu_Map(FindTabPanel('AAGameMenu_Map'));
 if (MP != None)
 {
  HookInfoBackground(MP.i_Background, -1); HookInfoBackground(MP.i_Objectives, 2);
  K = PageK(MP); TeamT = PageT(MP);
  PlaceTeamPart(MP.i_Objectives, 0, 0, 1, 1); MP.i_Objectives.bVisible = true; HideParts(MP.l_Objectives);
  // inside the shared frame: under the section's title strip, clear of its lower border
  PlaceTeamPart(MP.i_Map, 0.10, TeamT + 0.085 * K, 0.58, 0.80 * K);
  PlaceTeamPart(MP.sb_ObjectivesList, 0.792, TeamT + 0.085 * K, 0.19, 0.48 * K);
  PlaceTeamPart(MP.l_AuthorName, 0.022, TeamT + 0.915 * K, 0.4, 0.05 * K);
 }
 PS = AAGameMenu_PlayerStats(FindTabPanel('AAGameMenu_PlayerStats'));
 if (PS != None)
 {
  HookInfoBackground(PS.i_Background, -1); HookInfoBackground(PS.i_Info, 3);
  PlaceTeamPart(PS.i_Info, 0, 0, 1, 1); PS.i_Info.bVisible = true;
  HideParts(PS.l_Title); HideParts(PS.l_ShotsFired); HideParts(PS.l_ShotsHit); HideParts(PS.l_GrenadesThrown);
  HideParts(PS.l_TimeInfo); HideParts(PS.l_RoundsInfo); HideParts(PS.l_ObjectiveInfo);
 }
 UpdateWeaponPageDM();
 HP = AAGameMenu_Help(FindTabPanel('AAGameMenu_Help'));
 if (HP != None)
 {
  HookInfoBackground(HP.i_Background, -1); HookInfoBackground(HP.sb_GameDesc, 4);
  PlaceTeamPart(HP.sb_GameDesc, 0, 0, 1, 1); HP.sb_GameDesc.bVisible = true;
  HideParts(HP.sb_Hints); HideParts(HP.sb_IconDesc); HideParts(HP.GameDescriptionBox); HideParts(HP.HintsBox);
  HideParts(HP.GameIconsBox); HideParts(HP.HintCountLabel); HideParts(HP.PrevHintButton); HideParts(HP.NextHintButton);
  HideParts(HP.GameDescriptionLabel); HideParts(HP.HintLabel); HideParts(HP.GameIconsLabel);
 }
}
// called by the page background's style (AAOMenuStyle.InfoPage)
function DrawInfoPage(Canvas C, int Kind, GUIComponent Img)
{
 local GUIComponent P;
 local float X, Y, W, H;
 SetupScale(C);
 CanvasRef = C;
 P = Img.MenuOwner; if (P == None) P = Img;
 X = P.ActualLeft() + P.ActualWidth() * 0.0075; W = P.ActualWidth() * 0.985;
 Y = P.ActualTop(); H = P.ActualHeight() * PageK(P);
 if (FrameBottomA() > FrameTopA()) { X = RM(0.75); W = C.SizeX - 2 * RM(0.75); Y = FrameTopA(); H = FrameBottomA() - Y; }
 if (Kind == 6) P = Img.MenuOwner;
 // the sections stand inside the frame with the same space on every side (the lower edge used to reach the frame's)
 if (Kind >= 1 && Kind <= 4) { DrawPageBackdrop(C, P); X += RM(0.6); W -= RM(1.2); Y += RM(0.6); H -= RM(1.2); }
 if (Kind == 1) DrawServerInfoA(C, X, Y, W, H);
 else if (Kind == 2) DrawMapA(C, X, Y, W, H, AAGameMenu_Map(P));
 else if (Kind == 3) DrawStatsA(C, X, Y, W, H, AAGameMenu_PlayerStats(P));
 else if (Kind == 4) DrawHelpA(C, X, Y, W, H);
 else if (Kind == 5) DrawDMWeapon(C, X, Y, W, H);
 else if (Kind == 6) DrawPageBackdrop(C, P);
}
function float StripA(Canvas C, float X, float Y, float W, string Title, optional string Sub, optional string RightText, optional color TitleCol)
{
 local float H, TX;
 H = RM(2.05); if (bH820) H = RM(1.8);
 SolidA(C, X + 2, Y + 2, W - 4, H - 2, RGBA(30,53,48,255));
 SolidA(C, X + 2, Y + H - 1, W - 4, 1, RGBA(63,95,82,255));
 if (TitleCol.A == 0) TitleCol = RGBA(214,230,204,255);
 DAC(C, Caps(Title), X + RM(0.75), Y, H, 22, TitleCol, 1.3, 0.08);
 TX = X + RM(0.75) + WA(Caps(Title), 22, 1.3, 0.08) + RM(0.75);
 if (Sub != "") DAC(C, Caps(Sub), TX, Y, H, 22, RGBA(207,220,198,255), 1.0, 0.08);
 if (RightText != "") DAR(C, RightText, X + W - RM(0.75), Y, H, 26, RGBA(207,220,198,255), 0.95);
 return H;
}
// A tile or a table inside a section: the dark tint with a one-pixel olive line round it (owner 12 Nov 2026: every
// part has its border).
function TileA(Canvas C, float X, float Y, float W, float H)
{
 SolidA(C, X, Y, W, H, RGBA(6,10,9,90));
 OutlineA(C, X, Y, W, H, RGBA(106,104,78,255));
}
function float SecA(Canvas C, float X, float Y, float W, string Label)
{
 local float H, TW;
 H = RM(1.5);
 DAC(C, Caps(Label), X, Y, H, 22, cGold, 1.0, 0.12);
 TW = WA(Caps(Label), 22, 1.0, 0.12) + RM(0.6);
 SolidA(C, X + TW, Y + H / 2, W - TW, 1, RGBA(63,95,82,255));
 return H;
}
function KVRowA(Canvas C, float X, float Y, float W, float H, string L, string V, optional color VCol)
{
 SolidA(C, X, Y, W, H, RGBA(168,198,156,20));
 DAC(C, L, X + RM(0.75), Y, H, 23, RGBA(207,220,198,255), 1.0);
 if (VCol.A == 0) VCol = RGBA(243,236,217,255);
 DAR(C, FitA(V, W * 0.62, 23, 1.0), X + W - RM(0.75), Y, H, 23, VCol, 1.0);
}
function AddHit(float L, float T, float W, float H, int Act)
{
 if (HitN >= 16) return;
 HitL[HitN] = L; HitT[HitN] = T; HitR[HitN] = L + W; HitB[HitN] = T + H; HitAct[HitN] = Act; HitN++;
}
// Kind 0 normal green, 1 Discord blurple, 2 disabled
function BtnA(Canvas C, float X, float Y, float W, float H, string Label, int Kind, int Act, optional int Icon)
{
 local color Face, Ink;
 local float TW, IX;
 Face = RGBA(42,81,65,255); Ink = RGBA(214,230,204,255);
 if (Kind == 1) { Face = RGBA(88,101,242,255); Ink = RGBA(255,255,255,255); }
 if (Kind == 2) { Face = RGBA(42,60,52,200); Ink = RGBA(143,169,136,255); }
 SolidA(C, X, Y, W, H, Face);
 class'AAOChrome'.static.Draw(C, 28, X, Y, W, H, true, RGBA(63,95,82,255));
 TW = WA(Caps(Label), 27, 1.0, 0.12);
 IX = X + (W - TW) / 2;
 if (Icon > 0) { IX += RM(0.8); class'AAOIcons'.static.Draw(C, Icon, IX - RM(1.6), Y + (H - RM(1.2)) / 2, RM(1.2), RM(1.2), Ink, true); }
 DAC(C, Caps(Label), IX, Y, H, 27, Ink, 1.0, 0.12);
 if (Act > 0 && Kind != 2) AddHit(X, Y, W, H, Act);
}
function string InfoRow(string Kind, int N, out string Label)
{
 local int I, Seen;
 local string S;
 Label = "";
 if (State() == None) return "";
 for (I = 0; I < 12; I++)
 {
  S = SharedState.InfoRows[I];
  if (Left(S, Len(Kind) + 1) != (Kind $ "|")) continue;
  if (Seen != N) { Seen++; continue; }
  S = Mid(S, Len(Kind) + 1);
  if (InStr(S, "|") < 0) return S;
  Label = Left(S, InStr(S, "|"));
  return Mid(S, InStr(S, "|") + 1);
 }
 return "";
}
function DrawServerInfoA(Canvas C, float X, float Y, float W, float H)
{
 local float AH, BW, BH, TX, TY, TW, LX, LW, RH, Y2, H2, CW, I0, TileW, TileH;
 local int I, N;
 local string S, L, Addr, Code, Motd;
 local GameReplicationInfo G;
 local PlayerReplicationInfo P;
 local array<PlayerReplicationInfo> List;
 local color Col;
 HitN = 0;
 G = None; if (PlayerOwner() != None) G = PlayerOwner().GameReplicationInfo;
 // About AAO285: banner, idea, Discord / site buttons, useful links
 AH = H * 0.30; if (bW1100) AH = H * 0.36;
 class'AAOChrome'.static.Draw(C, 19, X, Y, W, AH);
 BH = AH - RM(1.6); BW = BH * 2.82;
 if (BW > W * 0.36) { BW = W * 0.36; BH = BW / 2.82; }
 class'AAOIcons'.static.Draw(C, 18, X + RM(0.8), Y + RM(0.8), BW, BH);
 class'AAOChrome'.static.Draw(C, 28, X + RM(0.8), Y + RM(0.8), BW, BH, true, RGBA(63,95,82,255));
 LW = W * 0.25; if (bW1100) LW = 0;
 TX = X + RM(0.8) + BW + RM(1.2); TW = X + W - LW - RM(1.6) - TX;
 TY = Y + RM(0.8);
 DA(C, "AMERICA'S ARMY 2.8.5, ALIVE AGAIN", TX, TY, 21, cGold, 1.15, 0.04); TY += LHA(21, 1.15) + RM(0.4);
 TY = WrapA(C, "AAO285 is a free, non-commercial community project. We keep the legendary America's Army 2.8.5 running in your browser and on PC: one account, your name in game, tracked stats, honor and community servers.", TX, TY, TW, 23, RGBA(219,230,211,255)) + RM(0.35);
 if (!bH820) TY = WrapA(C, "Play fair, help new players, and come say hi on Discord. That is where tournaments, events, updates and server news happen.", TX, TY, TW, 23, RGBA(219,230,211,255)) + RM(0.35);
 BH = RM(2.2); TY = FMax(TY, Y + AH - RM(0.8) - BH);
 BtnA(C, TX, TY, RM(11.5), BH, "Join our Discord", 1, 1, 16);
 BtnA(C, TX + RM(12.1), TY, RM(9.5), BH, "Open aao285.gg", 0, 2);
 if (LW > 0)
 {
  LX = X + W - LW - RM(0.8); TY = Y + RM(0.6);
  TY += SecA(C, LX, TY, LW, "Useful links") + RM(0.3);
  RH = (Y + AH - RM(0.7) - TY) / 7 - 2;
  for (I = 0; I < 7; I++)
  {
   SolidA(C, LX, TY, LW, RH, RGBA(168,198,156,20));
   DAC(C, LinkLabel[I], LX + RM(0.6), TY, RH, 23, RGBA(243,236,217,255), 0.95);
   class'AAOIcons'.static.Draw(C, 17, LX + LW - RM(0.6) - RM(0.7), TY + (RH - RM(0.7)) / 2, RM(0.7), RM(0.7), RGBA(159,199,217,255), true);
   DAR(C, LinkShort[I], LX + LW - RM(1.6), TY, RH, 24, RGBA(159,199,217,255), 0.9);
   AddHit(LX, TY, LW, RH, 3 + I);
   TY += RH + 2;
  }
 }
 // This server
 Y2 = Y + AH + RM(0.6); H2 = Y + H - Y2;
 class'AAOChrome'.static.Draw(C, 19, X, Y2, W, H2);
 Addr = InfoRow("A", 0, L); Code = InfoRow("C", 0, L);
 S = "AAO285 server"; if (G != None && G.ServerName != "") S = G.ServerName;
 RH = RM(2.4);
 SolidA(C, X + 2, Y2 + 2, W - 4, RH - 2, RGBA(30,53,48,255)); SolidA(C, X + 2, Y2 + RH - 1, W - 4, 1, RGBA(63,95,82,255));
 TX = X + RM(0.8);
 if (class'AAOFlags'.static.HasFlag(Code)) { class'AAOFlags'.static.Draw(C, Code, TX, Y2 + (RH - RM(0.95)) / 2, 255, RM(1.42), RM(0.95)); TX += RM(1.42) + RM(0.7); }
 DAC(C, Caps(S), TX, Y2, RH, 21, cGold, 1.15, 0.06); TX += WA(Caps(S), 21, 1.15, 0.06) + RM(0.8);
 if (Addr != "") DAC(C, Addr, TX, Y2, RH, 24, RGBA(219,230,211,255), 0.95);
 BH = RM(1.8);
 if (StyledPage != None && StyledPage.b_FavoriteServerAction != None)
 {
  if (StyledPage.b_FavoriteServerAction.MenuState == MSAT_Disabled) BtnA(C, X + W - RM(0.6) - RM(10.5), Y2 + (RH - BH) / 2, RM(10.5), BH, "Favorite added", 2, 0);
  else BtnA(C, X + W - RM(0.6) - RM(10.5), Y2 + (RH - BH) / 2, RM(10.5), BH, "Add to favorites", 0, 11);
 }
 if (Addr != "") BtnA(C, X + W - RM(1.0) - RM(10.5) - RM(8.5), Y2 + (RH - BH) / 2, RM(8.5), BH, "Copy address", 0, 10);
 TY = Y2 + RH + RM(0.7);
 // MOTD
 Motd = "";
 if (G != None)
 {
  Motd = G.MOTDLine1;
  if (G.MOTDLine2 != "") Motd = Motd $ "  " $ G.MOTDLine2;
  if (G.MOTDLine3 != "") Motd = Motd $ "  " $ G.MOTDLine3;
  if (G.MOTDLine4 != "") Motd = Motd $ "  " $ G.MOTDLine4;
 }
 if (Motd != "")
 {
  TileA(C, X + RM(0.8), TY, W - RM(1.6), RM(2.2));
  S = FitA(Motd, W - RM(3), 23, 1.05);
  DAC(C, S, X + (W - WA(S, 23, 1.05)) / 2, TY, RM(2.2), 23, RGBA(243,236,217,255), 1.05);
  TY += RM(2.2) + RM(0.6);
 }
 // 5 tiles: map, round, time left, team counts
 TileH = RM(3.6); if (bH820) TileH = RM(3.0);
 TileW = (W - RM(1.6) - RM(0.6) * 4) / 5;
 for (I = 0; I < 5; I++)
 {
  TX = X + RM(0.8) + I * (TileW + RM(0.6));
  TileA(C, TX, TY, TileW, TileH);
  Col = RGBA(243,236,217,255);
  if (I == 0) { L = "Map"; S = PlayerOwner().Level.Title; }
  else if (I == 1) { L = "Round"; S = "-"; if (G != None && G.RoundsPerMatch > 0) S = string(G.RoundsPerMatch - G.RemainingRounds + 1) $ " / " $ string(G.RoundsPerMatch); }
  else if (I == 2) { L = "Time left"; S = "-"; if (G != None) S = MatchClock(G); }
  else { L = TeamLabel(I - 3, "Team " $ string(I - 2)); CollectTeam(I - 3, List); S = string(List.Length); if (State() != None && SharedState.TeamMax > 0) S = S $ " / " $ string(SharedState.TeamMax);
         if (I == 3) Col = RGBA(236,100,117,255); else Col = RGBA(157,156,240,255); }
  if (FFA() && I >= 3) { if (I == 3) { L = "Players"; CollectTeam(0, List); S = string(List.Length); } else { L = ""; S = ""; } }
  DA(C, Caps(L), TX + RM(0.75), TY + RM(0.45), 22, RGBA(207,220,198,255), 0.95, 0.12);
  DA(C, FitA(S, TileW - RM(1.5), 31, 1.0), TX + RM(0.75), TY + TileH - RM(0.45) - LHA(31, 1.0), 31, Col, 1.0);
 }
 TY += TileH + RM(0.7);
 // Server rules (left), Server details (right)
 CW = (W - RM(1.6) - RM(1.2)) / 2;
 RH = RM(2.0); if (bH820) RH = RM(1.6);
 I0 = TY;
 TY += SecA(C, X + RM(0.8), TY, CW, "Server rules") + RM(0.3);
 for (I = 0; I < 6; I++)
 {
  S = InfoRow("R", I, L); if (S == "") break;
  if (TY + RH > Y + H - RM(0.5)) break;
  KVRowA(C, X + RM(0.8), TY, CW, RH, L, S); TY += RH + 2;
 }
 TY = I0;
 TX = X + RM(0.8) + CW + RM(1.2);
 TY += SecA(C, TX, TY, CW, "Server details") + RM(0.3);
 for (I = 0; I < 6; I++)
 {
  S = InfoRow("D", I, L); if (S == "") break;
  if (TY + RH > Y + H - RM(0.5)) break;
  KVRowA(C, TX, TY, CW, RH, L, S); TY += RH + 2;
 }
 // admins online (live) and Discord
 S = ""; N = 0;
 if (G != None) for (I = 0; I < G.PRIArray.Length; I++) { P = G.PRIArray[I]; if (P != None && !P.bDeleteMe && P.bAdmin) { if (S != "") S = S $ ", "; S = S $ P.PlayerName; N++; } }
 if (S == "") S = "None online";
 if (TY + RH <= Y + H - RM(0.5)) { KVRowA(C, TX, TY, CW, RH, "Admins online", S); TY += RH + 2; }
 if (TY + RH <= Y + H - RM(0.5)) { KVRowA(C, TX, TY, CW, RH, "Discord", "discord.gg/seBRugCdmt", RGBA(159,199,217,255)); AddHit(TX, TY, CW, RH, 1); }
}
// simple word wrap with the baked faces; returns the next Y
function float WrapA(Canvas C, string S, float X, float Y, float W, int Face, color Col, optional float Mul)
{
 local string Line, Word;
 local int P;
 if (Mul <= 0) Mul = 1;
 Line = "";
 while (S != "")
 {
  P = InStr(S, " ");
  if (P < 0) { Word = S; S = ""; } else { Word = Left(S, P); S = Mid(S, P + 1); }
  if (Line != "" && WA(Line $ " " $ Word, Face, Mul) > W) { DA(C, Line, X, Y, Face, Col, Mul); Y += LHA(Face, Mul) * 1.25; Line = Word; }
  else if (Line == "") Line = Word; else Line = Line $ " " $ Word;
 }
 if (Line != "") { DA(C, Line, X, Y, Face, Col, Mul); Y += LHA(Face, Mul) * 1.25; }
 return Y;
}
function bool InfoClick(GUIComponent Sender)
{
 local int I;
 local float MX, MY;
 MX = Controller.MouseX; MY = Controller.MouseY;
 for (I = 0; I < HitN; I++)
  if (MX >= HitL[I] && MX <= HitR[I] && MY >= HitT[I] && MY <= HitB[I]) { InfoAction(HitAct[I]); return true; }
 return false;
}
function InfoAction(int A)
{
 local string L, Addr;
 if (A == 1) OpenUrl(LinkUrl[7]);
 else if (A == 2) OpenUrl(LinkUrl[0]);
 else if (A >= 3 && A <= 9) OpenUrl(LinkUrl[A - 3]);
 else if (A == 10)
 {
  Addr = InfoRow("A", 0, L); if (Addr == "") return;
  if (bBrowserHost) { ActionRequest = "copy:" $ Addr; ActionSerial++; }
  else if (PlayerOwner() != None) PlayerOwner().CopyToClipboard(Addr);
 }
 else if (A >= 20 && A <= 22)
 {
  if (A == 20) DMClass = "r"; if (A == 21) DMClass = "ar"; if (A == 22) DMClass = "s";
  if (PlayerOwner() != None) PlayerOwner().ConsoleCommand("Say !" $ DMClass);
  // not in the match yet: the pick also joins (the stock Auto select) and closes the menu, so the server spawns the
  // player with that weapon right away (owner, 9 Nov: "niech automatycznie wystartuje po wybraniu")
  if (FFA() && !OnTeam() && TeamPage != None && TeamPage.b_Auto != None && TeamPage.b_Auto.MenuState != MSAT_Disabled)
  {
   TeamPage.b_Auto.OnClick(TeamPage.b_Auto);
   if (Controller != None && Controller.ActivePage == StyledPage) Controller.CloseMenu(false);
  }
 }
 else if (A == 30 && TeamPage != None && TeamPage.b_Auto != None) TeamPage.b_Auto.OnClick(TeamPage.b_Auto);
 else if (A == 31 && TeamPage != None && TeamPage.b_Spectate != None) TeamPage.b_Spectate.OnClick(TeamPage.b_Spectate);
 else if (A == 11 && StyledPage != None && StyledPage.b_FavoriteServerAction != None) StyledPage.b_FavoriteServerAction.OnClick(StyledPage.b_FavoriteServerAction);
}
// the player's system browser: native client = the engine's START command (appLaunchURL), browser build = the launcher
function OpenUrl(string U)
{
 if (U == "") return;
 if (bBrowserHost) { ActionRequest = "url:" $ U; ActionSerial++; return; }
 if (PlayerOwner() != None) PlayerOwner().ConsoleCommand("START " $ U);
}

function DrawMapA(Canvas C, float X, float Y, float W, float H, AAGameMenu_Map MP)
{
 local float LW, RX, RW, TY;
 local string S;
 LW = W * 0.78; RX = X + LW + RM(0.6); RW = W - LW - RM(0.6);
 class'AAOChrome'.static.Draw(C, 19, X, Y, LW, H);
 S = "Map"; if (PlayerOwner() != None && PlayerOwner().Level.Title != "") S = PlayerOwner().Level.Title;
 StripA(C, X, Y, LW, S, "Overhead map", "Callouts: grid letter + numbers, e.g. \"Bravo, 45 by 95\"");
 if (MP != None && MP.i_Map != None) SolidA(C, MP.i_Map.ActualLeft(), MP.i_Map.ActualTop(), MP.i_Map.ActualWidth(), MP.i_Map.ActualHeight(), RGBA(0,0,0,140));
 class'AAOChrome'.static.Draw(C, 19, RX, Y, RW, H);
 TY = Y + StripA(C, RX, Y, RW, "Objectives");
 if (MP != None && MP.sb_ObjectivesList != None) SolidA(C, MP.sb_ObjectivesList.ActualLeft(), MP.sb_ObjectivesList.ActualTop(), MP.sb_ObjectivesList.ActualWidth(), MP.sb_ObjectivesList.ActualHeight(), RGBA(6,10,9,90));
 TY = Y + H * 0.62;
 TY += SecA(C, RX + RM(0.8), TY, RW - RM(1.6), "Your position") + RM(0.3);
 WrapA(C, "Shown on the live map in game.", RX + RM(0.8), TY, RW - RM(1.6), 26, RGBA(219,230,211,255), 1.05);
}

// numbers / words after each ':' in a stock stats caption ("Shots Fired - SAW/RPK: 0 M4/M16/AK: 3 ...")
function int CaptionValues(string S, out string V[8])
{
 local int N, P, Q;
 N = 0;
 while (N < 8)
 {
  P = InStr(S, ":"); if (P < 0) break;
  S = Mid(S, P + 1);
  while (Left(S, 1) == " ") S = Mid(S, 1);
  Q = InStr(S, " "); if (Q < 0) { V[N++] = S; S = ""; break; }
  V[N++] = Left(S, Q); S = Mid(S, Q);
 }
 return N;
}
function string LabelText(GUILabel L) { if (L == None) return ""; return L.Caption; }
function DrawStatsA(Canvas C, float X, float Y, float W, float H, AAGameMenu_PlayerStats PS)
{
 local string Fired[8], Hit[8], Gr[8], Tm[8], Rd[8], Ob[8], S, Name;
 local float TY, TW, TH, TX, RW, RH, BarW, Acc;
 local int I, Idx, F, Hh;
 local PlayerReplicationInfo Me;
 local color Col;
 if (PS == None) return;
 CaptionValues(LabelText(PS.l_ShotsFired), Fired); CaptionValues(LabelText(PS.l_ShotsHit), Hit);
 CaptionValues(LabelText(PS.l_GrenadesThrown), Gr); CaptionValues(LabelText(PS.l_TimeInfo), Tm);
 CaptionValues(LabelText(PS.l_RoundsInfo), Rd); CaptionValues(LabelText(PS.l_ObjectiveInfo), Ob);
 Me = None; if (PlayerOwner() != None) Me = PlayerOwner().PlayerReplicationInfo;
 Name = ""; if (Me != None) Name = Me.PlayerName;
 class'AAOChrome'.static.Draw(C, 19, X, Y, W, H);
 SolidA(C, X + 2, Y + 2, W - 4, RM(2.05) - 2, RGBA(30,53,48,255)); SolidA(C, X + 2, Y + RM(2.05) - 1, W - 4, 1, RGBA(63,95,82,255));
 DAC(C, "CURRENT MATCH STATS", X + RM(0.75), Y, RM(2.05), 22, RGBA(214,230,204,255), 1.3, 0.08);
 DAC(C, Caps(Name), X + RM(0.75) + WA("CURRENT MATCH STATS", 22, 1.3, 0.08) + RM(0.75), Y, RM(2.05), 22, cGold, 1.1, 0.08);
 DAR(C, "Resets when you leave. Saved to your Personnel Jacket at round end.", X + W - RM(0.75), Y, RM(2.05), 26, RGBA(207,220,198,255), 0.95);
 TY = Y + RM(2.05) + RM(0.8);
 // 4 tiles
 TW = (W - RM(1.6) - RM(0.6) * 3) / 4; TH = RM(4.5); if (bH820) TH = RM(3.9);
 for (I = 0; I < 4; I++)
 {
  TX = X + RM(0.8) + I * (TW + RM(0.6));
  TileA(C, TX, TY, TW, TH);
  if (I == 0) { DA(C, "TIME PLAYED", TX + RM(0.75), TY + RM(0.4), 22, RGBA(207,220,198,255), 0.95, 0.12); S = Tm[0]; if (S == "") S = "-"; DA(C, S, TX + RM(0.75), TY + RM(1.3), 31, RGBA(243,236,217,255), 0.95); if (Tm[1] != "") DA(C, "Alive " $ Tm[1], TX + RM(0.75), TY + TH - RM(0.35) - LHA(26, 0.95), 26, RGBA(207,220,198,255), 0.95); }
  if (I == 1) { DA(C, "ROUNDS", TX + RM(0.75), TY + RM(0.4), 22, RGBA(207,220,198,255), 0.95, 0.12); S = Rd[0]; if (S == "") S = "-"; DA(C, S, TX + RM(0.75), TY + RM(1.3), 31, RGBA(243,236,217,255), 0.95); DA(C, "Survived and won " $ Rd[1] $ ", survived and lost " $ Rd[2], TX + RM(0.75), TY + TH - RM(0.35) - LHA(26, 0.95), 26, RGBA(207,220,198,255), 0.95); }
  if (I == 2) { DA(C, "OBJECTIVES CAPTURED", TX + RM(0.75), TY + RM(0.4), 22, RGBA(207,220,198,255), 0.95, 0.12); S = Ob[0]; if (S == "") S = "-"; DA(C, S, TX + RM(0.75), TY + RM(1.3), 31, RGBA(163,191,107,255), 0.95); DA(C, "Deaths while capturing " $ Ob[1], TX + RM(0.75), TY + TH - RM(0.35) - LHA(26, 0.95), 26, RGBA(207,220,198,255), 0.95); }
  if (I == 3) { DA(C, "GRENADES", TX + RM(0.75), TY + RM(0.4), 22, RGBA(207,220,198,255), 0.95, 0.12); S = Gr[0] $ " / " $ Gr[1]; if (Gr[0] == "") S = "-"; DA(C, S, TX + RM(0.75), TY + RM(1.3), 31, RGBA(243,236,217,255), 0.95); DA(C, "Thrown / hit", TX + RM(0.75), TY + TH - RM(0.35) - LHA(26, 0.95), 26, RGBA(207,220,198,255), 0.95); }
 }
 TY += TH + RM(0.8);
 // your score this map
 if (Me != None)
 {
  TY += SecA(C, X + RM(0.8), TY, W - RM(1.6), "Your score this map") + RM(0.3);
  TW = (W - RM(1.6) - RM(0.5) * 6) / 7; TH = RM(2.9); if (bH820) TH = RM(2.5);
  for (I = 0; I < 7; I++)
  {
   TX = X + RM(0.8) + I * (TW + RM(0.5));
   TileA(C, TX, TY, TW, TH);
   Col = RGBA(243,236,217,255);
   if (I == 0) { S = "SCORE"; F = Me.Score_Total; Col = cGold; }
   if (I == 1) { S = "GOALS"; F = Me.Score_Objectives; }
   if (I == 2) { S = "LEADER"; F = Me.Score_Leadership; }
   if (I == 3) { S = "ENEMY"; F = Me.Score_Kills; }
   if (I == 4) { S = "KIA"; F = Me.Score_Deaths; }
   if (I == 5) { S = "ROE"; F = Me.Score_ROE; }
   if (I == 6) { S = "HONOR"; F = Me._iTrust; }
   if (F < 0 && I != 6) Col = RGBA(232,112,95,255);
   DA(C, S, TX + (TW - WA(S, 22, 0.9, 0.12)) / 2, TY + RM(0.35), 22, RGBA(207,220,198,255), 0.9, 0.12);
   DA(C, string(F), TX + (TW - WA(string(F), 31, 0.9)) / 2, TY + TH - RM(0.3) - LHA(31, 0.9), 31, Col, 0.9);
  }
  TY += TH + RM(0.8);
 }
 // accuracy by weapon
 TY += SecA(C, X + RM(0.8), TY, W - RM(1.6), "Accuracy by weapon") + RM(0.3);
 RW = W - RM(1.6); RH = RM(1.9); if (bH820) RH = RM(1.6);
 // owner 12 Nov 2026: the table and its columns (weapon group, fired, hit, accuracy) framed like the score table's
 TileA(C, X + RM(0.8), TY, RW, RH * 6);
 class'AAOChrome'.static.Draw(C, 23, X + RM(0.8), TY, RW * 0.46, RH);
 class'AAOChrome'.static.Draw(C, 23, X + RM(0.8) + RW * 0.46, TY, RW * 0.07, RH);
 class'AAOChrome'.static.Draw(C, 23, X + RM(0.8) + RW * 0.53, TY, RW * 0.06, RH);
 class'AAOChrome'.static.Draw(C, 23, X + RM(0.8) + RW * 0.59, TY, RW * 0.41, RH);
 DAC(C, "WEAPON GROUP", X + RM(1.5), TY, RH, 22, RGBA(207,220,198,255), 0.9, 0.12);
 DAR(C, "FIRED", X + RM(0.8) + RW * 0.52, TY, RH, 22, RGBA(207,220,198,255), 0.9, 0.12);
 DAR(C, "HIT", X + RM(0.8) + RW * 0.58, TY, RH, 22, RGBA(207,220,198,255), 0.9, 0.12);
 DAC(C, "ACCURACY", X + RM(0.8) + RW * 0.6, TY, RH, 22, RGBA(207,220,198,255), 0.9, 0.12);
 TY += RH;
 for (I = 0; I < 5; I++)
 {
  // stock order: SAW/RPK, M4/M16/AK, Pistol, Adv. Marksman, AT4/Jav/RPG; design order: M4, SAW, Pistol, Marksman, AT4
  Idx = I; if (I == 0) Idx = 1; if (I == 1) Idx = 0;
  F = int(Fired[Idx]); Hh = int(Hit[Idx]);
  if (I == 0) S = "M4 / M16 / AK"; if (I == 1) S = "SAW / RPK"; if (I == 2) S = "Pistol"; if (I == 3) S = "Adv. marksman"; if (I == 4) S = "AT4 / Javelin / RPG";
  if (F > 0) Col = RGBA(243,236,217,255); else Col = RGBA(143,169,136,200);
  SolidA(C, X + RM(0.8) + 1, TY, RW - 2, RH - 1, RGBA(168,198,156,15 + 10 * (I % 2)));
  DAC(C, S, X + RM(1.5), TY, RH, 23, Col, 1.0);
  DAR(C, string(F), X + RM(0.8) + RW * 0.52, TY, RH, 24, Col, 0.95);
  DAR(C, string(Hh), X + RM(0.8) + RW * 0.58, TY, RH, 24, Col, 0.95);
  BarW = RW * 0.33;
  SolidA(C, X + RM(0.8) + RW * 0.6, TY + RH / 2 - RM(0.12), BarW, RM(0.24), RGBA(63,95,82,160));
  if (F > 0)
  {
   Acc = FClamp(float(Hh) / float(F), 0, 1);
   SolidA(C, X + RM(0.8) + RW * 0.6, TY + RH / 2 - RM(0.12), BarW * Acc, RM(0.24), cGold);
   DAR(C, string(int(Acc * 100 + 0.5)) $ "%", X + RM(0.8) + RW - RM(0.7), TY, RH, 24, cGold, 0.95);
  }
  else DAR(C, "-", X + RM(0.8) + RW - RM(0.7), TY, RH, 24, Col, 0.95);
  TY += RH;
 }
}

function DrawHelpA(Canvas C, float X, float Y, float W, float H)
{
 local float TopH, C1, C2, C3, TY, RH, KX, KW, CX;
 local int I;
 local string S;
 TopH = H * 0.72;
 C1 = W * 0.48; C2 = W * 0.245; C3 = W - C1 - C2 - RM(1.2);
 // scoreboard columns
 class'AAOChrome'.static.Draw(C, 19, X, Y, C1, TopH);
 TY = Y + StripA(C, X, Y, C1, "Scoreboard columns") + RM(0.6);
 RH = FMin(RM(1.75), (TopH - RM(3)) / 8);
 for (I = 0; I < 8; I++)
 {
  DAC(C, HelpCol[I], X + RM(0.9), TY, RH, 22, RGBA(214,230,204,255), 1.0, 0.1);
  DAC(C, FitA(HelpColText[I], C1 - RM(6.5), 23, 0.95), X + RM(5.6), TY, RH, 23, RGBA(219,230,211,255), 0.95);
  TY += RH;
 }
 // icons
 CX = X + C1 + RM(0.6);
 class'AAOChrome'.static.Draw(C, 19, CX, Y, C2, TopH);
 TY = Y + StripA(C, CX, Y, C2, "Icons") + RM(0.5);
 RH = FMin(RM(1.6), (TopH - RM(2.8)) / 13);
 for (I = 0; I < 13; I++)
 {
  if (HelpIcon[I] == -2) DrawGroupTex(C, int(HelpIconText[I]), CX + RM(0.9), TY + (RH - RM(1.0)) / 2, RM(1.0));
  else if (HelpIcon[I] >= 0) class'AAOIcons'.static.Draw(C, HelpIcon[I], CX + RM(0.9), TY + (RH - RM(1.0)) / 2, RM(1.0), RM(1.0), HelpIconCol[I], HelpIconCol[I].A > 0);
  else DAC(C, HelpIconText[I], CX + RM(0.9), TY, RH, 28, RGBA(214,230,204,255), 1.0);
  DAC(C, HelpIconName[I], CX + RM(2.6), TY, RH, 23, RGBA(219,230,211,255), 0.95);
  TY += RH;
 }
 // ranks
 CX = X + C1 + C2 + RM(1.2);
 class'AAOChrome'.static.Draw(C, 19, CX, Y, C3, TopH);
 TY = Y + StripA(C, CX, Y, C3, "Ranks (honor)") + RM(0.4);
 RH = FMin(RM(1.5), (TopH - RM(3.6)) / 13);
 for (I = 0; I < 13; I++)
 {
  DrawRankTex(C, I, CX + RM(0.9), TY + (RH - RM(1.05)) / 2, RM(1.05));
  DAC(C, RankName[I], CX + RM(2.5), TY, RH, 23, RGBA(219,230,211,255), 0.92);
  DAR(C, string(RankHonor[I]), CX + C3 - RM(0.9), TY, RH, 24, RGBA(159,199,217,255), 0.9);
  TY += RH;
 }
 WrapA(C, "Honor grows from score on honor-enabled servers.", CX + RM(0.9), TY + RM(0.2), C3 - RM(1.8), 26, RGBA(207,220,198,255), 0.95);
 // keys
 TY = Y + TopH + RM(0.6);
 class'AAOChrome'.static.Draw(C, 19, X, TY, W, Y + H - TY);
 TY += StripA(C, X, TY, W, "Keys") + RM(0.6);
 KW = (W - RM(1.8)) / 4;
 RH = FMin(RM(1.9), (Y + H - TY - RM(0.4)) / 3);
 for (I = 0; I < 12; I++)
 {
  KX = X + RM(0.9) + (I % 4) * KW;
  S = HelpKey[I];
  SolidA(C, KX, TY + (I / 4) * RH + (RH - RM(1.4)) / 2, FMax(RM(1.4), WA(S, 28, 1.0) + RM(0.7)), RM(1.4), RGBA(30,53,48,255));
  class'AAOChrome'.static.Draw(C, 28, KX, TY + (I / 4) * RH + (RH - RM(1.4)) / 2, FMax(RM(1.4), WA(S, 28, 1.0) + RM(0.7)), RM(1.4), true, RGBA(63,95,82,255));
  DAC(C, S, KX + (FMax(RM(1.4), WA(S, 28, 1.0) + RM(0.7)) - WA(S, 28, 1.0)) / 2, TY + (I / 4) * RH + (RH - RM(1.4)) / 2, RM(1.4), 28, RGBA(214,230,204,255), 1.0);
  DAC(C, HelpKeyText[I], KX + RM(2.6), TY + (I / 4) * RH, RH, 23, RGBA(219,230,211,255), 0.95);
 }
}
function DrawRankTex(Canvas C, int R, float X, float Y, float S)
{
 local Texture Icon;
 Icon = RankTex[R];
 if (Icon == None) return;
 if (RankBlend[R] == None)
 {
  RankBlend[R] = new class'FinalBlend';
  RankBlend[R].Material = Icon;
  RankBlend[R].FrameBufferBlending = FB_AlphaBlend;
  RankBlend[R].ZWrite = false; RankBlend[R].ZTest = false;
 }
 C.Style = 1; C.DrawColor = RGBA(255,255,255,255);
 C.SetPos(X, Y); C.DrawTile(RankBlend[R], S, S, 0, 0, Icon.USize, Icon.VSize);
}

// ---- TRACKER tab (owner 13 Nov 2026: "wbudowany profil trackera z lista rankingowa i przegladaniem wszystkich profili
// ... nowa zakladka TRACKER w zlotym przycisku na koncu zaraz po HELP ... live ranking polaczony z naszym trackerem";
// round 2: "players, clans i PAC (anty cheat) ... K/D w kolorach jak w trackerze ... kolumny jak tabela score ...
// profil w ukladzie jak nasz tracker, z awatarem") ----
// The tab is added to the menu's own tab bar after the stock ones (EnsureTrackerTab); its panel (AAOTrackerTab) passes
// the draw and the clicks here. Data: the menu asks through "mutate aao trk <n> ..." (AAOBootstrap -> AAOTrackerLink),
// the game server answers from the launcher backend's tracker into this player's AAOTrackerLink (game-tracker.mjs,
// which also lists the questions and the row formats). Head letters: L players, C clans, A anti-cheat search,
// P a player's jacket (field 13 = the tab its rows belong to), K a clan, E no answer.
function EnsureTrackerTab()
{
 local int I;
 local AAOMenuStyle S;
 local GUITabControl TC;
 if (StyledPage == None || StyledPage.c_Tabs == None || Skin != 1) return;
 TC = StyledPage.c_Tabs;
 if (TrackerTab != None)
 {
  for (I = 0; I < TC.TabStack.Length; I++) if (TC.TabStack[I].MyPanel == TrackerTab) return;
  TrackerTab = None;
 }
 for (I = 0; I < TC.TabStack.Length; I++)
  if (AAOTrackerTab(TC.TabStack[I].MyPanel) != None) { TrackerTab = AAOTrackerTab(TC.TabStack[I].MyPanel); TrackerTab.Score = self; return; }
 if (TC.TabStack.Length == 0 || TrackerTabPage == StyledPage) return;
 TrackerTabPage = StyledPage;   // one try per menu page
 TrackerTab = AAOTrackerTab(TC.AddTab("Tracker", "AAO285UI.AAOTrackerTab",, "Tracker: live ranking and player profiles."));
 if (TrackerTab == None) { Log("AAO tracker: tab not added"); return; }
 TrackerTab.Score = self;
 I = TC.TabStack.Length - 1;
 S = new class'AAOMenuStyle';
 S.Skin = Skin; S.Role = 1; S.bGoldTab = true;
 S.Configure(Controller);
 S.TabControl = TC; S.TabButton = TC.TabStack[I];
 TC.TabStack[I].Style = S;
 TabFontBucket = -1;
 Log("AAO tracker: tab added");
}
function float TrkNow()
{
 if (PlayerOwner() == None || PlayerOwner().Level == None) return 0;
 return PlayerOwner().Level.TimeSeconds;
}
function int TrkSplit(string S, out string V[20])
{
 local int N, P;
 for (N = 0; N < 20; N++) V[N] = "";
 N = 0;
 while (N < 20)
 {
  P = InStr(S, "|");
  if (P < 0) { V[N] = S; N++; break; }
  V[N] = Left(S, P); S = Mid(S, P + 1); N++;
 }
 return N;
}
// "50,7,3/24,5" -> part N
function string TrkPart(string S, int N)
{
 local int P;
 while (N > 0) { P = InStr(S, ","); if (P < 0) return ""; S = Mid(S, P + 1); N--; }
 P = InStr(S, ",");
 if (P >= 0) S = Left(S, P);
 return S;
}
// 12345 -> "12,345"
function string Thou(int N)
{
 local string S, R;
 local bool bNeg;
 if (N < 0) { bNeg = true; N = -N; }
 S = string(N); R = "";
 while (Len(S) > 3) { R = "," $ Right(S, 3) $ R; S = Left(S, Len(S) - 3); }
 R = S $ R;
 if (bNeg) R = "-" $ R;
 return R;
}
function TrkRequest(optional float Delay)
{
 local float T;
 T = TrkNow() + Delay;
 if (TrkAskedAt > 0 && T < TrkAskedAt + 0.35 && TrkNow() >= TrkAskedAt) T = TrkAskedAt + 0.35;
 TrkSendAt = T;
 bTrkWaiting = true;
}
function TrkSend()
{
 local string S;
 if (PlayerOwner() == None) return;
 if (TrkAsk <= 0) TrkAsk = 1 + Rand(20000);
 TrkAsk++;
 if (TrkView == 1) S = "p " $ TrkTabKey[TrkTab] $ " " $ TrkPPage $ " " $ TrkName;
 else if (TrkView == 2) S = "k " $ TrkPPage $ " " $ TrkClan;
 else if (TrkMode == 2) S = "a " $ TrkPage $ " " $ TrkQ;
 else if (TrkMode == 1) S = "c " $ TrkPage $ " " $ TrkPeriod $ " " $ TrkQ;
 else S = "l " $ TrkPage $ " " $ TrkPeriod $ " " $ TrkQ;
 PlayerOwner().Mutate("aao trk " $ TrkAsk $ " " $ S);
 TrkAskedAt = TrkNow();
 TrkSendAt = 0;
}
// questions out, complete answers in (once a frame while the tab is drawn)
function TrkPump()
{
 local AAOTrackerLink L;
 local int I;
 local float Now;
 Now = TrkNow();
 if (TrkAskedAt > Now + 1) { TrkAskedAt = 0; TrkNextLive = 0; }   // a new map: the level clock started again
 if (TrkAsk == 0 && TrkSendAt == 0) { TrkPage = 1; TrkRequest(); }
 if (TrkSendAt > 0 && Now >= TrkSendAt) TrkSend();
 if (TrkLink == None && PlayerOwner() != None)
  foreach PlayerOwner().DynamicActors(class'AAOTrackerLink', L) { TrkLink = L; break; }
 if (TrkLink != None && TrkAsk > 0 && TrkLink.Serial == TrkAsk && TrkShown != TrkAsk)
 {
  TrkHead = TrkLink.Head;
  for (I = 0; I < 22; I++) TrkRow[I] = TrkLink.Rows[I];
  TrkShown = TrkAsk;
  bTrkWaiting = false;
  TrkNextLive = Now + 20;
 }
 // live: the same question again every 20 seconds while the tab is open
 if (!bTrkWaiting && TrkSendAt == 0 && TrkNextLive > 0 && Now >= TrkNextLive) { TrkNextLive = 0; TrkRequest(); }
 // no answer for 8 seconds: ask again (a lost question, a server that was busy)
 if (bTrkWaiting && TrkSendAt == 0 && TrkAskedAt > 0 && Now - TrkAskedAt > 8) { TrkTries++; if (TrkTries < 4) TrkRequest(); else bTrkWaiting = false; }
}
function TrkHit(float L, float T, float W, float H, int Act)
{
 if (THitN >= 48) return;
 THitL[THitN] = L; THitT[THitN] = T; THitR[THitN] = L + W; THitB[THitN] = T + H; THitAct[THitN] = Act; THitN++;
}
function bool TrkOver(float L, float T, float W, float H)
{
 return Controller != None && Controller.MouseX >= L && Controller.MouseX <= L + W && Controller.MouseY >= T && Controller.MouseY <= T + H;
}
// Kind 0 green, 1 chosen (gold), 2 disabled, 3 gold action
function float TrkBtn(Canvas C, float X, float Y, float H, string Label, int Kind, int Act, optional float FixedW)
{
 local float W, TW;
 local int Pal;
 local color Ink;
 Label = Caps(Label);
 TW = WA(Label, 27, 0.82, 0.1);
 W = TW + RM(1.5);
 if (FixedW > 0) W = FixedW;
 Pal = 23; Ink = RGBA(214,230,204,255);
 if (Kind != 2 && TrkOver(X, Y, W, H)) Pal = 24;
 if (Kind == 1) { Pal = 25; Ink = cGold; }
 if (Kind == 2) Ink = RGBA(143,169,136,120);
 if (Kind == 3) { Pal = 32; if (TrkOver(X, Y, W, H)) Pal = 33; Ink = RGBA(24,18,4,255); }
 class'AAOChrome'.static.Draw(C, Pal, X, Y, W, H);
 if (Kind == 1) SolidA(C, X + 1, Y + H - 3, W - 2, 2, cGold);
 DAC(C, Label, X + (W - TW) / 2, Y, H, 27, Ink, 0.82, 0.1);
 if (Act > 0 && Kind != 2) TrkHit(X, Y, W, H, Act);
 return W;
}
function float TrkBtnW(string Label) { return WA(Caps(Label), 27, 0.82, 0.1) + RM(1.5); }
// ---- K/D in the tracker's colours (tracker-ui.css .kd-low / .kd-mid / .kd-good / .kd-top): red under 1, orange under
// 1.7, light green under 2, green from 2 ----
function int KDTier(int K, int D)
{
 local float V;
 if (K < 0 || D < 0) return 0;
 if (D > 0) V = float(K) / float(D); else V = K;
 if (V < 1) return 1;
 if (V < 1.7) return 2;
 if (V < 2) return 3;
 return 4;
}
function int ToneTier(string T)
{
 if (T == "l") return 1; if (T == "m") return 2; if (T == "g") return 3; if (T == "t") return 4;
 return 0;
}
function color KDInk(int Tier)
{
 if (Tier == 1) return RGBA(255,138,128,255);
 if (Tier == 2) return RGBA(246,179,77,255);
 if (Tier == 3) return RGBA(205,235,139,255);
 if (Tier == 4) return RGBA(126,240,160,255);
 return RGBA(143,169,136,255);
}
// the chip: tinted box, border and number in the tier's colour, centred on CX
function TrkChip(Canvas C, string S, int Tier, float CX, float Y, float H, optional float MinW)
{
 local float W, CH;
 local color Back, Edge;
 W = FMax(RM(3.3), WA(S, 24, 1.0) + RM(1.0));
 if (MinW > 0) W = FMax(MinW, WA(S, 24, 1.0) + RM(1.0));
 CH = FMin(RM(1.4), H - 4);
 if (Tier <= 0) { DAC(C, S, CX - WA(S, 24, 1.0) / 2, Y, H, 24, KDInk(0), 1.0); return; }
 if (Tier == 1) { Back = RGBA(229,83,75,41); Edge = RGBA(229,83,75,115); }
 else if (Tier == 2) { Back = RGBA(232,163,61,38); Edge = RGBA(232,163,61,115); }
 else if (Tier == 3) { Back = RGBA(182,217,108,38); Edge = RGBA(182,217,108,128); }
 else { Back = RGBA(60,200,110,46); Edge = RGBA(80,220,130,153); }
 SolidA(C, CX - W / 2, Y + (H - CH) / 2, W, CH, Back);
 OutlineA(C, CX - W / 2, Y + (H - CH) / 2, W, CH, Edge);
 DAC(C, S, CX - WA(S, 24, 1.0) / 2, Y, H, 24, KDInk(Tier), 1.0);
}
// anti-cheat status: clean blue, cheater red, linked orange (the site's pac-chip)
function TrkPacChip(Canvas C, string St, float CX, float Y, float H, optional bool bBig)
{
 local string S;
 local color Ink;
 local float W, CH, Mul;
 S = "CLEAN"; Ink = RGBA(121,180,242,255);
 if (St == "cheater") { S = "CHEATER"; Ink = RGBA(255,138,128,255); }
 if (St == "linked") { S = "LINKED"; Ink = RGBA(246,179,77,255); }
 Mul = 1.0; if (bBig) Mul = 1.3;
 W = WA(S, 22, Mul, 0.1) + RM(1.2); CH = FMin(RM(1.4) * Mul, H - 4);
 SolidA(C, CX - W / 2, Y + (H - CH) / 2, W, CH, RGBA(Ink.R, Ink.G, Ink.B, 40));
 OutlineA(C, CX - W / 2, Y + (H - CH) / 2, W, CH, RGBA(Ink.R, Ink.G, Ink.B, 130));
 DAC(C, S, CX - WA(S, 22, Mul, 0.1) / 2, Y, H, 22, Ink, Mul, 0.1);
}
// ---- tables laid out like the Score table: a bevelled header cell per column with a gap, values centred ----
function TrkLayout(float X, float W, int N)
{
 local int I;
 local float Sum, PX;
 TCN = N;
 for (I = 0; I < N; I++) Sum += TCWt[I];
 PX = X;
 for (I = 0; I < N; I++) { TCX[I] = PX; TCW[I] = W * TCWt[I] / Sum; PX += TCW[I]; }
}
function TrkHeadRow(Canvas C, float Y, float H)
{
 local int I;
 local float L, R, G;
 G = GridGap();
 for (I = 0; I < TCN; I++)
 {
  L = TCX[I]; R = TCX[I] + TCW[I];
  if (I > 0) L += float(int(G / 2));
  if (I < TCN - 1) R -= G - float(int(G / 2));
  class'AAOChrome'.static.Draw(C, 23, L, Y, R - L, H);
  OutlineA(C, L, Y, R - L, H, Khaki());
  DAC(C, TCName[I], (L + R - WA(TCName[I], 22, 1, ColTrack())) / 2, Y, H, 22, cColHead, 1, ColTrack());
 }
}
function TCell(Canvas C, string S, int I, float Y, float H, int Face, color Col, optional float Mul)
{
 if (Mul <= 0) Mul = 1;
 DAC(C, S, TCX[I] + (TCW[I] - WA(S, Face, Mul)) / 2, Y, H, Face, Col, Mul);
}
function TCellL(Canvas C, string S, int I, float Y, float H, int Face, color Col, optional float Mul)
{
 if (Mul <= 0) Mul = 1;
 DAC(C, FitA(S, TCW[I] - RM(1.0), Face, Mul), TCX[I] + RM(0.6), Y, H, Face, Col, Mul);
}
// a row's ground: your own row gold, hover, every second row tinted, a thin line under it; Act > 0 = clickable
function TrkRowBack(Canvas C, float X, float Y, float W, float H, int I, bool bMine, int Act)
{
 if (bMine) { SolidA(C, X + 1, Y, W - 2, H - 1, cMine); SolidA(C, X + 1, Y, 3, H - 1, cGold); }
 else if (Act > 0 && TrkOver(X, Y, W, H - 1)) SolidA(C, X + 1, Y, W - 2, H - 1, cHover);
 else if (I % 2 == 1) SolidA(C, X + 1, Y, W - 2, H - 1, RGBA(168,198,156,13));
 SolidA(C, X + 1, Y + H - 1, W - 2, 1, RGBA(106,104,78,70));
 if (Act > 0) TrkHit(X, Y, W, H - 1, Act);
}
function TrkStatusC(Canvas C, int St, float CX, float Y, float H)
{
 local string S;
 local color Ink;
 local float W, D;
 S = "OFFLINE"; Ink = RGBA(143,169,136,150);
 if (St == 1) { S = "ONLINE"; Ink = RGBA(163,191,107,255); }
 if (St == 2) { S = "IN GAME"; Ink = cGold; }
 D = RM(0.45);
 W = WA(S, 22, 0.95, 0.1) + D + RM(0.4);
 SolidA(C, CX - W / 2, Y + (H - D) / 2, D, D, Ink);
 DAC(C, S, CX - W / 2 + D + RM(0.4), Y, H, 22, Ink, 0.95, 0.1);
}
function TrkMessage(Canvas C, float X, float Y, float W, float H)
{
 local string S, V[20];
 TrkSplit(TrkHead, V);
 if (V[0] == "E" && !bTrkWaiting) S = V[1];
 else if (bTrkWaiting && TrkNow() - TrkAskedAt < 3) S = "Loading the tracker...";
 else if (bTrkWaiting) S = "Waiting for the tracker...";
 else if (TrkShown == 0) S = "The tracker does not answer on this server.";
 else S = "Loading the tracker...";
 DAC(C, S, X + (W - WA(S, 23, 1.1)) / 2, Y, H, 23, RGBA(207,220,198,255), 1.1);
}
function TrkNote(Canvas C, string S, float X, float Y, float W, float H)
{
 DAC(C, S, X + (W - WA(S, 23, 1.05)) / 2, Y, H, 23, RGBA(143,169,136,255), 1.05);
}
function bool DrawTrackerTab(Canvas C, AAOTrackerTab P)
{
 local float X, Y, W, H;
 local byte OldStyle;
 local color OldColor;
 local Plane OldModulate;
 if (Skin != 1) return false;
 SetupScale(C);
 CanvasRef = C;
 OldStyle = C.Style; OldColor = C.DrawColor; OldModulate = C.ColorModulate;
 C.ColorModulate.X = 1; C.ColorModulate.Y = 1; C.ColorModulate.Z = 1; C.ColorModulate.W = 1; C.Style = 1;
 X = RM(0.75); W = C.SizeX - 2 * RM(0.75); Y = FrameTopA(); H = FrameBottomA() - Y;
 if (H < RM(12)) { Y = P.ActualTop(); H = P.ActualHeight(); }
 class'AAOChrome'.static.Draw(C, 18, X, Y, W, H);
 X += RM(0.6); W -= RM(1.2); Y += RM(0.6); H -= RM(1.2);
 TrkPump();
 THitN = 0;
 TrkSearchW = 0;
 if (TrkView == 1) DrawTrkProfile(C, X, Y, W, H);
 else if (TrkView == 2) DrawTrkClan(C, X, Y, W, H);
 else DrawTrkList(C, X, Y, W, H);
 // the native search box sits where the list drew its field
 if (P.Search != None && P.ActualWidth() > 0 && P.ActualHeight() > 0)
 {
  if (TrkSearchW > 0)
  {
   P.Search.bBoundToParent = true; P.Search.bScaleToParent = true;
   P.Search.WinLeft = (TrkSearchL - P.ActualLeft()) / P.ActualWidth(); P.Search.WinTop = (TrkSearchT - P.ActualTop()) / P.ActualHeight();
   P.Search.WinWidth = TrkSearchW / P.ActualWidth(); P.Search.WinHeight = TrkSearchH / P.ActualHeight();
   P.Search.bVisible = true; P.Search.bAcceptsInput = true;
  }
  else { P.Search.bVisible = false; P.Search.bAcceptsInput = false; }
 }
 C.Style = OldStyle; C.DrawColor = OldColor; C.ColorModulate = OldModulate;
 return true;
}
// Players / Clans / PAC (anti-cheat): one tool row (what, period, search, pages), one table
function DrawTrkList(Canvas C, float X, float Y, float W, float H)
{
 local string V[20], R[20], S, Want;
 local int I, Pages, Count, MePos, Place, Honor, K, D;
 local float TY, BH, BX, RX, RH, HH, IX, IW, NameX, NameW;
 local color Ink;
 local bool bList, bMine;
 class'AAOChrome'.static.Draw(C, 19, X, Y, W, H);
 TrkSplit(TrkHead, V);
 Want = "L"; if (TrkMode == 1) Want = "C"; if (TrkMode == 2) Want = "A";
 bList = V[0] == Want;
 S = "";
 if (bList)
 {
  Pages = Max(1, int(V[2])); Count = int(V[3]);
  if (TrkMode == 0) { MePos = int(V[6]); S = Thou(int(V[4])) $ " SOLDIERS    " $ Thou(int(V[5])) $ " KILLS"; }
  else if (TrkMode == 1) S = Thou(int(V[4])) $ " CLANS";
  else if (Count >= 0) S = Thou(Count) $ " FOUND";
 }
 TY = Y + StripA(C, X, Y, W, "Tracker", TrkModeSub[TrkMode], S, cGold);
 BH = RM(1.7); if (bH820) BH = RM(1.5);
 TY += RM(0.55);
 BX = X + RM(0.9);
 // Players / Clans (owner 13 Nov: the PAC search is not in the list; a jacket keeps its Anti-cheat tab)
 for (I = 0; I < 2; I++)
 {
  K = 0; if (I == TrkMode) K = 1;
  BX += TrkBtn(C, BX, TY, BH, TrkModeName[I], K, 13 + I) + 1;
 }
 BX += RM(0.9);
 if (TrkMode != 2)
 {
  for (I = 0; I < 3; I++)
  {
   K = 0; if (I == TrkPeriod) K = 1;
   BX += TrkBtn(C, BX, TY, BH, TrkPeriodName[I], K, 10 + I) + 1;
  }
  BX += RM(0.9);
 }
 if (!bW1100) { DAC(C, "SEARCH", BX, TY, BH, 22, RGBA(143,169,136,255), 0.95, 0.1); BX += WA("SEARCH", 22, 0.95, 0.1) + RM(0.6); }
 TrkSearchL = BX; TrkSearchT = TY; TrkSearchW = RM(12); TrkSearchH = BH;
 if (bW1100) TrkSearchW = RM(7);
 BX += TrkSearchW + RM(0.6);
 if (TrkQ != "") BX += TrkBtn(C, BX, TY, BH, "Clear", 0, 23) + RM(0.6);
 RX = X + W - RM(0.9);
 if (bList && Count >= 0)
 {
  K = 0; if (TrkPage >= Pages) K = 2;
  RX -= TrkBtnW("Next"); TrkBtn(C, RX, TY, BH, "Next", K, 22);
  S = "PAGE " $ int(V[1]) $ " / " $ Pages;
  RX -= WA(S, 22, 1.0, 0.1) + RM(0.9);
  DAC(C, S, RX, TY, BH, 22, RGBA(219,230,211,255), 1.0, 0.1);
  K = 0; if (TrkPage <= 1) K = 2;
  RX -= TrkBtnW("Prev") + RM(0.9); TrkBtn(C, RX, TY, BH, "Prev", K, 21);
  if (MePos > 0)
  {
   S = "My place #" $ Thou(MePos);
   RX -= TrkBtnW(S) + RM(1.2); TrkBtn(C, RX, TY, BH, S, 3, 20);
  }
 }
 TY += BH + RM(0.55);
 IX = X + RM(0.9); IW = W - RM(1.8);
 HH = HeadBarH();
 if (TrkMode == 0)
 {
  TCWt[0]=0.7; TCWt[1]=0.8; TCWt[2]=3.6; TCWt[3]=1.1; TCWt[4]=1.3; TCWt[5]=1.2; TCWt[6]=1.2; TCWt[7]=1.2; TCWt[8]=1.1; TCWt[9]=1.4;
  TCName[0]="#"; TCName[1]="RANK"; TCName[2]="PLAYER NAME"; TCName[3]="HONOR"; TCName[4]="SCORE"; TCName[5]="KILLS"; TCName[6]="DEATHS"; TCName[7]="K/D"; TCName[8]="HOURS"; TCName[9]="STATUS";
  TrkLayout(IX, IW, 10);
 }
 else if (TrkMode == 1)
 {
  TCWt[0]=0.7; TCWt[1]=1.2; TCWt[2]=3.2; TCWt[3]=1.1; TCWt[4]=1.2; TCWt[5]=1.3; TCWt[6]=1.2; TCWt[7]=1.2; TCWt[8]=1.2; TCWt[9]=1.1; TCWt[10]=1.1;
  TCName[0]="#"; TCName[1]="TAG"; TCName[2]="CLAN"; TCName[3]="MEMBERS"; TCName[4]="AVG HONOR"; TCName[5]="SCORE"; TCName[6]="KILLS"; TCName[7]="DEATHS"; TCName[8]="K/D"; TCName[9]="HOURS"; TCName[10]="ONLINE";
  TrkLayout(IX, IW, 11);
 }
 else
 {
  TCWt[0]=3.4; TCWt[1]=1.6; TCWt[2]=1.6; TCWt[3]=2.2;
  TCName[0]="PLAYER NAME"; TCName[1]="PAC GUID"; TCName[2]="STATUS"; TCName[3]="BAN";
  TrkLayout(IX, IW, 4);
 }
 TrkHeadRow(C, TY, HH);
 TY += HH + 2;
 RH = FMin(RM(2.1), (Y + H - RM(0.7) - TY) / 20);
 TileA(C, IX, TY, IW, RH * 20);
 for (I = 0; I < 22; I++) TrkRowName[I] = "";
 if (!bList) { TrkMessage(C, IX, TY, IW, RH * 20); return; }
 if (TrkMode == 2 && Count < 0)
 {
  TrkNote(C, "Type at least two letters of a name, a PAC GUID or its last 8 characters.", IX, TY, IW, RH * 6);
  TrkPacChip(C, "clean", IX + IW * 0.5 - RM(11), TY + RH * 4, RH); DAC(C, "no anti-cheat ban", IX + IW * 0.5 - RM(8.6), TY + RH * 4, RH, 23, RGBA(143,169,136,255), 0.95);
  TrkPacChip(C, "cheater", IX + IW * 0.5 - RM(11), TY + RH * 5, RH); DAC(C, "banned by PAC for cheating", IX + IW * 0.5 - RM(8.6), TY + RH * 5, RH, 23, RGBA(143,169,136,255), 0.95);
  TrkPacChip(C, "linked", IX + IW * 0.5 - RM(11), TY + RH * 6, RH); DAC(C, "shares a machine or address with a cheater", IX + IW * 0.5 - RM(8.6), TY + RH * 6, RH, 23, RGBA(143,169,136,255), 0.95);
  return;
 }
 if (Count == 0) { S = "No soldier found."; if (TrkMode == 1) S = "No clan found."; TrkNote(C, S, IX, TY, IW, RH * 20); return; }
 for (I = 0; I < 20; I++)
 {
  if (TrkRow[I] == "") { TY += RH; continue; }
  TrkSplit(TrkRow[I], R);
  if (TrkMode == 0)
  {
   Place = int(R[0]); Honor = int(R[3]); K = int(R[5]); D = int(R[6]);
   bMine = MePos > 0 && Place == MePos;
   TrkRowBack(C, IX, TY, IW, RH, I, bMine, 100 + I);
   Ink = RGBA(219,230,211,255);
   if (Place == 1) Ink = RGBA(236,196,72,255); else if (Place == 2) Ink = RGBA(200,206,212,255); else if (Place == 3) Ink = RGBA(205,140,84,255);
   TCell(C, string(Place), 0, TY, RH, 24, Ink);
   DrawRankTex(C, RankOf(Honor), TCX[1] + (TCW[1] - FMin(RM(1.35), RH - 4)) / 2, TY + (RH - FMin(RM(1.35), RH - 4)) / 2, FMin(RM(1.35), RH - 4));
   NameX = TCX[2] + RM(0.8); NameW = TCW[2] - RM(1.4);
   if (class'AAOFlags'.static.Draw(C, R[2], NameX, TY + (RH - RM(0.8)) / 2, 255, RM(1.15), RM(0.8))) { NameX += RM(1.6); NameW -= RM(1.6); }
   Ink = cText; if (bMine) Ink = cGold;
   S = FitA(R[1], NameW - RM(4), 23, 1.05);
   DAC(C, S, NameX, TY, RH, 23, Ink, 1.05);
   if (R[9] != "") DAC(C, "[" $ R[9] $ "]", NameX + WA(S, 23, 1.05) + RM(0.5), TY, RH, 22, RGBA(143,169,136,255), 1.0, 0.06);
   TCell(C, R[3], 3, TY, RH, 24, cHonor);
   TCell(C, Thou(int(R[4])), 4, TY, RH, 24, cScoreValue);
   TCell(C, Thou(K), 5, TY, RH, 24, RGBA(219,230,211,255));
   TCell(C, Thou(D), 6, TY, RH, 24, RGBA(219,230,211,255));
   TrkChip(C, KD(K, D), KDTier(K, D), TCX[7] + TCW[7] / 2, TY, RH);
   TCell(C, R[7], 8, TY, RH, 24, RGBA(219,230,211,255));
   TrkStatusC(C, int(R[8]), TCX[9] + TCW[9] / 2, TY, RH);
   TrkRowName[I] = R[1];
  }
  else if (TrkMode == 1)
  {
   Place = int(R[0]); K = int(R[7]); D = int(R[8]);
   TrkRowBack(C, IX, TY, IW, RH, I, false, 100 + I);
   Ink = RGBA(219,230,211,255);
   if (Place == 1) Ink = RGBA(236,196,72,255); else if (Place == 2) Ink = RGBA(200,206,212,255); else if (Place == 3) Ink = RGBA(205,140,84,255);
   TCell(C, string(Place), 0, TY, RH, 24, Ink);
   TCell(C, "[" $ R[1] $ "]", 1, TY, RH, 23, cGold, 1.05);
   NameX = TCX[2] + RM(0.8); NameW = TCW[2] - RM(1.4);
   // the clan's own logo (when it has one), then the flag
   if (Pic(2 + I).Draw(C, 1, R[1], NameX, TY + (RH - FMin(RM(1.5), RH - 4)) / 2, FMin(RM(1.5), RH - 4), FMin(RM(1.5), RH - 4))) { NameX += RM(2.0); NameW -= RM(2.0); }
   if (class'AAOFlags'.static.Draw(C, R[3], NameX, TY + (RH - RM(0.8)) / 2, 255, RM(1.15), RM(0.8))) { NameX += RM(1.6); NameW -= RM(1.6); }
   DAC(C, FitA(R[2], NameW, 23, 1.05), NameX, TY, RH, 23, cText, 1.05);
   TCell(C, R[4], 3, TY, RH, 24, RGBA(219,230,211,255));
   TCell(C, R[5], 4, TY, RH, 24, cHonor);
   TCell(C, Thou(int(R[6])), 5, TY, RH, 24, cScoreValue);
   TCell(C, Thou(K), 6, TY, RH, 24, RGBA(219,230,211,255));
   TCell(C, Thou(D), 7, TY, RH, 24, RGBA(219,230,211,255));
   TrkChip(C, KD(K, D), KDTier(K, D), TCX[8] + TCW[8] / 2, TY, RH);
   TCell(C, R[9], 9, TY, RH, 24, RGBA(219,230,211,255));
   Ink = RGBA(143,169,136,150); if (int(R[10]) > 0) Ink = RGBA(163,191,107,255);
   TCell(C, R[10], 10, TY, RH, 24, Ink);
   TrkRowName[I] = R[1];
  }
  else
  {
   TrkRowBack(C, IX, TY, IW, RH, I, false, 100 + I);
   TCellL(C, R[0], 0, TY, RH, 23, cText, 1.05);
   TCell(C, R[1], 1, TY, RH, 24, RGBA(207,220,198,255));
   TrkPacChip(C, R[2], TCX[2] + TCW[2] / 2, TY, RH);
   if (R[3] == "1") TCell(C, "BANNED", 3, TY, RH, 22, RGBA(255,138,128,255), 1.0);
   else TCell(C, "-", 3, TY, RH, 24, RGBA(143,169,136,150));
   TrkRowName[I] = R[0];
  }
  TY += RH;
 }
}
function TrkTile(Canvas C, float X, float Y, float W, float H, string Value, string Label, optional color Ink)
{
 if (Ink.A == 0) Ink = cText;
 TileA(C, X, Y, W, H);
 DAC(C, FitA(Value, W - RM(1.2), 31, 1.0), X + RM(0.7), Y + H * 0.08, H * 0.56, 31, Ink, 1.0);
 DAC(C, Caps(Label), X + RM(0.7), Y + H * 0.60, H * 0.32, 22, RGBA(143,169,136,255), 0.95, 0.1);
}
// a small caption with its value under... beside it: "IN SERVICE SINCE  2023-08-06"
function TrkFact(Canvas C, string Label, string Value, float X, float Y, float H)
{
 DAC(C, Caps(Label), X, Y, H * 0.42, 22, RGBA(143,169,136,255), 0.85, 0.1);
 DAC(C, Value, X, Y + H * 0.40, H * 0.6, 23, RGBA(232,238,224,255), 0.98);
}
function float TrkTag(Canvas C, string Label, float X, float Y, float H, color Ink)
{
 local float W, BH;
 BH = RM(1.25);
 W = WA(Label, 22, 1.0, 0.1) + RM(0.9);
 SolidA(C, X, Y + (H - BH) / 2, W, BH, RGBA(Ink.R, Ink.G, Ink.B, 36));
 OutlineA(C, X, Y + (H - BH) / 2, W, BH, RGBA(Ink.R, Ink.G, Ink.B, 120));
 DAC(C, Label, X + RM(0.45), Y + (H - BH) / 2, BH, 22, Ink, 1.0, 0.1);
 return W + RM(0.4);
}
// a number over its caption, centred on CX (the mode cards)
function TrkPair(Canvas C, string Value, string Label, float CX, float Y, float H, optional color Ink)
{
 if (Ink.A == 0) Ink = cText;
 DAC(C, Value, CX - WA(Value, 24, 1.15) / 2, Y, H * 0.58, 24, Ink, 1.15);
 DAC(C, Caps(Label), CX - WA(Caps(Label), 22, 0.9, 0.1) / 2, Y + H * 0.56, H * 0.4, 22, RGBA(143,169,136,255), 0.9, 0.1);
}
// The jacket, laid out like the site's (tracker-ui.mjs renderJacket): back, the ID card (avatar with the flag on its
// corner, name, place / VIP / clan tags, status line, a ban line), the honor strip (rank, bar from this level to
// the next), the tab bar, the chosen tab.
function DrawTrkProfile(Canvas C, float X, float Y, float W, float H)
{
 local string V[20], S;
 local int I, Honor, St, Pages, Kind;
 local float TY, BH, IX, IW, CH, AvS, AX, NX, LY, LH, HX, HW, Pct, BX, TW;
 local bool bHead;
 class'AAOChrome'.static.Draw(C, 19, X, Y, W, H);
 TrkSplit(TrkHead, V);
 bHead = V[0] == "P" && V[1] ~= TrkName;
 TY = Y + StripA(C, X, Y, W, "Personnel jacket", TrkName, "", cGold);
 BH = RM(1.7); if (bH820) BH = RM(1.5);
 TY += RM(0.55);
 TrkBtn(C, X + RM(0.9), TY, BH, "< Back", 0, 30);
 TW = TrkBtnW("Open on aao285.gg");
 TrkBtn(C, X + W - RM(0.9) - TW, TY, BH, "Open on aao285.gg", 3, 31, TW);
 TY += BH + RM(0.55);
 IX = X + RM(0.9); IW = W - RM(1.8);
 if (!bHead) { TileA(C, IX, TY, IW, Y + H - RM(0.7) - TY); TrkMessage(C, IX, TY, IW, Y + H - RM(0.7) - TY); return; }
 Honor = int(V[3]); St = int(V[5]); Pct = FClamp(float(V[4]), 0, 100); Pages = Max(1, int(V[15]));
 // --- ID card ---
 CH = RM(6.6); if (bH820) CH = RM(5.4);
 TileA(C, IX, TY, IW, CH);
 // the player's own banner (Edit profile > Profile banner) behind the left part of the card, under a dark wash
 if (Pic(1).Draw(C, 3, V[1], IX + 1, TY + 1, IW * 0.56 - RM(0.9), CH - 2)) SolidA(C, IX + 1, TY + 1, IW * 0.56 - RM(0.9), CH - 2, RGBA(6,10,9,150));
 else Pic(1).DrawDefaultBanner(C, 0, IX + 1, TY + 1, IW * 0.56 - RM(0.9), CH - 2);
 AvS = CH - RM(1.2); AX = IX + RM(0.6);
 Avatars().DrawName(C, V[1], AX, TY + RM(0.6), AvS);
 OutlineA(C, AX, TY + RM(0.6), AvS, AvS, RGBA(106,104,78,255));
 class'AAOFlags'.static.Draw(C, V[2], AX + AvS - RM(1.7), TY + RM(0.6) + AvS - RM(1.15), 255, RM(1.7), RM(1.15));
 SolidA(C, AX + AvS - RM(0.5), TY + RM(0.45), RM(0.6), RM(0.6), RGBA(6,10,9,255));
 if (St > 0) SolidA(C, AX + AvS - RM(0.4), TY + RM(0.55), RM(0.4), RM(0.4), RGBA(163,191,107,255));
 else SolidA(C, AX + AvS - RM(0.4), TY + RM(0.55), RM(0.4), RM(0.4), RGBA(120,130,120,255));
 NX = AX + AvS + RM(1.0); LH = (CH - RM(1.2)) / 3; LY = TY + RM(0.6);
 S = FitA(V[1], IW * 0.3, 21, 1.1);
 DAC(C, S, NX, LY, LH, 21, cText, 1.1);
 BX = NX + WA(S, 21, 1.1) + RM(0.8);
 if (int(V[9]) > 0) BX += TrkTag(C, "#" $ Thou(int(V[9])) $ " IN TRACKER", BX, LY, LH, cGold);
 if (V[8] == "1") BX += TrkTag(C, "VIP", BX, LY, LH, cGold);
 if (V[6] != "") { TrkHit(BX, LY, WA("[" $ V[6] $ "]", 22, 1.0, 0.1) + RM(0.9), LH, 32); BX += TrkTag(C, "[" $ V[6] $ "]", BX, LY, LH, RGBA(168,198,156,255)); }
 LY += LH;
 // status, then the country with its flag; a ban in red after them
 TrkStatusC(C, St, NX + (WA("OFFLINE", 22, 0.95, 0.1) + RM(0.85)) / 2, LY, LH);
 BX = NX + RM(5.8);
 S = class'AAOFlags'.static.CountryName(V[2]);
 if (S != "")
 {
  if (class'AAOFlags'.static.Draw(C, V[2], BX, LY + (LH - RM(0.85)) / 2, 255, RM(1.25), RM(0.85))) BX += RM(1.7);
  DAC(C, S, BX, LY, LH, 23, RGBA(219,230,211,255), 0.98);
  BX += WA(S, 23, 0.98) + RM(1.2);
 }
 if (V[16] != "") { SolidA(C, BX, LY + (LH - RM(1.3)) / 2, WA(Caps(V[16]), 22, 1.0, 0.1) + RM(1.0), RM(1.3), RGBA(229,83,75,50)); DAC(C, Caps(V[16]), BX + RM(0.5), LY, LH, 22, RGBA(255,138,128,255), 1.0, 0.1); }
 LY += LH;
 // facts in columns of one width: label, value (last seen only for somebody who is offline)
 BX = NX; TW = RM(12.5); if (bW1100) TW = RM(9.5);
 TrkFact(C, "In service since", V[11], BX, LY, LH); BX += TW;
 if (int(V[10]) > 0) { TrkFact(C, "Country place", "#" $ Thou(int(V[10])), BX, LY, LH); BX += TW; }
 if (St == 0 && V[12] != "" && V[12] != "-") TrkFact(C, "Last seen", V[12], BX, LY, LH);
 // --- honor strip (right half of the card): rank and "Honor N", the bar from this level to the next ---
 HX = IX + IW * 0.56; HW = IX + IW - RM(0.9) - HX;
 SolidA(C, HX - RM(0.9), TY + RM(0.6), 1, CH - RM(1.2), RGBA(106,104,78,160));
 DrawRankTex(C, RankOf(Honor), HX, TY + RM(0.7), RM(2.6));
 DA(C, RankName[RankOf(Honor)], HX + RM(3.2), TY + RM(0.65), 21, cText, 0.9);
 DA(C, "HONOR " $ Honor, HX + RM(3.2), TY + RM(0.65) + LHA(21, 0.9) * 1.05, 22, cHonor, 1.0, 0.1);
 S = "Max honor"; if (int(V[17]) >= 0) S = Thou(int(V[17])) $ " score to honor " $ Min(110, Honor + 1);
 DAR(C, S, HX + HW, TY + RM(0.7), RM(1.3), 23, RGBA(143,169,136,255), 0.9);
 LY = TY + CH - RM(2.2);
 DAC(C, string(Honor), HX, LY, RM(1.5), 24, cHonor, 1.1);
 DAR(C, string(Min(110, Honor + 1)), HX + HW, LY, RM(1.5), 24, RGBA(143,169,136,255), 1.1);
 SolidA(C, HX + RM(2.6), LY + RM(0.3), HW - RM(5.2), RM(0.9), RGBA(6,10,9,200));
 SolidA(C, HX + RM(2.6), LY + RM(0.3), (HW - RM(5.2)) * Pct / 100, RM(0.9), RGBA(159,199,217,150));
 OutlineA(C, HX + RM(2.6), LY + RM(0.3), HW - RM(5.2), RM(0.9), RGBA(106,104,78,255));
 S = string(int(Pct)) $ "%";
 DAC(C, S, HX + RM(2.6) + (HW - RM(5.2) - WA(S, 24, 0.85)) / 2, LY + RM(0.3), RM(0.9), 24, cText, 0.85);
 TY += CH + RM(0.5);
 // --- tab bar ---
 BX = IX;
 for (I = 0; I < 7; I++)
 {
  S = TrkTabName[I];
  if (I == 2 && TrkPart(V[18], 0) != "") S = S $ "  " $ TrkPart(V[18], 0);
  if (I == 3 && TrkPart(V[18], 1) != "") S = S $ "  " $ TrkPart(V[18], 1);
  if (I == 4 && TrkPart(V[18], 2) != "") S = S $ "  " $ TrkPart(V[18], 2);
  if (I == 5 && TrkPart(V[18], 3) != "") S = S $ "  " $ TrkPart(V[18], 3);
  if (bW1100 && I == 6) S = "PAC";
  Kind = 0; if (I == TrkTab) Kind = 1;
  BX += TrkBtn(C, BX, TY, BH, S, Kind, 40 + I) + 1;
 }
 if (V[13] == TrkTabKey[TrkTab] && Pages > 1)
 {
  BX = IX + IW;
  Kind = 0; if (TrkPPage >= Pages) Kind = 2;
  BX -= TrkBtnW("Next"); TrkBtn(C, BX, TY, BH, "Next", Kind, 48);
  S = "PAGE " $ int(V[14]) $ " / " $ Pages;
  BX -= WA(S, 22, 1.0, 0.1) + RM(0.9);
  DAC(C, S, BX, TY, BH, 22, RGBA(219,230,211,255), 1.0, 0.1);
  Kind = 0; if (TrkPPage <= 1) Kind = 2;
  BX -= TrkBtnW("Prev") + RM(0.9); TrkBtn(C, BX, TY, BH, "Prev", Kind, 47);
 }
 SolidA(C, IX, TY + BH, IW, 1, RGBA(106,104,78,255));
 TY += BH + RM(0.55);
 CH = Y + H - RM(0.7) - TY;
 for (I = 0; I < 22; I++) TrkRowName[I] = "";
 if (V[13] != TrkTabKey[TrkTab]) { TileA(C, IX, TY, IW, CH); TrkMessage(C, IX, TY, IW, CH); return; }
 if (TrkTab == 0) DrawJkOverview(C, IX, TY, IW, CH, Honor, Pct);
 else if (TrkTab == 1) DrawJkStats(C, IX, TY, IW, CH);
 else if (TrkTab == 2) DrawJkMatches(C, IX, TY, IW, CH, 0, 14);
 else if (TrkTab == 3) DrawJkMaps(C, IX, TY, IW, CH, 0, 14);
 else if (TrkTab == 4) DrawJkMedals(C, IX, TY, IW, CH);
 else if (TrkTab == 5) DrawJkFriends(C, IX, TY, IW, CH);
 else DrawJkPac(C, IX, TY, IW, CH);
}
// Overview: five tiles (kills green, deaths red, K/D in its tier colour, score gold, time played), the Public and
// Matchmaking cards, then the last matches and the top maps
function DrawJkOverview(Canvas C, float X, float Y, float W, float H, int Honor, float Pct)
{
 local string R[20], S;
 local int K, D;
 local float G, TW, TH, CW, CH, CY, PX;
 G = RM(0.6);
 TrkSplit(TrkRow[0], R);
 K = int(R[2]); D = int(R[3]);
 TW = (W - 4 * G) / 5; TH = RM(3.7); if (bH820) TH = RM(3.1);
 TrkTile(C, X, Y, TW, TH, Thou(K), "Kills", RGBA(163,207,120,255));
 TrkTile(C, X + (TW + G), Y, TW, TH, Thou(D), "Deaths", RGBA(240,128,112,255));
 if (R[6] == "1") TrkTile(C, X + 2 * (TW + G), Y, TW, TH, KD(K, D), "K/D", KDInk(KDTier(K, D)));
 else TrkTile(C, X + 2 * (TW + G), Y, TW, TH, "-", "K/D", RGBA(143,169,136,255));
 TrkTile(C, X + 3 * (TW + G), Y, TW, TH, Thou(int(R[1])), "Score", cGold);
 TrkTile(C, X + 4 * (TW + G), Y, TW, TH, R[4], "Time played");
 CY = Y + TH + G;
 // mode cards
 CW = (W - G) / 2; CH = RM(4.3); if (bH820) CH = RM(3.6);
 TileA(C, X, CY, CW, CH);
 DAC(C, "PUBLIC", X + RM(0.8), CY + RM(0.2), RM(1.2), 22, cGold, 0.95, 0.12);
 DrawRankTex(C, RankOf(Honor), X + RM(0.8), CY + RM(1.5), CH - RM(2.0));
 PX = X + RM(0.8) + CH - RM(2.0) + RM(0.7);
 DA(C, RankName[RankOf(Honor)], PX, CY + RM(1.45), 21, cText, 0.85);
 DA(C, "Honor " $ Honor $ "  -  " $ int(Pct) $ "%", PX, CY + RM(1.45) + LHA(21, 0.85) * 1.05, 23, RGBA(143,169,136,255), 0.9);
 if (R[6] == "1") S = Thou(K); else S = "-";
 TrkPair(C, S, "Kills", X + CW * 0.60, CY + RM(0.9), CH - RM(1.4));
 if (R[6] == "1") TrkPair(C, KD(K, D), "K/D", X + CW * 0.75, CY + RM(0.9), CH - RM(1.4), KDInk(KDTier(K, D)));
 else TrkPair(C, "-", "K/D", X + CW * 0.75, CY + RM(0.9), CH - RM(1.4));
 TrkPair(C, R[4], "Time", X + CW * 0.90, CY + RM(0.9), CH - RM(1.4));
 TrkSplit(TrkRow[1], R);
 PX = X + CW + G;
 TileA(C, PX, CY, CW, CH);
 DAC(C, "MATCHMAKING", PX + RM(0.8), CY + RM(0.2), RM(1.2), 22, cGold, 0.95, 0.12);
 if (R[9] != "") DAR(C, Caps(R[9]), PX + CW - RM(0.8), CY + RM(0.2), RM(1.2), 22, RGBA(143,169,136,255), 0.9, 0.1);
 if (R[1] != "")
 {
  DA(C, Thou(int(R[2])), PX + RM(0.8), CY + RM(1.4), 29, cText, 0.8);
  S = R[1] $ " level " $ R[3]; if (int(R[4]) > 0) S = S $ "  -  peak " $ Thou(int(R[4]));
  DA(C, S, PX + RM(0.8) + WA(Thou(int(R[2])), 29, 0.8) + RM(0.8), CY + RM(2.0), 23, RGBA(143,169,136,255), 0.9);
 }
 else if (int(R[5]) > 0) DAC(C, "Placement matches", PX + RM(0.8), CY + RM(1.3), CH - RM(1.6), 23, RGBA(207,220,198,255), 1.0);
 else DAC(C, "No ranked matches yet", PX + RM(0.8), CY + RM(1.3), CH - RM(1.6), 23, RGBA(143,169,136,255), 1.0);
 TrkPair(C, Thou(int(R[5])), "Matches", PX + CW * 0.60, CY + RM(0.9), CH - RM(1.4));
 S = "-"; if (int(R[6]) >= 0) S = R[6] $ "%";
 TrkPair(C, S, "Win rate", PX + CW * 0.75, CY + RM(0.9), CH - RM(1.4));
 if (int(R[7]) + int(R[8]) > 0) TrkPair(C, KD(int(R[7]), int(R[8])), "K/D", PX + CW * 0.90, CY + RM(0.9), CH - RM(1.4), KDInk(KDTier(int(R[7]), int(R[8]))));
 else TrkPair(C, "-", "K/D", PX + CW * 0.90, CY + RM(0.9), CH - RM(1.4));
 CY += CH + G;
 // last matches | top maps
 CW = (W - G) * 0.56;
 SecA(C, X, CY, CW, "Last matches");
 SecA(C, X + CW + G, CY, W - CW - G, "Top maps");
 CY += RM(1.5);
 DrawJkMatches(C, X, CY, CW, Y + H - CY, 2, 8);
 DrawJkMaps(C, X + CW + G, CY, W - CW - G, Y + H - CY, 10, 8);
}
function color ToneInk(string T)
{
 if (T == "k") return RGBA(163,207,120,255);
 if (T == "d") return RGBA(240,128,112,255);
 if (T == "s") return cGold;
 if (ToneTier(T) > 0) return KDInk(ToneTier(T));
 return cText;
}
// Stats: every number of the jacket in two columns
function DrawJkStats(Canvas C, float X, float Y, float W, float H)
{
 local string R[20];
 local int I, N, Half;
 local float RH, CW, G;
 for (I = 0; I < 22; I++) if (TrkRow[I] != "") N++;
 Half = (N + 1) / 2;
 G = RM(0.6); CW = (W - G) / 2;
 RH = FMin(RM(2.1), H / Max(1, Half));
 TileA(C, X, Y, CW, H); TileA(C, X + CW + G, Y, CW, H);
 for (I = 0; I < N; I++)
 {
  TrkSplit(TrkRow[I], R);
  if (I < Half) KVRowA(C, X + 4, Y + 4 + I * RH, CW - 8, RH - 2, R[1], R[2], ToneInk(R[3]));
  else KVRowA(C, X + CW + G + 4, Y + 4 + (I - Half) * RH, CW - 8, RH - 2, R[1], R[2], ToneInk(R[3]));
 }
}
// Matches (rows "G|date|server|map|score|kills|deaths|length") from row First; the Overview shows a short list
function DrawJkMatches(Canvas C, float X, float Y, float W, float H, int First, int Count)
{
 local string R[20];
 local int I, N, K, D;
 local float HH, RH, TY;
 TCWt[0]=1.7; TCWt[1]=2.6; TCWt[2]=2.0; TCWt[3]=1.0; TCWt[4]=1.0; TCWt[5]=1.0; TCWt[6]=1.1; TCWt[7]=1.1;
 TCName[0]="DATE"; TCName[1]="SERVER"; TCName[2]="MAP"; TCName[3]="SCORE"; TCName[4]="KILLS"; TCName[5]="DEATHS"; TCName[6]="K/D"; TCName[7]="LENGTH";
 TrkLayout(X, W, 8);
 HH = HeadBarH();
 TrkHeadRow(C, Y, HH);
 TY = Y + HH + 2;
 RH = FMin(RM(2.1), (Y + H - TY) / Count);
 TileA(C, X, TY, W, Y + H - TY);
 for (I = First; I < First + Count && I < 22; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  if (R[0] != "G") continue;
  K = int(R[5]); D = int(R[6]);
  TrkRowBack(C, X, TY, W, RH, N, false, 0);
  TCell(C, R[1], 0, TY, RH, 24, RGBA(207,220,198,255), 0.92);
  TCellL(C, R[2], 1, TY, RH, 23, RGBA(219,230,211,255), 0.98);
  TCellL(C, R[3], 2, TY, RH, 23, cText, 1.0);
  TCell(C, Thou(int(R[4])), 3, TY, RH, 24, cScoreValue);
  TCell(C, Thou(K), 4, TY, RH, 24, RGBA(219,230,211,255));
  TCell(C, Thou(D), 5, TY, RH, 24, RGBA(219,230,211,255));
  TrkChip(C, KD(K, D), KDTier(K, D), TCX[6] + TCW[6] / 2, TY, RH, RM(2.9));
  TCell(C, R[7], 7, TY, RH, 24, RGBA(207,220,198,255), 0.95);
  TY += RH; N++;
 }
 if (N == 0) TrkNote(C, "No finished matches yet.", X, Y + HH, W, Y + H - Y - HH);
}
// Maps (rows "M|map|score|kills|deaths|hours|rounds|stars|of")
function DrawJkMaps(Canvas C, float X, float Y, float W, float H, int First, int Count)
{
 local string R[20], S;
 local int I, N, K, D;
 local float HH, RH, TY;
 local color Ink;
 TCWt[0]=2.8; TCWt[1]=1.1; TCWt[2]=1.0; TCWt[3]=1.0; TCWt[4]=1.1; TCWt[5]=1.0; TCWt[6]=1.0; TCWt[7]=1.1;
 TCName[0]="MAP"; TCName[1]="SCORE"; TCName[2]="KILLS"; TCName[3]="DEATHS"; TCName[4]="K/D"; TCName[5]="ROUNDS"; TCName[6]="HOURS"; TCName[7]="MEDALS";
 TrkLayout(X, W, 8);
 HH = HeadBarH();
 TrkHeadRow(C, Y, HH);
 TY = Y + HH + 2;
 RH = FMin(RM(2.1), (Y + H - TY) / Count);
 TileA(C, X, TY, W, Y + H - TY);
 for (I = First; I < First + Count && I < 22; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  if (R[0] != "M") continue;
  K = int(R[3]); D = int(R[4]);
  TrkRowBack(C, X, TY, W, RH, N, false, 0);
  TCellL(C, R[1], 0, TY, RH, 23, cText, 1.0);
  TCell(C, Thou(int(R[2])), 1, TY, RH, 24, cScoreValue);
  TCell(C, Thou(K), 2, TY, RH, 24, RGBA(219,230,211,255));
  if (R[4] == "") { TCell(C, "-", 3, TY, RH, 24, RGBA(143,169,136,255)); TCell(C, "-", 4, TY, RH, 24, RGBA(143,169,136,255)); }
  else { TCell(C, Thou(D), 3, TY, RH, 24, RGBA(219,230,211,255)); TrkChip(C, KD(K, D), KDTier(K, D), TCX[4] + TCW[4] / 2, TY, RH, RM(2.9)); }
  TCell(C, Thou(int(R[6])), 5, TY, RH, 24, RGBA(219,230,211,255));
  TCell(C, R[5], 6, TY, RH, 24, RGBA(219,230,211,255));
  S = "-"; Ink = RGBA(143,169,136,255);
  if (int(R[8]) > 0) { S = R[7] $ " / " $ R[8]; if (int(R[7]) > 0) Ink = cGold; }
  TCell(C, S, 7, TY, RH, 24, Ink, 0.95);
  TY += RH; N++;
 }
 if (N == 0) TrkNote(C, "No tracked rounds yet.", X, Y + HH, W, Y + H - Y - HH);
}
// Medals (rows "D|name|tier|tiers|value|next"): two columns of cards with the tier pips and the way to the next tier
function DrawJkMedals(Canvas C, float X, float Y, float W, float H)
{
 local string R[20], S;
 local int I, J, N, Tier, Tiers;
 local float G, CW, CH, CX, CY, P, BW;
 local color Ink;
 G = RM(0.5); CW = (W - G) / 2; CH = FMin(RM(3.4), (H - 6 * G) / 7);
 for (I = 0; I < 22; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  if (R[0] != "D" || N >= 14) continue;
  CX = X + (N % 2) * (CW + G); CY = Y + (N / 2) * (CH + G);
  Tier = int(R[2]); Tiers = Max(1, int(R[3]));
  TileA(C, CX, CY, CW, CH);
  Ink = RGBA(143,169,136,200); if (Tier > 0) Ink = cText;
  if (Tier > 0) SolidA(C, CX + 1, CY + 1, 3, CH - 2, cGold);
  DAC(C, R[1], CX + RM(0.9), CY, CH * 0.55, 23, Ink, 1.05);
  // pips: bronze, silver, gold
  for (J = 0; J < Tiers && J < 3; J++)
  {
   Ink = RGBA(60,70,62,255);
   if (J < Tier) { if (J == 0) Ink = RGBA(205,140,84,255); else if (J == 1) Ink = RGBA(200,206,212,255); else Ink = RGBA(236,196,72,255); }
   if (Tiers == 1 && Tier > 0) Ink = RGBA(236,196,72,255);
   SolidA(C, CX + RM(0.9) + J * RM(1.0), CY + CH * 0.62, RM(0.8), RM(0.35), Ink);
  }
  if (Tiers > 1)
  {
   P = 1; if (Tier < Tiers && int(R[5]) > 0) P = FClamp(float(R[4]) / float(R[5]), 0, 1);
   BW = CW * 0.34;
   SolidA(C, CX + CW - RM(0.9) - BW, CY + CH * 0.62, BW, RM(0.35), RGBA(6,10,9,220));
   SolidA(C, CX + CW - RM(0.9) - BW, CY + CH * 0.62, BW * P, RM(0.35), cGold);
   S = "Complete"; if (Tier < Tiers) S = Thou(Min(int(R[4]), int(R[5]))) $ " / " $ Thou(int(R[5]));
  }
  else { S = "Not yet"; if (Tier > 0) S = "Earned"; }
  Ink = RGBA(143,169,136,255); if (S == "Complete" || S == "Earned") Ink = cGold;
  DAR(C, S, CX + CW - RM(0.9), CY, CH * 0.55, 24, Ink, 0.92);
  N++;
 }
 if (N == 0) { TileA(C, X, Y, W, H); TrkNote(C, "No medals yet.", X, Y, W, H); }
}
// Friends (rows "F|name"): a grid of names, a click opens that soldier's jacket
function DrawJkFriends(Canvas C, float X, float Y, float W, float H)
{
 local string R[20];
 local int I, N;
 local float G, CW, CH, CX, CY;
 G = RM(0.5); CW = (W - 3 * G) / 4; CH = FMin(RM(2.6), (H - 4 * G) / 5);
 for (I = 0; I < 20; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  if (R[0] != "F") continue;
  CX = X + (N % 4) * (CW + G); CY = Y + (N / 4) * (CH + G);
  TileA(C, CX, CY, CW, CH);
  if (TrkOver(CX, CY, CW, CH)) SolidA(C, CX + 1, CY + 1, CW - 2, CH - 2, cHover);
  DAC(C, FitA(R[1], CW - RM(1.6), 23, 1.05), CX + RM(0.8), CY, CH, 23, cText, 1.05);
  TrkRowName[I] = R[1];
  TrkHit(CX, CY, CW, CH, 100 + I);
  N++;
 }
 if (N == 0) { TileA(C, X, Y, W, H); TrkNote(C, "No friends listed.", X, Y, W, H); }
}
// Anti-cheat (rows "B0|status|guid8|bans" then "B|type|date|state|reason|by|active"): PAC status and the ban history
function DrawJkPac(Canvas C, float X, float Y, float W, float H)
{
 local string R[20];
 local int I, N;
 local float HH, RH, TY, CH;
 local color Ink;
 TrkSplit(TrkRow[0], R);
 CH = RM(3.4);
 TileA(C, X, Y, W, CH);
 DAC(C, "PAC ANTI-CHEAT", X + RM(0.9), Y, CH, 22, cGold, 1.0, 0.12);
 if (R[1] == "") DAC(C, "No anti-cheat record.", X + RM(10), Y, CH, 23, RGBA(143,169,136,255), 1.0);
 else
 {
  TrkPacChip(C, R[1], X + RM(13.5), Y, CH, true);
  DAC(C, "PAC GUID (LAST 8)", X + RM(19), Y, CH, 22, RGBA(143,169,136,255), 0.95, 0.1);
  DAC(C, R[2], X + RM(19) + WA("PAC GUID (LAST 8)", 22, 0.95, 0.1) + RM(0.8), Y, CH, 24, cText, 1.1);
 }
 TY = Y + CH + RM(0.6);
 TCWt[0]=1.3; TCWt[1]=1.3; TCWt[2]=1.6; TCWt[3]=5.0; TCWt[4]=1.2;
 TCName[0]="TYPE"; TCName[1]="DATE"; TCName[2]="STATE"; TCName[3]="REASON"; TCName[4]="BY";
 TrkLayout(X, W, 5);
 HH = HeadBarH();
 TrkHeadRow(C, TY, HH);
 TY += HH + 2;
 RH = FMin(RM(2.1), (Y + H - TY) / 12);
 TileA(C, X, TY, W, Y + H - TY);
 for (I = 1; I < 22; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  if (R[0] != "B") continue;
  TrkRowBack(C, X, TY, W, RH, N, false, 0);
  Ink = RGBA(207,220,198,255); if (R[1] == "Anti-cheat") Ink = RGBA(255,138,128,255);
  TCell(C, Caps(R[1]), 0, TY, RH, 22, Ink, 1.0);
  TCell(C, R[2], 1, TY, RH, 24, RGBA(207,220,198,255), 0.95);
  Ink = RGBA(143,169,136,255); if (R[6] == "1") Ink = RGBA(255,138,128,255);
  TCell(C, R[3], 2, TY, RH, 23, Ink, 0.98);
  TCellL(C, R[4], 3, TY, RH, 23, cText, 0.98);
  TCell(C, R[5], 4, TY, RH, 23, RGBA(207,220,198,255), 0.98);
  TY += RH; N++;
 }
 if (N == 0) TrkNote(C, "No bans on record.", X, TY, W, Y + H - TY);
}
// A clan: head "K|tag|name|country|members|avg honor|score|kills|deaths|hours|page|pages|place|online|leader|created",
// rows "name|country|honor|role|score|kills|deaths|state"
function DrawTrkClan(Canvas C, float X, float Y, float W, float H)
{
 local string V[20], R[20], S;
 local int I, N, K, D, Pages, Kind, Honor;
 local float TY, BH, IX, IW, CH, G, TW, BX, HH, RH, NameX, NameW, HW, LS;
 local bool bHead;
 local color Ink;
 class'AAOChrome'.static.Draw(C, 19, X, Y, W, H);
 TrkSplit(TrkHead, V);
 bHead = V[0] == "K" && V[1] ~= TrkClan;
 S = ""; if (bHead && int(V[12]) > 0) S = "#" $ V[12] $ " CLAN";
 TY = Y + StripA(C, X, Y, W, "Clan", "[" $ TrkClan $ "]", S, cGold);
 BH = RM(1.7); if (bH820) BH = RM(1.5);
 TY += RM(0.55);
 TrkBtn(C, X + RM(0.9), TY, BH, "< Back", 0, 30);
 TW = TrkBtnW("Open on aao285.gg");
 TrkBtn(C, X + W - RM(0.9) - TW, TY, BH, "Open on aao285.gg", 3, 33, TW);
 IX = X + RM(0.9); IW = W - RM(1.8);
 if (bHead)
 {
  Pages = Max(1, int(V[11]));
  if (Pages > 1)
  {
   BX = X + W - RM(0.9) - TW - RM(1.2);
   Kind = 0; if (TrkPPage >= Pages) Kind = 2;
   BX -= TrkBtnW("Next"); TrkBtn(C, BX, TY, BH, "Next", Kind, 48);
   S = "PAGE " $ int(V[10]) $ " / " $ Pages;
   BX -= WA(S, 22, 1.0, 0.1) + RM(0.9);
   DAC(C, S, BX, TY, BH, 22, RGBA(219,230,211,255), 1.0, 0.1);
   Kind = 0; if (TrkPPage <= 1) Kind = 2;
   BX -= TrkBtnW("Prev") + RM(0.9); TrkBtn(C, BX, TY, BH, "Prev", Kind, 47);
  }
 }
 TY += BH + RM(0.55);
 if (!bHead) { TileA(C, IX, TY, IW, Y + H - RM(0.7) - TY); TrkMessage(C, IX, TY, IW, Y + H - RM(0.7) - TY); return; }
 // head: the clan's banner (under a dark wash) with its logo, tag and name on it; six tiles in two rows beside it
 CH = RM(7.6); if (bH820) CH = RM(6.0);
 G = RM(0.6);
 HW = IW * 0.52;
 TileA(C, IX, TY, HW, CH);
 if (Pic(1).Draw(C, 2, V[1], IX + 1, TY + 1, HW - 2, CH - 2)) SolidA(C, IX + 1, TY + 1, HW - 2, CH - 2, RGBA(6,10,9,140));
 else Pic(1).DrawDefaultBanner(C, 1, IX + 1, TY + 1, HW - 2, CH - 2);
 LS = CH - RM(1.4);
 // logo, or the tag in a box when the clan has none
 if (!Pic(0).Draw(C, 1, V[1], IX + RM(0.7), TY + RM(0.7), LS, LS))
 {
  SolidA(C, IX + RM(0.7), TY + RM(0.7), LS, LS, RGBA(30,53,48,255));
  S = V[1]; if (Len(S) > 4) S = Left(S, 4);
  DAC(C, S, IX + RM(0.7) + (LS - WA(S, 21, 0.9)) / 2, TY + RM(0.7), LS, 21, cGold, 0.9);
 }
 OutlineA(C, IX + RM(0.7), TY + RM(0.7), LS, LS, RGBA(106,104,78,255));
 class'AAOFlags'.static.Draw(C, V[3], IX + RM(0.7) + LS - RM(1.7), TY + RM(0.7) + LS - RM(1.15), 255, RM(1.7), RM(1.15));
 BX = IX + RM(0.7) + LS + RM(1.0);
 DA(C, "[" $ V[1] $ "]", BX, TY + RM(0.9), 21, cGold, 1.1);
 DA(C, FitA(V[2], IX + HW - RM(0.9) - BX, 23, 1.2), BX, TY + RM(0.9) + LHA(21, 1.1) * 1.1, 23, cText, 1.2);
 S = class'AAOFlags'.static.CountryName(V[3]);
 if (V[14] != "") { if (S != "") S = S $ "     "; S = S $ "Leader: " $ V[14]; }
 if (V[15] != "") S = S $ "     Since " $ V[15];
 DA(C, FitA(S, IX + HW - RM(0.9) - BX, 23, 0.95), BX, TY + CH - RM(2.0), 23, RGBA(207,220,198,255), 0.95);
 K = int(V[7]); D = int(V[8]);
 BX = IX + HW + G; TW = (IX + IW - BX - 2 * G) / 3; LS = (CH - G) / 2;
 TrkTile(C, BX, TY, TW, LS, V[4], "Members");
 TrkTile(C, BX + (TW + G), TY, TW, LS, V[5], "Avg honor", cHonor);
 TrkTile(C, BX + 2 * (TW + G), TY, TW, LS, Thou(int(V[6])), "Score", cGold);
 TrkTile(C, BX, TY + LS + G, TW, LS, Thou(K), "Kills", RGBA(163,207,120,255));
 TrkTile(C, BX + (TW + G), TY + LS + G, TW, LS, Thou(D), "Deaths", RGBA(240,128,112,255));
 TrkTile(C, BX + 2 * (TW + G), TY + LS + G, TW, LS, KD(K, D), "K/D", KDInk(KDTier(K, D)));
 TY += CH + G;
 TCWt[0]=0.8; TCWt[1]=3.4; TCWt[2]=1.3; TCWt[3]=1.1; TCWt[4]=1.3; TCWt[5]=1.2; TCWt[6]=1.2; TCWt[7]=1.2; TCWt[8]=1.4;
 TCName[0]="RANK"; TCName[1]="PLAYER NAME"; TCName[2]="ROLE"; TCName[3]="HONOR"; TCName[4]="SCORE"; TCName[5]="KILLS"; TCName[6]="DEATHS"; TCName[7]="K/D"; TCName[8]="STATUS";
 TrkLayout(IX, IW, 9);
 HH = HeadBarH();
 TrkHeadRow(C, TY, HH);
 TY += HH + 2;
 RH = FMin(RM(2.1), (Y + H - RM(0.7) - TY) / 14);
 TileA(C, IX, TY, IW, Y + H - RM(0.7) - TY);
 for (I = 0; I < 22; I++) TrkRowName[I] = "";
 for (I = 0; I < 14; I++)
 {
  if (TrkRow[I] == "") continue;
  TrkSplit(TrkRow[I], R);
  Honor = int(R[2]); K = int(R[5]); D = int(R[6]);
  TrkRowBack(C, IX, TY, IW, RH, N, false, 100 + I);
  DrawRankTex(C, RankOf(Honor), TCX[0] + (TCW[0] - FMin(RM(1.35), RH - 4)) / 2, TY + (RH - FMin(RM(1.35), RH - 4)) / 2, FMin(RM(1.35), RH - 4));
  NameX = TCX[1] + RM(0.8); NameW = TCW[1] - RM(1.4);
  if (class'AAOFlags'.static.Draw(C, R[1], NameX, TY + (RH - RM(0.8)) / 2, 255, RM(1.15), RM(0.8))) { NameX += RM(1.6); NameW -= RM(1.6); }
  DAC(C, FitA(R[0], NameW, 23, 1.05), NameX, TY, RH, 23, cText, 1.05);
  Ink = RGBA(207,220,198,255); if (R[3] == "leader") Ink = cGold;
  TCell(C, Caps(R[3]), 2, TY, RH, 22, Ink, 0.95);
  TCell(C, R[2], 3, TY, RH, 24, cHonor);
  TCell(C, Thou(int(R[4])), 4, TY, RH, 24, cScoreValue);
  TCell(C, Thou(K), 5, TY, RH, 24, RGBA(219,230,211,255));
  TCell(C, Thou(D), 6, TY, RH, 24, RGBA(219,230,211,255));
  TrkChip(C, KD(K, D), KDTier(K, D), TCX[7] + TCW[7] / 2, TY, RH);
  TrkStatusC(C, int(R[7]), TCX[8] + TCW[8] / 2, TY, RH);
  TrkRowName[I] = R[0];
  TY += RH; N++;
 }
 if (N == 0) TrkNote(C, "No members.", IX, TY, IW, RH * 4);
}
function TrkOpenPlayer(string N, optional int Tab)
{
 if (N == "") return;
 if (TrkView != 1) TrkBackView = TrkView;
 TrkName = N; TrkView = 1; TrkTab = Tab; TrkPPage = 1; TrkTries = 0;
 TrkRequest();
}
function TrkBack()
{
 TrkTries = 0; TrkPPage = 1;
 if (TrkView == 1 && TrkBackView == 2 && TrkClan != "") TrkView = 2;
 else TrkView = 0;
 TrkBackView = 0;
 TrkRequest();
}
function TrkAction(int A)
{
 local string V[20];
 TrkTries = 0;
 TrkSplit(TrkHead, V);
 if (A >= 10 && A <= 12) { if (TrkPeriod == A - 10) return; TrkPeriod = A - 10; TrkPage = 1; TrkRequest(); }
 else if (A >= 13 && A <= 14)
 {
  if (TrkMode == A - 13) return;
  TrkMode = A - 13; TrkPage = 1; TrkQ = "";
  if (TrackerTab != None && TrackerTab.Search != None) TrackerTab.Search.TextStr = "";
  TrkRequest();
 }
 else if (A == 20) { if (int(V[7]) <= 0) return; TrkPage = int(V[7]); TrkRequest(); }
 else if (A == 21) { if (TrkPage > 1) { TrkPage--; TrkRequest(); } }
 else if (A == 22) { if (TrkPage < int(V[2])) { TrkPage++; TrkRequest(); } }
 else if (A == 23) { TrkQ = ""; TrkPage = 1; if (TrackerTab != None && TrackerTab.Search != None) TrackerTab.Search.TextStr = ""; TrkRequest(); }
 else if (A == 30) TrkBack();
 else if (A == 31) OpenUrl("https://aao285.gg/tracker/" $ TrkName);
 else if (A == 32) { if (V[0] == "P" && V[6] != "") { TrkClan = V[6]; TrkView = 2; TrkPPage = 1; TrkRequest(); } }
 else if (A == 33) OpenUrl("https://aao285.gg/tracker/clan/" $ TrkClan);
 else if (A >= 40 && A <= 46) { if (TrkTab == A - 40) return; TrkTab = A - 40; TrkPPage = 1; TrkRequest(); }
 else if (A == 47) { if (TrkPPage > 1) { TrkPPage--; TrkRequest(); } }
 else if (A == 48)
 {
  if (V[0] == "P" && TrkView == 1 && TrkPPage < int(V[15])) { TrkPPage++; TrkRequest(); }
  else if (V[0] == "K" && TrkView == 2 && TrkPPage < int(V[11])) { TrkPPage++; TrkRequest(); }
 }
 else if (A >= 100 && A < 122 && TrkRowName[A - 100] != "")
 {
  if (TrkView == 0 && TrkMode == 1) { TrkClan = TrkRowName[A - 100]; TrkView = 2; TrkPPage = 1; TrkRequest(); }
  else if (TrkView == 0 && TrkMode == 2) TrkOpenPlayer(TrkRowName[A - 100], 6);
  else TrkOpenPlayer(TrkRowName[A - 100]);
 }
}
function bool TrackerClick()
{
 local int I;
 local float MX, MY;
 if (Controller == None) return false;
 MX = Controller.MouseX; MY = Controller.MouseY;
 for (I = 0; I < THitN; I++)
  if (MX >= THitL[I] && MX <= THitR[I] && MY >= THitT[I] && MY <= THitB[I]) { TrkAction(THitAct[I]); return true; }
 return false;
}
function bool TrackerKey(out byte Key, out byte State)
{
 local name KeyName, ActionName;
 KeyName = GetEnum(enum'Engine.Interactions.EInputKey', Key);
 ActionName = GetEnum(enum'Engine.Interactions.EInputAction', State);
 if (ActionName != 'IST_Press' && ActionName != 'IST_Hold') return false;
 if (TrkView != 0)
 {
  if (KeyName == 'IK_Escape' || KeyName == 'IK_Backspace') { TrkBack(); return true; }
  if (KeyName == 'IK_MouseWheelDown' || KeyName == 'IK_PageDown') { TrkAction(48); return true; }
  if (KeyName == 'IK_MouseWheelUp' || KeyName == 'IK_PageUp') { TrkAction(47); return true; }
  return false;
 }
 if (KeyName == 'IK_MouseWheelDown' || KeyName == 'IK_PageDown') { TrkAction(22); return true; }
 if (KeyName == 'IK_MouseWheelUp' || KeyName == 'IK_PageUp') { TrkAction(21); return true; }
 return false;
}
// the search box's text (AAOTrackerTab): asked half a second after the last key
function TrackerSearch(string S)
{
 local int I;
 local string Q, Ch;
 for (I = 0; I < Len(S) && Len(Q) < 20; I++)
 {
  Ch = Mid(S, I, 1);
  if (Ch == "|" || Asc(Ch) < 32) continue;
  Q = Q $ Ch;
 }
 if (Q == TrkQ || TrkView != 0) return;
 TrkQ = Q; TrkPage = 1; TrkTries = 0;
 TrkRequest(0.5);
}

// ---- Deathmatch: Join (F3) and Weapon class (design archive 9, png/deathmatch 23-26) ----------------------------------
// Join match = the stock Auto select (the server places the player), Spectate = the stock button. Weapon class = the
// deathmatch server's own choice command (ffa-mode.mjs: "!r" / "!ar" / "!s" in chat, used on every respawn).
function LayoutTeamPageDM(AAGameMenu_TeamSelect TS, float K)
{
 local int I;
 PlaceTeamPart(TS.i_Team[0], TBL, TeamT + 0.012 * K, TBW, 0.904 * K);
 HideParts(TS.i_Team[1]);
 for (I = 0; I < 2; I++) { HideParts(TS.lb_Briefing[I]); HideParts(TS.b_Join[I]); HideParts(TS.ed_Password[I]); HideParts(TS.l_TeamName[I]); HideParts(TS.l_TeamMsg[I]); }
 PlaceTeamPart(TS.b_Auto, 0.8392, TeamT + 0.835 * K, 0.1386, 0.0533 * K);
 PlaceTeamPart(TS.b_Spectate, 0.8788, TeamT + 0.9320 * K, 0.1062, 0.0513 * K);
 bTeamDMHidden = true;
}
function RestoreTeamPage(AAGameMenu_TeamSelect TS)
{
 local int I;
 if (!bTeamDMHidden) return;
 bTeamDMHidden = false;
 TS.i_Team[1].bVisible = true;
 for (I = 0; I < 2; I++) { TS.lb_Briefing[I].bVisible = true; TS.lb_Briefing[I].bAcceptsInput = true; TS.b_Join[I].bVisible = true; TS.b_Join[I].bAcceptsInput = true; }
 if (TS.b_Auto != None) TS.b_Auto.Caption = "AUTO SELECT";
}
function bool OnTeam()
{
 return PlayerOwner() != None && PlayerOwner().PlayerReplicationInfo != None && PlayerOwner().PlayerReplicationInfo.Team != None;
}
// Text with "|" = a small square dot (the menu faces are ASCII only, design uses "·") and {...} = highlighted part
// (the design's white numbers): "{16} / {24} players | first to {30} kills | no teams". Returns the end X.
function float DotLine(Canvas C, string S, float X, float Y, int Face, color Ink, color Hi, optional float Mul)
{
 local int I;
 local string Ch, Run;
 local bool bHi, bSkip;
 local float D;
 if (Mul <= 0) Mul = 1;
 D = LHA(Face, Mul);
 for (I = 0; I <= Len(S); I++)
 {
  Ch = ""; if (I < Len(S)) Ch = Mid(S, I, 1);
  if (bSkip && Ch == " ") { bSkip = false; continue; }
  bSkip = false;
  if (Ch == "|" && Right(Run, 1) == " ") Run = Left(Run, Len(Run) - 1);
  if (I == Len(S) || Ch == "{" || Ch == "}" || Ch == "|")
  {
   if (Run != "")
   {
    if (bHi) DA(C, Run, X, Y, Face, Hi, Mul); else DA(C, Run, X, Y, Face, Ink, Mul);
    X += WA(Run, Face, Mul); Run = "";
   }
   if (Ch == "{") bHi = true;
   else if (Ch == "}") bHi = false;
   else if (Ch == "|") { X += RM(0.3); SolidA(C, X, Y + D * 0.52 - RM(0.09), RM(0.17), RM(0.17), Ink); X += RM(0.17) + RM(0.3); bSkip = true; }
  }
  else Run = Run $ Ch;
 }
 return X;
}
// one rule line of the Join page: bright label ("FREE FOR ALL:") + wrapped text
function float RuleLine(Canvas C, string Label, string Text, float X, float Y, float W, float Mul)
{
 local float LW;
 DA(C, Label, X, Y, 23, RGBA(243,236,217,255), Mul);
 LW = WA(Label $ " ", 23, Mul);
 return WrapIndentA(C, Text, X, X + LW, Y, W, Mul);
}
// wrapped text whose first line starts at FirstX (after a label), the next lines at X
function float WrapIndentA(Canvas C, string S, float X, float FirstX, float Y, float W, float Mul)
{
 local string Line, Word;
 local float LX;
 local int Sp;
 LX = FirstX;
 while (S != "")
 {
  Sp = InStr(S, " ");
  if (Sp < 0) { Word = S; S = ""; } else { Word = Left(S, Sp); S = Mid(S, Sp + 1); }
  if (Line != "" && LX + WA(Line $ " " $ Word, 23, Mul) > X + W)
  {
   DA(C, Line, LX, Y, 23, RGBA(219,230,211,255), Mul);
   Y += LHA(23, Mul) * 1.25; LX = X; Line = Word;
  }
  else if (Line == "") Line = Word; else Line = Line $ " " $ Word;
 }
 if (Line != "") DA(C, Line, LX, Y, 23, RGBA(219,230,211,255), Mul);
 return Y + LHA(23, Mul) * 1.25;
}
// Join (F3) per design png/deathmatch 25 / 26: big title, dotted subtitle, YOU ARE IN tag + gold frame once you play,
// rules in a tall box, player chips under it, our own gold JOINED box over the stock button (the button stays for clicks
// while you are not in the match).
function DrawDMJoin(Canvas C, GUIComponent Img)
{
 local float L, T, W, H, Y, X, CW, CH, BoxB, CM, BX, BY, BW, BH;
 local array<PlayerReplicationInfo> List;
 local int I, Slot, MaxP;
 local string S;
 local PlayerReplicationInfo P, Me;
 local GameReplicationInfo G;
 local bool bIn;
 L = Img.ActualLeft(); T = Img.ActualTop(); W = Img.ActualWidth(); H = Img.ActualHeight();
 Me = None; if (PlayerOwner() != None) Me = PlayerOwner().PlayerReplicationInfo;
 G = None; if (PlayerOwner() != None) G = PlayerOwner().GameReplicationInfo;
 bIn = OnTeam();
 CollectTeam(0, List);
 if (bIn) class'AAOChrome'.static.Draw(C, 28, L, T, W, H, true, RGBA(217,177,52,190));
 Y = T + RM(1.1);
 DA(C, "DEATHMATCH", L + RM(1.3), Y, 20, RGBA(243,236,217,255), 1.45, 0.04);
 if (bIn)
 {
  CW = WA("YOU ARE IN", 22, 1.15, 0.14) + RM(1.2);
  SolidA(C, L + W - RM(1.3) - CW, Y + RM(0.15), CW, RM(1.45), RGBA(217,177,52,46));
  DAC(C, "YOU ARE IN", L + W - RM(1.3) - CW + RM(0.6), Y + RM(0.15), RM(1.45), 22, cGold, 1.15, 0.14);
 }
 Y += LHA(20, 1.45) + RM(0.05);
 MaxP = 0; if (State() != None && SharedState.TeamMax > 0) MaxP = SharedState.TeamMax * 2;
 S = "{" $ string(List.Length) $ "}"; if (MaxP > 0) S = S $ " / {" $ string(MaxP) $ "}";
 S = S $ " players";
 if (G != None && G.GoalScore > 0) S = S $ " | first to {" $ string(G.GoalScore) $ "} kills";
 S = S $ " | no teams";
 DotLine(C, S, L + RM(1.3), Y, 23, RGBA(143,169,136,255), RGBA(243,236,217,255), 1.05);
 Y += LHA(23, 1.05) + RM(1.0);
 // rules box down to the chips
 BoxB = T + H * 0.805;
 SolidA(C, L + RM(1.3), Y, W - RM(2.6), BoxB - Y, RGBA(6,10,9,96));
 X = L + RM(2.2); CW = W - RM(4.4); Y += RM(1.2);
 Y = RuleLine(C, "FREE FOR ALL:", "every player for himself. No teams, no squads, no objectives.", X, Y, CW, 1.08) + RM(0.25);
 if (G != None && G.GoalScore > 0) S = "the first player to " $ string(G.GoalScore) $ " kills, or the most kills when the time runs out.";
 else S = "the most kills when the time runs out.";
 Y = RuleLine(C, "WIN:", S, X, Y, CW, 1.08) + RM(0.25);
 Y = RuleLine(C, "RULES:", "respawn after a few seconds, pick your weapon in Weapon class (F2). Honor counts on honor-enabled servers.", X, Y, CW, 1.08);
 // player chips (design: rank, flag, name; you in gold)
 Y = BoxB + RM(0.9); X = L + RM(1.3); CH = RM(1.75); CM = 1.05;
 for (I = 0; I < List.Length; I++)
 {
  P = List[I];
  Slot = CountSlot(P);
  S = ""; if (Slot >= 0) S = SharedState.GetCountry(Slot);
  CW = RM(0.55) + RM(1.1) + RM(0.45) + WA(P.PlayerName, 23, CM) + RM(0.7);
  if (class'AAOFlags'.static.HasFlag(S)) CW += RM(1.15) + RM(0.4);
  if (X + CW > L + W - RM(1.3)) { X = L + RM(1.3); Y += CH + RM(0.4); }
  if (Y + CH > T + H * 0.905) break;
  if (P == Me) SolidA(C, X, Y, CW, CH, RGBA(217,177,52,46)); else SolidA(C, X, Y, CW, CH, RGBA(168,198,156,30));
  BX = X + RM(0.55);
  DrawRankA(C, P, BX, Y + (CH - RM(1.1)) / 2, RM(1.1)); BX += RM(1.1) + RM(0.45);
  if (class'AAOFlags'.static.HasFlag(S)) { class'AAOFlags'.static.Draw(C, S, BX, Y + (CH - RM(0.75)) / 2, 255, RM(1.15), RM(0.75)); BX += RM(1.15) + RM(0.4); }
  if (P == Me) DAC(C, P.PlayerName, BX, Y, CH, 23, cGold, CM); else DAC(C, P.PlayerName, BX, Y, CH, 23, RGBA(233,236,230,255), CM);
  X += CW + RM(0.45);
 }
 // bottom bar hint + the join button
 if (TeamPage != None)
 {
  S = "Deathmatch has no teams. Join and you spawn right away.";
  class'AAOChrome'.static.Draw(C, 18, TeamPage.ActualLeft() + TeamPage.ActualWidth() * TBL, TeamPage.ActualTop() + TeamPage.ActualHeight() * (TeamT + 0.9256 * TeamK), TeamPage.ActualWidth() * TBW, TeamPage.ActualHeight() * 0.06 * TeamK);
  DAC(C, S, TeamPage.ActualLeft() + TeamPage.ActualWidth() * (TBL + 0.0075), TeamPage.ActualTop() + TeamPage.ActualHeight() * (TeamT + 0.9256 * TeamK), TeamPage.ActualHeight() * 0.06 * TeamK, 23, RGBA(207,220,198,255), 1.0);
  if (TeamPage.b_Auto != None)
  {
   if (bIn)
   {
    // our gold JOINED box in the button's place (a disabled stock button would be drawn greyed out)
    BX = TeamPage.b_Auto.ActualLeft(); BY = TeamPage.b_Auto.ActualTop(); BW = TeamPage.b_Auto.ActualWidth(); BH = TeamPage.b_Auto.ActualHeight();
    if (TeamPage.b_Auto.bVisible) { TeamPage.b_Auto.bVisible = false; TeamPage.b_Auto.bAcceptsInput = false; }
    if (BW > 0) JoinedBox(C, BX, BY, BW, BH);
   }
   else
   {
    if (!TeamPage.b_Auto.bVisible) { TeamPage.b_Auto.bVisible = true; TeamPage.b_Auto.bAcceptsInput = true; }
    TeamPage.b_Auto.Caption = "JOIN MATCH"; if (TeamPage.b_Auto.MenuState == MSAT_Disabled) TeamPage.b_Auto.EnableMe();
   }
  }
 }
}
// gold "check JOINED" box (design 24 / 26)
function JoinedBox(Canvas C, float X, float Y, float W, float H)
{
 local float TW, IX;
 SolidA(C, X, Y, W, H, RGBA(217,177,52,40));
 class'AAOChrome'.static.Draw(C, 28, X, Y, W, H, true, RGBA(217,177,52,170));
 TW = WA("JOINED", 27, 1.12, 0.14);
 IX = X + (W - TW - RM(1.5)) / 2;
 class'AAOIcons'.static.Draw(C, 19, IX, Y + (H - RM(1.1)) / 2, RM(1.1), RM(1.1), cGold, true);
 DAC(C, "JOINED", IX + RM(1.5), Y, H, 27, cGold, 1.12, 0.14);
}

function UpdateWeaponPageDM()
{
 local AAGameMenu_WeaponClass WC;
 local float K;
 WC = AAGameMenu_WeaponClass(FindTabPanel('AAGameMenu_WeaponClass'));
 if (WC == None) return;
 if (!FFA())
 {
  if (bWeaponDMHidden)
  {
   bWeaponDMHidden = false;
   WC.lb_UnassignedTeam.bVisible = true; WC.lb_Unit.bVisible = true; WC.ch_Medic.bVisible = true;
   WC.i_PreferencePanel.bVisible = true; WC.i_LoadoutPanel.bVisible = true;
   WC.lb_UnassignedTeam.bAcceptsInput = true; WC.lb_Unit.bAcceptsInput = true; WC.ch_Medic.bAcceptsInput = true;
   if (WC.TeamHead != None) WC.TeamHead.bVisible = true; if (WC.DeployHead != None) WC.DeployHead.bVisible = true;
   if (WC.TeamBack != None) WC.TeamBack.bVisible = true; if (WC.DeployBack != None) WC.DeployBack.bVisible = true;
   HookInfoBackground(WC.i_Background, 7);  // 7 = the shared outer page frame (AAOMenuStyle.DrawImage)
   WC.OnClick = None;
   HookInfoBackground(WC.i_PreferencePanel, 0); HookInfoBackground(WC.i_LoadoutPanel, 0);
   HookInfoBackground(WC.TeamBack, 0); HookInfoBackground(WC.DeployBack, 0);
  }
  HookInfoBackground(WC.i_Background, 7);  // always in the classic look, not only after a deathmatch page was shown
  return;
 }
 HookInfoBackground(WC.i_PreferencePanel, -1); HookInfoBackground(WC.i_LoadoutPanel, -1);
 HookInfoBackground(WC.TeamBack, -1); HookInfoBackground(WC.DeployBack, -1);
 bWeaponDMHidden = true;
 K = PageK(WC);
 HookInfoBackground(WC.i_Background, 5);
 HideParts(WC.lb_UnassignedTeam); HideParts(WC.lb_Unit); HideParts(WC.ch_Medic); HideParts(WC.i_PreferencePanel); HideParts(WC.i_LoadoutPanel);
 HideParts(WC.TeamHead); HideParts(WC.DeployHead); HideParts(WC.TeamBack); HideParts(WC.DeployBack);
 if (WC.ActualHeight() > 0) PlaceTeamPart(WC.cb_Loadout, 0.86, (RM(13.1) + RM(0.95) + RM(0.8)) / WC.ActualHeight(), 0.12, RM(2.45) / WC.ActualHeight());
 WC.bAcceptsInput = true; WC.bCaptureMouse = true; WC.OnClick = InfoClick;
 // owner, 9 Nov 2026: "jezeli wchodzimy na deathmatcha, to od razu niech nam pokaze weapon class": a player who is not in
 // the match yet gets the Weapon class tab first (once per menu); picking a class there joins him (InfoAction 20-22)
 if (!bDMWeaponFirst && !OnTeam()) { bDMWeaponFirst = true; ShowTabOf(WC); }
}
// switches the menu to the tab of this panel the way a click on its tab button does
function ShowTabOf(GUIComponent Panel)
{
 local int I;
 if (StyledPage == None || StyledPage.c_Tabs == None) return;
 for (I = 0; I < StyledPage.c_Tabs.TabStack.Length; I++)
  if (StyledPage.c_Tabs.TabStack[I].MyPanel == Panel)
  {
   if (StyledPage.c_Tabs.ActiveTab != StyledPage.c_Tabs.TabStack[I]) StyledPage.c_Tabs.TabStack[I].OnClick(StyledPage.c_Tabs.TabStack[I]);
   return;
  }
}
function int ClassCount(string Letter)
{
 local array<PlayerReplicationInfo> List;
 local int I, N;
 CollectTeam(0, List);
 for (I = 0; I < List.Length; I++) if (WeaponLetter(List[I]) == Letter) N++;
 return N;
}
// Weapon class (F2) per design png/deathmatch 23 / 24: class cards (big letter badge, name, rifle, kit, players,
// Select / check SELECTED), right column: IN THE MATCH box (JOINED / Join match, Spectate) and a separate WEAPON
// LOADOUT box with the stock loadout picker.
function DrawDMWeapon(Canvas C, float X, float Y, float W, float H)
{
 local float LW, RX, RW, CX, CY, CW, CH, TY, BS, B1;
 local int I, N;
 local string Code, Name, Gun, Kit, S, Need;
 local bool bSel;
 HitN = 0;
 LW = W * 0.55; RX = X + LW + RM(1.2); RW = W - LW - RM(1.2);
 class'AAOChrome'.static.Draw(C, 18, X, Y, LW, H);
 DA(C, "WEAPON CLASS", X + RM(1.2), Y + RM(1.15), 20, RGBA(243,236,217,255), 1.08, 0.05);
 S = "Deathmatch | no teams, no squads";
 DotLine(C, S, X + LW - RM(1.2) - WA("Deathmatch", 23, 1.0) - RM(0.77) - WA("no teams, no squads", 23, 1.0), Y + RM(1.5), 23, RGBA(163,191,107,255), RGBA(163,191,107,255), 1.0);
 DA(C, "Pick your weapon. You spawn with it on your next respawn.", X + RM(1.2), Y + RM(1.15) + LHA(20, 1.08) + RM(0.2), 23, RGBA(207,220,198,255), 1.05);
 CW = (LW - RM(2.4) - RM(0.7) * 2) / 3; CH = FMin(H * 0.42, RM(15.0)); CY = Y + RM(5.0);
 for (I = 0; I < 3; I++)
 {
  CX = X + RM(1.2) + I * (CW + RM(0.7));
  Need = "";
  if (I == 0) { Code = "R"; Name = "Rifleman"; Gun = "M16A2 rifle"; Kit = "6 magazines, frag, smoke, flashbang"; S = "r"; }
  if (I == 1) { Code = "AR"; Name = "Automatic rifleman"; Gun = "M249 SAW"; Kit = "3 box magazines, frag, smoke"; S = "ar"; }
  if (I == 2) { Code = "S"; Name = "Sniper"; Gun = "M24 sniper rifle"; Kit = "5 clips, M9 pistol, smoke"; S = "s"; }
  bSel = DMClass == S;
  if (bSel) { SolidA(C, CX, CY, CW, CH, RGBA(217,177,52,34)); class'AAOChrome'.static.Draw(C, 28, CX, CY, CW, CH, true, RGBA(217,177,52,175)); }
  else { SolidA(C, CX, CY, CW, CH, RGBA(6,10,9,96)); class'AAOChrome'.static.Draw(C, 28, CX, CY, CW, CH, true, RGBA(63,95,82,120)); }
  // class letter badge
  BS = RM(2.9);
  SolidA(C, CX + RM(1.1), CY + RM(1.0), BS, RM(2.4), RGBA(24,40,36,255));
  class'AAOChrome'.static.Draw(C, 28, CX + RM(1.1), CY + RM(1.0), BS, RM(2.4), true, RGBA(63,95,82,255));
  DAC(C, Code, CX + RM(1.1) + (BS - WA(Code, 23, 1.3)) / 2, CY + RM(1.0), RM(2.4), 23, RGBA(214,230,204,255), 1.3);
  TY = CY + RM(4.3);
  DA(C, Caps(Name), CX + RM(1.1), TY, 21, RGBA(243,236,217,255), 1.0, 0.05); TY += LHA(21, 1.0) + RM(0.2);
  DA(C, Gun, CX + RM(1.1), TY, 23, RGBA(219,230,211,255), 1.12); TY += LHA(23, 1.12) + RM(0.15);
  TY = WrapA(C, Kit, CX + RM(1.1), TY, CW - RM(2.2), 23, RGBA(207,220,198,255), 0.95);
  N = ClassCount(Code);
  S = string(N) $ " players"; if (N == 1) S = "1 player";
  DA(C, S, CX + RM(1.1), CY + CH - RM(4.6), 23, RGBA(143,169,136,255), 0.98);
  if (bSel)
  {
   class'AAOIcons'.static.Draw(C, 19, CX + RM(1.1), CY + CH - RM(2.85) + (RM(2.5) - RM(0.95)) / 2, RM(0.95), RM(0.95), cGold, true);
   DAC(C, "SELECTED", CX + RM(1.1) + RM(1.3), CY + CH - RM(2.85), RM(2.5), 22, cGold, 1.3, 0.12);
  }
  else BtnA(C, CX + RM(1.1), CY + CH - RM(3.35), CW - RM(2.2), RM(2.5), "Select", 0, 20 + I);
 }
 // right: IN THE MATCH box, then the WEAPON LOADOUT box
 B1 = RM(13.1);
 class'AAOChrome'.static.Draw(C, 18, RX, Y, RW, B1);
 if (OnTeam())
 {
  DA(C, "IN THE MATCH", RX + RM(1.2), Y + RM(1.15), 20, RGBA(243,236,217,255), 1.08, 0.05);
  DA(C, "You are playing. Your new weapon is used on the next respawn.", RX + RM(1.2), Y + RM(1.15) + LHA(20, 1.08) + RM(0.25), 23, RGBA(207,220,198,255), 1.05);
  JoinedBox(C, RX + RM(1.2), Y + RM(5.2), RW - RM(2.4), RM(3.0));
 }
 else
 {
  DA(C, "JOIN THE MATCH", RX + RM(1.2), Y + RM(1.15), 20, RGBA(243,236,217,255), 1.08, 0.05);
  DA(C, "No team to pick. Choose a weapon and join, you spawn right away.", RX + RM(1.2), Y + RM(1.15) + LHA(20, 1.08) + RM(0.25), 23, RGBA(207,220,198,255), 1.05);
  BtnA(C, RX + RM(1.2), Y + RM(5.2), RW - RM(2.4), RM(3.0), "Join match", 0, 30);
 }
 BtnA(C, RX + RM(1.2), Y + RM(8.95), RW - RM(2.4), RM(3.1), "Spectate", 0, 31);
 class'AAOChrome'.static.Draw(C, 18, RX, Y + B1 + RM(0.95), RW, RM(4.05));
 DAC(C, "WEAPON LOADOUT", RX + RM(1.2), Y + B1 + RM(0.95), RM(4.05), 21, RGBA(243,236,217,255), 0.92, 0.05);
}
// Weapon class slot row: group mark (squad command chevrons / fireteam letter A-D) on the first row of a group,
// leader + weapon class icons of the slot in our boxes, rank insignia, flag, name and honor of the occupant (yours
// gold) or "Open slot"; the Select / Swap / Pending buttons are the list's own (DrawButtons).
function DrawUnitRowA(Canvas Canvas, int I, float X, float Y, float W, float HT, bool bSelected, bool bPending)
{
 local AAUnitGMCList L;
 local int G, Pos, Slot;
 local PlayerReplicationInfo PI, Me;
 local AGP_PlayerStart PS;
 local Material Icon;
 local float CL, CW, RowX, RowW, BS, BX, BY, NX, RX;
 local string S;
 local color Ink;
 L = UnitList;
 if (L == None || L.Team == None || L.IsSeparator(I)) return;
 CanvasRef = Canvas;
 SetupScale(Canvas);
 Canvas.Style = 1;
 if (PlayerOwner() != None) Me = PlayerOwner().PlayerReplicationInfo;
 G = L.GetGroup(I);
 Pos = L.GetPositionInGroup(G, I);
 PI = L.Team.GetPlayerRequest(G, Pos);
 PS = L.Team.GetPlayerStart(G, Pos);
 RowX = X + L.ActualWidth() * 0.15;
 RowW = X + W - RowX;
 if (Pos == 0)
 {
  if (G == 0) class'AAOIcons'.static.Draw(Canvas, 0, X + RM(0.5), Y, HT * 1.3, HT * 1.3, RGBA(168,198,156,115), true);
  else DA(Canvas, Chr(64 + G), X + RM(0.6), Y - HT * 0.15, 20, RGBA(168,198,156,90), HT * 1.5 / LHA(20));
 }
 // own slot: the same row as the others, only the name is gold (owner 14 Nov 2026, like the original)
 Box(Canvas, RowX, Y + 1, RowW, HT - 2, RGBA(168,198,156,15));
 BS = FMin(HT - 4, RM(1.375));
 BX = RowX + RM(0.4); BY = Y + (HT - BS) / 2;
 Icon = None; if (PS != None) Icon = L.GetRankIcon(PS);
 if (Icon != None)
 {
  class'AAOChrome'.static.Draw(Canvas, 27, BX, BY, BS, BS);
  Canvas.DrawColor = RGBA(233,236,239,255); Canvas.SetPos(BX + 2, BY + 2); Canvas.DrawTile(Icon, BS - 4, BS - 4, 0, 0, 32, 32);
  BX += BS + 3;
 }
 Icon = None; if (PS != None) Icon = L.GetClassIcon(PS);
 if (Icon != None)
 {
  class'AAOChrome'.static.Draw(Canvas, 26, BX, BY, BS, BS);
  Canvas.DrawColor = RGBA(163,195,138,255); Canvas.SetPos(BX + 2, BY + 2); Canvas.DrawTile(Icon, BS - 4, BS - 4, 0, 0, 32, 32);
  BX += BS + 3;
 }
 NX = BX + RM(0.5);
 if (PI != None)
 {
  // owner 15 Nov 2026: rank insignia and flag on the left, in front of the nick, honor right after it; no YOUR SLOT label
  // (it glowed where the original has nothing): our nick and honor are gold, the row is the same as the others
  RX = RowX + RowW - RM(0.75);
  if (I < L.Buttons.Length && L.Buttons[I] != None && L.Buttons[I].bVisible) RX = FMin(RX, L.Buttons[I].ActualLeft() - RM(0.6));
  DrawRankA(Canvas, PI, NX, Y + (HT - RM(1.125)) / 2, RM(1.125)); NX += RM(1.125) + RM(0.5);
  Slot = CountSlot(PI);
  if (Slot >= 0 && class'AAOFlags'.static.HasFlag(SharedState.GetCountry(Slot)))
  { class'AAOFlags'.static.Draw(Canvas, SharedState.GetCountry(Slot), NX, Y + (HT - RM(0.75)) / 2, 255, RM(1.125), RM(0.75)); NX += RM(1.125) + RM(0.5); }
  Ink = MeInk(PI == Me, cText);
  S = FitA(PI.PlayerName, RX - NX - RM(3), 23);
  DAC(Canvas, S, NX, Y, HT, 23, Ink);
  NX += WA(S, 23) + RM(0.4);
  DAC(Canvas, string(PI._iTrust), NX, Y, HT, 25, MeInk(PI == Me, RGBA(159,199,217,255)), 0.86);
 }
 else DAC(Canvas, "Open slot", NX, Y, HT, 23, RGBA(111,135,107,255));
 L.GetCellLeftWidth(2, CL, CW);
 // the list's Select / Swap buttons live outside the component tree: give them the design style once
 if (I < L.Buttons.Length && L.Buttons[I] != None && AAOMenuStyle(L.Buttons[I].Style) == None)
 {
  L.Buttons[I].Style = MakeSkinStyle(0, L.Buttons[I].Style);
  L.Buttons[I].bWrapCaption = false;
 }
 L.DrawButtons(Canvas, PI, I, X, Y, CL, CW);
 // locked slot (owner 8 Nov: "a padlock on every locked one"): the row is dimmed and the disabled button carries a padlock
 if (I < L.Buttons.Length && L.Buttons[I] != None && L.Buttons[I].bVisible && L.Buttons[I].MenuState == MSAT_Disabled)
 {
  Box(Canvas, RowX, Y + 1, L.Buttons[I].ActualLeft() - RowX - 2, HT - 2, RGBA(6,10,9,110));
  BS = FMin(L.Buttons[I].ActualHeight() * 0.62, RM(1.1));
  class'AAOIcons'.static.Draw(Canvas, 14, L.Buttons[I].ActualLeft() + RM(0.55), L.Buttons[I].ActualTop() + (L.Buttons[I].ActualHeight() - BS) / 2, BS, BS, RGBA(217,177,52,230), true);
 }
}
// bottom bar surface + "T Say  Y Team say" key hints (hidden on narrow screens like the prototype)
function DrawFooterA(Canvas C, float X, float Y, float W, float H)
{
 local float KX, KS;
 CanvasRef = C;
 SetupScale(C);
 class'AAOChrome'.static.Draw(C, 20, X, Y, W, H);
 if (bW1100) return;
 KS = RM(1.375); KX = X + RM(1.0);
 class'AAOChrome'.static.Draw(C, 14, KX, Y + (H - KS) / 2, KS, KS);
 DAC(C, "T", KX + (KS - WA("T", 28)) / 2, Y, H, 28, cText);
 KX += KS + RM(0.375);
 DAC(C, "Say", KX, Y, H, 23, RGBA(168,198,156,255), 0.93);
 KX += WA("Say", 23, 0.93) + RM(0.875);
 class'AAOChrome'.static.Draw(C, 14, KX, Y + (H - KS) / 2, KS, KS);
 DAC(C, "Y", KX + (KS - WA("Y", 28)) / 2, Y, H, 28, cText);
 KX += KS + RM(0.375);
 DAC(C, "Team say", KX, Y, H, 23, RGBA(168,198,156,255), 0.93);
}

// ---- frame / input --------------------------------------------------------------------------------------------
function bool InternalOnDraw(Canvas C)
{
	local float L, T0, W, H, Edge, BottomReserve, TH, HeaderH, PanelH, PadX, PadY, BottomContent;
	local int I, N0, N1, Slots, BaseRows, Extra0, Extra1;
	local GameReplicationInfo GRI;
	local byte OldStyle;
	local color OldColor;
	local Plane OldModulate;

 VoiceBtnR = 0;   // skin 0 has no header toggle; skin 1 sets it again in DrawHeaderA
 if (Skin == 1) return InternalOnDrawA(C);
 ResetFrameSlots();
 ApplyMenuStyle();
 LayoutMenuChrome(C);
 // Reference viewport frame: independent of native panel docking offsets.
 // bigger table (owner, 6 Nov 2026: room for more players): wider, less top margin, 26 px rows
 Edge = 20; T0 = 60; BottomReserve = 76;
 if (C.SizeX <= 1100 || C.SizeY <= 800)
 { Edge = 12; T0 = 60; BottomReserve = 68; }
 W = FMin(1440, C.SizeX - 2 * Edge);
 L = (C.SizeX - W) / 2;
 H = C.SizeY - T0 - BottomReserve;
 // Keep clear of original actions until their full replacement layout is ready.
 if (StyledPage != None && StyledPage.b_Settings != None)
  H = FMin(H, StyledPage.b_Settings.ActualTop() - T0 - 12);
 if (White == None || W < 50 || H < 50) return false;
 OldStyle = C.Style;
 OldColor = C.DrawColor;
 OldModulate = C.ColorModulate;
 C.ColorModulate.X = 1;
 C.ColorModulate.Y = 1;
 C.ColorModulate.Z = 1;
 C.ColorModulate.W = 1;
 C.Style = 1;
	SetFont(C, "AAFontSmall");
	TH = TextH(C);
	if (PlayerOwner() != None) GRI = PlayerOwner().GameReplicationInfo;
	if (GRI != None)
		for (I = 0; I < GRI.PRIArray.Length; I++)
		{
			if (TeamOf(GRI.PRIArray[I]) == 0) N0++;
			if (TeamOf(GRI.PRIArray[I]) == 1) N1++;
		}
	SetFont(C, "AAFontLarge");
	HeaderH = 64;
 PadX = 24; PadY = 20;
 if (C.SizeX <= 1100 || C.SizeY <= 800) { PadX = 16; PadY = 14; }
 if (C.SizeX <= 1100 || C.SizeY <= 800) TableRowH = 22;
 else TableRowH = 26;
 SpectatorHeight=SpectatorStrip(C,L+PadX,0,W-2*PadX,false);
 BottomContent=TH*3;
 if (SpectatorHeight>0) BottomContent=SpectatorHeight+10;
 BaseRows = Max(1, int((TeamMinHeight(C) - 16 - TH * 1.6) / TableRowH));
 Slots = Max(0, int((H - 2 * PadY - HeaderH - 14 - BottomContent - 2 * TeamMinHeight(C)) / TableRowH));
 Extra0 = Min(Max(0, N0 - BaseRows), Slots / 2);
 Extra1 = Min(Max(0, N1 - BaseRows), Slots - Extra0);
 Extra0 = Min(Max(0, N0 - BaseRows), Slots - Extra1);
 TeamCapacity[0] = Min(Max(N0, 1), BaseRows + Extra0);
 TeamCapacity[1] = Min(Max(N1, 1), BaseRows + Extra1);
 PanelH = FMin(H, 2 * PadY + HeaderH + 14 + BottomContent +
  FMax(TeamMinHeight(C), 16 + TH * 1.6 + TableRowH * TeamCapacity[0]) +
  FMax(TeamMinHeight(C), 16 + TH * 1.6 + TableRowH * TeamCapacity[1]));
 if (FFA())
 {
  // one list: the second team's room goes to it
  N0 += N1; N1 = 0;
  Slots = Max(0, int((H - 2 * PadY - HeaderH - 14 - TH * 3 - 16 - TH * 1.6) / TableRowH));
  TeamCapacity[0] = Min(Max(N0, 1), Max(BaseRows, Slots));
  TeamCapacity[1] = 1;
  PanelH = FMin(H, 2 * PadY + HeaderH + 14 + TH * 3 + FMax(TeamMinHeight(C), 16 + TH * 1.6 + TableRowH * TeamCapacity[0]));
 }
 // Reference vertically centres panels shorter than the available viewport frame.
 T0 += FMax(0, (H - PanelH) / 2);
	// Combined fill and reference inset outline: same nine slices as the old fill.
	class'AAOChrome'.static.Draw(C, ChromePanel, L, T0, W, PanelH);
	if (CardPRI != None && !Alive(CardPRI))
		CardPRI = None;
	DrawTable(C, L + PadX, T0 + PadY, W - 2 * PadX, PanelH - 2 * PadY);
	if (CardPRI != None)
		DrawCard(C, L + PadX, T0 + PadY, W - 2 * PadX, PanelH - 2 * PadY);
	C.Style = OldStyle;
	C.DrawColor = OldColor;
	C.ColorModulate = OldModulate;
	return true;
}

function bool InternalOnKeyEvent(out byte Key, out byte State, float Delta)
{
 local name KeyName, ActionName;
 local int I, Step;
 KeyName = GetEnum(enum'Engine.Interactions.EInputKey', Key);
 ActionName = GetEnum(enum'Engine.Interactions.EInputAction', State);
 if (ActionName != 'IST_Press' && ActionName != 'IST_Hold') return false;
 if (KeyName == 'IK_Escape' && CardPRI != None) { CardPRI=None; return true; }
 for (I = 0; I < 2; I++)
  if (Controller.MouseX >= RowLeft && Controller.MouseX <= ScrollX[I] + 9 &&
      Controller.MouseY >= ScrollT[I] && Controller.MouseY <= ScrollB[I])
   ActiveScrollTeam = I;
 I = ActiveScrollTeam;
 if (TeamCount[I] <= TeamCapacity[I]) return false;
 if (KeyName == 'IK_MouseWheelDown' || KeyName == 'IK_Down') Step = 1;
 else if (KeyName == 'IK_MouseWheelUp' || KeyName == 'IK_Up') Step = -1;
 else if (KeyName == 'IK_PageDown') Step = TeamCapacity[I];
 else if (KeyName == 'IK_PageUp') Step = -TeamCapacity[I];
 else if (KeyName == 'IK_Home') Step = -TeamCount[I];
 else if (KeyName == 'IK_End') Step = TeamCount[I];
 else return false;
 TeamOffset[I] = Clamp(TeamOffset[I] + Step, 0, TeamCount[I] - TeamCapacity[I]);
 CardPRI = None;
 return true;
}

function bool InternalOnClick(GUIComponent Sender)
{
	local int i;
	local float MX, MY;

	MX = Controller.MouseX;
	MY = Controller.MouseY;
 if (VoiceBtnR > 0 && MX >= VoiceBtnL && MX <= VoiceBtnR && MY >= VoiceBtnT && MY <= VoiceBtnB) { ToggleMuteAll(); return true; }
 for (i = 0; i < 2; i++)
  if (TeamCount[i] > TeamCapacity[i] && MX >= ScrollX[i] - 3 && MX <= ScrollX[i] + 9 &&
      MY >= ScrollT[i] && MY <= ScrollB[i])
  {
   ActiveScrollTeam = i;
   TeamOffset[i] = Clamp(int((MY - ScrollT[i]) / FMax(1, ScrollB[i] - ScrollT[i]) *
    (TeamCount[i] - TeamCapacity[i] + 1)), 0, TeamCount[i] - TeamCapacity[i]);
   CardPRI = None;
   return true;
  }

	if (CardPRI != None)
	{
  for (i=0;i<NumRows;i++)
   if (RowPRI[i]==CardPRI && MY>=RowTop[i] && MY<RowBottom[i] && MX>=RowStartX[i] && MX<=RowEndX[i])
   { CardPRI=None; return true; }

  if (MX >= CardL && MX <= CardL + CardW && MY >= CardT && MY <= CardT + CardH)
  {
   if (MY >= BtnT && MY <= BtnB)
    for (i = 0; i < 3; i++) if (MX >= BtnL[i] && MX <= BtnR[i]) { CardAction(i); return true; }
   for (i = 0; i < NumReasons; i++)
    if (MX >= ReasonL[i] && MX <= ReasonR[i] && MY >= ReasonT[i] && MY <= ReasonB[i]) { CardReason(i); return true; }
   return true;
  }
  CardPRI = None;
  CardMode = 0;
	}
 if (SpecMoreR>0 && MX>=SpecMoreL && MX<=SpecMoreR && MY>=SpecMoreT && MY<=SpecMoreB)
 { SpecStart=SpecNext; CardPRI=None; return true; }
	for (i = 0; i < NumRows; i++)
		if (MY >= RowTop[i] && MY < RowBottom[i] && MX >= RowStartX[i] && MX <= RowEndX[i])
		{
			CardPRI = RowPRI[i];
			CardMode = 0;
			return true;
		}
	return false;
}

function AAOPicture Pic(int I)
{
 if (I < 0 || I >= 22) return None;
 if (Pics[I] != None) return Pics[I];
 Pics[I] = new class'AAOPicture';
 if (I == 0) Pics[I].Slot = Texture(DynamicLoadObject("AAO285UI.UI.PicLogo", class'Texture', true));
 else if (I == 1) { Pics[I].Slot = Texture(DynamicLoadObject("AAO285UI.UI.PicBanner", class'Texture', true)); Pics[I].PicW = 512; Pics[I].PicH = 128; }
 else { Pics[I].Slot = Texture(DynamicLoadObject("AAO285UI.UI.PicRow" $ (I - 2), class'Texture', true)); Pics[I].PicW = 32; Pics[I].PicH = 32; }
 return Pics[I];
}
function AAOAvatars Avatars()
{
 if (AvatarSlot == None) AvatarSlot = new class'AAOAvatars';
 return AvatarSlot;
}

defaultproperties
{
 TrkPage=1
 TrkPeriodName(0)="All time"
 TrkPeriodName(1)="30 days"
 TrkPeriodName(2)="7 days"
 TrkPPage=1
 TrkModeName(0)="Players"
 TrkModeName(1)="Clans"
 TrkModeName(2)="PAC (anti-cheat)"
 TrkModeSub(0)="Live ranking"
 TrkModeSub(1)="Clans"
 TrkModeSub(2)="PAC anti-cheat"
 TrkTabName(0)="Overview"
 TrkTabName(1)="Stats"
 TrkTabName(2)="Matches"
 TrkTabName(3)="Maps"
 TrkTabName(4)="Medals"
 TrkTabName(5)="Friends"
 TrkTabName(6)="Anti-cheat"
 TrkTabKey(0)="o"
 TrkTabKey(1)="s"
 TrkTabKey(2)="m"
 TrkTabKey(3)="a"
 TrkTabKey(4)="d"
 TrkTabKey(5)="f"
 TrkTabKey(6)="b"
 TBL=0.0155
 TBW=0.969
 DMClass="r"
 LinkLabel(0)="Website"
 LinkShort(0)="aao285.gg"
 LinkUrl(0)="https://aao285.gg/"
 LinkLabel(1)="Tracker and rankings"
 LinkShort(1)="aao285.gg/tracker"
 LinkUrl(1)="https://aao285.gg/tracker/"
 LinkLabel(2)="Server browser"
 LinkShort(2)="aao285.gg/servers"
 LinkUrl(2)="https://aao285.gg/servers/"
 LinkLabel(3)="Downloads"
 LinkShort(3)="aao285.gg/downloads"
 LinkUrl(3)="https://aao285.gg/downloads/"
 LinkLabel(4)="Host your own server"
 LinkShort(4)="aao285.gg/host"
 LinkUrl(4)="https://aao285.gg/host"
 LinkLabel(5)="Rules of conduct"
 LinkShort(5)="aao285.gg/rules"
 LinkUrl(5)="https://aao285.gg/rules/"
 LinkLabel(6)="Contact the team"
 LinkShort(6)="admin@aao285.gg"
 LinkUrl(6)="mailto:admin@aao285.gg"
 LinkUrl(7)="https://discord.gg/seBRugCdmt"
 HelpCol(0)="HONOR"
 HelpColText(0)="Your experience level. Grows from score on honor-enabled servers, ROE takes it away."
 HelpCol(1)="SCORE"
 HelpColText(1)="Total for this map: goals + leader + enemy + KIA + ROE."
 HelpCol(2)="GOALS"
 HelpColText(2)="Objective points: capturing, holding, winning the round."
 HelpCol(3)="LEADER"
 HelpColText(3)="Squad and fireteam leaders gain on a win, lose on a loss."
 HelpCol(4)="ENEMY"
 HelpColText(4)="+10 for each enemy neutralized."
 HelpCol(5)="KIA"
 HelpColText(5)="-10 each time you are killed in action."
 HelpCol(6)="ROE"
 HelpColText(6)="Penalty for hurting teammates or civilians. Around -400 gets you kicked."
 HelpCol(7)="PING"
 HelpColText(7)="Your connection to the server in milliseconds."
 HelpIcon(0)=0
 HelpIconName(0)="Squad leader"
 HelpIcon(1)=1
 HelpIconName(1)="Fireteam leader"
 HelpIcon(2)=2
 HelpIconName(2)="Fireteam member"
 HelpIcon(3)=-1
 HelpIconText(3)="A"
 HelpIconName(3)="Fireteam (A to D)"
 HelpIcon(4)=-1
 HelpIconText(4)="R"
 HelpIconName(4)="Rifleman"
 HelpIcon(5)=-1
 HelpIconText(5)="AR"
 HelpIconName(5)="Automatic rifleman"
 HelpIcon(6)=-1
 HelpIconText(6)="S"
 HelpIconName(6)="Sniper"
 HelpIcon(7)=10
 HelpIconName(7)="AAO285 Staff"
 HelpIcon(12)=-2
 HelpIconText(12)="5"
 HelpIconName(12)="U.S. Army Active (original AA group)"
 HelpIcon(8)=12
 HelpIconCol(8)=(R=163,G=191,B=107,A=255)
 HelpIconName(8)="Speaking"
 HelpIcon(9)=13
 HelpIconCol(9)=(R=232,G=112,B=95,A=255)
 HelpIconName(9)="Muted by you"
 HelpIcon(10)=15
 HelpIconCol(10)=(R=163,G=191,B=107,A=255)
 HelpIconName(10)="Team radio (hold V)"
 HelpIcon(11)=-1
 HelpIconText(11)="x"
 HelpIconName(11)="Killed this round"
 HelpKey(0)="F1"
 HelpKeyText(0)="Scoreboard"
 HelpKey(1)="F2"
 HelpKeyText(1)="Weapon class"
 HelpKey(2)="F3"
 HelpKeyText(2)="Team select"
 HelpKey(3)="F5"
 HelpKeyText(3)="Map"
 HelpKey(4)="V"
 HelpKeyText(4)="Team voice (hold)"
 HelpKey(5)="T"
 HelpKeyText(5)="Say"
 HelpKey(6)="Y"
 HelpKeyText(6)="Team say"
 HelpKey(7)="M"
 HelpKeyText(7)="Call for medic"
 HelpKey(8)="B"
 HelpKeyText(8)="Binoculars"
 HelpKey(9)="N"
 HelpKeyText(9)="Night vision"
 HelpKey(10)="Esc"
 HelpKeyText(10)="Menu"
 HelpKey(11)="`"
 HelpKeyText(11)="Console"

	bAcceptsInput=True
	bCaptureMouse=True
	Skin=1
	RankIcon(0)="recruit"
	RankIcon(1)="pvt"
	RankIcon(2)="pfc"
	RankIcon(3)="cpl"
	RankIcon(4)="sgt"
	RankIcon(5)="ssg"
	RankIcon(6)="sfc"
	RankIcon(7)="msg"
	RankIcon(8)="sgm"
	RankIcon(9)="1lt"
	RankIcon(10)="cpt"
	RankIcon(11)="maj"
	RankIcon(12)="gen"
	RankName(0)="Recruit"
	RankName(1)="Private"
	RankName(2)="Private First Class"
	RankName(3)="Corporal"
	RankName(4)="Sergeant"
	RankName(5)="Staff Sergeant"
	RankName(6)="Sergeant First Class"
	RankName(7)="Master Sergeant"
	RankName(8)="Sergeant Major"
	RankName(9)="Lieutenant"
	RankName(10)="Captain"
	RankName(11)="Major"
	RankName(12)="General"
	RankHonor(0)=10
	RankHonor(1)=20
	RankHonor(2)=30
	RankHonor(3)=40
	RankHonor(4)=50
	RankHonor(5)=60
	RankHonor(6)=70
	RankHonor(7)=80
	RankHonor(8)=90
	RankHonor(9)=100
	RankHonor(10)=104
	RankHonor(11)=107
	RankHonor(12)=110
	cGold=(R=217,G=164,B=65,A=255)
	cText=(R=233,G=236,B=239,A=255)
	cText2=(R=195,G=202,B=209,A=255)
	cMuted=(R=154,G=163,B=173,A=255)
	cBlue=(R=143,G=176,B=240,A=255)
	cRed=(R=240,G=122,B=131,A=255)
 cScoreValue=(R=255,G=255,B=255,A=255)
 cPenalty=(R=240,G=122,B=116,A=255)
	cGlass=(R=14,G=16,B=19,A=190)
 cHonor=(R=111,G=168,B=220,A=255)
	cBlock=(R=255,G=255,B=255,A=8)
	cRowLine=(R=39,G=41,B=44,A=255)
	cMine=(R=217,G=164,B=65,A=46)
 cMineEdge=(R=217,G=164,B=65,A=153)
 cWestRow=(R=194,G=42,B=55,A=26)
 cFFARow=(R=255,G=255,B=255,A=12)
 cEastRow=(R=47,G=95,B=196,A=31)
	cHover=(R=255,G=255,B=255,A=15)
	cDev=(R=232,G=189,B=104,A=255)
	VoteReason(0)="Player is idle"
	VoteReason(1)="Player is intentionally violating ROE"
	VoteReason(2)="Player has used foul or abusive language"
	VoteReason(3)="Player is spamming chat"
	VoteReason(4)="Player is camping"
	ReportKey(0)="cheat"
	ReportKey(1)="tk"
	ReportKey(2)="voice"
	ReportKey(3)="grief"
	ReportKey(4)="name"
	ReportKey(5)="other"
	ReportReason(0)="Cheating"
	ReportReason(1)="Teamkilling"
	ReportReason(2)="Voice / chat"
	ReportReason(3)="Griefing"
	ReportReason(4)="Offensive name"
	ReportReason(5)="Other"
}
