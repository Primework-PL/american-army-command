// Server-authored counts and kill events shared by browser and original native clients.
// Score_Kills/Score_Deaths are POINTS in AA 2.8.5, not event counts.
class AAOGameState extends ReplicationInfo;

struct PlayerRow
{
 var PlayerReplicationInfo PRI;
 var int PlayerKey; // PlayerID + 1; zero means an empty/unreceived row.
 var int Kills;
 var int Deaths;
 var string Country;
 var bool bHasRanked;
 var byte RankedLevel; // low 4 bits: 0 = placement/unranked, 1..10 = tracker level; high 4 bits: account tier
                       // (0 none, 1 AAO285 staff, 2 VIP, 3 veteran). Packed: one more byte per row and the 64-row
                       // array no longer fits a replication bunch (the actor never reaches the client; 8 Nov 2026).
 var float RankedProgress;
 var bool bHasTracker;
 var int TrackerKills;
 var int TrackerDeaths;
 var string AccountName; // Authenticated account, never the display nickname.
};
struct KillRow
{
 var int Serial;
 var float Stamp;
 var string KillerName;
 var string VictimName;
 var string Weapon;
 var byte KillerTeam;
 var byte VictimTeam;
 var bool bHeadshot;
 var bool bSuicide;
 var bool bTeamkill;
};
var PlayerRow Players[64];
var KillRow Events[8];
var int LastEvent;
var float ServerClock;
// Deathmatch server (AAC_FFA=1, set by game-ui-state.mjs): the Score page shows one shared list
var bool bFreeForAll;
// players per team the server allows (GameInfo.MaxPlayers / 2): the Team tab's "x / max players" and "Team full"
var int TeamMax;
var float NextTextureClear;
// Team voice (owner, 8 Nov 2026): PlayerID + 1 of everyone talking now, both teams (clients draw only their own team),
// written by aa-server from /api/voice/talking; read by AAOScore (table speaker) and AAOVoiceHud (radio card).
var int SpeakIds[16];
var bool bVoiceHudChecked;
// Server info rows from aa-server ("A|address", "C|country", "R|label|value" rules, "D|label|value" details): real data only
var string InfoRows[12];
// Deathmatch: kills since the last death per player slot (aa-server from the kill feed), shown as STREAK
var byte Streak[64];
// Co-op (AAC_KIND=coop, coop-state.mjs): enemy AI alive / down this round, required objectives done / total, and up to
// 4 objective groups "description|done|total"; bCoop turns the Score page's second band into the Enemy forces panel
var bool bCoop;
var int AIAlive, AIDown, ObjDone, ObjTotal;
var string CoopObj[4];
// Real ping (owner, 12 Nov 2026): milliseconds + 1 per player slot (0 = not measured), read by the SERVER once a second
// from the player's connection (native GETPING) and shown by AAOScore in every row, the player's own included. The
// engine's PlayerReplicationInfo.Ping is one byte with two writers: the owning client puts milliseconds in it, the
// server milliseconds / 4, so a player never saw for himself what the others saw (DEVICE-LOG [PC] 12 Nov 20:30).
var int PingMs[64];
var float NextPing;

replication
{
 reliable if (Role == ROLE_Authority)
  Players, Events, LastEvent, ServerClock, bFreeForAll, TeamMax, SpeakIds, InfoRows, Streak,
  bCoop, AIAlive, AIDown, ObjDone, ObjTotal, CoopObj, PingMs;
}

// Register the Score panel from the replicated package, including original native clients.
simulated function PostNetBeginPlay()
{
 Super.PostNetBeginPlay();
 class'AAGameMenu'.default.PanelClasses[0] = "AAO285UI.AAOScore";
 class'AAGameMenu'.default.TournamentPanelClasses[0] = "AAO285UI.AAOScore";
 // Co-op maps (SF Snake Plain) use their own tab list: the same skinned Score page there (owner, 8 Nov: Co-op design)
 class'AAGameMenu'.default.CoOpPanelClasses[0] = "AAO285UI.AAOScore";
}

