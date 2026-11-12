// One player's line to the Tracker (owner, 13 Nov 2026: "wbudowany profil trackera z lista rankingowa ... w zakladce
// TRACKER"). The Tracker tab of the game menu (AAOScore) asks with a console "mutate aao trk <n> ..." command; the
// server (AAOBootstrap.Mutate) makes this actor for that player and keeps the question in Request / ReqSerial. The
// game server (aa-server.mjs, game-tracker.mjs) reads it, asks the launcher backend's tracker and writes the answer
// into Head / Rows a few rows at a time (a big property bunch does not reach the client); Serial = the question's
// number is written last, so the menu shows an answer only when it is complete. Replicated to its owner alone.
class AAOTrackerLink extends ReplicationInfo;

var string Head;
var string Rows[18];
var int Serial;
// server side only
var string Request;
var int ReqSerial;
var int OwnerID;      // PlayerID of the asking player (the game server maps it to the signed-in account)
var float LastAsk;

replication
{
 reliable if (Role == ROLE_Authority && bNetOwner)
  Head, Rows, Serial;
}

function PostBeginPlay()
{
 Super.PostBeginPlay();
 if (Role == ROLE_Authority) SetTimer(5.0, true);
}
// the player left: the line goes with them
function Timer()
{
 if (Role == ROLE_Authority && (PlayerController(Owner) == None || PlayerController(Owner).Player == None)) Destroy();
}
function Ask(string S)
{
 local PlayerController PC;
 if (Role != ROLE_Authority) return;
 // at most four questions a second from one player
 if (LastAsk > 0 && Level.TimeSeconds - LastAsk < 0.25 && Level.TimeSeconds >= LastAsk) return;
 LastAsk = Level.TimeSeconds;
 PC = PlayerController(Owner);
 if (PC != None && PC.PlayerReplicationInfo != None) OwnerID = PC.PlayerReplicationInfo.PlayerID;
 Request = Left(S, 80);
 ReqSerial++;
}
function SetHead(string S) { Head = Left(S, 200); }
function SetRow(int I, string S) { if (I >= 0 && I < 18) Rows[I] = Left(S, 120); }
function Done(int N) { Serial = N; }

defaultproperties
{
 bAlwaysRelevant=False
 bOnlyRelevantToOwner=True
 RemoteRole=ROLE_SimulatedProxy
 NetUpdateFrequency=8
 bHidden=True
}
