// Team voice radio card drawn by the game itself (owner, 8 Nov 2026: "jak ktos z zespolu mowi ... radyjko ze ktos cos
// mowi i obok jego nick z flaga i ranga"; 14:40: "od lewej"). Left edge, one row per team mate talking: radio icon
// (pulses while the voice is live), flag, rank insignia, name; a row goes 0.3 s after the voice stops (owner 9 Nov 2026:
// shown exactly as long as the key is held, so the old 1.5 s afterglow is gone; 0.3 s only bridges a missed frame).
//
// Drawn inside the game, so it works in the original ArmyOps.exe in full screen too (an overlay window cannot be seen
// over an exclusive full-screen D3D game). Who talks comes from two places:
//  - AAOGameState.SpeakIds: replicated by the server (aa-server polls /api/voice/talking, where every client reports
//    its own push-to-talk state): reaches native clients;
//  - LocalIds: written by the browser engine's worker from the LiveKit active speakers (no server round trip).
// Voice rooms are per team, so only rows of the viewer's own team are drawn (everyone on a free-for-all server).
// Added to the local Player by AAOGameState (client side, once per Player).
//
// Own row (owner, 8 Nov 2026: "jak tylko klikam ... automatycznie pojawia sie moj mikrofonik ... jak puszczam to od razu
// znika"): in push-to-talk mode (bPTT, written by the launcher with PTTKey = the key's User.ini name) the card watches
// that key itself (KeyEvent, the input is passed on untouched), so your row comes and goes in the same frame as the key,
// with a level bar under your name (MicLevel 0-100: written by the browser worker, or by aao285-run.exe --mic-level for
// the original ArmyOps.exe; found through the two marker ints declared right before it - keep the three together).
class AAOVoiceHud extends Interaction config(User);

var int MicMagicA, MicMagicB, MicLevel;
var config string PTTKey;
var config bool bPTT;
var bool bSelfDown;

var AAOGameState GS;
var int LocalIds[16];          // PlayerID + 1, written by the browser worker (gpu-init-worker watchSpeaking)
var PlayerReplicationInfo RowPRI[6];
var float RowUntil[6];
var byte RowLive[6];
var Texture RankTex[13];
var FinalBlend RankBlend[13];
var bool bRanksLoaded;
var ConstantColor BackColor, EdgeColor, MeterBack, MeterFill;
var FinalBlend BackBlend, EdgeBlend, MeterBackBlend, MeterFillBlend;
var float AU;
// Video menu (owner, 15 Nov 2026: changing resolution / full screen in the game's own menu froze it, black screen):
// AGP_Interface.AAVideoChangeOK runs SETRES, then a 15 s timer that switches BACK unless "Keep" is clicked - on a black
// screen nobody can click, and that second switch is what hangs. Once the new mode has drawn KeepAfterFrames frames
// (so it works) the page is accepted like "Keep": timer stopped, page closed, no second switch.
// Voice mutes (owner, 15 Nov 2026: "zmutowac kogos ... globalnie wyciszy wszystkich graczy"): kept here (one live object
// per Player, across maps; saved in User.ini [AAO285UI.AAOVoiceHud]) so the Score page and this card agree. Every change
// goes to the server as "mutate aao vmute / vunmute / vmuteall" (AAOBootstrap -> aa-server -> /api/server/act): the
// launcher's voice (the one that plays the audio, native and browser) follows the account's list from there. The whole
// list is sent again once per map (vmuteclear first), so the voice side heals after a lost command.
var config array<string> MutedNames;
var config bool bMuteAll;
var bool bMutesSent;
var float MutesAt;
var GUIPage KeepPage;
// Video tab resolution list (owner, 15 Nov 2026: "zniknela mi rozdzielczosc 1920x1080 w grze ... musi byc zawsze"):
// AATab_DetailSettings lists 17 old 4:3 / 5:4 modes and the current one; Full HD always and the common wide modes the
// card supports are added to its combo while the tab is open (checked every 30 frames, the tab rebuilds its list).
var int ModeFrames;
var string WideModes[6];
var int KeepFrames;
const KeepAfterFrames=20;