function PostBeginPlay()
{
 Super.PostBeginPlay();
 if (Role == ROLE_Authority) SetTimer(0.25, true);
}
function Timer()
{
 local PlayerController PC;
 local int I, J, K, D;
 local bool bPing;
 if (Role != ROLE_Authority) return;
 if (Level.Game != None) TeamMax = Max(1, Level.Game.MaxPlayers / 2);
 if (Level.TimeSeconds >= NextPing || NextPing > Level.TimeSeconds + 2.0) { bPing = true; NextPing = Level.TimeSeconds + 1.0; }
 foreach DynamicActors(class'PlayerController', PC)
 {
  if (PC.PlayerReplicationInfo == None || I >= 64) continue;
  K = -1; D = -1;
  J = PC.PlayerStatsIndex;
  if (Level.Game != None && Level.Game.Stats != None && J >= 0
      && J < Level.Game.Stats.PlayerStats.Length && STS2_PlayerStatsInfo(Level.Game.Stats.PlayerStats[J]) != None)
  {
   K = STS2_PlayerStatsInfo(Level.Game.Stats.PlayerStats[J]).Kills;
   D = STS2_PlayerStatsInfo(Level.Game.Stats.PlayerStats[J]).Deaths;
  }
  // a slot that changes hands is measured at once: it must never show the previous player's ping
  if (bPing || Players[I].PRI != PC.PlayerReplicationInfo) PingMs[I] = MeasurePing(PC);
  UpdatePlayer(I, PC.PlayerReplicationInfo, K, D);
  I++;
 }
 while (I < 64) { PingMs[I] = 0; UpdatePlayer(I, None, -1, -1); I++; }
}
// Milliseconds + 1 from the connection's own statistics, 0 when the engine gives no number (no connection yet).
function int MeasurePing(PlayerController PC)
{
 local string S;
 if (PC == None || PC.Player == None) return 0;
 S = PC.ConsoleCommand("GETPING");
 while (Left(S, 1) == " ") S = Mid(S, 1); // the engine answers " 183" (seen on the test server, 12 Nov)
 if (S == ""|| S != string(int(S)) || int(S) < 0) return 0;
 return Min(int(S), 9998) + 1;
}
simulated function int GetPing(int Slot)
{
 if (Slot < 0 || Slot >= 64) return -1;
 return PingMs[Slot] - 1;
}

