//=============================================================================
// AAOScore: the AAO285 scoreboard inside the game's own Esc menu (owner, 5 Nov 2026: "in the game, instead of the
// current scoreboard after Esc, not an overlay; make it a real table"). CS2-like table in our look (dark glass, gold,
// our team blue, the other team red): team blocks with player count and total score, then one row per player: rank
// icon (from honor, as aac_stats.RANKS), name, DEV mark, honor, score, kills, KIA, K/D, ping; your own row framed in
// gold. Click a player for his card (rank, honor, round stats), Back returns to the table.
//
// AAGameMenu builds its tabs from PanelClasses[] / TournamentPanelClasses[] ("AGP_Interface.AAGameMenu_Score" is
// entry 0): the browser runtime and the native helpers point that entry at "AAO285UI.AAOScore" in memory.
// Texts: AAOText (generated from launcher/strings.json). English is forced for the current owner review.
//=============================================================================
class AAOScore extends AATeamGamePanel config(User);

var config string Lang;

var Texture White;
var Texture RankTex[13], RankDevTex[13];
var string RankIcon[13], RankName[13];
var int RankHonor[13];
var color cGold, cText, cText2, cMuted, cBlue, cRed, cGlass, cBlock, cRowLine, cMine, cHover, cDev;
var int LangIdx;
var AAOGameState SharedState;

// what the last frame drew, for clicks
var float RowTop[64], RowBottom[64], RowLeft, RowRight;
var PlayerReplicationInfo RowPRI[64];
var int NumRows;
var PlayerReplicationInfo CardPRI;
var float BackL, BackT, BackR, BackB;

function InitComponent(GUIController MyController, GUIComponent MyOwner)
{
	local int i;

	Super.InitComponent(MyController, MyOwner);
	OnDraw = InternalOnDraw;
	OnClick = InternalOnClick;
	White = Texture(DynamicLoadObject("Engine.WhiteSquareTexture", class'Texture'));
	for (i = 0; i < 13; i++)
	{
		RankTex[i] = Texture(DynamicLoadObject("AAO285_Ranks.rank_" $ RankIcon[i], class'Texture', true));
		RankDevTex[i] = Texture(DynamicLoadObject("AAO285_Ranks.rankdev_" $ RankIcon[i], class'Texture', true));
	}
	// Owner decision, 5 Nov 2026: English only until the scoreboard is approved.
	LangIdx = class'AAOText'.static.LangIndex("en");
}

function string T(string Key) { return class'AAOText'.static.Get(Key, LangIdx); }