function NotifyLevelChange()
{
 local int I;
 GS = None;
 bMutesSent = false; MutesAt = 0;
 bSelfDown = false;
 for (I = 0; I < 6; I++) { RowPRI[I] = None; RowUntil[I] = 0; }
 for (I = 0; I < 16; I++) LocalIds[I] = 0;
}

function AAOGameState FindState(PlayerController PC)
{
 local AAOGameState G;
 if (GS != None && !GS.bDeleteMe) return GS;
 GS = None;
 foreach PC.DynamicActors(class'AAOGameState', G)
  if (!G.bDeleteMe) { GS = G; break; }
 return GS;
}

function bool KeyEvent(out EInputKey Key, out EInputAction Action, FLOAT Delta)
{
 if (bPTT && PTTKey != "" && string(GetEnum(enum'EInputKey', Key)) ~= ("IK_" $ PTTKey))
 {
  if (Action == IST_Press) bSelfDown = true;
  else if (Action == IST_Release) bSelfDown = false;
 }
 return false;
}

function bool IsMe(PlayerReplicationInfo P)
{
 return ViewportOwner != None && ViewportOwner.Actor != None && P == ViewportOwner.Actor.PlayerReplicationInfo;
}

function bool IsMutedName(string N)
{
 local int I;
 for (I = 0; I < MutedNames.Length; I++) if (MutedNames[I] ~= N) return true;
 return false;
}
function bool HearsNot(PlayerReplicationInfo P)
{
 if (P == None || IsMe(P)) return false;
 return bMuteAll || IsMutedName(P.PlayerName);
}
function SetMuted(string N, bool bOn)
{
 local int I;
 if (N == "") return;
 for (I = MutedNames.Length - 1; I >= 0; I--) if (MutedNames[I] ~= N) MutedNames.Remove(I, 1);
 if (bOn) { if (MutedNames.Length >= 40) MutedNames.Remove(0, 1); MutedNames[MutedNames.Length] = N; }
 SaveConfig();
 if (bOn) SendVote("vmute " $ N); else SendVote("vunmute " $ N);
}
function SetMuteAll(bool bOn)
{
 bMuteAll = bOn;
 SaveConfig();
 if (bOn) SendVote("vmuteall 1"); else SendVote("vmuteall 0");
}
function SendMutes()
{
 local int I;
 SendVote("vmuteclear");
 for (I = 0; I < MutedNames.Length && I < 40; I++) SendVote("vmute " $ MutedNames[I]);
 if (bMuteAll) SendVote("vmuteall 1");
}
function bool Talking(PlayerReplicationInfo P)
{
 local int I, Id;
 if (HearsNot(P)) return false;   // muted: no radio row either
 // push-to-talk: your own row follows the key only (the server's copy of it comes a moment later and would keep it)
 if (bPTT && IsMe(P)) return bSelfDown;
 Id = P.PlayerID + 1;
 for (I = 0; I < 16; I++) if (LocalIds[I] == Id) return true;
 if (GS != None) for (I = 0; I < 16; I++) if (GS.SpeakIds[I] == Id) return true;
 return false;
}

function bool SameSide(PlayerReplicationInfo P, PlayerReplicationInfo Me)
{
 if (GS != None && GS.bFreeForAll) return true;
 return P.Team != None && Me.Team != None && P.Team == Me.Team;
}

function Remember(PlayerReplicationInfo P, float Now)
{
 local int I, Free;
 Free = -1;
 for (I = 0; I < 6; I++)
 {
  if (RowPRI[I] == P) { RowUntil[I] = Now + 0.3; RowLive[I] = 1; return; }
  if (Free < 0 && (RowPRI[I] == None || RowUntil[I] < Now)) Free = I;
 }
 if (Free < 0) return;
 RowPRI[Free] = P; RowUntil[Free] = Now + 0.3; RowLive[Free] = 1;
}