function UpdatePlayer(int Slot, PlayerReplicationInfo P, int K, int D)
{
 local int Key;
 if (Slot < 0 || Slot >= 64) return;
 if (P != None && P.PlayerID >= 0) Key=P.PlayerID+1;
 // A reused roster slot must never inherit the previous player's flag.
 if (Players[Slot].PRI != P || P == None || Players[Slot].PlayerKey != Key)
 {
  Players[Slot].Country = "";
  Players[Slot].AccountName = "";
  Players[Slot].bHasRanked = false;
  Players[Slot].RankedLevel = 0;
  Players[Slot].RankedProgress = 0;
  Players[Slot].bHasTracker = false;
  Players[Slot].TrackerKills = 0;
  Players[Slot].TrackerDeaths = 0;
 }
 Players[Slot].PRI = P;
 Players[Slot].PlayerKey = Key;
 Players[Slot].Kills = Max(-1, K);
 Players[Slot].Deaths = Max(-1, D);
}
// Server bridge supplies an account country, never a value from a client nickname.
function SetStreak(PlayerReplicationInfo P, int N) { local int I; I = PlayerSlot(P); if (I >= 0 && I < 64) Streak[I] = Min(N, 255); }
function SetInfoRow(int I, string S) { if (I >= 0 && I < 12) InfoRows[I] = S; }
function SetCoop(int AliveN, int DownN, int ObjD, int ObjT) { bCoop = true; AIAlive = AliveN; AIDown = DownN; ObjDone = ObjD; ObjTotal = ObjT; }
function SetCoopObj(int I, string S) { if (I >= 0 && I < 4) CoopObj[I] = S; }
function SetCountry(PlayerReplicationInfo P, string Code)
{
 local int Slot, A, B;
 if (Role != ROLE_Authority || P == None) return;
 Slot = PlayerSlot(P);
 if (Slot < 0) return;
 Code = Caps(Code);
 A = Asc(Left(Code,1)); B = Asc(Mid(Code,1,1));
 if (Len(Code) != 2 || A < 65 || A > 90 || B < 65 || B > 90) Code = "";
 Players[Slot].Country = Code;
}
function SetRanked(PlayerReplicationInfo P, bool bAvailable, int RankLevel, float Progress)
{
 local int Slot;
 if (Role != ROLE_Authority || P == None) return;
 Slot = PlayerSlot(P);
 if (Slot < 0) return;
 Players[Slot].bHasRanked = bAvailable && RankLevel >= 0 && RankLevel <= 10;
 Players[Slot].RankedLevel = Players[Slot].RankedLevel & 240;
 Players[Slot].RankedProgress = 0;
 if (Players[Slot].bHasRanked && RankLevel > 0)
 {
  Players[Slot].RankedLevel = (Players[Slot].RankedLevel & 240) | (RankLevel & 15);
  Players[Slot].RankedProgress = FClamp(Progress,0,1);
 }
}
simulated function bool HasRanked(int Slot)
{
 return Slot >= 0 && Slot < 64 && Players[Slot].bHasRanked;
}
simulated function int GetRankedLevel(int Slot)
{
 if (!HasRanked(Slot)) return -1;
 return Players[Slot].RankedLevel & 15;
}
simulated function float GetRankedProgress(int Slot)
{
 if (!HasRanked(Slot)) return 0;
 return Players[Slot].RankedProgress;
}
function SetTracker(PlayerReplicationInfo P, int K, int D)
{
 local int Slot;
 if (Role != ROLE_Authority || P == None) return;
 Slot = PlayerSlot(P);
 if (Slot < 0) return;
 Players[Slot].bHasTracker = K >= 0 && D >= 0;
 Players[Slot].TrackerKills = Max(0,K);
 Players[Slot].TrackerDeaths = Max(0,D);
}
simulated function bool HasTracker(int Slot)
{
 return Slot >= 0 && Slot < 64 && Players[Slot].bHasTracker;
}
simulated function int GetTrackerKills(int Slot)
{
 if (!HasTracker(Slot)) return -1;
 return Players[Slot].TrackerKills;
}
simulated function int GetTrackerDeaths(int Slot)
{
 if (!HasTracker(Slot)) return -1;
 return Players[Slot].TrackerDeaths;
}
function SetAccount(PlayerReplicationInfo P, string Account)
{
 local int Slot;
 if (Role != ROLE_Authority || P == None) return;
 Slot = PlayerSlot(P);
 if (Slot < 0) return;
 Players[Slot].AccountName = Left(Account,64);
}
function SetTier(PlayerReplicationInfo P, int T)
{
 local int Slot;
 if (Role != ROLE_Authority || P == None) return;
 Slot = PlayerSlot(P);
 if (Slot < 0) return;
 Players[Slot].RankedLevel = (Players[Slot].RankedLevel & 15) | (Clamp(T, 0, 3) << 4);
}
simulated function int GetTier(int Slot)
{
 if (Slot < 0 || Slot >= 64) return 0;
 return Players[Slot].RankedLevel >> 4;
}
simulated function string GetAccount(int Slot)
{
 if (Slot < 0 || Slot >= 64) return "";
 return Players[Slot].AccountName;
}
simulated function string GetCountry(int Slot)
{
 if (Slot < 0 || Slot >= 64) return "";
 return Players[Slot].Country;
}
function AddKill(string KillerName, string VictimName, string Weapon, int KillerTeam, int VictimTeam,
 bool bHeadshot, bool bSuicide, bool bTeamkill)
{
 local int I;
 LastEvent++;
 I = (LastEvent - 1) % 8;
 Events[I].Serial = LastEvent;
 Events[I].Stamp = Level.TimeSeconds;
 Events[I].KillerName = Left(KillerName, 40);
 Events[I].VictimName = Left(VictimName, 40);
 Events[I].Weapon = Left(Weapon, 32);
 Events[I].KillerTeam = KillerTeam;
 Events[I].VictimTeam = VictimTeam;
 Events[I].bHeadshot = bHeadshot;
 Events[I].bSuicide = bSuicide;
 Events[I].bTeamkill = bTeamkill;
}
// Weapon fix for every client that loads this package (native ArmyOps.exe included): the engine's
// UActorChannel::ReceivedBunch drops 29 of 30 weapon property bunches while Level.Client (the local PRI) has a Texture,
// and PRIs spawn with LevelInfo.DefaultTexture, so the rifle stays in WaitingForReplication (DEVICE-LOG [MAC] 7 Nov 09:40).
// Texture is only the editor icon of a PRI: cleared on every PRI the client knows, four times a second.
// The radio card (AAOVoiceHud) on this client: added once to the local Player (kept across maps, so look first).
simulated function AddVoiceHud()
{
 local PlayerController PC;
 local int I;
 foreach DynamicActors(class'PlayerController', PC)
 {
  if (Viewport(PC.Player) == None || PC.Player.InteractionMaster == None) continue;
  bVoiceHudChecked = true;
  for (I = 0; I < PC.Player.LocalInteractions.Length; I++)
   if (AAOVoiceHud(PC.Player.LocalInteractions[I]) != None) { AAOVoiceHud(PC.Player.LocalInteractions[I]).GS = self; return; }
  if (PC.Player.InteractionMaster.AddInteraction("AAO285UI.AAOVoiceHud", PC.Player) == None) Log("AAO285 UI: voice card not added");
  return;
 }
}

