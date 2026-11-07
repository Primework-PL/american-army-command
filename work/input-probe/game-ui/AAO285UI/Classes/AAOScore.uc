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
var int ChromePanel, ChromeStrip, ChromeFooter, ChromeCard, ChromeWell, ChromeBar, ChromeGold;
var color cColHead, cStrip, cChip;
var array<GUIComponent> Skinned;
var int SkinPass, SkinFrame;
var bool bStackSkinned;
var GUITabButton LastActiveTab;
var AAGameMenu StyledPage, HookedPage;
// Player card actions (design/f1-menu PNG 02-05): Mute voice / Vote kick / Report. Vote kick goes to the game's own
// HumanController.ServerVoteKick (reasons 1-5 as in the original 'votekick'); mute and report are requests for the
// launcher (gpu-init-worker reads ActionSerial / ActionRequest and the launcher mutes the voice participant or posts
// the report to the aao285.gg API). Native clients: mute / report do nothing yet (no launcher bridge).
var string ActionRequest;
var int ActionSerial;
var array<string> MutedNames, ReportedNames;
var int CardMode;            // 0 buttons, 1 vote reasons, 2 report reasons, 3 "Reported", 4 "Vote started"
var float BtnL[3], BtnR[3], BtnT, BtnB;
var float ReasonL[6], ReasonR[6], ReasonT[6], ReasonB[6];
var int NumReasons;
var string VoteReason[5], ReportKey[6], ReportReason[6];
var AAOMenuStyle MenuButtonStyle, ExitButtonStyle;

var Texture White;
var ConstantColor SurfaceColor[32];
var FinalBlend SurfaceBlend[32];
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
  if (SurfaceCount == 32) return None;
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
	ColumnLabel(C, "PLAYER", X + 174, CY);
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
  else if (P == Me)
		{
   if (ChromeGold >= 0) class'AAOChrome'.static.Draw(C, ChromeGold, X, CY, W, RowH);
   else
   {
			Panel(C, X, CY, W, RowH, 6, cMine);
   RoundedFrame(C, X, CY, W, RowH, 6, cMineEdge);
   }
		}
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
  if (P == Me) TagReserve += 40;
  if (P.bAdmin) TagReserve += 52;
  if (IsDev(P)) TagReserve += 40;
  DisplayName = Fit(C, P.PlayerName, X + W - 14 - ColW * 7 - NameX - TagReserve);
  Txt(C, DisplayName, NameX, CY + (RowH - TH) / 2, Col);
  Measure(C, DisplayName, NameWidth, NameHeight);
  TagX = NameX + NameWidth + 8;
  if (P == Me) TagX = PlayerTag(C, "YOU", TagX, CY + (RowH - 18) / 2, cGold);
  if (P.bAdmin) TagX = PlayerTag(C, "ADMIN", TagX, CY + (RowH - 18) / 2, cGold);
  if (IsDev(P)) TagX = PlayerTag(C, "DEV", TagX, CY + (RowH - 18) / 2, cDev);
  if (IsMuted(P.PlayerName)) TagX = PlayerTag(C, "MUTED", TagX, CY + (RowH - 18) / 2, cPenalty);
		NumR(C, string(P._iTrust), X + 54, CY + (RowH - TH) / 2, cHonor);
		if (bAll)
		{
		NumR(C, CountText(KillCount(P)), X + W - 14 - ColW * 4, CY + (RowH - TH) / 2, cText);
		NumR(C, CountText(DeathCount(P)), X + W - 14 - ColW * 3, CY + (RowH - TH) / 2, cText2);
		NumR(C, KD(KillCount(P), DeathCount(P)), X + W - 14 - ColW * 2, CY + (RowH - TH) / 2, cText2);
		Col = cScoreValue;
		if (P.Score_Total < 0) Col = cPenalty;
		NumR(C, string(P.Score_Total), X + W - 14 - ColW * 1, CY + (RowH - TH) / 2, Col);
		}
		else
		{
  Col = cScoreValue;
  if (P.Score_Total < 0) Col = cPenalty;
		NumR(C, string(P.Score_Total), X + W - 14 - ColW * 6, CY + (RowH - TH) / 2, Col);
		NumR(C, string(P.Score_Objectives), X + W - 14 - ColW * 5, CY + (RowH - TH) / 2, cText2);
		NumR(C, string(P.Score_Leadership), X + W - 14 - ColW * 4, CY + (RowH - TH) / 2, cText2);
		NumR(C, string(P.Score_Kills), X + W - 14 - ColW * 3, CY + (RowH - TH) / 2, cText2);
		NumR(C, string(P.Score_Deaths), X + W - 14 - ColW * 2, CY + (RowH - TH) / 2, cText2);
  Col = cText2;
  if (P.Score_ROE < 0) Col = cPenalty;
		NumR(C, string(P.Score_ROE), X + W - 14 - ColW * 1, CY + (RowH - TH) / 2, Col);
		}
		NumR(C, string(int(P.Ping) * 4), X + W - 14 - ColW * 0, CY + (RowH - TH) / 2, cText2);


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
 MapTitle = "AMERICA'S ARMY";
 if (PlayerOwner() != None && PlayerOwner().Level.Title != "")
  MapTitle = PlayerOwner().Level.Title;
 if (GRI != None && GRI.GameName != "") MapTitle = GRI.GameName $ " | " $ MapTitle;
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
 class'AAOArt'.static.DrawDefaultAvatar(C,CardL+16,CardT+16,60);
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