function FinalBlend Surface(out ConstantColor CC, out FinalBlend FB, color Col)
{
 if (FB == None)
 {
  CC = new class'ConstantColor';
  FB = new class'FinalBlend';
  FB.Material = CC;
  FB.FrameBufferBlending = FB_AlphaBlend;
  FB.ZWrite = false; FB.ZTest = false;
 }
 CC.Color = Col;
 return FB;
}

function Fill(Canvas C, FinalBlend FB, float X, float Y, float W, float H)
{
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y);
 C.DrawTile(FB, W, H, 0, 0, 2, 2);
}

function int RankOf(int Honor)
{
 local int I, R;
 Honor = Clamp(Honor, 10, 110);
 for (I = 0; I < 13; I++) if (Honor >= class'AAOScore'.default.RankHonor[I]) R = I;
 return R;
}

function DrawRank(Canvas C, PlayerReplicationInfo P, float X, float Y, float S)
{
 local int I, R;
 if (!bRanksLoaded)
 {
  bRanksLoaded = true;
  for (I = 0; I < 13; I++)
   RankTex[I] = Texture(DynamicLoadObject("AAO285_Ranks.rank_" $ class'AAOScore'.default.RankIcon[I], class'Texture', true));
 }
 R = RankOf(P._iTrust);
 if (RankTex[R] == None) return;
 if (RankBlend[R] == None)
 {
  RankBlend[R] = new class'FinalBlend';
  RankBlend[R].Material = RankTex[R];
  RankBlend[R].FrameBufferBlending = FB_AlphaBlend;
  RankBlend[R].ZWrite = false; RankBlend[R].ZTest = false;
 }
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y);
 C.DrawTile(RankBlend[R], S, S, 0, 0, RankTex[R].USize, RankTex[R].VSize);
}

function float NameWidth(Canvas C, string S)
{
 local float XL, YL;
 if (class'AAOType'.static.Supports(S)) return class'AAOType'.static.Width(S, 23);
 C.StrLen(S, XL, YL);
 return XL;
}

function DrawName(Canvas C, string S, float X, float Y, float H, color Ink)
{
 local float XL, YL;
 if (class'AAOType'.static.Supports(S))
 {
  class'AAOType'.static.Draw(C, S, X, Y + (H - class'AAOType'.static.LH(23)) / 2, 23, Ink);
  return;
 }
 C.StrLen(S, XL, YL);
 C.DrawColor = Ink; C.SetPos(X, Y + (H - YL) / 2); C.DrawText(S, false);
}

function GUIComponent FindVideoTab(GUIComponent G, int Depth)
{
 local int I;
 local GUIComponent R;
 local GUIMultiComponent M;
 local GUITabControl T;
 if (G == None || Depth > 6) return None;
 if (G.IsA('AATab_DetailSettings')) return G;
 T = GUITabControl(G);
 if (T != None)
  for (I = 0; I < T.TabStack.Length; I++)
   if (T.TabStack[I] != None && T.TabStack[I].MyPanel != None && T.TabStack[I].MyPanel.IsA('AATab_DetailSettings')) return T.TabStack[I].MyPanel;
 M = GUIMultiComponent(G);
 if (M == None) return None;
 for (I = 0; I < M.Controls.Length; I++)
 {
  R = FindVideoTab(M.Controls[I], Depth + 1);
  if (R != None) return R;
 }
 return None;
}

