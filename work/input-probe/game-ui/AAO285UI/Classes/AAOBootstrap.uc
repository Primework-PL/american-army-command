// Spawn through the engine's script lifecycle, before any players join.
class AAOBootstrap extends Mutator;
function PostBeginPlay()
{
 local AAOGameState G;
 Super.PostBeginPlay();
 if (Role != ROLE_Authority) return;
 foreach DynamicActors(class'AAOGameState', G) return;
 G = Spawn(class'AAOGameState');
 if (G == None) Log("AAO285 UI: state spawn failed");
 else Log("AAO285 UI: state spawned");
}

// Map vote commands from the game console (owner, 12 Nov 2026: private, not in the chat). A client's console
// command "mutate <text>" (sent by AAOVoiceHud's maplist / votemap / yes, or typed by hand) arrives here on the
// server. The vote words are written to the log as 'AACCmd <name> :: <text>'; the game server (aa-server.mjs,
// map-vote.mjs) reads that line and answers the player alone. Anything else goes on to the next mutator.
function Mutate(string MutateString, PlayerController Sender)
{
 local string S, U;

 S = MutateString;
 U = Caps(S);
 if (Left(U, 4) == "AAO ") { S = Mid(S, 4); U = Mid(U, 4); }
 if (Sender != None && Sender.PlayerReplicationInfo != None
  && (Left(U, 7) == "MAPLIST" || Left(U, 4) == "MAPS" || Left(U, 4) == "VOTE" || Left(U, 7) == "MAPVOTE" || U == "YES" || U == "VM" || Left(U, 3) == "VM ")
  && InStr(S, Chr(10)) < 0 && InStr(S, Chr(13)) < 0)
 {
  Log("AACCmd " $ Sender.PlayerReplicationInfo.PlayerName $ " :: " $ Left(S, 60));
  return;
 }
 // Tracker tab (AAOTrackerLink): "trk <n> l <page> <period> <search>" / "trk <n> p <name>"; the answer goes to
 // this player's own line, nothing is written to the log
 if (Sender != None && Sender.PlayerReplicationInfo != None && Left(U, 4) == "TRK " && InStr(S, Chr(10)) < 0 && InStr(S, Chr(13)) < 0)
 {
  TrackerAsk(Sender, Mid(S, 4));
  return;
 }
 // Voice mutes and player reports from the Score page (AAOScore / AAOVoiceHud, owner 15 Nov 2026): logged as
 // 'AACAct <name> :: <text>'; aa-server sends them to the backend (/api/server/act: voice mutes of that account,
 // staff reports + Discord). Never in the chat.
 if (Sender != None && Sender.PlayerReplicationInfo != None
  && (Left(U, 6) == "VMUTE " || Left(U, 8) == "VUNMUTE " || Left(U, 9) == "VMUTEALL " || U == "VMUTECLEAR" || Left(U, 7) == "REPORT ")
  && InStr(S, Chr(10)) < 0 && InStr(S, Chr(13)) < 0)
 {
  Log("AACAct " $ Sender.PlayerReplicationInfo.PlayerName $ " :: " $ Left(S, 70));
  return;
 }
 Super.Mutate(MutateString, Sender);
}
function TrackerAsk(PlayerController Sender, string S)
{
 local AAOTrackerLink L, Mine;
 foreach DynamicActors(class'AAOTrackerLink', L)
  if (L.Owner == Sender) { Mine = L; break; }
 if (Mine == None) Mine = Spawn(class'AAOTrackerLink', Sender);
 if (Mine != None) Mine.Ask(S);
}

defaultproperties
{
 bAddToServerPackages=True
}