function bool IsMuted(string PlayerName)
{
 local int I;
 for (I = 0; I < MutedNames.Length; I++) if (MutedNames[I] ~= PlayerName) return true;
 return false;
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
 if (IsMuted(P.PlayerName)) Label = "Muted";
 CardButton(C, 0, CardL + 16, Y, W, Label, Ink, IsMuted(P.PlayerName));
 CardButton(C, 1, CardL + 22 + W, Y, W, T("qv_votekick"), cText2, CardMode == 1 || CardMode == 4);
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
  if (IsMuted(P.PlayerName))
  {
   for (I = MutedNames.Length - 1; I >= 0; I--) if (MutedNames[I] ~= P.PlayerName) MutedNames.Remove(I, 1);
   ActionRequest = "unmute:" $ P.PlayerName;
  }
  else
  {
   MutedNames[MutedNames.Length] = P.PlayerName;
   ActionRequest = "mute:" $ P.PlayerName;
  }
  ActionSerial++;
 }
 else if (Button == 1) { if (CardMode == 1) CardMode = 0; else CardMode = 1; }
 else if (Button == 2 && !IsReported(P.PlayerName)) { if (CardMode == 2) CardMode = 0; else CardMode = 2; }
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
  ActionRequest = "report:" $ ReportKey[I] $ ":" $ P.PlayerName;
  ActionSerial++;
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

 if (Page.b_FavoriteServerAction != None) Page.b_FavoriteServerAction.Style = MenuButtonStyle;
 if (Page.c_Tabs != None)
  for (I=0;I<Page.c_Tabs.TabStack.Length;I++)
  {
   TabStyle = new class'AAOMenuStyle';
   TabStyle.Skin = Skin;
   TabStyle.Role = 1;
   // The original menu's keys (AAGameMenu.InternalOnKeyEvent: F1 Score, F2 Weapon class, F3 Team, F4 Map).
   if (Page.c_Tabs.TabStack[I].Caption ~= "Score") TabStyle.KeyHint = "F1";
   else if (Page.c_Tabs.TabStack[I].Caption ~= "Weapon Class") TabStyle.KeyHint = "F2";
   else if (Page.c_Tabs.TabStack[I].Caption ~= "Team") TabStyle.KeyHint = "F3";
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
  L = GUIListBase(C);
  if (L.SelectedStyle != None) L.SelectedStyle = MakeSkinStyle(8, L.SelectedStyle);
  if (L.SectionStyle != None) L.SectionStyle = MakeSkinStyle(4, L.SectionStyle);
  if (L.OutlineStyle != None) L.OutlineStyle = MakeSkinStyle(3, L.OutlineStyle);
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

// ---- frame / input --------------------------------------------------------------------------------------------
function bool InternalOnDraw(Canvas C)
{
	local float L, T0, W, H, Edge, BottomReserve, TH, HeaderH, PanelH, PadX, PadY, BottomContent;
	local int I, N0, N1, Slots, BaseRows, Extra0, Extra1;
	local GameReplicationInfo GRI;
	local byte OldStyle;
	local color OldColor;
	local Plane OldModulate;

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

defaultproperties
{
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