// ---- small drawing helpers ------------------------------------------------------------------------------------
function Box(Canvas C, float X, float Y, float W, float H, color Col)
{
	C.DrawColor = Col;
	C.SetPos(X, Y);
	C.DrawTile(White, W, H, 0, 0, 2, 2);
}
function Frame(Canvas C, float X, float Y, float W, float H, color Col)
{
	Box(C, X, Y, W, 1, Col); Box(C, X, Y + H - 1, W, 1, Col);
	Box(C, X, Y, 1, H, Col); Box(C, X + W - 1, Y, 1, H, Col);
}
function Txt(Canvas C, string S, float X, float Y, color Col)
{
	C.DrawColor = Col;
	C.SetPos(X, Y);
	C.DrawText(S, false);
}
function TxtR(Canvas C, string S, float RightX, float Y, color Col)
{
	local float XL, YL;
	C.StrLen(S, XL, YL);
	Txt(C, S, RightX - XL, Y, Col);
}
function float TextH(Canvas C)
{
	local float XL, YL;
	C.StrLen("Ag", XL, YL);
	return YL;
}
function SetFont(Canvas C, string FontName)
{
	local GUIFont F;
	F = Controller.GetMenuFont(FontName);
	if (F != None)
		C.Font = F.GetFont(C.ClipX);
}
function string Fit(Canvas C, string S, float MaxW)
{
	local float XL, YL;
	C.StrLen(S, XL, YL);
	if (XL <= MaxW)
		return S;
	while (Len(S) > 1)
	{
		S = Left(S, Len(S) - 1);
		C.StrLen(S $ "...", XL, YL);
		if (XL <= MaxW)
			return S $ "...";
	}
	return S;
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
function int CountSlot(PlayerReplicationInfo P)
{
 local AAOGameState G;
 if (SharedState == None || SharedState.bDeleteMe)
 {
  SharedState = None;
  if (PlayerOwner() != None)
   foreach PlayerOwner().DynamicActors(class'AAOGameState', G)
   { SharedState = G; break; }
 }
 if (SharedState == None) return -1;
 return SharedState.PlayerSlot(P);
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

// players of one team, best score first
function CollectTeam(int Team, out array<PlayerReplicationInfo> Out)
{
	local GameReplicationInfo GRI;
	local int i, j;
	local PlayerReplicationInfo P;

	Out.Length = 0;
	if (PlayerOwner() == None)
		return;
	GRI = PlayerOwner().GameReplicationInfo;
	if (GRI == None)
		return;
	for (i = 0; i < GRI.PRIArray.Length; i++)
	{
		P = GRI.PRIArray[i];
		if (P == None || TeamOf(P) != Team)
			continue;
		j = Out.Length;
		Out.Length = j + 1;
		while (j > 0 && (Out[j - 1].Score_Total < P.Score_Total || (Out[j - 1].Score_Total == P.Score_Total && KillCount(Out[j - 1]) < KillCount(P))))
		{
			Out[j] = Out[j - 1];
			j--;
		}
		Out[j] = P;
	}
}

// ---- table ----------------------------------------------------------------------------------------------------
function float DrawTeam(Canvas C, float X, float Y, float W, int Team, string Label, color TeamCol, PlayerReplicationInfo Me)
{
	local array<PlayerReplicationInfo> List;
	local int i, Total, R;
	local float RowH, HeadH, CY, ColW, NameX, IconS, TH;
	local PlayerReplicationInfo P;
	local color Col;
	local Texture Icon;

	CollectTeam(Team, List);
	for (i = 0; i < List.Length; i++)
		Total += List[i].Score_Total;

	SetFont(C, "AAFontSmall");
	TH = TextH(C);
	RowH = FMax(TH * 1.9, 26);
	HeadH = RowH * 1.25;
	ColW = FMax(W * 0.085, 54);

	// block: glass, team colour bar on the left
	Box(C, X, Y, W, HeadH + TH * 1.6 + RowH * Max(List.Length, 1) + 8, cBlock);
	Box(C, X, Y, 3, HeadH + TH * 1.6 + RowH * Max(List.Length, 1) + 8, TeamCol);

	// head: team name, players, total score
	SetFont(C, "AAFontHeader");
	Txt(C, Label, X + 16, Y + (HeadH - TextH(C)) / 2, TeamCol);
	TxtR(C, string(Total), X + W - 14, Y + (HeadH - TextH(C)) / 2, cText);
	SetFont(C, "AAFontSmall");
	CY = Y + HeadH;

	// column captions
	Txt(C, Caps(T("sb2ColPlayer")), X + 16, CY, cMuted);
	TxtR(C, Caps(T("sb2ColPing")), X + W - 14, CY, cMuted);
	TxtR(C, Caps(T("sb2ColKd")), X + W - 14 - ColW, CY, cMuted);
	TxtR(C, Caps(T("sb2ColKia")), X + W - 14 - ColW * 2, CY, cMuted);
	TxtR(C, Caps(T("sb2ColKills")), X + W - 14 - ColW * 3, CY, cMuted);
	TxtR(C, Caps(T("sb2ColScore")), X + W - 14 - ColW * 4, CY, cMuted);
	TxtR(C, Caps(T("sb2ColHonor")), X + W - 14 - ColW * 5, CY, cMuted);
	TxtR(C, Repl(T("sb2Players"), "{n}", string(List.Length)), X + W - 14 - ColW * 6.2, Y + (HeadH - TH) / 2, cText2);
	CY += TH * 1.6;

	if (List.Length == 0)
	{
		Txt(C, T("sb2NoPlayers"), X + 16, CY + (RowH - TH) / 2, cMuted);
		return CY + RowH + 8;
	}
	IconS = RowH - 6;
	for (i = 0; i < List.Length; i++)
	{
		P = List[i];
		Box(C, X + 10, CY, W - 20, 1, cRowLine);
		if (P == Me)
		{
			Box(C, X + 10, CY, W - 20, RowH, cMine);
			Frame(C, X + 10, CY, W - 20, RowH, cGold);
		}
		else if (Controller.MouseX >= X && Controller.MouseX <= X + W && Controller.MouseY >= CY && Controller.MouseY < CY + RowH)
			Box(C, X + 10, CY, W - 20, RowH, cHover);

		// rank icon (rank + DEV corner for owner / developers)
		R = RankOf(P._iTrust);
		if (IsDev(P))
			Icon = RankDevTex[R];
		else
			Icon = RankTex[R];
		if (Icon != None)
		{
			C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
			C.SetPos(X + 16, CY + 3);
			C.DrawTile(Icon, IconS, IconS, 0, 0, Icon.USize, Icon.VSize);
		}
		NameX = X + 16 + IconS + 10;
		if (P == Me)
			Col = cGold;
		else
			Col = cText;
		Txt(C, Fit(C, P.PlayerName, X + W - 14 - ColW * 6 - NameX - 40), NameX, CY + (RowH - TH) / 2, Col);
		if (IsDev(P))
		{
			C.StrLen(Fit(C, P.PlayerName, X + W - 14 - ColW * 6 - NameX - 40), RowLeft, RowRight);
			Txt(C, "DEV", NameX + RowLeft + 8, CY + (RowH - TH) / 2, cDev);
		}
		TxtR(C, string(P._iTrust), X + W - 14 - ColW * 5, CY + (RowH - TH) / 2, cText2);
		TxtR(C, string(P.Score_Total), X + W - 14 - ColW * 4, CY + (RowH - TH) / 2, cText);
		TxtR(C, CountText(KillCount(P)), X + W - 14 - ColW * 3, CY + (RowH - TH) / 2, cText2);
		TxtR(C, CountText(DeathCount(P)), X + W - 14 - ColW * 2, CY + (RowH - TH) / 2, cText2);
		TxtR(C, KD(KillCount(P), DeathCount(P)), X + W - 14 - ColW, CY + (RowH - TH) / 2, cText2);
		TxtR(C, string(int(P.Ping) * 4), X + W - 14, CY + (RowH - TH) / 2, cMuted);

		if (NumRows < 64)
		{
			RowTop[NumRows] = CY;
			RowBottom[NumRows] = CY + RowH;
			RowPRI[NumRows] = P;
			NumRows++;
		}
		CY += RowH;
	}
	RowLeft = X;
	RowRight = X + W;
	return CY + 8;
}

function DrawTable(Canvas C, float L, float T0, float W, float H)
{
	local PlayerReplicationInfo Me;
	local int MyTeam, A, B, i, NSpec;
	local float Y, TH;
	local string Spec;
	local GameReplicationInfo GRI;

	NumRows = 0;
	Me = None;
	if (PlayerOwner() != None)
		Me = PlayerOwner().PlayerReplicationInfo;
	MyTeam = TeamOf(Me);
	if (MyTeam == 1)
	{
		A = 1; B = 0;
	}
	else
	{
		A = 0; B = 1;
	}

	// title
	SetFont(C, "AAFontSmall");
	TH = TextH(C);
	Txt(C, Caps(T("sb2Title")), L + 4, T0, cGold);
	Y = T0 + TH * 1.5;

	if (MyTeam == 0 || MyTeam == 1)
	{
		Y = DrawTeam(C, L, Y, W, A, T("sb2YourTeam"), cBlue, Me);
		Y = DrawTeam(C, L, Y + 6, W, B, T("sb2EnemyTeam"), cRed, Me);
	}
	else
	{
		Y = DrawTeam(C, L, Y, W, 0, Repl(T("sb2TeamN"), "{n}", "1"), cBlue, Me);
		Y = DrawTeam(C, L, Y + 6, W, 1, Repl(T("sb2TeamN"), "{n}", "2"), cRed, Me);
	}

	// spectators
	GRI = None;
	if (PlayerOwner() != None)
		GRI = PlayerOwner().GameReplicationInfo;
	if (GRI != None)
		for (i = 0; i < GRI.PRIArray.Length; i++)
			if (GRI.PRIArray[i] != None && TeamOf(GRI.PRIArray[i]) == 255)
			{
				if (NSpec > 0)
					Spec = Spec $ ", ";
				Spec = Spec $ GRI.PRIArray[i].PlayerName;
				NSpec++;
			}
	SetFont(C, "AAFontSmall");
	if (NSpec > 0)
	{
		Txt(C, T("sb2Spectators") $ ": " $ Fit(C, Spec, W - 200), L + 4, Y + 4, cMuted);
		Y += TextH(C) * 1.4;
	}
	Txt(C, T("sb2HintGame"), L + 4, Y + 4, cMuted);
}

// ---- player card ----------------------------------------------------------------------------------------------
function Stat(Canvas C, float X, float Y, float W, string Label, string Value)
{
	local float TH;
	Box(C, X, Y, W - 8, 1, cRowLine);
	SetFont(C, "AAFontHeader");
	TH = TextH(C);
	Txt(C, Value, X, Y + 8, cText);
	SetFont(C, "AAFontSmall");
	Txt(C, Caps(Label), X, Y + 12 + TH, cMuted);
}

function DrawCard(Canvas C, float L, float T0, float W, float H)
{
	local PlayerReplicationInfo P;
	local int R;
	local float Y, TH, IS, CW;
	local Texture Icon;
	local string BackS;
	local float XL, YL;

	P = CardPRI;
	SetFont(C, "AAFontSmall");
	TH = TextH(C);

	// Back
	BackS = "< " $ T("sb2Back");
	C.StrLen(BackS, XL, YL);
	BackL = L; BackT = T0; BackR = L + XL + 24; BackB = T0 + TH * 1.8;
	Box(C, BackL, BackT, BackR - BackL, BackB - BackT, cBlock);
	Frame(C, BackL, BackT, BackR - BackL, BackB - BackT, cRowLine);
	Txt(C, BackS, L + 12, T0 + TH * 0.4, cText);

	Y = BackB + 16;
	Box(C, L, Y, W, H - (Y - T0), cBlock);
	Box(C, L, Y, 3, H - (Y - T0), cGold);

	// rank icon, name, rank and honor
	R = RankOf(P._iTrust);
	if (IsDev(P))
		Icon = RankDevTex[R];
	else
		Icon = RankTex[R];
	IS = FMin(H * 0.22, 128);
	if (Icon != None)
	{
		C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
		C.SetPos(L + 24, Y + 20);
		C.DrawTile(Icon, IS, IS, 0, 0, Icon.USize, Icon.VSize);
	}
	SetFont(C, "AAFontLarge");
	Txt(C, P.PlayerName, L + 48 + IS, Y + 22, cText);
	if (IsDev(P))
	{
		C.StrLen(P.PlayerName, XL, YL);
		SetFont(C, "AAFontSmall");
		Txt(C, "DEV  AAO285 Dev Team", L + 48 + IS, Y + 22 + YL + 4, cDev);
	}
	SetFont(C, "AAFontHeader");
	Txt(C, RankName[R], L + 48 + IS, Y + 20 + IS - TextH(C) * 2.2, cGold);
	SetFont(C, "AAFontSmall");
	Txt(C, T("sb2ColHonor") $ " " $ string(P._iTrust), L + 48 + IS, Y + 20 + IS - TextH(C) * 0.9, cText2);

	// round stats
	Y += IS + 48;
	CW = (W - 48) / 4;
	Stat(C, L + 24, Y, CW, T("sb2ColScore"), string(P.Score_Total));
	Stat(C, L + 24 + CW, Y, CW, T("sb2ColKills"), CountText(KillCount(P)));
	Stat(C, L + 24 + CW * 2, Y, CW, T("sb2ColKia"), CountText(DeathCount(P)));
	Stat(C, L + 24 + CW * 3, Y, CW, T("sb2ColKd"), KD(KillCount(P), DeathCount(P)));
	Y += TH * 5;
	Stat(C, L + 24, Y, CW, "ROE", string(P.Score_ROE));
	Stat(C, L + 24 + CW, Y, CW, T("sb2ColPing"), string(int(P.Ping) * 4));
	SetFont(C, "AAFontSmall");
	Txt(C, T("sb2CardHint"), L + 24, Y + TH * 5, cMuted);
}

// ---- frame / input --------------------------------------------------------------------------------------------
function bool InternalOnDraw(Canvas C)
{
	local float L, T0, W, H;
	local byte OldStyle;
	local color OldColor;
	local Plane OldModulate;

	L = ActualLeft();
	T0 = ActualTop();
	W = ActualWidth();
	H = ActualHeight();
	if (White == None || W < 50 || H < 50)
		return false;
	OldStyle = C.Style;
	OldColor = C.DrawColor;
	OldModulate = C.ColorModulate;
	C.ColorModulate.X = 1;
	C.ColorModulate.Y = 1;
	C.ColorModulate.Z = 1;
	C.ColorModulate.W = 1;
	// Opaque Canvas drawing: style 5 makes this panel nearly black in the browser renderer.
	C.Style = 1; // STY_Normal
	Box(C, L, T0, W, H, cGlass);
	if (CardPRI != None && !Alive(CardPRI))
		CardPRI = None;
	if (CardPRI != None)
		DrawCard(C, L + 18, T0 + 14, W - 36, H - 28);
	else
		DrawTable(C, L + 18, T0 + 14, W - 36, H - 28);
	C.Style = OldStyle;
	C.DrawColor = OldColor;
	C.ColorModulate = OldModulate;
	return true;
}

function bool InternalOnClick(GUIComponent Sender)
{
	local int i;
	local float MX, MY;

	MX = Controller.MouseX;
	MY = Controller.MouseY;
	if (CardPRI != None)
	{
		if (MX >= BackL && MX <= BackR && MY >= BackT && MY <= BackB)
			CardPRI = None;
		return true;
	}
	if (MX < RowLeft || MX > RowRight)
		return true;
	for (i = 0; i < NumRows; i++)
		if (MY >= RowTop[i] && MY < RowBottom[i])
		{
			CardPRI = RowPRI[i];
			break;
		}
	return true;
}

defaultproperties
{
	bAcceptsInput=True
	bCaptureMouse=True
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
	cBlue=(R=90,G=160,B=230,A=255)
	cRed=(R=224,G=97,B=79,A=255)
	cGlass=(R=11,G=12,B=14,A=215)
	cBlock=(R=20,G=22,B=25,A=200)
	cRowLine=(R=39,G=41,B=44,A=255)
	cMine=(R=42,G=34,B=17,A=255)
	cHover=(R=34,G=36,B=39,A=255)
	cDev=(R=232,G=189,B=104,A=255)
}
