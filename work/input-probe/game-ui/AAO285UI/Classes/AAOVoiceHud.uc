// Team voice radio card drawn by the game itself (owner, 8 Nov 2026: "jak ktos z zespolu mowi ... radyjko ze ktos cos
// mowi i obok jego nick z flaga i ranga"; 14:40: "od lewej"). Left edge, one row per team mate talking: radio icon
// (pulses while the voice is live), flag, rank insignia, name; a row stays 1.5 s after the voice stops.
//
// Drawn inside the game, so it works in the original ArmyOps.exe in full screen too (an overlay window cannot be seen
// over an exclusive full-screen D3D game). Who talks comes from two places:
//  - AAOGameState.SpeakIds: replicated by the server (aa-server polls /api/voice/talking, where every client reports
//    its own push-to-talk state): reaches native clients;
//  - LocalIds: written by the browser engine's worker from the LiveKit active speakers (no server round trip).
// Voice rooms are per team, so only rows of the viewer's own team are drawn (everyone on a free-for-all server).
// Added to the local Player by AAOGameState (client side, once per Player).
class AAOVoiceHud extends Interaction;

var AAOGameState GS;
var int LocalIds[16];          // PlayerID + 1, written by the browser worker (gpu-init-worker watchSpeaking)
var PlayerReplicationInfo RowPRI[6];
var float RowUntil[6];
var byte RowLive[6];
var Texture RankTex[13];
var FinalBlend RankBlend[13];
var bool bRanksLoaded;
var ConstantColor BackColor, EdgeColor;
var FinalBlend BackBlend, EdgeBlend;
var float AU;

function NotifyLevelChange()
{
 local int I;
 GS = None;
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

function bool Talking(PlayerReplicationInfo P)
{
 local int I, Id;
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
  if (RowPRI[I] == P) { RowUntil[I] = Now + 1.5; RowLive[I] = 1; return; }
  if (Free < 0 && (RowPRI[I] == None || RowUntil[I] < Now)) Free = I;
 }
 if (Free < 0) return;
 RowPRI[Free] = P; RowUntil[Free] = Now + 1.5; RowLive[Free] = 1;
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

function PostRender(Canvas C)
{
 local PlayerController PC;
 local PlayerReplicationInfo P, Me;
 local float Now, X, Y, H, W, IconS, FlagW, FlagH, Gap, Pad, OldScale, Pulse;
 local int I, Slot;
 local string Code;
 local color Green;
 local byte OldStyle;

 if (ViewportOwner == None || ViewportOwner.Actor == None) return;
 PC = ViewportOwner.Actor;
 Me = PC.PlayerReplicationInfo;
 if (Me == None || PC.Level == None) return;
 Now = PC.Level.TimeSeconds;
 FindState(PC);

 foreach PC.DynamicActors(class'PlayerReplicationInfo', P)
  if (!P.bDeleteMe && Talking(P) && SameSide(P, Me)) Remember(P, Now);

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
  if (P == None || P.bDeleteMe || RowUntil[I] < Now) { RowPRI[I] = None; continue; }
  RowLive[I] = 0; if (Talking(P)) RowLive[I] = 1;
  Code = "";
  if (GS != None) { Slot = GS.PlayerSlot(P); if (Slot >= 0) Code = GS.GetCountry(Slot); }
  W = Pad + IconS + Gap;
  if (class'AAOFlags'.static.HasFlag(Code)) W += FlagW + Gap;
  W += IconS + Gap + NameWidth(C, P.PlayerName) + Pad * 1.4;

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
  if (P == Me) DrawName(C, P.PlayerName, W, Y, H, class'Canvas'.static.MakeColor(217, 177, 52, 255));
  else DrawName(C, P.PlayerName, W, Y, H, class'Canvas'.static.MakeColor(233, 236, 230, 255));
  Y += H + AU * 0.3;
 }
 class'AAOType'.default.Scale = OldScale;
 C.Style = OldStyle;
}

defaultproperties
{
 bVisible=True
 bActive=False
}
