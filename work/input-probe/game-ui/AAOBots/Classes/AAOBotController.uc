//=============================================================================
// AAOBotController: the brain's body for a Deathmatch bot (owner, 9 Nov 2026: "zrob mu mozg"). It is the game's own NPC
// soldier (NPCGruntController: sight, hearing, aiming, shooting, cover reactions) plus one thing it cannot do on a map
// without AI navigation: walking a route. bot-brain.mjs (server) plans the route on the map learned from players and
// writes the next point into MoveGoal + bumps MoveSerial; this controller then runs there with the engine's own MoveTo
// (smooth, real run animation and speed) and goes back to the NPC behaviour when it arrives or a new point comes.
//=============================================================================
class AAOBotController extends NPCGruntController;

var vector MoveGoal;
var int MoveSerial;
var int DoneSerial;
var bool bWalkMove;
// NPCGruntController never sets the NPC pawn's own speed (only AgentController does): fNPC_Speed stays 0 and the pawn
// does not move at all, even with MoveTo running (Dev test 9 Nov 05:10: 300 -> runs at its GroundSpeed 220)
var float RunSpeed;

function Tick(float DeltaTime)
{
	Super.Tick(DeltaTime);
	if (MoveSerial != DoneSerial && Pawn != None && Pawn.Health > 0 && !IsInState('AAOMove'))
		GotoState('AAOMove');
}

state AAOMove
{
Begin:
	DoneSerial = MoveSerial;
	if (AGP_Pawn(Pawn) != None && AGP_Pawn(Pawn).fNPC_Speed <= 0)
	{
		AGP_Pawn(Pawn).fNPC_RunSpeed = RunSpeed;
		AGP_Pawn(Pawn).fNPC_Speed = RunSpeed;
	}
	if (Pawn != None)
		MoveTo(MoveGoal, None, bWalkMove);
	if (MoveSerial != DoneSerial)
		Goto('Begin');
	GotoState('SearchForTarget');
}

defaultproperties
{
	RunSpeed=300
}
