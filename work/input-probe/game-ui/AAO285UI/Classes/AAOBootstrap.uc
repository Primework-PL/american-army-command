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
 Super.Mutate(MutateString, Sender);
}

defaultproperties
{
 bAddToServerPackages=True
}