simulated function Tick(float Delta)
{
 local PlayerReplicationInfo P;
 if (Role == ROLE_Authority) ServerClock = Level.TimeSeconds;
 if (Level.NetMode == NM_Client && !bVoiceHudChecked) AddVoiceHud();
 if (Level.NetMode != NM_Client || Level.TimeSeconds < NextTextureClear) return;
 NextTextureClear = Level.TimeSeconds + 0.25;
 foreach DynamicActors(class'PlayerReplicationInfo', P)
  if (P.Texture != None) P.Texture = None;
}
simulated function int PlayerSlot(PlayerReplicationInfo P)
{
 local int I;
 if (P == None) return -1;
 for (I = 0; I < 64; I++)
  if (Players[I].PRI == P) return I;
 // A PRI reference can arrive before its actor channel is mapped on the client.
 // PlayerID is server-assigned for this level; never use a display name fallback.
 if (P.PlayerID >= 0)
  for (I = 0; I < 64; I++)
   if (Players[I].PRI == None && Players[I].PlayerKey == P.PlayerID + 1) return I;
 return -1;
}
simulated function int GetKills(int Slot)
{
 if (Slot < 0 || Slot >= 64) return -1;
 return Players[Slot].Kills;
}
simulated function int GetDeaths(int Slot)
{
 if (Slot < 0 || Slot >= 64) return -1;
 return Players[Slot].Deaths;
}
simulated function KillRow GetEvent(int Slot)
{
 return Events[Clamp(Slot, 0, 7)];
}
defaultproperties
{
 bAlwaysRelevant=True
 RemoteRole=ROLE_SimulatedProxy
 NetUpdateFrequency=4
 bHidden=True
}