function AddVideoModes()
{
 local GUIController GC;
 local AATab_DetailSettings T;
 local moComboBox Box;
 local int I;
 local string M, R;
 if (ViewportOwner == None || ViewportOwner.Actor == None) return;
 GC = GUIController(ViewportOwner.GUIController);
 if (GC == None || GC.ActivePage == None) return;
 ModeFrames++;
 if (ModeFrames < 30) return;
 ModeFrames = 0;
 T = AATab_DetailSettings(FindVideoTab(GC.ActivePage, 0));
 if (T == None) return;
 Box = T.co_Resolution;
 if (Box == None || Box.ItemCount() == 0 || InStr(Box.GetItem(0), "x") < 0) return;
 for (I = 0; I < 6; I++)
 {
  M = WideModes[I];
  if (Box.FindIndex(M) >= 0) continue;
  // Full HD always; the others when the card says it has them
  if (M != "1920x1080")
  {
   R = ViewportOwner.Actor.ConsoleCommand("SUPPORTEDRESOLUTION WIDTH=" $ Left(M, InStr(M, "x")) $ " HEIGHT=" $ Mid(M, InStr(M, "x") + 1) $ " BITDEPTH=32");
   if (!(R ~= "1" || R ~= "True")) continue;
  }
  Box.AddItem(M);
 }
}

function AutoKeepVideo()
{
 local GUIController GC;
 local GUIPage P;
 if (ViewportOwner == None) return;
 GC = GUIController(ViewportOwner.GUIController);
 if (GC == None) return;
 P = GC.ActivePage;
 if (P == None || P.Class.Name != 'AAVideoChangeOK') { KeepPage = None; return; }
 if (P != KeepPage) { KeepPage = P; KeepFrames = 0; return; }
 KeepFrames++;
 if (KeepFrames < KeepAfterFrames) return;
 P.KillTimer();
 GC.CloseMenu(false);
 KeepPage = None;
}

function PostRender(Canvas C)
{
 local PlayerController PC;
 local PlayerReplicationInfo P, Me;
 local float Now, X, Y, H, W, IconS, FlagW, FlagH, Gap, Pad, OldScale, Pulse, BarW;
 local int I, Slot;
 local string Code;
 local color Green;
 local byte OldStyle;

 AutoKeepVideo();
 AddVideoModes();
 if (ViewportOwner == None || ViewportOwner.Actor == None) return;
 PC = ViewportOwner.Actor;
 Me = PC.PlayerReplicationInfo;
 if (Me == None || PC.Level == None) return;
 Now = PC.Level.TimeSeconds;
 FindState(PC);
 // once per map, a few seconds after joining: the saved mutes to the server (only when there are any)
 if (!bMutesSent)
 {
  if (MutesAt == 0) MutesAt = Now + 4;
  else if (Now >= MutesAt) { bMutesSent = true; if (MutedNames.Length > 0 || bMuteAll) SendMutes(); }
 }

 foreach PC.DynamicActors(class'PlayerReplicationInfo', P)
  if (!P.bDeleteMe && Talking(P) && (P == Me || SameSide(P, Me))) Remember(P, Now);

 AU = FClamp(FMin(C.SizeX * 0.011111, C.SizeY * 0.017778), 12.6, 26);
 OldScale = class'AAOType'.default.Scale;
 class'AAOType'.default.Scale = AU / 19.2;
 OldStyle = C.Style;
 H = AU * 1.75; IconS = AU * 1.25; FlagH = AU * 0.8; FlagW = FlagH * 1.5; Gap = AU * 0.42; Pad = AU * 0.5;
 X = FMax(8, C.SizeX * 0.0073);
 Y = C.SizeY * 0.50;   // left edge, above the HUD radar (owner: "nad mapa", "od lewej")
 Green = class'Canvas'.static.MakeColor(163, 191, 107, 255);

 for (I = 0; I < 6; I++)
 {
  P = RowPRI[I];
  if (P == None || P.bDeleteMe || RowUntil[I] < Now || (bPTT && P == Me && !bSelfDown)) { RowPRI[I] = None; continue; }
  RowLive[I] = 0; if (Talking(P)) RowLive[I] = 1;
  Code = "";
  if (GS != None) { Slot = GS.PlayerSlot(P); if (Slot >= 0) Code = GS.GetCountry(Slot); }
  W = Pad + IconS + Gap;
  if (class'AAOFlags'.static.HasFlag(Code)) W += FlagW + Gap;
  // your own row: wide enough for the level bar even with a short name
  BarW = NameWidth(C, P.PlayerName) + Pad * 0.6;
  if (P == Me) BarW = FMax(BarW, AU * 4);
  W += IconS + Gap + BarW + Pad * 0.8;

  Fill(C, Surface(BackColor, BackBlend, class'Canvas'.static.MakeColor(17, 25, 22, 205)), X, Y, W, H);
  Fill(C, Surface(EdgeColor, EdgeBlend, Green), X, Y, FMax(2, AU * 0.15), H);

  Pulse = 1;
  if (RowLive[I] != 0) Pulse = 0.85 + 0.15 * Sin(Now * 12);
  else Pulse = 0.55;
  Green.A = byte(255 * Pulse);
  class'AAOIcons'.static.Draw(C, 15, X + Pad, Y + (H - IconS) / 2, IconS, IconS, Green, true);
  Green.A = 255;
  W = X + Pad + IconS + Gap;
  if (class'AAOFlags'.static.HasFlag(Code))
  {
   class'AAOFlags'.static.Draw(C, Code, W, Y + (H - FlagH) / 2, 255, FlagW, FlagH);
   W += FlagW + Gap;
  }
  DrawRank(C, P, W, Y + (H - IconS) / 2, IconS);
  W += IconS + Gap;
  if (P == Me)
  {
   DrawName(C, P.PlayerName, W, Y - AU * 0.12, H, class'Canvas'.static.MakeColor(217, 177, 52, 255));
   // level bar under your own name only: dim track + green fill (MicLevel 0-100)
   Fill(C, Surface(MeterBack, MeterBackBlend, class'Canvas'.static.MakeColor(233, 236, 230, 40)), W, Y + H - AU * 0.36, BarW, FMax(2, AU * 0.14));
   if (MicLevel > 0)
    Fill(C, Surface(MeterFill, MeterFillBlend, Green), W, Y + H - AU * 0.36, BarW * FClamp(MicLevel / 100.0, 0, 1), FMax(2, AU * 0.14));
  }
  else DrawName(C, P.PlayerName, W, Y, H, class'Canvas'.static.MakeColor(233, 236, 230, 255));
  Y += H + AU * 0.3;
 }
 class'AAOType'.default.Scale = OldScale;
 C.Style = OldStyle;
}

// Map vote from the game console (owner, 12 Nov 2026: "w konsoli ... zeby nikt nie widzial kto"): maplist [page],
// votemap <number or name>, yes. This card is on every client, so its exec functions are console commands there; they
// go to the server as a mutate command (AAOBootstrap.Mutate), never through the chat, and the server answers this
// player alone (map-vote.mjs). On a client without this package "mutate maplist" does the same.
function SendVote(string Text)
{
 if (ViewportOwner == None || ViewportOwner.Actor == None) return;
 ViewportOwner.Actor.Mutate("aao " $ Text);
}

exec function MapList(optional int Page)
{
 if (Page > 0) SendVote("maplist " $ Page);
 else SendVote("maplist");
}

exec function Maps(optional int Page)
{
 MapList(Page);
}

exec function VoteMap(optional string Map)
{
 SendVote("votemap " $ Map);
}

exec function MapVote(optional string Map)
{
 SendVote("votemap " $ Map);
}

exec function VoteYes()
{
 SendVote("yes");
}

exec function Yes()
{
 SendVote("yes");
}

defaultproperties
{
 bVisible=True
 bActive=True
 MicMagicA=1296646988
 MicMagicB=893472577
 WideModes(0)="1280x720"
 WideModes(1)="1366x768"
 WideModes(2)="1600x900"
 WideModes(3)="1280x800"
 WideModes(4)="1680x1050"
 WideModes(5)="1920x1080"
 PTTKey="Ctrl"
 bPTT=False
}
